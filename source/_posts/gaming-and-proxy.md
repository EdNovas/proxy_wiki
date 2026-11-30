---
title: "代理能打游戏吗：UDP、NAT 类型与游戏加速器的本质区别"
date: 2026-09-24
updated: 2026-11-29
categories:
  - 网络知识
tags:
  - UDP
  - NAT
  - 延迟
  - TUN
  - Hysteria2
  - 游戏
excerpt: "VMess、VLESS、Trojan 用 TCP 承载 UDP（UoT），丢包时会队头阻塞，游戏里就是对手先定住再瞬移；主机显示 NAT 严格，要看整条代理链路是不是锥形。FPS、MOBA 这类竞技游戏，专门的游戏加速器比通用代理合适。"
index_img: /images/posts/gaming-and-proxy.svg
---

## 前言

“开了代理能不能打外服”“节点测速 50ms，进游戏却 150ms”“主机联机总显示 NAT 严格”，这几个问题背后其实是同一件事：游戏流量和网页、视频流量的性质完全不同。

游戏以 UDP 小包为主，要的是低延迟、低抖动、低丢包。而通用代理和机场节点，主要是围绕 TCP 大流量设计的。

所以代理能打游戏，但是有条件。

## 用代理打游戏的前提

用代理打游戏行不行，要看下面这几条是不是同时满足。

游戏流量得真的进了代理（电脑上要开 TUN 模式才行）。没进的话，典型的表现是开不开代理延迟都一样，或者外服根本连不上。

节点要支持 UDP，协议也要对 UDP 友好。不满足的话，一般是能登录、能进大厅，一开局就断线，或者一直卡在匹配。

节点要靠近游戏服务器，不然常见的情况是延迟比直连还高。

线路晚高峰不能拥堵，也不能对 UDP 限速。否则白天正常，一到晚上就频繁“瞬移”、回弹。

需要 P2P 联机的话，整条链路的 NAT 行为还得足够开放。不然能匹配，但是和部分玩家组不了队，主机上显示 NAT 严格。

回合制、卡牌、MMO 这类对延迟容忍度比较高的游戏，一个离游戏服务器近、支持 UDP 的节点通常就够用了。

FPS、格斗、MOBA 这些竞技游戏，通用代理很难稳定达到理想状态，用专门的游戏加速器更合适。

## 游戏流量的特点

### 以 UDP 为主，小包高频

实时对战的时候，客户端和服务器要不停地同步位置、朝向、技能、命中判定这些状态。

服务器按固定频率（tick rate）推进游戏世界、下发快照，从每秒几十次到一百多次都有。每个包通常只有几十到几百字节，总带宽一般也就几十到几百 Kbps。

这类数据几乎都走 UDP，因为过期的数据没有重传的价值。100 毫秒前的位置丢了就丢了，下一个包马上会带来更新的状态。要是像 TCP 那样非得等重传，后面的新数据都得排队，画面反而卡住。

游戏引擎一般在 UDP 上面自己实现需要的那部分可靠性（比如只对关键事件确认重发），其余数据允许丢失。

登录、商店、聊天、下载补丁这些则多走 TCP（HTTPS），而且往往和对局流量连的不是同一批服务器。这一点在分流的时候很重要。

### 敏感的是延迟、抖动和丢包

网页、视频和下载主要走 TCP（以及 QUIC），是大块数据，可以缓冲，最在乎的是带宽（吞吐量）。丢了包就重传、降速，几乎感觉不到。延迟多 100ms，也就首屏慢一点嘛。

实时对战游戏主要走 UDP，是连续的小包，没法缓冲，最在乎的是延迟、抖动和丢包。丢包的后果是角色瞬移、技能不出、判定异常。延迟多 100ms，就会明显“慢半拍”，竞技游戏的体验会大幅下降。

所以测速能跑满的节点，未必适合打游戏。看视频、下载要的是管道粗，打游戏要的是管道短、平稳、不漏。

一条晚高峰抖动 ±50ms、丢包 3% 的大带宽线路，看视频靠缓冲大多还能凑合（服务端用 BBR 这类不以丢包为主要信号的拥塞控制时，影响更小），打 FPS 却几乎没法用。

延迟和带宽的区别之前写过，这里不再重复，见[速度慢的常见原因与优化思路](/posts/speed-optimization/)。

## 代理协议承载 UDP 的方式

### 原生 UDP 转发：Shadowsocks

Shadowsocks 的 UDP Relay 把每个 UDP 包单独加密，仍然以 UDP 包的形式发给服务端。服务端解密后替你发往目标，相当于在远端做了一次 NAT。

每个包独立传输，丢一个就是丢一个，不影响后面的数据，行为和直连 UDP 基本一致。代价是这些包没有任何伪装，更容易受运营商 UDP 策略的影响。

