---
title: 端口转发与中转：NAT 穿透原理
date: 2026-05-10
updated: 2026-11-29
categories:
  - 网络知识
tags:
  - 端口转发
  - 中转
  - NAT
  - iptables
  - 网络
index_img: /images/posts/port-forwarding-relay.png
excerpt: 国内中转机做端口转发，iptables 或 nftables 的 DNAT 在内核态完成，开销最低，VLESS、Trojan 本身已加密，中转段一般不必再套一层。真要加密就上 gost 或 WireGuard，落地机没有公网 IP 时用 Cloudflare Tunnel。
---

## 前言

中转（relay）是代理里常见的一种优化：在国内放一台服务器当中转站，用户先走国内的好网络连到它，再由它通过优化过的线路连到海外服务器。

这里面用到的技术就是端口转发。想自己搭一台中转，或者想弄明白节点里的“中转”到底干了什么，都得先把它搞清楚。

## 端口转发是什么

端口转发（Port Forwarding）做的事情很简单：把发往本机某个端口的流量，原封不动地转到另一台机器的某个端口。

可以把它想成信件中转站。你把信寄到中转站（地址 A，端口 443），中转站收到后改写信封上的收件人，再把信转寄到最终目的地（地址 B，端口 443）。寄信人只知道中转站的地址，收信人看到的信则像是从中转站寄来的。

放到代理中转里，流程是这样的：

```
用户 → 国内中转服务器:443 → [端口转发] → 海外代理服务器:443 → 目标网站
```

代理客户端连的是国内中转服务器的地址和端口。中转收到流量后，通过端口转发把它发给海外的代理服务器。

整个过程对客户端是透明的，它以为自己直接连的就是代理服务器。

### 为什么需要中转

中转是为了优化网络路径。用户直连海外服务器，路上可能要挤拥塞的国际出口，延迟高，丢包也多。

在国内放一台中转，就把一段路拆成了两段。用户到中转走国内网络，延迟极低（通常 <20ms），几乎不丢包；中转到海外可以选 CN2 GIA、IPLC 这类优质线路，保证国际段的质量。

相当于用两段好的链路，替掉了一段质量不可控的直连。直连和中转在成本上的区别，之前写过，见[线路类型与成本分析](/posts/line-types-explained/)。

## NAT 基础

要弄懂端口转发怎么实现，得先知道 NAT（Network Address Translation，网络地址转换）在干什么。

### NAT 是什么

NAT 最早是为了解决 IPv4 地址不够用而发明的。它让一个局域网里的多台设备共用一个公网 IP 地址。

你家里的路由器就在做 NAT。手机、电脑、电视可能分别是 192.168.1.100、192.168.1.101、192.168.1.102，但对外只有一个公网 IP。

NAT 的做法是修改数据包的 IP 头部，分两种。

SNAT（Source NAT，源地址转换）改的是源 IP 地址，用在出站流量上，你的内网 IP 会被换成公网 IP。

DNAT（Destination NAT，目标地址转换）改的是目标 IP 地址，用在入站流量上，发往公网 IP 某个端口的流量会被转给内网的某台设备。

端口转发其实就是 DNAT 加 SNAT 的组合。

### NAT 类型

NAT 的实现不同，对端口映射的限制也不同，这会影响一些应用能不能连通。

| NAT 类型 | 特点 | 对代理中转的影响 |
|----------|------|-----------------|
| 全锥形（Full Cone） | 最开放，外部任何主机都可以通过映射端口访问内部主机 | 最有利，所有转发方式都能工作 |
| 受限锥形（Restricted Cone） | 只有内部主机曾主动连接过的外部 IP 才能回连 | 大部分情况下没问题 |
| 端口受限锥形（Port Restricted Cone） | 在受限锥形基础上，还限制了端口 | 可能影响 UDP 转发 |
| 对称型（Symmetric） | 对不同目标使用不同的映射，最严格 | 可能需要 TURN 等额外手段 |

不过对代理中转来说，NAT 类型通常不是大问题。中转服务器一般都有独立的公网 IP，不存在 NAT 限制。

NAT 类型主要影响的是用户这一端，前提是用户在多层 NAT 后面。

## iptables DNAT/SNAT

