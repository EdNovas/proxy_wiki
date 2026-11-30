---
title: V2Ray、Xray、Clash、Sing-box……我该用哪个？
date: 2026-05-10
updated: 2026-11-29
categories:
  - 入门指南
tags:
  - Clash
  - V2Ray
  - Xray
  - Sing-box
  - 客户端
  - 软件推荐
index_img: /images/posts/software-overview.webp
excerpt: "V2Ray、Xray、sing-box、mihomo 是内核，v2rayN、Clash Verge Rev、Shadowrocket 是套在内核外面的客户端，两类东西没法比谁更好。普通用户按平台挑客户端就行，到服务器、路由器上跑命令行时才需要操心内核。"
---

## 前言

刚开始用代理，很容易被这一堆名字绕晕：V2Ray、Xray、Clash、Sing-box，还有 v2rayN、Clash Verge、Shadowrocket。

它们有的是内核，有的是客户端。把这两个概念分清，再按自己的平台挑一个客户端就行，不需要任何技术基础。

## 先分清两个概念：内核和客户端

把内核和客户端搞混，是新手最常犯的错误，各种讨论里的误解也大多出在这里。

### 内核（Core）

内核是代理软件的核心引擎，底层的活都归它管：建立代理连接、加密解密数据、转发网络流量、执行路由规则。

它一般是一个没有图形界面的命令行程序，普通用户不会直接和它打交道。

