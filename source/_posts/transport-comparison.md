---
title: WebSocket / gRPC / HTTP/2 / XHTTP 传输层对比
date: 2026-05-10
updated: 2026-11-29
categories:
  - 协议与原理
tags:
  - WebSocket
  - gRPC
  - HTTP/2
  - XHTTP
  - 传输层
  - CDN
index_img: /images/posts/transport-comparison.png
excerpt: "节点配置里的 WebSocket、gRPC、HTTP/2、XHTTP 都属于传输层，Xray 已把单独的 H2 传输并进 XHTTP。要套 Cloudflare CDN 选 WebSocket + TLS，直连首选 TCP + Reality，XHTTP + Reality 伪装最强，代价是部署最复杂、客户端也少。"
---

## 前言

WebSocket、gRPC、HTTP/2、XHTTP 是现在最常用的四种传输方式。节点配置里这一栏选哪个，直接影响能不能套 CDN、速度快不快、伪装得好不好、部署麻不麻烦。

很多新手配节点时会把“协议”和“传输层”混在一起，觉得选了 VLESS 就够了，或者把 WebSocket 当成一种单独的代理方案。

其实代理是分层的，每一层各管一件事。弄清楚这一点，才知道为什么会有这么多排列组合。

## 协议层和传输层的分工

协议层就是 VLESS、VMess、Trojan 这些，管的是身份认证和数据封装：客户端怎么证明自己是谁，数据包按什么格式打包。

VLESS 用 UUID 认证，VMess 用 UUID 加时间戳校验，Trojan 用密码哈希。至于数据最后怎么送到服务器，协议层不管。

传输层是 WebSocket、gRPC、HTTP/2、XHTTP、TCP 直连这些，管的是数据包实际怎么传。它决定了代理流量在网络上“看起来像什么”：一条 WebSocket 长连接，一串普通的 HTTP 请求，还是一次 gRPC 调用。

所以传输层直接影响三件事：能不能过 CDN，流量特征容不容易被认出来，连接效率高不高。

一个完整的节点配置，一般是“协议 + 传输层 + 安全层”的组合。

比如 `VLESS + WebSocket + TLS`，就是用 VLESS 封装数据，走 WebSocket 传输，外面再套一层 TLS 加密。`VLESS + TCP + Reality` 则是 VLESS 走 TCP 直连，安全层用 Reality。

组合不同，适合的网络环境和安全需求也就不同。

## TCP 直连

TCP 直连是最基础的传输方式。客户端和服务器之间建一条原始的 TCP 连接，代理数据直接在上面跑，中间没有任何额外的协议封装（Xray 官方文档里这一层已经改名叫 RAW 了，原来的 TCP 这个名字有歧义）。

好处很直观：没有中间层，性能开销最低。

数据不用经过 WebSocket 帧封装、HTTP/2 多路复用处理或者 gRPC 编码，直接走 TCP 流，延迟最低，吞吐量最大。游戏加速、实时通信这类追求极致性能的场景，TCP 直连是最优解。

缺点也一样明显。TCP 直连不经过任何 HTTP 层，所以没法用 CDN 中转。

客户端必须直连服务器 IP，IP 一被封，节点就失效了。另外，裸 TCP 流量如果不搭配 TLS 或 Reality，特征非常明显。

现在 TCP 直连最常见的搭配是 VLESS + TCP + Reality。Reality 在 TLS 层提供了极强的伪装能力，再加上 vision 流控解决 TLS-in-TLS 特征的问题，这个组合在直连场景下几乎是最优解。

性能高，隐蔽性也高，唯一的代价是不支持 CDN 中转。如果你的服务器 IP 稳定、线路质量也好，首选就是它（Reality 的细节之前写过，见[VLESS + Reality 深度解析](/posts/vless-reality-deep-dive/)）。

## WebSocket（WS）

WebSocket 是代理圈里最成熟、生态最完善的传输方式。

它的原理是：客户端先发一个标准的 HTTP Upgrade 请求，把连接从 HTTP“升级”成 WebSocket，之后双方就在这条连接上全双工通信。