iptables 是 Linux 内核自带的防火墙/NAT 工具。用它做端口转发是最轻量、性能最高的方式，因为转发在内核态完成，不需要用户态程序参与。

### 基本原理

iptables 做端口转发要干两件事。

一是 DNAT，把发往本机端口的流量，目标地址改成落地服务器的地址。

二是 SNAT/MASQUERADE，把转发出去的流量，源地址改成中转服务器的地址（不改的话，落地服务器的回复会直接发给用户，不经过中转服务器）。

### 配置步骤

先开启 IP 转发。Linux 默认不转发，一个网络接口收到的数据包，不允许从另一个接口发出去，所以要先把这个功能打开：

```bash
# 临时开启
echo 1 > /proc/sys/net/ipv4/ip_forward

# 永久开启（写入配置文件）
echo "net.ipv4.ip_forward = 1" >> /etc/sysctl.conf
sysctl -p
```

然后配置 iptables 规则。假设中转服务器要把本机的 443 端口转发到海外落地服务器 `1.2.3.4` 的 443 端口：

```bash
# DNAT：将发往本机 443 端口的流量目标地址改为落地服务器
iptables -t nat -A PREROUTING -p tcp --dport 443 -j DNAT --to-destination 1.2.3.4:443

# SNAT：将转发流量的源地址改为中转服务器的公网 IP
# 方式一：明确指定源 IP
iptables -t nat -A POSTROUTING -d 1.2.3.4 -p tcp --dport 443 -j SNAT --to-source 中转服务器IP

# 方式二：自动使用出口网卡的 IP（推荐）
iptables -t nat -A POSTROUTING -d 1.2.3.4 -p tcp --dport 443 -j MASQUERADE

# 允许转发流量通过
iptables -A FORWARD -p tcp -d 1.2.3.4 --dport 443 -j ACCEPT
iptables -A FORWARD -m state --state ESTABLISHED,RELATED -j ACCEPT
```

SNAT 的两种写法选一种即可，推荐用 MASQUERADE，它会自动取出口网卡的 IP，不用手动填。

如果还要转发 UDP（比如代理用了 UDP 传输），再加上这三条：

```bash
iptables -t nat -A PREROUTING -p udp --dport 443 -j DNAT --to-destination 1.2.3.4:443
iptables -t nat -A POSTROUTING -d 1.2.3.4 -p udp --dport 443 -j MASQUERADE
iptables -A FORWARD -p udp -d 1.2.3.4 --dport 443 -j ACCEPT
```

最后保存规则。iptables 规则默认重启就没了，需要装一个持久化工具：

```bash
# Debian/Ubuntu
apt install iptables-persistent
netfilter-persistent save

# CentOS/RHEL
service iptables save
```

### iptables 转发的优缺点

iptables 的好处是性能最高。内核态转发，不经过用户态程序，延迟极低。

资源占用也最小，不需要额外的进程，几乎不消耗 CPU 和内存。而且它是 Linux 上最成熟的网络工具，很可靠。

缺点是配置语法对新手不友好，规则配错了排查起来也比较麻烦。

它自己不加密，如果代理本身也不加密，中转和落地之间就是明文传输。另外只有 Linux 能用，Windows 和 macOS 得换别的工具。

### nftables：iptables 的替代

nftables 是 iptables 的继任者，在较新的 Linux 发行版里正在逐渐替代 iptables。功能相同，语法更清晰：

```bash
nft add table ip nat
nft add chain ip nat prerouting { type nat hook prerouting priority 0 \; }
nft add chain ip nat postrouting { type nat hook postrouting priority 100 \; }
nft add rule ip nat prerouting tcp dport 443 dnat to 1.2.3.4:443
nft add rule ip nat postrouting ip daddr 1.2.3.4 masquerade
```

如果你的系统默认用的就是 nftables，建议直接用它吧，没必要再折腾 iptables。

## socat

socat（SOcket CAT）是一个多功能的网络工具，可以在用户态做端口转发。用法很简单：

```bash
# 将本机 443 端口的 TCP 流量转发到 1.2.3.4:443
socat TCP-LISTEN:443,reuseaddr,fork TCP:1.2.3.4:443

# 转发 UDP
socat UDP-LISTEN:443,reuseaddr,fork UDP:1.2.3.4:443

# 同时转发 TCP 和 UDP（需要运行两条命令）
socat TCP-LISTEN:443,reuseaddr,fork TCP:1.2.3.4:443 &
socat UDP-LISTEN:443,reuseaddr,fork UDP:1.2.3.4:443 &
```

