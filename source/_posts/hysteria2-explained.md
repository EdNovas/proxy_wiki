---
title: Hysteria 2 协议详解：基于 QUIC 的暴力美学
date: 2026-05-25
updated: 2026-11-29
categories:
  - 协议与原理
tags:
  - Hysteria
  - QUIC
  - UDP
  - 协议
  - 抗丢包
index_img: /images/posts/hysteria2-explained.jpg
excerpt: Hysteria 2 跑在修改版 QUIC 上，Brutal 拥塞控制遇到丢包反而加速，目标 100 Mbps、丢包 10% 时按约 111 Mbps 发。带宽参数填实际值的 80-90%，填高了反而更慢；丢包率超过 5% 的线路上，它对 VLESS+Reality 的速度优势才明显。
mermaid: true
---

## 前言

Hysteria 2 是一个跑在修改版 QUIC 上的代理工具，卖点就一个：快。

它用自己的 Brutal 拥塞控制算法，在丢包率高达 10-20% 的烂网络里，也能维持接近带宽上限的速度。如果你的线路一到晚上就丢包，TCP 协议怎么调都跑不满，那么可以看看它凭什么能跑满，以及该怎么配。

## Hysteria 的设计动机

VLESS、Trojan 这些传统代理协议都跑在 TCP 上。TCP 的可靠传输有个特点：网络一丢包，它就主动降速。

这是 TCP 拥塞控制算法（比如 CUBIC、BBR）的核心行为。TCP 把丢包当成网络堵了，所以降低发送速率，把带宽“让”出来。

BBR 稍微特殊一点，它主要按带宽和延迟来估算，丢包不是它最主要的信号，但丢包率一高，它一样会降速。

在正常的互联网环境下，这套机制很好用。但放到代理场景里，问题就来了。

一是国际出口的丢包不一定是拥塞。跨境链路丢包，可能是 QoS 策略、线路质量波动这些原因造成的，降速也改善不了什么。

二是 GFW 的主动干扰。GFW 可能通过注入 RST 包或者选择性丢包来干扰代理连接，TCP 会误以为是拥塞，然后降速。

三是高峰期抢带宽。国际出口带宽紧张的时候，拥塞控制“温和”的 TCP 连接，会被“激进”的连接挤到一边。