mihomo 的 SS 节点另外还有一个 `udp-over-tcp` 选项（默认关闭），可以在 UDP 不通的网络里把 UDP 塞进 TCP 传输。

但它是 SagerNet 自定义的 UoT 协议。sing-box 文档写明它不属于 Shadowsocks 标准，兼容表里只列了 sing-box、Clash.Meta（mihomo）和 Shadowrocket。

注意这个选项服务端也必须实现才行（比如 sing-box 服务端）。Xray、shadowsocks-rust 这些常见的 SS 服务端都不支持，对这类节点贸然打开，反而会让 UDP 完全不通。就算开成功了，也同样会遇到下面要讲的队头阻塞。

### UDP over TCP：VMess / VLESS / Trojan

这三种协议通常跑在 TCP（加 TLS）上，UDP 只能被切成带长度前缀的帧，塞进 TCP 连接里，也就是 UDP over TCP（UoT）。

就算 VMess / VLESS 换用 mKCP、HTTP/3 这些传输层，UDP 也还是装在可靠、有序的流里传，说到底还是 UoT 式的封装。Trojan 的 UDP ASSOCIATE 命令、Xray 的 XUDP 都属于这一类。

XUDP 是 Xray 对 Mux.Cool 的扩展，在帧元数据里附带 UDP 的地址和端口，让 VLESS / VMess 的 UDP 能实现 FullCone（完全锥形）行为。按 Xray 项目的说明，客户端和服务端都是 Xray-core v1.3.0 及以上时默认启用。

客户端这边，mihomo 和 sing-box 的 VLESS 默认就用 XUDP；mihomo 的 VMess 需要写 `packet-encoding: xudp` 显式开启。v2ray 5+ 和 sing-box 还支持另一种按包携带地址的编码 packetaddr，两端必须一致。

要分清的是，XUDP 管的是 NAT 行为，对时延没有帮助。只要底层是可靠有序的流，就躲不开队头阻塞。

### 基于 QUIC 的 UDP：Hysteria2 / TUIC

Hysteria2 的协议规范要求 UDP 包通过 QUIC 的不可靠数据报（unreliable datagram）发送：丢了不重传，也不阻塞后面的数据报，语义和原生 UDP 一致，外面仍然是一层加密的 QUIC 连接。

TUIC 的 `udp_relay_mode` 默认是 `native`，也可以切到 `quic`（用 QUIC 流做无损转发，开销更大，对游戏反而不利）。

两者的原理见 [Hysteria2 与 TUIC](/posts/quic-protocols/) 和 [Hysteria 2 协议详解](/posts/hysteria2-explained/)。这里补充一点：Brutal 拥塞控制解决的是吞吐量，而游戏几乎不需要带宽。所以 Hysteria2 对游戏有用的地方，是数据报语义和没有队头阻塞，和 Brutal 那套“暴力加速”关系不大。

WireGuard 则是三层隧道，直接封装 IP 包再用 UDP 传输，没有 UoT 的问题。但它特征明显、不做伪装，跨境的稳定性很难保证。

### 队头阻塞：UoT 让游戏“瞬移”的原因

TCP 保证按顺序交付。假设装着游戏数据的第 10 个 TCP 段丢了，第 11 个段虽然已经到了，也必须等第 10 个段重传成功，才能交给上层。

重传至少要多等一个 RTT。游戏是稀疏的小包流，丢包以后往往没有足够的后续段，凑不齐快速重传需要的 3 个重复 ACK。

现代 Linux 等系统的 TCP 会用 RACK 和尾部丢包探测（TLP，大约 2 个 RTT 后发出探测包）来补救。探测也失败了，才要等超时重传，Linux 默认的最小重传超时是 200ms。

这段时间里游戏收不到任何新数据。等重传完成，积压的包一下子全涌出来。

体现在画面上，就是对手先“定住”再“瞬移”，自己的操作被回滚。换成原生 UDP 或 QUIC 数据报，丢掉的那个包会被游戏的插值和预测掩盖过去。

丢包率越高，差距越大；几乎不丢包的线路上，UoT 也还能接受吧。

### 各协议对比

| 协议 | UDP 承载方式 | 队头阻塞 | NAT 行为（取决于实现） | 游戏适配度 |
|---|---|---|---|---|
| Shadowsocks | 原生 UDP，逐包加密 | 无 | Xray v1.2.0 发布说明称其实现为 FullCone，其他实现不一 | 高（UDP 不被限速时） |
| VMess / VLESS | UoT（Xray 用 XUDP；v2ray / sing-box 另有 packetaddr 编码） | 有 | 两端支持 XUDP 或 packetaddr 时可为 FullCone | 中，取决于丢包 |
| Trojan | UoT（UDP ASSOCIATE） | 有 | 可为 FullCone | 中，取决于丢包 |
| Hysteria2 | QUIC 不可靠数据报 | 无 | 规范建议每个会话使用独立出站端口，服务端照做时可为锥形 | 高（UDP 不被限速时） |
| TUIC（native） | QUIC 数据报 | 无 | 取决于服务端 | 高，但维护状态一般 |
| WireGuard | 三层隧道（UDP） | 无 | 取决于服务端 NAT 配置 | 高，但抗封锁弱 |