WebSocket 最大的卖点是 CDN 支持。[Cloudflare](https://www.cloudflare.com/) 对 WebSocket 代理的支持很完善，所以可以把服务器藏在 CDN 后面：客户端连的是 Cloudflare 的边缘节点，再由 Cloudflare 转发到你的源站。

这样有两个好处。一是服务器的真实 IP 完全藏起来了，就算域名被识别，改一下 CDN 配置就能恢复，不用换服务器；二是可以借 CDN 的全球节点网络优化访问路径。

WebSocket 在隐蔽性上的弱点，一个是开头那次 HTTP Upgrade 握手。每个 WebSocket 连接建立时，都会发 `Connection: Upgrade` 和 `Upgrade: websocket` 这两个头。

注意，这两个头是在 TLS 里面传的。套了 TLS 以后，线路上的审查设备读不到它们的明文。能直接看到的，只有不套 TLS 时的线路设备，或者终结 TLS 的那一方（比如中转用的 CDN）。线路上能拿来分析的，是 Client Hello 里的 SNI、ALPN 这些明文字段，还有连接时长、包大小、传输时序这些行为特征。

另一个弱点就出在这些行为特征上。正常的 Web 应用也用 WebSocket（在线聊天、实时推送、协作编辑之类），但审查系统可以统计某个 IP 上的连接时长、数据传输模式，再做二次判断（套了 TLS 时它没法直接认出哪条是 WebSocket，看到的是长时间双向传数据的连接）。一个看着像普通网站的域名，连接却几乎都是这种长连接，显然不太正常。

性能上，WebSocket 多了一层帧封装。每段数据都要包成一个 WebSocket 帧（里面有操作码、掩码、长度这些元数据），高吞吐的时候会多出一些 CPU 和带宽开销。不过日常用的话，这点开销可以忽略。

客户端支持非常广。Clash、Clash.Meta、sing-box、v2rayN、Shadowrocket、Quantumult X 这些主流客户端基本都支持 WS 传输，所以它是对普通用户最友好的传输方式。

## gRPC

gRPC 是 Google 开发的远程过程调用框架，底层是 HTTP/2。代理用 gRPC 传输时，数据会被封装成 gRPC 请求，通过 HTTP/2 连接传输。

它继承了 HTTP/2 的多路复用，多个代理连接可以共用一条底层 TCP 连接，握手次数和连接管理的开销都少了。另外 gRPC 原生支持流式传输（streaming），天生适合代理这种要持续双向传数据的场景。

CDN 这边，部分 CDN 服务商支持 gRPC 代理。

Cloudflare 支持 gRPC，但要在控制面板里手动打开 gRPC 支持的选项。稳定性也不如 WebSocket，某些边缘情况下可能出现连接中断或者超时。其他 CDN 对 gRPC 的支持参差不齐。

隐蔽性方面，gRPC 有一个明显的特征：它的 HTTP 请求固定带 `content-type: application/grpc` 这个头。

gRPC 在微服务架构里很流行，但一个普通个人网站的域名大量传 gRPC 流量，还是不太自然。能看到这个头的一方（比如中转的 CDN），可以靠这个 content-type 快速把可疑流量标出来，再进一步分析。

和 WebSocket 一样，这个头也在 TLS 里面，线路上的审查设备看不到。它能看到的是 Client Hello 里的 ALPN（HTTP/2 跑在 TLS 上协商的是 h2，大量普通 HTTPS 网站也是这样），以及连接时长、包长、时序这些行为特征。

部署难度中等。gRPC 需要 TLS 支持，配置比 WebSocket 稍微麻烦一点，但比 XHTTP 简单得多。客户端支持也不错，主流客户端基本都支持 gRPC 传输了。

## HTTP/2（H2）

HTTP/2 传输就是直接用 HTTP/2 协议承载代理数据，不经过 WebSocket Upgrade，也不套 gRPC。代理数据直接作为 HTTP/2 的请求体和响应体传输。

它最大的技术优势是原生多路复用。

HTTP/1.1 是“一问一答”，HTTP/2 允许在同一条 TCP 连接上同时传多个独立的数据流（stream），流和流之间互不阻塞。

放到代理里，就是多个并发请求可以共用一条连接，TCP 握手少了，延迟也低了。HTTP/2 还有头部压缩（HPACK），重复的 HTTP 头不再浪费带宽。

但 HTTP/2 传输有一个硬性要求：必须用 TLS。

HTTP/2 规范其实允许明文传输（h2c），但实际上几乎所有浏览器和 CDN 都只支持基于 TLS 的 HTTP/2（h2）。所以你得有域名和 TLS 证书，或者搭配 Reality。

CDN 兼容性有限。大多数 CDN 做反向代理时，会在边缘节点把 HTTP/2 连接终止掉，再用 HTTP/1.1 回源，代理的传输机制就被破坏了。所以 HTTP/2 传输一般用在直连场景，不走 CDN。

隐蔽性还可以。HTTP/2 流量本身很常见，大量网站早就用上 HTTP/2 了，它也没有 WebSocket 的 Upgrade 头、gRPC 的特殊 content-type 这种显眼的标记（套了 TLS 以后，这些标记线路上本来也看不到，差别只在能解密的一方眼里）。但持续的长连接和特定的流量模式，仍然可能被统计分析认出来。

注意，Xray-core 在 [v24.12.18](https://github.com/XTLS/Xray-core/releases/tag/v24.12.18) 里已经移除了单独的 HTTP 传输，官方把它作为 stream-one 模式并进了 XHTTP。sing-box 的 V2Ray 传输层里还保留着 HTTP，mihomo 的 VLESS 也还支持 h2。用 Xray 内核的话，这一节说的 H2，对应的就是 XHTTP 的 stream-one 模式。

## XHTTP

XHTTP 是 [Xray-core](https://github.com/XTLS/Xray-core) 推出的新型传输方式，设计目标是做到最强的流量伪装。思路是把代理数据伪装成完全标准的 HTTP 请求和响应，不用任何特殊的协议标记。

WebSocket 要 Upgrade 头，gRPC 要特殊的 content-type，XHTTP 都不需要。它产生的就是普通的 HTTP 请求：GET、POST、PUT 这些标准方法，标准的 HTTP 头，标准的响应格式。

在 CDN、反代这些能看到 HTTP 明文的中间设备看来，它和正常网站的 API 调用、文件上传下载没什么区别（stream-up 和 stream-one 两种模式例外，上行默认会带 `Content-Type: application/grpc` 伪装成 gRPC，客户端可以设 `noGRPCHeader` 关掉）。

线路上的防火墙和 DPI 看到的东西不一样。套了 TLS 或 Reality 以后，这些 HTTP 请求它们本来就看不到，能分析的主要是 TLS 握手（包括 ALPN，XHTTP 套 TLS 或 Reality 时默认走 H2）、目的 IP、包长和时序。XHTTP 在这一层起作用的，是默认给请求和响应加的随机长度填充，以及上下行可以拆开走的设计，能让包长和时序没那么规律。

XHTTP 有几种工作模式来适应不同场景，官方的说明见 [XHTTP: Beyond REALITY](https://github.com/XTLS/Xray-core/discussions/4113)。

packet-up 把上行拆成一串独立的 POST 请求，下行由一个 GET 拉回一个流式响应。stream-up 的上行是一个流式的 POST，下行同样单独走一个 GET。stream-one 只用一个 POST，响应就是下行，上下行都是流式的。

下行这种持续输出的响应，在 HTTP/1.1 下走的就是分块传输（chunked encoding）。服务端默认还会带上 `Content-Type: text/event-stream`，伪装成 Server-Sent Events（SSE）。每一种模式都是合法的 HTTP 行为，不引入非标准的特征。

搭配 Reality 使用时，XHTTP 的伪装效果最强。外层 Reality 让握手看起来像在访问一个真实网站，内层 HTTP 请求完全标准。线路上的审查者看到的，是一条 SNI 写着那个网站的 TLS 1.3 连接（目的 IP 还是你自己的服务器）。里面的请求它看不到，能分析的只剩握手、IP 和流量时序、包长这些特征。XMUX 则提供连接多路复用，把连接管理的效率提上去。

代价也很明显，XHTTP 的部署复杂度是这几种里最高的。要搞懂几种工作模式的区别，合理配置上下行参数，还要处理可能出现的超时问题。

客户端方面，目前主要是 Xray 生态（v2rayN、v2rayNG 等）在支持，mihomo 新版本也支持 xhttp。[sing-box](https://github.com/SagerNet/sing-box) 的官方内核目前还不支持，[官方文档](https://sing-box.sagernet.org/configuration/shared/v2ray-transport/)列出的传输层里没有它（有些第三方分支自己加了 XHTTP，官方版没有）。iOS 端的支持也还不完善。

具体怎么部署，之前单独写过一篇，见[VLESS + XHTTP + Reality + XMUX](/posts/xhttp-reality/)。

## 对比总览

| 维度 | TCP 直连 | WebSocket | gRPC | HTTP/2 | XHTTP |
|------|---------|-----------|------|--------|-------|
| CDN 支持 | 不支持 | 完美支持 | 部分支持 | 有限 | 取决于模式 |
| 性能 | 最优 | 良好 | 良好 | 良好 | 中等 |
| 流量伪装 | 依赖 Reality | 有 Upgrade 特征 | 有 gRPC 特征 | 较好 | 最强 |
| 部署复杂度 | 简单 | 简单 | 中等 | 中等 | 复杂 |
| 客户端支持 | 全面 | 全面 | 广泛 | 广泛 | 有限 |
| 典型搭配 | VLESS+Reality | VLESS/VMess+TLS | VLESS+TLS | VLESS+TLS | VLESS+Reality |

表里的“CDN 支持”指能不能把流量交给 CDN（比如 Cloudflare）中转，把源站 IP 藏起来。“流量伪装”指审查系统把代理流量和正常流量区分开的难度。WebSocket、gRPC 那两格说的头部特征，只有不套 TLS 时，或者在 CDN 这类终结 TLS 的一方眼里才看得到。套了 TLS 的话，线路上能分出差别的主要是连接时长、包长和时序。

## 三种典型场景

### 需要 CDN 中转

服务器 IP 容易被封、需要经常换，或者想用 CDN 把源站藏起来，那么 WebSocket 是现在最稳妥的选择。Cloudflare 的免费方案就能用，配置简单，客户端也全都支持。

gRPC 虽然也能过 Cloudflare CDN，但稳定性和兼容性都不如 WS，不建议当首选。

推荐组合是 `VLESS + WebSocket + TLS + Cloudflare CDN`。

### 直连，兼顾性能和隐蔽性

服务器 IP 稳定、线路质量好、不需要 CDN 中转的话，TCP + Reality 是最优解。

没有额外的封装开销，Reality 提供顶级的伪装，vision 流控解决 TLS-in-TLS 特征。这也是现在最主流的直连方案。

推荐组合是 `VLESS + TCP + Reality (vision)`。

### 极端隐蔽需求

审查强度很高的环境，或者你就是要最强的流量伪装，XHTTP + Reality 是目前的天花板。代价是部署复杂、客户端选择少，但论伪装效果，没有比它更好的了。

推荐组合是 `VLESS + XHTTP + Reality + XMUX`。

### 决策速查

拿不准的话，就照着下面这棵树走一遍吧：

```
需要 CDN 中转？
├── 是 → WebSocket + TLS + CDN
├── 否 →
│   ├── 追求性能？ → TCP + Reality
│   ├── 追求最强伪装？ → XHTTP + Reality
│   └── 需要 HTTP/2 多路复用？ → H2 + TLS / gRPC + TLS
```

最后一条里的 H2 + TLS，只适用于还保留 H2 传输的内核（sing-box、mihomo 这些），新版 Xray 里要换成 XHTTP 来配。

## 常见问题

WebSocket 的 Upgrade 特征会不会导致被封？套了 TLS 的话，线路上本来就看不到 Upgrade 头，审查系统能用的是长连接这类行为特征。目前来看，单纯的 WebSocket 流量不会被直接封锁，互联网上合法的 WebSocket 应用实在太多了。但审查系统可能会把这类长连接行为当成触发二次检测的条件之一。担心这个特征的话，可以考虑换成 XHTTP。

gRPC 和 HTTP/2 传输有什么区别？gRPC 是建在 HTTP/2 之上的应用层框架，会加上 `application/grpc` 这个 content-type 和 gRPC 自己的帧格式。HTTP/2 传输则是直接用 HTTP/2 协议，没有 gRPC 这层额外封装。论隐蔽性，纯 HTTP/2 好一点（少了 gRPC 那个头，不过这个差别只有能解密的一方看得到，套了 TLS 的线路上两者都是 h2 连接）；论功能成熟度，gRPC 的流式传输机制更完善。

XHTTP 能过 CDN 吗？取决于具体的工作模式。XHTTP 产生的是标准 HTTP 请求，官方说明里也写了，它最初的目标就是藏在各种 CDN 后面。遇到过不去的 CDN 或反代，官方建议 mode 选 packet-up（兼容性最强）；stream-up 想穿过 Cloudflare，要在 CF 面板里打开 gRPC 支持。但这方面的实践还在探索阶段，稳定性和兼容性不如 WebSocket。如果 CDN 中转是刚需，目前仍建议用 WebSocket。

同一台服务器能不能同时部署多种传输方式？可以，而且推荐这么做。一台服务器可以同时监听 TCP 直连（Reality）、WebSocket（CDN 中转）等几种传输方式，客户端根据网络环境选合适的那个。某种传输方式被干扰了，可以马上切到另一种。

哪种传输方式延迟最低呢？TCP 直连，因为没有任何额外的协议封装。WebSocket 和 HTTP/2 比它稍高一点，多了帧封装，但开销有限。走 CDN 中转的方案，延迟要看 CDN 节点的位置，可能更高，也可能更低（CDN 节点的路径比直连还好的话）。

## 延伸阅读

- [Xray 官方文档 - 传输层配置](https://xtls.github.io/)：各传输方式的详细配置参数和示例
- [Cloudflare](https://www.cloudflare.com/)：最常用的免费 CDN 服务，支持 WebSocket 和 gRPC 代理
- [sing-box](https://github.com/SagerNet/sing-box)：新一代通用代理平台，支持多种传输方式