[Hysteria](https://hysteria.network/) 项目的办法很直接：不用 TCP，改用 UDP（QUIC）；不用标准拥塞控制，换成自己写的激进算法。

## QUIC 协议基础

QUIC（Quick UDP Internet Connections）最早是 Google 开发的，后来被 IETF 标准化，成了 HTTP/3 底下的传输协议。Hysteria 2 就是在 QUIC 上改出来的。

### 标准 QUIC 的关键特性

```mermaid
graph TB
    subgraph QUIC协议栈
        A[HTTP/3 应用层] --> B[QUIC 传输层]
        B --> C[TLS 1.3 加密层]
        C --> D[UDP 网络层]
    end
    
    subgraph TCP协议栈
        E[HTTP/2 应用层] --> F[TLS 1.3]
        F --> G[TCP 传输层]
        G --> H[IP 网络层]
    end
    
    style B fill:#5b8def,color:#fff
    style D fill:#f5a623,color:#fff
    style G fill:#888,color:#fff
```

和 TCP 比，QUIC 的传输层在用户态实现，TCP 是在内核里实现的。

握手延迟上，TCP 握手加 TLS 握手要 2-3 RTT，QUIC 只要 0-1 RTT。

TCP 有队头阻塞，一条连接里的所有流会互相阻塞；QUIC 的多个流各传各的，没有这个问题。

TCP 不支持连接迁移，IP 一变就得重连；QUIC 靠 Connection ID，可以迁移。

加密在 TCP 上是可选的，QUIC 强制 TLS 1.3。TCP 做 NAT 穿透比较困难，QUIC 走 UDP，相对容易一些。

### Hysteria 对 QUIC 的修改

Hysteria 2 用的 QUIC 是动过刀的（项目用的是自己维护的 quic-go 分支）。QUIC 的加密和多路复用它都留着，换掉的是拥塞控制算法，这也是 Hysteria 的核心创新。

标准的 QUIC 实现，比如 Google 的 quiche、Cloudflare 的 quiche（两家的实现碰巧都叫这个名字），用的都是和 TCP 类似的拥塞控制（Cubic、BBR 等），遇到丢包一样会降速。Hysteria 2 把这部分换成了自己的 Brutal 算法。

## Brutal 拥塞控制的原理

Brutal 的思路一句话就能说完：你告诉它你有多少带宽，它就用多少带宽，丢不丢包都不管。

### 工作方式

传统的拥塞控制算法（比如 BBR）会不停地试探，动态调整发送速率：

```
BBR: 慢启动 → 探测带宽 → 如果丢包 → 降低发送速率 → 重新探测
```

Brutal 完全是另一套做法：

```
Brutal: 用户指定目标带宽 → 按目标带宽发送 → 如果丢包 → 增加发送速率（补偿丢包）
```

没看错哦，网络丢包的时候，Brutal 反而会加速。

逻辑是这样的：假设目标带宽是 100 Mbps，当前丢包率是 10%，那么 Brutal 就按大约 111 Mbps 的速率发。扣掉丢掉的那部分，真正到达对端的有效数据还是 100 Mbps。

```mermaid
flowchart LR
    subgraph 传统TCP/QUIC
        A1[目标: 100Mbps] --> B1{丢包 10%}
        B1 --> C1[降速到 50-70Mbps]
        C1 --> D1[实际接收: 45-63Mbps]
    end
    
    subgraph Hysteria Brutal
        A2[目标: 100Mbps] --> B2{丢包 10%}
        B2 --> C2[加速到 ~111Mbps]
        C2 --> D2[实际接收: ~100Mbps]
    end
    
    style C1 fill:#e74c3c,color:#fff
    style D1 fill:#e74c3c,color:#fff
    style C2 fill:#4a9,color:#fff
    style D2 fill:#4a9,color:#fff
```

### 在跨境线路上管用的原因

跨境代理的场景里，丢包的原因通常不是传统意义上的“网络拥塞”。国际出口的带宽是运营商分好的固定容量，丢包可能来自 QoS 策略（运营商对特定类型的流量限速）、线路质量波动（海底光缆的信号衰减、设备故障之类），或者 GFW 的选择性丢包、注入干扰。

碰到这些情况，TCP 那套“降速让步”完全是在浪费能用的带宽。Brutal 的激进策略反倒能把剩下的带宽用足。

### 对网络不太友好

Brutal 这么激进，代价就是对网络不够“友好”。在带宽有限的共享网络里，Hysteria 可能会挤占其他用户的带宽。

这是一个设计上的取舍。对使用者来说，高丢包环境下速度更快；对网络来说，如果带宽确实不够，它可能让拥塞更严重；对其他用户来说，共享带宽的时候，它可能“欺负”那些用标准拥塞控制的连接。

所以 Hysteria 官方建议把带宽设成你线路的实际带宽，别设得太高。设太高会产生大量无效的重传包，反而浪费带宽，还增加延迟。

## Hysteria 2 vs Hysteria 1

Hysteria 从 1.x 到 2.x 是一次大升级，主要区别如下：

| 特性 | Hysteria 1 | Hysteria 2 |
|------|-----------|-----------|
| 协议伪装 | 自定义 QUIC 头部 | 标准 HTTP/3 握手 |
| 认证方式 | 自定义 | 标准 HTTP/3 + 密码 |
| TLS 证书 | 自签名常见（也支持 ACME） | 支持 ACME 自动获取 |
| 抗检测 | 中等（自定义头部可识别） | 较强（标准 HTTP/3 流量） |
| 性能 | 高 | 更高（优化了协议开销） |
| 客户端支持 | 较广 | 主流客户端都已支持（见下文） |

Hysteria 2 最大的改进在协议层面。它的握手过程和标准 HTTP/3 完全一致，从外面看就是一个普通的 HTTP/3 连接，所以 GFW 很难靠协议特征认出 Hysteria 2 的流量。

## 完整部署配置

### 服务端配置

Hysteria 2 的配置文件是 YAML 格式，服务端大概长这样（域名、邮箱、密码换成自己的即可）：

```yaml
# hysteria2 server config
listen: :443

# TLS 证书（推荐使用 ACME 自动获取）
acme:
  domains:
    - your-domain.com
  email: your-email@example.com

# 或者手动指定证书
# tls:
#   cert: /path/to/cert.pem
#   key: /path/to/key.pem

# 认证
auth:
  type: password
  password: your-strong-password

# 伪装站点（当非 Hysteria 客户端访问时显示的网站）
masquerade:
  type: proxy
  proxy:
    url: https://www.bing.com
    rewriteHost: true
```

`listen: :443` 就是监听 443 端口，和标准 HTTPS 一样。

`acme` 会自动从 Let's Encrypt 申请 TLS 证书，前提是域名已经指向服务器 IP。不想用 ACME 的话，按注释里那段手动指定证书也行。

`masquerade` 是伪装网站。有人直接用浏览器访问你的服务器，看到的是反代过来的 Bing 搜索页面，不会是报错或者一片空白。

### 客户端配置

用 Hysteria 2 原生客户端的话，配置是这样的：

```yaml
server: your-domain.com:443
auth: your-strong-password

bandwidth:
  up: 50 mbps
  down: 100 mbps

socks5:
  listen: 127.0.0.1:1080

http:
  listen: 127.0.0.1:8080
```

这里要认真填的是 `bandwidth` 下面的 `up` 和 `down`，它们直接决定 Brutal 算法怎么发包，填你线路的实际带宽即可。填高了会浪费流量（大量重传），填低了带宽又跑不满。

Clash.Meta（mihomo）里这样写：

```yaml
proxies:
  - name: "hysteria2-node"
    type: hysteria2
    server: your-domain.com
    port: 443
    password: your-strong-password
    up: "50 Mbps"
    down: "100 Mbps"
    # sni: your-domain.com  # 通常不需要，自动从 server 推断
```

sing-box 的写法：

```json
{
  "type": "hysteria2",
  "tag": "hy2-node",
  "server": "your-domain.com",
  "server_port": 443,
  "password": "your-strong-password",
  "up_mbps": 50,
  "down_mbps": 100,
  "tls": {
    "enabled": true,
    "server_name": "your-domain.com"
  }
}
```

## 与其他协议的对比

Hysteria 2 和几个常见协议放在一起比，大致是这样：

| 维度 | VLESS+Reality | Trojan | Hysteria 2 | TUIC |
|------|--------------|--------|-----------|------|
| 底层协议 | TCP | TCP | UDP (QUIC) | UDP (QUIC) |
| 拥塞控制 | 系统默认(BBR等) | 系统默认 | Brutal(自定义) | 标准 QUIC |
| 高丢包环境性能 | 较差 | 较差 | 极好 | 好 |
| 抗 GFW 检测 | 极强(Reality伪装) | 较强 | 较强(HTTP/3伪装) | 中等 |
| 流量伪装 | 伪装为 HTTPS | 伪装为 HTTPS | 伪装为 HTTP/3 | 伪装为 QUIC |
| 需要域名 | 不需要 | 需要 | 需要（推荐） | 需要 |
| 多路复用 | 可选(XHTTP 下用 XMUX) | 可选 | 原生支持 | 原生支持 |
| UDP 转发 | 通过 TCP 隧道 | 通过 TCP 隧道 | 原生 UDP | 原生 UDP |
| 适合场景 | 抗检测优先 | 兼容性优先 | 速度优先 | 平衡 |

更多协议的横向对比见[主流代理协议横向对比](/posts/protocol-comparison/)。

### Hysteria 2 vs TUIC

TUIC 也是基于 QUIC 的代理协议，但它用的是标准的 QUIC 拥塞控制。网络正常的时候，两者性能差不多；到了高丢包环境，Hysteria 2 的 Brutal 算法就会有明显优势。两者更细的区别之前写过，见 [Hysteria2 与 TUIC](/posts/quic-protocols/)。

### Hysteria 2 vs VLESS+Reality

这两个协议的设计目标不一样。VLESS+Reality 的首要目标是不被发现（流量伪装做到极致），Hysteria 2 的首要目标是传得更快（速度做到极致）。

如果你的 VPS 线路质量好、丢包率低，VLESS+Reality 的速度和 Hysteria 2 差距不大，抗检测能力还更强。如果线路丢包率高（5% 以上），Hysteria 2 的速度优势就会非常明显。Reality 那边的原理可以看 [VLESS + Reality 深度解析](/posts/vless-reality-deep-dive/)。

## UDP 转发的天然优势

Hysteria 2 本身就跑在 UDP 上，转发 UDP 流量有天然的优势。

传统的 TCP 代理处理 UDP 流量（比如游戏、语音通话、视频会议）时，得把 UDP 包封装进 TCP 隧道里传，这样就带上了 TCP 的队头阻塞和额外的延迟。

Hysteria 2 直接在 QUIC（UDP）这一层传 UDP 包，这些问题就没有了：

```mermaid
flowchart TB
    subgraph TCP代理处理UDP
        A1[UDP 数据包] --> B1[封装进 TCP 隧道]
        B1 --> C1[TCP 传输: 有队头阻塞]
        C1 --> D1[解封装为 UDP]
        D1 --> E1[延迟增加 ↑]
    end
    
    subgraph Hysteria2处理UDP
        A2[UDP 数据包] --> B2[直接在 QUIC 中传输]
        B2 --> C2[QUIC 传输: 无队头阻塞]
        C2 --> D2[直接传递 UDP]
        D2 --> E2[延迟更低 ✓]
    end
    
    style E1 fill:#e74c3c,color:#fff
    style E2 fill:#4a9,color:#fff
```

所以游戏、VoIP 语音通话、视频会议这类 UDP 流量，走 Hysteria 2 不用再套一层 TCP。官方的协议规范写的是，UDP 包走 QUIC 的不可靠数据报（丢了不重传，也不会堵住后面的包）。

但是游戏打起来稳不稳，还得看 UDP 本身畅不畅通。运营商对 UDP 做 QoS，或者线路本身质量差，都会带来丢包和延迟波动（手机流量上通常更明显）。对延迟敏感的游戏，建议实际玩几局试试，不行就换走 TCP 的协议，或者让游戏直连。游戏这边的细节见[代理能打游戏吗](/posts/gaming-and-proxy/)。

## 客户端支持情况

[Hysteria 2 官方客户端](https://hysteria.network/)、[Clash.Meta / mihomo](https://github.com/MetaCubeX/mihomo)、[sing-box](https://github.com/SagerNet/sing-box) 都是全平台、完整支持。

iOS 上的 [Shadowrocket](https://apps.apple.com/app/shadowrocket/id932747118) 完整支持，Android 上的 [NekoBox](https://github.com/MatsuriDayo/NekoBoxForAndroid) 也完整支持。

[v2rayN](https://github.com/2dust/v2rayN) 现在 Windows、Linux、macOS 都有，不再只有 Windows 版。它的 Xray 和 sing-box 两个核心都能跑 Hysteria 2。

Surge（iOS/macOS）也能用，[官方手册](https://manual.nssurge.com/policies/hysteria2.html)写的是 iOS 5.8.0+、Mac 5.4.0+ 支持 Hysteria 2。

## 部署注意事项

### 带宽设置是关键

Brutal 算法的效果，完全取决于带宽参数填得准不准。

设得太高，会发出大量超出实际带宽的包，绝大部分都被丢掉，速度反而下降，流量也白白浪费。设得太低，可用带宽又用不满。

建议设成实际带宽的 80-90%。比如 100M 带宽的线路，填 80-90 Mbps 即可。

### 需要真实域名和证书

Hysteria 2 需要有效的 TLS 证书。最简单的办法是用 ACME 自动申请 Let's Encrypt 证书，这需要一个解析到服务器 IP 的域名。

### UDP 端口放行

Hysteria 2 走的是 UDP，服务器的防火墙和 VPS 商家那边都要放行 UDP 443 端口。

注意有些 VPS 商家默认就阻止 UDP 流量，这个要单独确认，光放行服务器自己的防火墙是不够的。

### 运营商可能限制 UDP

部分运营商会对 UDP 流量限速或者做 QoS。如果 Hysteria 2 速度不正常，可能就是运营商在限制 UDP。这种情况可以考虑换成基于 TCP 的方案，比如 VLESS+Reality。

## 常见问题

Hysteria 2 容易被 GFW 检测吗？它的握手过程和标准 HTTP/3 一致，单从协议层面不容易被认出来。但 GFW 可能用别的办法：一是端口，大量 UDP 流量集中在 443 端口，可能引起注意；二是流量特征，Brutal 激进的发包行为，在流量统计上可能和正常的 HTTP/3 不一样；三是主动探测，直接访问服务器的 443 端口，伪装站点配置不当的话就可能暴露。

Hysteria 2 和 Hysteria 1 能共存吗？不建议。Hysteria 2 是一个完全独立的协议，和 1.x 不兼容，直接用 Hysteria 2 就行。

为什么我的 Hysteria 2 速度反而不如 VLESS？最可能是带宽参数设得不合理（过高或过低），或者运营商在限制 UDP 流量。检查一下带宽设置和实际线路对不对得上，也看看运营商是不是限了 UDP 吧。

能同时部署 Hysteria 2 和 VLESS+Reality 吗？可以，这样搭配挺好的。VLESS+Reality 当日常方案（抗检测强），Hysteria 2 当速度方案（下大文件、看视频这些），两者的端口别冲突就行（一个走 TCP、一个走 UDP，所以都用 443 也可以）。

## 参考链接

- [Hysteria 2 官方网站](https://hysteria.network/)：官方文档和下载
- [Hysteria 2 GitHub](https://github.com/apernet/hysteria)：源代码
- [QUIC 协议 RFC 9000](https://www.rfc-editor.org/rfc/rfc9000)：QUIC 协议标准
- [Brutal 拥塞控制说明](https://hysteria.network/docs/advanced/Full-Server-Config/)：Brutal 算法的官方说明