注意，对 UDP 友好的协议，只有在 UDP 本身畅通的时候才有优势。如果运营商晚高峰对跨境 UDP 限速或者大量丢包，Hysteria2 可能反而不如走 TCP 的 VLESS。

所以建议同一个地区备好 UDP 系和 TCP 系两种节点，实测对比一下。协议的整体取舍见[主流代理协议横向对比](/posts/protocol-comparison/)。

## NAT 类型：主机联机成败的关键

### 经典四种类型与 RFC 4787

NAT 类型决定了外面的人能不能主动连进来。RFC 3489 把 NAT 分成四种，国内玩家常叫它们 NAT1 到 NAT4；后来的 RFC 4787 改用“映射行为”加“过滤行为”两个维度来描述。

映射行为，指的是同一个内网源端口访问不同目标时，会不会复用同一个公网端口。“与端点无关”（Endpoint-Independent）就是复用，对方看到的地址是稳定的，可以打洞。

过滤行为，指的是接不接受从没联系过的外部地址发来的包。

NAT1 是完全锥形（Full Cone），映射和过滤都与端点无关，对 P2P 联机最开放。

NAT2 是受限锥形（Restricted Cone），映射与端点无关，过滤与地址相关，大多数情况下联机正常。

NAT3 是端口受限锥形（Port Restricted Cone），映射与端点无关，过滤与地址和端口相关，和对称型的玩家常常连不上。

NAT4 是对称型（Symmetric），映射与地址和端口相关，过滤通常也与地址和端口相关，打洞困难，常常需要中继。

不少主机游戏的联机对战用的是 P2P：玩家之间直接交换数据，服务器只负责匹配。双方 NAT 都严格的时候打洞失败，就会“匹配到了却连不上”“进不了好友房间”。

### 主机上的 NAT 类型

三家主机厂商各用一套标签，判定逻辑都没有公开，下表只是大致的对应关系：

| 大致对应的 NAT 行为 | Xbox | PlayStation | Nintendo Switch |
|---|---|---|---|
| 公网 IP / 完全锥形 / UPnP 生效 | 开放（Open） | Type 1 或 Type 2 | A |
| 受限锥形、端口受限锥形 | 中等（Moderate） | Type 2 | B |
| 对称型 | 严格（Strict） | Type 3 | C 或 D |
| UDP 基本不通 | 不可用 | 测试失败 | F |

PlayStation 的 Type 1 指主机直接拿到了公网地址，Type 2 指在路由器后面但仍然可以被连入，Type 3 受到严格限制。官方的远程游玩排障页提到，Type 3 可能导致无法使用 Remote Play。

任天堂官方说明里，Switch 的 NAT 类型分 A、B、C、D、F（没有 E）。A 最利于联机，D 一般只能和 A 连接，F 基本没法和其他玩家连接。

Windows 上部分 Xbox 网络多人游戏（官方举的例子是 Forza Horizon 3、4）会用到 Teredo，也就是把 IPv6 封装进 UDP 的隧道。拿不到 Teredo 地址时，Windows 上的 Xbox 网络设置会把 NAT 类型显示成“Teredo 无法取得资格”。

Xbox 支持文档还指出，部分 VPN 客户端在连接期间会禁用 Teredo。装了虚拟网卡的 VPN 客户端，甚至可能在网卡移除之前一直禁用它。

### 代理对 NAT 类型的影响

这一点很多人会忽略：游戏流量走代理以后，对方看到的 NAT 行为来自整条代理链路。

所以，家里在运营商大内网（CGNAT）里、本地常测出端口受限（NAT3）甚至对称型（NAT4）的用户，走一条完全锥形的代理链路，反而可能拿到更开放的 NAT 类型。

反过来，家里有公网 IP、路由器开了 UPnP 或 Full Cone NAT、本来是 NAT1 的用户，走一条对称型的链路，NAT 类型反而变差。

另外，有公网 IP 也可能只是 NAT3。家用路由器常见的 Linux 地址伪装（MASQUERADE），通常表现为端点无关的映射，加上与地址和端口相关的过滤，也就是 NAT3。开了 UPnP 端口映射、Full Cone NAT 或者 DMZ 以后，才接近 NAT1。

整条链路要表现为锥形，每一环都不能把行为“对称化”。

本地 TUN 的 UDP 会话表，要做到端点无关的映射和过滤。mihomo 对应的是 `endpoint-independent-nat`，sing-box 则是 1.14 起的 `udp_mapping` / `udp_filtering`。