目前主流的内核有这几个：v2ray-core（V2Ray 项目的核心）、xray-core（从 v2ray-core 分叉而来，功能更多）、[sing-box](https://github.com/SagerNet/sing-box)（全新架构，从零开发），还有 [mihomo](https://github.com/MetaCubeX/mihomo)（也就是 Clash Meta 内核，Clash 生态的核心）。

### 客户端（Client）

客户端就是你实际打开、操作的那个应用。它把内核“包”起来，再加上图形界面、配置管理、节点选择、日志查看这些方便的功能。

你在手机或电脑上看到的那个带图标的 App，就是客户端。

### 两者的关系

用汽车打个比方：内核是发动机，动力、油耗、能跑多快都由它决定；客户端是整辆车，方向盘、仪表盘、座椅、空调，你开车时碰到的都是它。

一个内核可以驱动好几个不同的客户端，比如 xray-core 就被 v2rayN、v2rayNG 等多个客户端拿来用。

反过来，一个客户端同一时间只用一个内核。不过有些客户端（比如 v2rayN）可以在设置里切换内核。

用起来顺不顺手，主要看客户端；能用哪些协议和功能，要看它带的是哪个内核。

所以别再问“V2Ray 和 Clash Verge 哪个好”了。V2Ray 是内核（的名字），Clash Verge 是客户端，两者不在一个层面上。

## 主流内核一览

### v2ray-core

v2ray-core 由 V2Fly 社区开发，是第一代多协议代理内核，支持 VMess、VLESS、Trojan、Shadowsocks。它现在仍在维护，但开发活跃度比较低。

整个“V2Ray 生态”就是从它开始的。VMess 协议是它首创的，配置系统也很灵活，能支持 WebSocket、gRPC、HTTP/2 等多种传输方式。

在相当长一段时间里，v2ray-core 都是代理领域的事实标准。

后来 xray-core 出现，而且发展很快，v2ray-core 的更新节奏就明显慢了下来。Reality、XHTTP 这些新功能和新协议，都是先在 Xray 生态里实现的（XTLS 其实最早也在 v2ray-core 里出现过，v4.33.0 把它移除了，之后一直是 Xray 在发展）。

对新用户来说，v2ray-core 的意义更多是历史性的：知道有它就行，大多数情况下不需要直接用它。

### xray-core

xray-core 由 XTLS 团队开发，是 v2ray-core 的增强分叉，也是目前最主流的代理内核之一。

它支持 VMess、VLESS、Trojan、Shadowsocks、Wireguard 等协议，招牌特性是 VLESS 协议、Reality、XTLS 流控和 XHTTP。目前开发很活跃，迭代频繁。

xray-core 从 v2ray-core 分叉出来时保持了向下兼容（v24.9.30 起移除了 QUIC、DomainSocket 传输层和一些 V2Ray 时代的旧配置字段），然后在这个基础上做了大量改进和创新。

VLESS 协议比 VMess 更轻量。外层已经有 TLS 的时候，它去掉了多余的那层加密，性能开销更低（VLESS 最早是在 v2ray-core v4.27.0 里加入的，所以 v2ray-core 也支持）。

Reality 不需要域名和证书就能做 TLS 伪装，部署门槛大幅降低，抗检测能力也极强。

XTLS 通过减少不必要的重复加密，来提升传输效率。

XHTTP 是最新的传输方式，靠模拟标准 HTTP 请求的行为来进一步增强隐蔽性。

如果你选的客户端基于 xray-core（比如 v2rayN、v2rayNG），这些最新特性就都自动支持了。

### sing-box

sing-box 由 SagerNet 的开发者 nekohasekai 开发，定位是新一代通用代理内核。

它支持的协议几乎覆盖了所有主流协议（VLESS、VMess、Trojan、Shadowsocks、Hysteria2、TUIC 等），特色是现代化架构、规则集系统和多平台原生支持。目前正在高速发展，社区增长很快。

sing-box 是用 Go 语言从零开始写的，没有基于任何现有代码。这样做有几个好处：代码架构更现代、更干净，没有历史包袱，后续扩展和维护都方便；协议覆盖范围极广，市面上的主流代理协议几乎都支持；跨平台能力强，同一套内核能在 Windows、macOS、Linux、Android、iOS 上运行；配置格式统一用 JSON，结构清晰。

越来越多的客户端开始拿 sing-box 当底层引擎，有逐步取代旧内核的趋势。也有部分观点认为，它会成为下一个“事实标准”内核。

### mihomo（Clash Meta 内核）

mihomo 由 MetaCubeX 社区开发，是一个规则驱动的代理内核，也是 Clash 生态的延续。

它支持 VMess、VLESS、Trojan、Shadowsocks、Hysteria2、TUIC、WireGuard 等协议，招牌是强大的规则分流系统，还有 proxy-provider 和 rule-provider。目前维护很活跃，是 Clash 生态的核心引擎。

最初的 Clash Premium 内核由原作者开发，2023 年 11 月突然删库停更。

但 Clash 的社区分叉 Clash Meta 早在停更之前就已经独立发展，功能上远超原版。后来 Clash Meta 改名为 mihomo，现在绝大多数 Clash 系客户端实际用的就是这个内核（这段来龙去脉单独写过一篇，见[Clash 系列全解](/posts/clash-family/)）。

mihomo 最大的优势在规则分流。rule-provider 可以引用外部规则集文件，按域名、IP、进程等维度精细地分流；proxy-group 支持自动选择、负载均衡、URL 测速等节点组策略；再往上还有 AND、OR、NOT 这些逻辑规则组合和 SUB-RULE 子规则，能写出非常复杂的分流逻辑。

如果你的核心需求是“不同的网站走不同的节点，国内流量直连，国外流量走代理”，mihomo 的规则系统是目前最成熟、最灵活的方案。

## 四大内核横向对比

| 维度 | v2ray-core | xray-core | sing-box | mihomo |
|------|-----------|-----------|----------|--------|
| 协议支持 | 较全 | 最全（含自家首创的协议） | 几乎全部 | 全面 |
| 招牌特性 | 无 | Reality / XTLS / XHTTP | 现代架构 | 规则分流体系 |
| 配置复杂度 | 中等 | 中等 | 中等 | 较低（YAML 格式） |
| 更新频率 | 低 | 高 | 高 | 高 |
| 社区规模 | 中等 | 大 | 快速增长 | 大 |
| 最大优势 | 历史生态 | 协议创新 | 架构先进 | 分流规则 |
| 推荐度 | 2/5 | 4/5 | 4/5 | 5/5 |

推荐度是面向普通用户的综合评价。mihomo 分数最高，是因为大多数人的核心需求是用得舒服、分流好用，协议支持是不是最新，对他们来说没那么要紧。

表里的“招牌特性”指的是这个内核主打的东西，不代表别的内核用不了。比如 sing-box 和 mihomo 现在都支持 VLESS + Reality，mihomo 也支持 XHTTP（官方 sing-box 内核的传输列表里没有 XHTTP）。

几个内核的配置写法和更细的区别，见[V2Ray vs Xray vs Sing-box](/posts/core-comparison/)。

## 各平台推荐客户端

选客户端主要看三样：你的操作系统、你需要的内核，以及你对界面和功能的偏好。

下面每个平台只列最常用的几款，更完整的候选、版本与下载渠道见[2026 各平台代理客户端推荐清单](/posts/client-recommendations-2026/)。

### Windows

大多数 Windows 用户的最佳选择是 [Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev)。它用 mihomo 内核，规则分流强大，界面清晰好看，各平台体验一致。

而且安装简单，导入机场订阅后开箱即用，规则分流功能也是开箱就有。

次选是 [v2rayN](https://github.com/2dust/v2rayN)，内核是 xray-core / sing-box。它功能全面，支持切换内核，协议支持最广。如果你要用 Reality、XHTTP 这些最新协议特性，或者更喜欢手动配置节点，v2rayN 更合适。

[Throne](https://github.com/throneproj/Throne) 用 sing-box 内核（另外可以调用 Xray），是已经停更的 NekoBox for PC（nekoray）的延续项目，轻量简洁，推荐度比前两款低一些。

![Clash Verge Rev 界面](/images/inline/clash-verge-ui.webp)
*图片来源：[Clash Verge](https://clashverge.net/)*

### macOS

macOS 上多数用户的首选同样是 Clash Verge Rev，表现和 Windows 版完全一致，功能也相同。

另一个选择是用自研内核的 Surge。它是 macOS/iOS 平台上公认体验最好的代理客户端，原生 UI 设计最优秀，调试工具最完善，功能极其强大。

缺点是要付费，而且 macOS 版价格不低。如果你追求极致的使用体验，又不介意付费，Surge 值得考虑。

### iOS

因为 App Store 的政策限制，iOS 上的客户端几乎全部是付费应用。

首推 Shadowrocket，自研内核，只要 2.99 美元。它支持主流协议，功能完善，配置简单，绝大多数用户的日常需求都能满足，可以说是性价比之王。

[Surge](https://nssurge.com/) 也用自研内核，功能最强大，调试能力最好，价格也最贵（49.99 美元）。它的网络调试、MitM 抓包、脚本引擎等功能远超其他客户端，适合对代理要求极高的高级用户。

[Stash](https://apps.apple.com/app/stash-rule-based-proxy/id1596063349) 用自研内核，但兼容 Clash 配置，走 Clash 规则生态，支持 rule-provider。习惯了 Clash 规则体系、想在 iOS 上沿用同一套规则配置的人，可以选它。

[Loon](https://apps.apple.com/app/loon/id1373567447) 同样用自研内核，功能介于 Shadowrocket 和 Surge 之间，推荐度比前面几款低一些。

注意：iOS 客户端需要非中国大陆地区的 Apple ID 才能购买和下载。

### Android

Android 首推 [Clash Meta for Android](https://github.com/MetaCubeX/ClashMetaForAndroid)（也叫 CMFA）。它走 Clash 生态，规则分流强大，和 Clash Verge Rev 用的是同一个 mihomo 内核，规则配置可以通用。

[v2rayNG](https://github.com/2dust/v2rayNG) 用 xray-core 内核，更加轻量稳定，支持最新协议。不需要复杂分流规则、只想简单连上代理的话，选它即可。

另外还有两款，推荐度低一些。[NekoBox](https://github.com/MatsuriDayo/NekoBoxForAndroid) 基于 sing-box，属于 sing-box 生态，功能丰富（项目 README 说 Google Play 上的版本自 2024 年 5 月起已经被第三方控制，要用的话只从 GitHub Releases 下载）。[Surfboard](https://github.com/getsurfboard/surfboard/releases) 用自研内核，兼容 Surge 的规则格式。

### Linux

Linux 用户一般有一定技术背景，按需求选即可。

需要图形界面的话，最佳选择是 Clash Verge Rev，体验和 Windows、macOS 版一致。

sing-box 用命令行运行，适合服务器环境，或者喜欢终端操作的人。

mihomo 也是命令行运行，适合需要 Clash 规则分流的场景，常用在路由器和服务器上。

### 路由器（OpenWrt）

在路由器上部署代理，好处是全家设备都不用单独配置，连上 WiFi 就自动走代理。

[OpenClash](https://github.com/vernesong/OpenClash) 是目前使用最广泛、也最成熟的路由器代理方案。它基于 mihomo 内核，Web 管理界面完善，支持完整的 Clash 规则分流。

次选是 PassWall / PassWall2，基于 xray-core，功能强大，协议支持全面。

也可以直接在路由器上跑 sing-box，比较轻量，适合性能有限的路由器，推荐度比前两个低一些。

## 一张决策树

上面的信息如果太多，直接照着这张决策树选：

```
你用的什么平台？
│
├── iOS
│   ├── 预算充足，追求极致 → Surge
│   └── 性价比优先（大多数人）→ Shadowrocket
│
├── Android
│   ├── 需要规则分流 → Clash Meta for Android
│   └── 简单好用就行 → v2rayNG
│
├── Windows / macOS / Linux
│   ├── 大多数用户 → Clash Verge Rev
│   └── 需要最新协议特性 → v2rayN（Windows / macOS / Linux 均有）
│
└── 路由器（OpenWrt）→ OpenClash
```

不想深入研究的话，桌面平台选 Clash Verge Rev，iOS 选 Shadowrocket，Android 选 Clash Meta for Android，这三个选择覆盖了 90% 用户的需求。

## 常见问题

Clash 不是停更了吗，现在还能用吗？能用。以为 Clash 停更了就不能用，是一个很常见的误解。2023 年 11 月，原版 Clash Premium 的作者确实删除了代码库，停止了开发，但受影响的只是原版内核。社区分叉 Clash Meta（现在已经改名为 mihomo）在那之前就已经独立发展，功能上远远超过原版，而且一直在活跃更新。

现在主流的开源 Clash 系客户端，像 Clash Verge Rev、Clash Meta for Android、OpenClash，用的都是 mihomo 内核，没有用停更的原版；iOS 上的 Stash 则是兼容 Clash 配置的自研内核。所以 Clash 生态现在比原版时期还要活跃。

选 Clash 系还是 V2Ray 系呢？看你最在意什么。Clash 系（mihomo 内核）强在规则分流，想精细控制“哪些网站走代理、哪些直连、哪些走特定节点”的话，它的 rule-provider 和 proxy-group 体系是最成熟的方案，适合用机场订阅的人。V2Ray 系（xray-core 内核）强在协议支持全面、配置灵活，如果你自建节点，要用 Reality、XHTTP 这些最新协议特性，或者要对连接参数做精细调整，V2Ray 系客户端给的自由度更多。

大多数用机场订阅的普通用户，推荐 Clash 系。规则分流配好以后，哪些流量该走代理不用你操心，基本不需要手动干预。

免费客户端和付费客户端差在哪？桌面端（Windows、macOS、Linux）的客户端大多数是免费开源的，Clash Verge Rev、v2rayN、Throne、sing-box 都是，Android 上的 v2rayNG、NekoBox 也一样。付费客户端主要集中在 iOS（和 App Store 的分发机制有关）。

付费不一定就更好。Shadowrocket 只要 2.99 美元，功能已经很完善；Surge 要 49.99 美元，多出来的是许多普通用户用不到的高级功能。对绝大多数用户来说，Shadowrocket 的性价比远高于 Surge。macOS 上的 Surge 也要付费，不追求极致原生体验的话，免费的 Clash Verge Rev 完全够用。

需要同时装好几个客户端吗？一般不需要，选一个适合自己平台和需求的，一直用下去即可。同一台设备上同时跑多个代理客户端，反而容易冲突（端口占用、TUN 模式冲突之类）。

不过备一个替代客户端是有好处的。主力客户端出问题的时候（崩溃、订阅更新不了、某个节点连不上），可以拿备用客户端快速判断，到底是客户端的问题，还是节点或网络的问题。比如平时用 Clash Verge Rev，再装一个 v2rayN 备用，两个别同时运行就行。

那内核要怎么选呢？普通用户其实不用直接选内核，你选的是客户端，客户端自带内核。装 Clash Verge Rev 的时候，mihomo 内核就已经包含在里面了；装 v2rayNG 的时候，xray-core 也已经内置好了。

只有几种情况需要关心内核：在服务器或路由器上用命令行跑代理；需要某个内核特有的功能（比如 Reality、XHTTP 的最新特性，Xray 是它们的发源地）；客户端支持切换内核（比如 v2rayN 可以切到 sing-box 内核）。

## 写在最后

选代理软件不用太纠结。大多数人要的无非是能连上、速度快、分流准，这三点做到了就够用。

如果你是完全的新手，按上面的推荐装好一个客户端，然后看[第一次使用代理：从零开始的配置指南](/posts/first-time-setup/)把初始配置做完即可。协议选择、规则配置、DNS 优化这些更深的东西，可以等用熟了再慢慢研究，先跑起来再说吧。