### socat 的优缺点

socat 的好处是上手快，一条命令就能完成端口转发。它跨平台，Linux、macOS、Windows（通过 Cygwin）都能用。

它不需要改内核参数，也不用开 ip_forward。支持的 socket 类型和选项很多，比较灵活。

代价是性能较低。用户态转发，每个连接都要在内核态和用户态之间多复制两次数据。

资源消耗也高。`fork` 选项会给每个连接 fork 一个新进程，连接一多就会生出一大堆进程，所以不适合高并发。

它也没有连接管理，限速、限连接数这些都做不了。

所以 socat 适合临时测试或者流量不大的场景，不推荐在生产环境里拿它当长期的中转方案。

## gost

[gost](https://github.com/ginuerzh/gost)（GO Simple Tunnel）是一个用 Go 写的隧道工具，专门为代理中转这类场景设计。

注意这个仓库是 gost v2，README 里已经写明进入维护阶段，不再增加新功能。新功能都在 v3 的仓库 [go-gost/gost](https://github.com/go-gost/gost) 里开发，文档在 gost.run。

### 基本用法

几种常用的写法：

```bash
# TCP 端口转发
gost -L tcp://:443 -F forward+tcp://1.2.3.4:443

# 带加密的端口转发（TLS）
gost -L tcp://:443 -F forward+tls://1.2.3.4:443

# WebSocket 隧道转发
gost -L tcp://:443 -F forward+ws://1.2.3.4:443

# 多级转发（链式代理）
gost -L tcp://:443 -F forward+tcp://relay1:443 -F forward+tcp://relay2:443
```

### gost 的特点

gost 可以在中转和落地之间建加密隧道（TLS、WSS 等）。支持的传输协议也多，TCP、UDP、WebSocket、gRPC、QUIC 等都有。

它支持链式转发，可以做多级中转。多层跳转的原理之前写过，见[代理链](/posts/proxy-chain/)。功能也丰富，限速、认证、负载均衡、心跳检测都有。Go 写的，单文件部署，没有依赖。

缺点是性能不如 iptables，有额外的处理开销（毕竟是用户态程序嘛）。

用加密隧道的话需要两端配合，落地端也得运行 gost。功能多，参数也就多，配置比较复杂。

gost 是目前中转场景最推荐的用户态工具之一，特别是你需要在中转和落地之间加密传输的时候。

## WireGuard/IPIP 隧道

还有一种思路：先用 VPN 隧道在中转和落地之间建一条加密通道，然后在隧道里做端口转发。

### WireGuard 隧道

WireGuard 是一个轻量、高性能的 VPN 协议。中转场景里，可以在中转服务器和落地服务器之间建一条 WireGuard 隧道，再通过隧道 IP 做 iptables 转发。

中转服务器的配置写在 /etc/wireguard/wg0.conf，私钥、公钥和公网 IP 换成自己的即可：

```ini
[Interface]
PrivateKey = 中转服务器私钥
Address = 10.0.0.1/24
ListenPort = 51820

[Peer]
PublicKey = 落地服务器公钥
AllowedIPs = 10.0.0.2/32
Endpoint = 落地服务器公网IP:51820
PersistentKeepalive = 25
```

落地服务器这边反过来写一份：

```ini
[Interface]
PrivateKey = 落地服务器私钥
Address = 10.0.0.2/24
ListenPort = 51820

[Peer]
PublicKey = 中转服务器公钥
AllowedIPs = 10.0.0.1/32
Endpoint = 中转服务器公网IP:51820
PersistentKeepalive = 25
```

隧道建好以后，在中转服务器上配 iptables 转发，目标地址填隧道内的 IP：

```bash
# 通过 WireGuard 隧道转发——目标地址使用隧道内的 IP
iptables -t nat -A PREROUTING -p tcp --dport 443 -j DNAT --to-destination 10.0.0.2:443
iptables -t nat -A POSTROUTING -o wg0 -j MASQUERADE
```

### WireGuard 隧道的优缺点

走 WireGuard 隧道，中转和落地之间的所有流量都会经过 WireGuard 加密。

WireGuard 实现在 Linux 内核里，性能极高。它也稳定可靠，有自动重连和保活机制。上面配置里的 `PersistentKeepalive = 25`，就是每 25 秒发一次保活包。

缺点是 WireGuard 用 UDP，某些网络可能会限制 UDP 流量。两端都要配 WireGuard，配置稍微复杂一点。封装还会多出约 60 字节的头部开销。

### IPIP 隧道

IPIP 是最简单的 IP 隧道协议，就是把一个 IP 包封装进另一个 IP 包里。它的开销极低（只增加 20 字节头部），但没有加密。

```bash
# 中转服务器
ip tunnel add ipiptun mode ipip remote 落地服务器IP local 中转服务器IP
ip addr add 10.0.0.1/24 dev ipiptun
ip link set ipiptun up

# 落地服务器
ip tunnel add ipiptun mode ipip remote 中转服务器IP local 落地服务器IP
ip addr add 10.0.0.2/24 dev ipiptun
ip link set ipiptun up
```

IPIP 隧道适合对性能要求极高的场景，前提是中转和落地之间的链路本身就是安全的（比如 IPLC 专线）。

## Cloudflare Tunnel

[Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/)（原 Argo Tunnel）换了个思路：不用自己准备一台有公网 IP 的中转服务器，中转这一段直接交给 Cloudflare 的全球网络。

### 工作原理

我们在落地服务器上运行 `cloudflared` 客户端，`cloudflared` 会主动向 Cloudflare 最近的节点建立加密连接。

用户通过 Cloudflare 的网络访问你配置的域名，Cloudflare 再把流量通过这条隧道转发到落地服务器。

### 优缺点

Cloudflare Tunnel 不需要公网 IP，落地服务器就算在 NAT 后面也能工作。TLS 是自动的，流量自动加密。

它用的是 Cloudflare 的全球网络，靠 Anycast 提供低延迟。而且有免费计划可以用。

缺点是流量要经过 Cloudflare，受它控制，有隐私上的考虑。

它主要支持 HTTP/HTTPS 这类流量，拿来做 TCP/UDP 通用代理有限制。官方文档写的是，非 HTTP 的服务需要用户那一端也装 cloudflared 才能连，UDP 不在支持的服务类型里。原生的 VLESS、Trojan 等协议也没法直接通过隧道。

它还依赖 Cloudflare 的可用性。如果 Cloudflare 在你所在地区的节点被干扰，隧道也会跟着受影响。

## 转发方案的选择

几种方案放在一起看：

| 方案 | 性能 | 加密 | 配置难度 | 适用场景 |
|------|------|------|----------|----------|
| iptables | 最高 | 无 | 中 | 性能优先，代理本身已加密 |
| nftables | 最高 | 无 | 中 | iptables 的现代替代 |
| socat | 低 | 无 | 低 | 临时测试 |
| gost | 中高 | 可选 | 中高 | 需要加密隧道 |
| WireGuard | 高 | 有 | 中 | 需要加密且性能要求高 |
| IPIP | 极高 | 无 | 低 | 专线环境，性能极致 |
| Cloudflare Tunnel | 中 | 有 | 低 | 无公网 IP 场景 |

大多数情况下，iptables 转发就够用了。代理协议本身（VLESS+TLS、Trojan 等）已经提供了加密，中转这一段不需要再额外加密。

需要加密中转段的话，选 gost 或 WireGuard。gost 更灵活，WireGuard 性能更高。临时测试用 socat，一条命令搞定。没有公网 IP 就用 Cloudflare Tunnel。

上更复杂的方案之前，建议先想清楚是不是真的需要额外的加密或隧道功能。

## iptables 转发完整示例

把前面的步骤合在一起，就是下面这个脚本，它把本机 443 端口的 TCP 和 UDP 流量都转发到落地服务器。用之前先把开头三个变量改成自己的：

```bash
#!/bin/bash

# 配置变量
LANDING_SERVER="1.2.3.4"   # 落地服务器 IP
LOCAL_PORT="443"            # 本机监听端口
REMOTE_PORT="443"           # 落地服务器端口

# 开启 IP 转发
echo 1 > /proc/sys/net/ipv4/ip_forward
echo "net.ipv4.ip_forward = 1" >> /etc/sysctl.conf
sysctl -p

# 清理旧规则（谨慎使用）
iptables -t nat -F
iptables -F FORWARD

# 配置 DNAT（目标地址转换）
iptables -t nat -A PREROUTING -p tcp --dport $LOCAL_PORT -j DNAT --to-destination $LANDING_SERVER:$REMOTE_PORT
iptables -t nat -A PREROUTING -p udp --dport $LOCAL_PORT -j DNAT --to-destination $LANDING_SERVER:$REMOTE_PORT

# 配置 SNAT（源地址转换）
iptables -t nat -A POSTROUTING -d $LANDING_SERVER -j MASQUERADE

# 允许转发
iptables -A FORWARD -p tcp -d $LANDING_SERVER --dport $REMOTE_PORT -j ACCEPT
iptables -A FORWARD -p udp -d $LANDING_SERVER --dport $REMOTE_PORT -j ACCEPT
iptables -A FORWARD -m state --state ESTABLISHED,RELATED -j ACCEPT

# 保存规则
if command -v netfilter-persistent &> /dev/null; then
    netfilter-persistent save
elif command -v iptables-save &> /dev/null; then
    iptables-save > /etc/iptables.rules
fi

echo "端口转发配置完成: 本机:$LOCAL_PORT → $LANDING_SERVER:$REMOTE_PORT"
```

注意脚本里的 `iptables -t nat -F` 和 `iptables -F FORWARD` 会清空旧规则。nat 表和 FORWARD 链里原有的规则会一起被清掉，别的程序加的也不例外（比如 Docker 的端口映射规则）。如果机器上还跑着别的服务，先把这两行删掉再运行。

## 常见问题

中转会增加多少延迟？理论上会多一跳的延迟。如果中转服务器和用户在同一个城市（比如都在上海），增加的延迟通常在 5ms 以内，几乎感觉不到。中转带来的线路质量提升，远远大于这点额外延迟。

中转服务器需要多大的带宽？至少要等于你期望的代理速度。比如你希望代理能跑 100Mbps，中转服务器的带宽至少也要 100Mbps。注意，大部分国内云服务器的带宽是按上行计费的。

中转服务器的流量会被审查吗？在审查系统看来，中转转发的流量就是普通的加密连接，因为代理协议本身已经加密了。但如果审查系统检查的是连接的目标 IP，也就是落地服务器的 IP，而这个 IP 已经被标记了，那中转也可能受到影响。

iptables 和 socat 性能差多少？高并发的时候差别很大。iptables 在内核态处理，单个数据包的处理延迟在微秒级。socat 要在用户态收一遍、再发一遍，多了系统调用、数据复制和上下文切换。每个包多出来的处理时间一般也只是微秒级（机器负载高的时候会变大），真正的代价在 CPU 上。`fork` 模式下每个连接一个进程，连接一多，CPU 和内存都涨得很快。普通用户日常使用，差别不明显。如果中转服务器要承载大量用户，建议用 iptables 或 nftables 这类内核态转发，开销最低。gost 这类用户态工具功能多，但同样的流量更吃 CPU，需要加密中转段的时候，再按前面说的选 gost 或 WireGuard。

一台中转服务器能转发多个端口吗？可以，为每个端口加上对应的 iptables 规则即可。不同端口还可以转发到不同的落地服务器，一台中转机就能对应多个出口。

中转服务器宕机了怎么办？中转服务器是单点故障，它一宕机，所有经过它的代理连接都会中断。解决办法是用多台中转服务器做负载均衡或故障切换，客户端这边怎么自动切换，见[故障检测与自动切换策略](/posts/failover-strategies/)。一些面板工具（如 iptables-manager）提供了中转管理和健康检查功能。

## 外部链接

- [gost 项目](https://github.com/ginuerzh/gost)：Go 语言隧道工具
- [WireGuard 官网](https://www.wireguard.com/)：轻量级 VPN
- [Cloudflare Tunnel 文档](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/)：Cloudflare 隧道
- [iptables 手册](https://linux.die.net/man/8/iptables)：iptables 完整参考
- [nftables Wiki](https://wiki.nftables.org/)：nftables 文档