代理协议要能给每个包带上目标地址。SS、Trojan、Hysteria2、TUIC 天然支持；VLESS / VMess 需要 XUDP（Xray）或 packetaddr（v2ray 5+ / sing-box），两端须一致。

服务端出站的 UDP 要是锥形的。Xray 自 v1.2.0 起，Freedom 出站支持 FullCone。

服务器网络要有独立公网 IP，NAT 类 VPS 会改写映射。防火墙或安全组还要放行陌生地址发往出站临时端口的入站 UDP，只放行回包是不够的。

只放行已建立连接回包的状态防火墙（比如 ufw 默认的 deny incoming、云安全组），会让过滤变成“与地址和端口相关”，测出来是端口受限锥形（NAT3），达不到完全锥形。

最后是机场链路，中转、负载均衡不能改写这些行为。这一环用户没法控制，只能实测。

直接运行 mihomo 内核的话，在配置文件的 `tun` 段这样写：

```yaml
tun:
  enable: true
  stack: mixed                     # 官方：无使用问题时建议 mixed，默认 gvisor
  auto-route: true
  auto-detect-interface: true
  dns-hijack:
    - any:53
  udp-timeout: 300                 # UDP 会话过期时间（秒），默认 300
  endpoint-independent-nat: true   # 默认 false，官方提示性能可能略降
```

注释里“建议 mixed，默认 gvisor”是旧版本的说法。现在 mihomo 的 `stack` 可选 `system`、`gvisor`、`mixed`、`mips` 四种。`mips` 是 mihomo 自研的协议栈，v1.19.31（2026-09）加入，v1.19.32（2026-09-30）起成为默认值。官方文档现在写的是“如无使用问题，建议使用 mips 栈”。

所以 v1.19.31 及以后的内核，这里可以直接写 `mips`；更早的内核还没有这个选项，照上面写 mixed 就行。

Clash Verge Rev 这类图形客户端里，`tun.enable` 由界面开关决定。`stack`、`auto-route`、`auto-detect-interface`、`dns-hijack`、`strict-route` 这些以 TUN 设置对话框里保存的值为准，写进 YAML 不会生效。协议栈也是在这个对话框里选（新版本里有 Mips 选项并设为默认，旧版本默认 gVisor）。

直接改订阅文件也不行，下次更新后就丢了。

所以这里我们在设置页开启 TUN，再把下面两行写进“全局扩展配置”或者订阅的扩展配置即可：

```yaml
tun:
  endpoint-independent-nat: true
```

处理链和被界面接管的字段见 [mihomo 配置文件逐段详解](/posts/mihomo-config-anatomy/)，扩展配置的写法见[如何自定义规则](/posts/custom-rules/)。

sing-box 旧的 `endpoint_independent_nat` 从 1.11.0 起已经不生效了，可以删掉。1.14.0 起改由 TUN 等入站上的 UDP NAT 字段 `udp_mapping` / `udp_filtering` 控制，两者默认都是 `endpoint_independent`，一般不需要写。

注意 1.13 及更早的内核不认识这两个字段，会报 `json: unknown field` 并拒绝启动。用内置 sing-box 的图形客户端时，先确认一下内核版本吧。

另外，sing-box 1.15（截至 2026 年 11 月还在 alpha 阶段）已经把 TUN 的 `stack` 字段标记为弃用，升级前请以官方文档为准。

## 机场打游戏体验差的原因

### 物理距离决定延迟下限

光在光纤里的速度大约是真空光速的三分之二，约每毫秒走 204 公里。所以两地大圆距离每 100 公里，往返延迟至少约 1ms：上海到香港约 12ms，到东京约 17ms，到洛杉矶约 102ms。

