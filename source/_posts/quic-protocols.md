---
title: Hysteria2 与 TUIC：基于 QUIC 的两个代理协议
date: 2026-05-10
updated: 2026-11-29
categories:
  - 协议与原理
tags:
  - Hysteria2
  - TUIC
  - QUIC
  - UDP
  - 协议
excerpt: Hysteria2 和 TUIC 走 QUIC（UDP），丢包多的跨境线路上通常比 TCP 协议快，运营商一限 UDP 就不灵了。TUIC 维护状态不佳，新用户直接选 Hysteria2，和 VLESS + Reality 分占 UDP 443 和 TCP 443 搭着用。
index_img: /images/posts/quic-protocols.png
---

## 前言

Hysteria2 和 TUIC 是现在最常见的两个基于 QUIC 的代理协议，QUIC 就是 HTTP/3 底下那一层。

它们走 UDP，在丢包多、延迟高的跨境线路上一般能比 TCP 协议跑得快不少，前提是你的网络对 UDP 够友好。

## 为什么用 QUIC

Shadowsocks、VMess、VLESS、Trojan 这些主流协议都跑在 TCP 上，而 TCP 在高延迟、有丢包的跨境链路上有几个老毛病。

第一个是队头阻塞（Head-of-Line Blocking）。TCP 要保证数据按顺序到达，一个包丢了，同一条连接上后面的数据都得等它重传完。

第二个是拥塞控制太保守。TCP 检测到丢包就大幅降速，跨境线路延迟又高，所以实际跑出来的速度远低于链路的理论带宽。

第三个是握手。TCP 三次握手，再加上 TLS 握手，在跨太平洋的线路上光这一步就是几百毫秒。

[QUIC](https://datatracker.ietf.org/doc/html/rfc9000) 基于 UDP，一条连接里的多个流互相独立，丢一个包只影响它自己那条流；建立连接只要 1-RTT，复用时可以 0-RTT；TLS 1.3 是内置的；拥塞控制在用户空间实现，可以随意定制。

QUIC 本来就是 HTTP/3 的基础，截至 2026 年，全球超过 30% 的 Web 流量都走 QUIC，所以基于 QUIC 的代理流量在网络里并不稀奇。

![QUIC 与 TCP 对比](/images/inline/quic-vs-tcp.png)
*图片来源：[Catchpoint](https://www.catchpoint.com/)*

## Hysteria2

[Hysteria2](https://hysteria.network/) 的目标很直接：网络条件再差，也要把带宽尽量跑满。它把“快”放在第一位。

### Brutal 拥塞控制

Brutal 是 Hysteria2 最有特色、也最有争议的设计。

普通的拥塞控制看到丢包就降速，但在跨境代理的场景里，丢包很多时候并不是真的拥塞了，只是线路本身质量就这样，这时候一降速就很吃亏。

Brutal 的做法是让用户自己填一个目标带宽，然后不管有没有丢包，都尽量按这个速率发。在丢包率 5%-10% 的跨境链路上，Brutal 的实际吞吐量可以达到传统 TCP 的 3-5 倍。

代价也很明显：对同一网络里的其他用户不太友好，流量特征和正常流量不一样，带宽还得估得准。不想用 Brutal 的话，Hysteria2 也支持 BBR。

### 协议特点

Hysteria2 的流量在网络层面看起来像一个标准的 HTTP/3 连接。认证就是一个简单的密码，还内置了 ACME，可以自己申请和续期 TLS 证书。

它支持端口跳跃（Port Hopping），在多个 UDP 端口之间轮换连接，封锁起来更麻烦。代理模式和 VPN 模式也都支持。

### 部署示例

服务端配置大概长这样，证书路径、密码和伪装用的网址换成自己的即可：

```yaml
listen: :443

tls:
  cert: /path/to/cert.pem
  key: /path/to/key.pem

auth:
  type: password
  password: your-password

masquerade:
  type: proxy
  proxy:
    url: https://example.com
    rewriteHost: true
```

## TUIC

TUIC 走的是“规规矩矩的 QUIC 代理”这条路。它不用激进的拥塞控制，主要靠 QUIC 本身的多路复用和低延迟握手来提升代理性能。

每个代理请求单独用一条 QUIC Stream，没有队头阻塞。认证用 UUID 加密码，和 VLESS、VMess 那一套保持一致。支持 0-RTT。拥塞控制用标准的 BBR 或 Cubic，流量行为更接近正常的网络流量。

### 和 Hysteria2 的区别

| 维度 | Hysteria2 | TUIC |
|------|-----------|------|
| 拥塞控制 | Brutal（激进）/ BBR | BBR / Cubic（标准） |
| 认证方式 | 密码 | UUID + Password |
| 端口跳跃 | 支持 | 不支持 |
| 客户端支持 | 广泛 | [sing-box](https://github.com/SagerNet/sing-box) 为主 |
| 开发活跃度 | 活跃 | 较低 |
| 适用场景 | 高带宽需求 | 通用代理 |

### TUIC 的现状

截至 2026 年中，TUIC 项目的维护状态不太理想。如果你是新用户，要在 QUIC 协议里选一个，直接选 Hysteria2 就行。

## QUIC 协议在国内的情况

### UDP 封锁与 QoS

各家运营商对 UDP 的态度差别不小。一般来说中国移动对 UDP 限制得最严，电信和联通相对好一些。手机流量（4G/5G）通常又比家里的宽带限得更狠。

### 检测风险

GFW 对 QUIC 流量的分析能力也在持续增强。Brutal 模式的流量特征、同一个 IP 上集中的大量 QUIC 连接、连接时长和流量模式，都可能成为检测信号。

整体的检测风险算中等，而且在往上走。

## 该不该用

适合用的情况：运营商对 UDP 限制不严；需要大带宽，比如看 4K/8K、下大文件；TCP 节点一到晚高峰就堵；或者单纯拿来当备用协议。

不适合的情况：运营商封锁 UDP 或者限速很严；主要用手机流量上网；隐蔽性是第一需求；打游戏（对延迟波动很敏感）。

对大多数人来说，比较务实的做法是多协议搭配。主力用 VLESS + Reality（TCP，最可靠，抗检测能力也最强），备用放一个 Hysteria2（UDP 友好的网络下拿来跑大带宽），客户端用 sing-box 或 mihomo 的自动切换功能。

不要把所有节点都放在同一种协议上。TCP 和 UDP 是不同的传输层，运营商的封锁策略一般也是分开的，协议分散一点，至少不会一起挂掉。

## 常见问题

Hysteria2 和 VLESS + Reality 只能选一个吗？不用，两个完全可以装在同一台服务器上。VLESS + Reality 监听 TCP 443，Hysteria2 监听 UDP 443，互不干扰。

怎么知道自己的网络支不支持 UDP/QUIC？最直接的办法就是连一个 Hysteria2 节点正常用一用。也可以看看 YouTube 是不是通过 h3 协议在加载。

TUIC 还值得用吗？新用户直接选 Hysteria2。已经在用 TUIC 而且挺稳定的，也没必要急着迁移。

端口跳跃是什么意思？就是 Hysteria2 客户端在一段预设的端口范围里轮换连接端口，封锁方要封就得封一整段，成本高了很多。TUIC 不支持端口跳跃。

Brutal 模式的带宽填多少？填你实际链路带宽的 80%-90% 即可，别填一个脱离实际的大数。不确定的话，建议先用 BBR 模式测一下大概能跑多少，再回来填。