完整的下限表和推导见[延迟测试数字的含义](/posts/latency-test-explained/#数字怎么看：物理延迟的下限)。

实际的光缆不走直线，还有路由转发和排队，真实延迟通常明显高于这个下限。任何代理、加速器都不可能突破它，只能让实际路径尽量接近它。

所以“国内玩美服 30ms”在物理上就不成立。

### 节点离游戏服务器远：三角路由

走代理的时候，总延迟大约等于“你到节点”加上“节点到游戏服务器”。客户端显示的延迟只覆盖前半段，而且测的是 HTTP 请求的耗时（游戏走的是 UDP 往返），详见[延迟测试数字的含义](/posts/latency-test-explained/)。

比如游戏服务器在东京，你选了显示 40ms 的香港节点，香港到东京还要几十毫秒，总延迟可能比显示 60ms 的日本节点还高。

所以选节点要看游戏服务器在哪，别光挑数字最小的那个哦。

### 运营商 QoS 与晚高峰

运营商不公开 QoS 策略。但跨境 UDP 在部分地区、部分时段会被限速或者丢包上升（不少用户反馈移动网络下更明显），这是用 UDP 系协议的人常遇到的情况，站内 [QUIC 协议](/posts/quic-protocols/) 那篇也讨论过。这一条直接打击了游戏依赖的 UDP 优势。

然后是超售和晚高峰。节点是多人共享的，晚高峰带宽被视频和下载占满时，缓冲队列变长，表现出来就是抖动和丢包。对下载只是慢一点，对游戏就是频繁卡顿。线路等级的差异见[直连 vs 中转 vs CDN](/posts/line-types-explained/)。

### 节点根本不通 UDP

下面这些情况都会造成“能登录、不能开局”。

服务端关掉了 UDP 转发，比如 Hysteria2 服务端配置了 `disableUDP`。

中转机只转发了 TCP 端口，见[端口转发与中转](/posts/port-forwarding-relay/)。

客户端的节点没开 `udp`。注意 mihomo 里大多数协议的 `udp` 字段默认是 false，只有 TUIC 等基于 UDP 的协议默认开启。

CDN 类节点（比如 WebSocket 经过 Cloudflare）只能 UoT，本身延迟也偏高。

### 自动切换与共享 IP

`url-test` 策略组会在延迟波动时自动换节点。已经建立的 UDP 会话一般还留在旧节点上，但对局中新建的会话（重连、切换房间、语音）会从另一个出口 IP 发出去，游戏服务器可能判定为掉线，或者要求验证。

部分图形客户端还提供“切换节点时断开旧连接”一类的选项，开了会直接打断对局。

机场的出口 IP 是大量用户共享的。同一个 IP 上有人作弊或者滥用，游戏方可能对这个 IP 限流、要求验证，甚至封禁。

## 游戏加速器和通用代理的区别

国内常见的游戏加速器（比如网易 UU、雷神、迅游等）和通用代理一样，都是把流量绕到别处再发出去，但设计目标差别很大。加速器要的是低延迟、低抖动、低丢包，通用代理（机场或自建）要的是访问受限内容和带宽。

加速器只接管游戏流量。它按游戏进程和游戏服务器 IP 段列表截获流量（常见做法是驱动层虚拟网卡或过滤驱动），网页、视频不会被带着绕路。通用代理则是按规则分流全部流量。

加速器用的是专用游戏线路。出口部署在游戏服务器附近、按区服选择，入口到出口多是选路优化过的中转或专线，追求贴近物理下限的延迟和低抖动，大带宽不是重点。通用代理的出口按国家地区划分，和具体游戏无关。

加速器的接入是就近的，入口节点分布在国内各地、各运营商，跨境那一段交给优化过的线路。

UDP 在加速器里是核心功能，专门做过优化，部分产品还提供多链路冗余发包之类的抗丢包功能。通用代理这边，UDP 处理取决于协议和节点，常常被忽视。

主机上，加速器有成套方案：通过路由器插件、手机热点、电脑共享或者专用硬件接管主机流量，部分产品还把“突破 NAT 限制”当作卖点，NAT 行为是作为产品功能来处理的。通用代理就得自己搭软路由或旁路由，NAT 行为取决于整条链路，需要自己验证。

反过来，访问一般网站是通用代理的核心用途，加速器通常不提供（部分产品会加速 Steam 商店、社区这类游戏平台页面）。

适合用加速器的情况：竞技类外服游戏（FPS、MOBA、格斗）；主机 P2P 联机，NAT 问题自己解决不了；用代理实测延迟明显高于直连，或者抖动很大。

通用代理通常够用的情况：对延迟容忍度较高的游戏；游戏服务器正好在你的优质节点所在的地区；只需要访问外服商店、社区或者下载更新（这些是 TCP 流量，正是代理擅长的）。

## 实操：让游戏流量正确地走代理

### 电脑：TUN + UDP + 按进程分流

TUN 是必须开的。游戏客户端基本不读系统代理：系统代理只是一项供应用自行读取的设置，遵守它的基本只有浏览器这类 HTTP(S) 流量。SOCKS5 虽然定义了 UDP ASSOCIATE，但游戏不会主动用它发 UDP。

原理见 [TUN 模式 vs 系统代理](/posts/tun-vs-system-proxy/)，TUN 开不起来可以参考 [TUN 模式不生效的常见原因](/posts/tun-not-working/)。

然后确认节点开启了 UDP。可以在客户端的“连接”页面看看游戏进程有没有 UDP 连接、走的是哪个节点。

接着我们建一个专用的游戏策略组，用手动选择，按进程分流。下面的 `proxies` 只是示意节点要带哪些字段（`udp: true`、`packet-encoding`）。

**机场用户不要照抄这里的节点。**

保留订阅里的节点，把 `Game` 组的 `proxies` 换成订阅中的节点名，再通过扩展配置或者覆写脚本把策略组和规则注入进去：

```yaml
proxies:
  - name: JP-Hy2
    type: hysteria2
    server: jp1.example.com
    port: 443
    password: your-password
    udp: true
  - name: JP-VLESS
    type: vless
    server: jp2.example.com
    port: 443
    uuid: your-uuid
    udp: true
    packet-encoding: xudp   # mihomo 的 VLESS 默认已是 xudp，可省略；VMess 需显式写出。服务端需支持 XUDP

proxy-groups:
  - name: Game
    type: select            # 手动选择，避免对局中自动切换
    proxies: [JP-Hy2, JP-VLESS, DIRECT]

rules:
  - PROCESS-NAME,YourGame.exe,Game   # 以任务管理器「详细信息」中的名称为准
  # ……以下为订阅原有规则
```

游戏流量只有在 TUN 下才会进入 mihomo，所以这条 `PROCESS-NAME` 规则要配合 TUN 才对游戏生效（进程识别本身并不限于 TUN，经系统代理进来的本机连接一样能匹配）。

mihomo 的 `find-process-mode` 默认是 `strict`，由内核自己判断要不要查找进程，不要设成 `off`。在软路由 / 旁路由上代理其他设备时拿不到进程信息，只能按 IP 分流。

用订阅的话，可以通过客户端的覆写功能注入规则，免得更新后丢失，见[如何自定义规则](/posts/custom-rules/)。

sing-box 用路由规则的 `process_name` 字段实现同样的效果（仅 Linux、Windows、macOS），Android 上改用 `package_name`。

国服游戏和它们的反作弊组件一律 `DIRECT`，走代理只会白白增加延迟。

最后，游戏需要 P2P 联机（好友房、部分游戏的组队）的话，按上文“代理对 NAT 类型的影响”那一节开启端点无关 NAT，再用下文“测 NAT 类型”的方法，确认映射和过滤都是 Endpoint Independent。

### 主机：借助网关设备

PlayStation、Switch 网络设置里的“代理服务器”（HTTP 代理），一般只对商店、下载这类 HTTP 流量生效。联机对战的 UDP 不会走它，NAT 类型也不会改善；Xbox 则没有这一项。

要让对战流量走代理，需要把主机的网关指向一台能透明代理 UDP 的设备。

先准备网关，软路由或旁路由都可以，部署见[软路由与旁路由](/posts/soft-router-guide/)。只有一台 Windows 电脑的话，也可以开启系统的“移动热点”让主机连上来，再在电脑上开 TUN。热点转发的流量能不能被 TUN 接管，取决于客户端和系统版本，务必用最后一步验证。

注意客户端里的“局域网连接”只是让别的设备把本机当成 HTTP / SOCKS 代理来用，本机并没有变成网关，游戏的 UDP 不会走它（想让手机、电视借用电脑上的代理，见[局域网共享代理](/posts/lan-proxy-sharing/)）。

然后透明代理里要把 UDP 也带上，OpenClash 等插件里的 UDP 转发类选项要打开。

再给主机固定一个 IP，方便单独写规则，比如 `SRC-IP-CIDR,192.168.1.50/32,Game`。

最后验证一下：在主机的网络设置里跑一遍连接测试，确认能连上，NAT 类型没有比直连时更差。

### 手游

手机客户端是通过系统的 VPN 接口工作的，本身就相当于 TUN，UDP 能不能用同样取决于节点。

Android 上 mihomo 的 `PROCESS-NAME` 可以匹配应用包名，也可以用客户端的“分应用代理”。iOS 客户端通常拿不到发起连接的应用信息，只能按域名 / IP 分流。

不少用户反馈移动网络下跨境 UDP 更不稳定（运营商不公开相关策略），同一个节点在 Wi-Fi 和 5G 下可能差很多，建议分别实测。另外，部分游戏会检测设备是不是处于 VPN 状态。

各平台的客户端怎么选，见 [2026 各平台客户端推荐](/posts/client-recommendations-2026/)。

## 测试方法：用数据定位问题

### 找到对局服务器

开着 TUN 进一局对战，在客户端“连接”页面按进程筛选，找到游戏进程 UDP 连接的目标 IP，再查它的归属地和 AS（方法见 [AS 号与 IP 归属查询](/posts/as-number-lookup/)）。

注意登录、商店的 TCP 连接往往指向另一批服务器，选节点要以对局用的 UDP 服务器为依据。

### 分段测延迟

先关掉 TUN，测直连的基线。自建 VPS 的用户再登录节点，测一下节点到游戏服务器的延迟（把 203.0.113.10 换成实际 IP）：

```powershell
# Windows：直连基线（先关闭 TUN）
ping -n 50 203.0.113.10
pathping -n 203.0.113.10      # 逐跳统计丢包，需等待几分钟
```

```bash
# Linux / 节点 VPS 上执行；macOS（Homebrew 安装的 mtr）需在前面加 sudo
mtr -rwzc 100 203.0.113.10       # 报告模式，100 轮，显示 AS 号
mtr -u -rwzc 100 203.0.113.10    # 改用 UDP 探测，可对照中间路由对 UDP 的处理；终点通常不回应，最后一跳显示丢包不代表不通
nexttrace 203.0.113.10           # 显示每一跳的地理位置与运营商
```

除了平均值，更要看最大值、波动和丢包率。平均 60ms、最大 65ms 的线路，比平均 45ms、最大 200ms 的更适合打游戏。

mtr 里中间某一跳丢包、后面的跳正常，通常只是那台路由器限制了 ICMP 回应。一直延续到终点的丢包才有意义。

机场用户登录不了节点，只能开着 TUN 在游戏里切换不同的节点，对比游戏显示的延迟和丢包，用这个代替“节点到服务器”那一段的测量。

开着 TUN 的时候，别用 ping 判断代理延迟。SS、VMess、VLESS、Trojan、Hysteria2、TUIC 这些代理协议都不承载 ICMP，mihomo 等客户端的 TUN 下，ping 通常要么被本地应答，要么由本机直连发出，数字不代表经过代理的真实路径。

WireGuard 这类三层隧道是例外，sing-box 1.13 起也能把 TUN 进来的 ping 转发到 WireGuard / Tailscale 出站。

最后，游戏内置的网络统计才是最终标准。

### 测 NAT 类型

电脑上可以用开源工具 NatTypeTester，它基于 STUN，按 RFC 5780 给出映射行为和过滤行为。

这里我们先开启 TUN，让这个工具的流量走游戏节点，比如临时加一条 `PROCESS-NAME,NatTypeTester.exe,Game`（进程名以实际为准）。

然后看结果。映射和过滤都显示 Endpoint Independent，就相当于完全锥形；映射是 Endpoint Independent、过滤是 Address and Port Dependent，就是端口受限锥形。

再关掉 TUN 测一次，得到本地宽带的 NAT 类型，两次一对比，就能看出代理链路的影响。

这类测试需要支持 RFC 5780 的 STUN 服务器（有两个 IP，各监听两个端口）。结果显示 UnsupportedServer 或者过滤测试失败时，先在工具里换一个 STUN 服务器再测，别急着怪代理链路。

主机直接用系统设置里的网络连接测试，看 NAT 类型即可。

### 排查清单

- 开不开代理延迟都一样：优先怀疑游戏没走代理。连接列表里找不到游戏进程的话，开 TUN、查规则。
- 能进大厅，一开局就断开：优先怀疑节点不通 UDP。看 UDP 连接是不是失败了，换一个支持 UDP 的节点。
- 延迟比直连还高：节点可能离服务器远。查一下服务器的位置，换同地区的节点。
- 白天正常，晚上卡：先看是不是拥堵或者 UDP QoS，晚高峰分别测一下 UDP 系和 TCP 系的节点。
- 周期性卡顿后“瞬移”：怀疑 UoT 队头阻塞加上丢包，和 Hysteria2 / SS 类节点对比一下。
- 对局中掉线、重连后被要求验证：先怀疑策略组自动切换，出口 IP 变了。把游戏组改成 `select`。
- 主机 NAT 严格 / D：链路里可能有对称型的环节，分段测 NAT。

## 风险提示

不少游戏平台禁止用代理伪装所在地区。比如 Steam 订户协议要求用户不得通过 IP 代理等方式掩饰居住地，不管是为了绕过地区限制、以其他地区的价格购买，还是别的目的。

**违反的话，账户可能被终止。**

跨区购买、跨区激活的风险，远高于单纯降低延迟。

再就是反作弊误判。频繁在不同国家的 IP 之间切换、用被大量账号共享的出口 IP、驱动层网络工具和反作弊组件冲突，都可能触发风控，轻则验证，重则封禁。各游戏的策略不同，而且通常不公开。

账号地区也要留意。部分账号和注册地区绑定，登录 IP 长期和账号地区不一致，可能带来额外的验证或限制。

还有安全问题：来路不明的“游戏专用节点”“免费加速器”同样能看到你的流量元数据。

这里只讨论网络原理。要不要用代理玩某款游戏、愿意承担什么风险，请自行读一下这款游戏的用户协议再评估。

## 常见问题

开了 TUN 之后游戏延迟反而更高，正常吗？如果游戏服务器在国内或者离你很近，走代理必然绕路，这类游戏应该设成 `DIRECT`。如果是外服，先检查节点和服务器是不是同一个地区；再试试切换 TUN 协议栈（mihomo 现在有 gvisor、system、mixed、mips 四种），个别游戏在不同的栈下表现不同，参考 [Sing-box TUN vs Clash Verge TUN](/posts/singbox-vs-clash-tun/)。

客户端显示节点 50ms，为什么游戏里是 150ms？客户端测的是经过节点访问测试网址的 HTTP 请求耗时，量的并不是游戏的 UDP 往返，也不包含节点到游戏服务器的那一段。以游戏内的显示和分段测试为准吧。

Hysteria2 是不是打游戏最合适的协议？不能一概而论。它的数据报语义适合游戏，但前提是网络不对跨境 UDP 限速；晚高峰 UDP 丢包严重的时候，基于 TCP 的 VLESS 反而更稳。Brutal 针对的是吞吐量，对小包的游戏帮助有限，带宽参数按实际线路填写即可。

主机能不能直接在网络设置里填代理服务器？PlayStation 和 Switch 可以填（Xbox 没有这一项），但一般只影响商店、下载这类 HTTP 流量，联机对战的 UDP 不走它，NAT 类型也不会改善。需要软路由、旁路由，或者开着热点并运行 TUN 的电脑来充当主机的网关。

NAT 类型测出来是对称型，怎么改善呢？先分清是哪一段造成的。本地宽带是对称型的话（部分运营商的大内网就是这样），先找运营商申请公网 IP（常见做法是光猫改桥接、由路由器拨号），再在路由器上开 UPnP 或 Full Cone NAT；还在大内网里的时候，只开 UPnP 是没用的。也可以让游戏走一条锥形的代理链路。

代理链路是对称型的话，就逐项检查：客户端有没有开端点无关 NAT、VLESS / VMess 有没有用 XUDP、机场是不是经过了会改写映射的中转或负载均衡。测出来是端口受限的话，再查服务端的防火墙 / 安全组有没有放行陌生地址发来的入站 UDP（只放行回包不够）。机场节点调不了服务端，只能换节点或者换方案。

游戏加速器和代理客户端能同时开吗？不建议让两者同时接管同一个游戏。它们都可能用虚拟网卡或驱动截获流量，路由冲突会导致不通或者延迟异常。确实要同时运行的话，在代理规则里把游戏进程设成 `DIRECT`，交给加速器；还有冲突，就在玩游戏的时候关掉代理的 TUN。

## 外部参考

- [mihomo TUN 配置](https://wiki.metacubex.one/en/config/inbound/tun/)、[代理通用字段](https://wiki.metacubex.one/en/config/proxies/)、[路由规则](https://wiki.metacubex.one/en/config/rules/)
- [sing-box UDP NAT 字段](https://sing-box.sagernet.org/configuration/shared/udp-nat/)、[TUN 入站](https://sing-box.sagernet.org/configuration/inbound/tun/)、[UDP over TCP](https://sing-box.sagernet.org/configuration/shared/udp-over-tcp/)、[VLESS 出站](https://sing-box.sagernet.org/configuration/outbound/vless/)、[更新日志](https://sing-box.sagernet.org/changelog/)
- [Clash Verge Rev 扩展配置与脚本](https://www.clashverge.dev/guide/extend.html)
- [XUDP 说明](https://github.com/XTLS/Xray-core/discussions/252)、[Xray-core v1.2.0 发布说明](https://github.com/XTLS/Xray-core/releases/tag/v1.2.0)
- [Hysteria 2 协议规范](https://v2.hysteria.network/docs/developers/Protocol/)、[Trojan 协议](https://trojan-gfw.github.io/trojan/protocol)
- [RFC 4787](https://www.rfc-editor.org/rfc/rfc4787)、[RFC 3489](https://www.rfc-editor.org/rfc/rfc3489)：NAT 行为的定义；[RFC 8985](https://www.rfc-editor.org/rfc/rfc8985)：RACK-TLP 丢包检测
- [NatTypeTester](https://github.com/HMBSbige/NatTypeTester)、[NextTrace](https://github.com/nxtrace/NTrace-core)
- [Nintendo Support：NAT 类型](https://en-americas-support.nintendo.com/app/answers/detail/p/989/c/874/a_id/22541)、[Xbox Support：Teredo](https://support.xbox.com/en-US/help/hardware-network/connect-network/troubleshoot-party-chat)、[PlayStation Support：Remote Play 连接排障](https://www.playstation.com/en-us/support/games/ps4-remote-play-connection-troubleshooting/)
- [Steam 订户协议](https://store.steampowered.com/subscriber_agreement/)

站内相关文章：

- [TUN 模式 vs 系统代理：原理与选择](/posts/tun-vs-system-proxy/)
- [Hysteria2 与 TUIC：基于 QUIC 的两个代理协议](/posts/quic-protocols/)
- [软路由与旁路由](/posts/soft-router-guide/)
- [延迟测试数字的含义](/posts/latency-test-explained/)
