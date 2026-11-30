---
title: V2Ray vs Xray vs Sing-box：核心（内核）的区别与演进
date: 2026-05-10
updated: 2026-11-29
categories:
  - 代理软件
tags:
  - V2Ray
  - Xray
  - Sing-box
  - 内核
  - 对比
index_img: /images/posts/core-comparison.png
excerpt: "Xray 从 V2Ray 分叉而来，Reality、XHTTP 都出自它的社区；sing-box 从零写起，想用一个内核覆盖尽量多的协议和平台。v2ray-core 已不推荐，自己搭服务端的，服务端跑 Xray 拿最全的协议，客户端选分流更好用的 sing-box 系。"
---

## 内核和客户端

V2Ray、Xray、Sing-box 是现在最主流的三个代理内核。Xray 是从 V2Ray 分出来的，Sing-box 受 V2Ray 启发，代码是从零写的，三家既有继承也有分化。

内核（core）是代理软件的底层引擎，协议解析、流量路由、加解密这些活都是它在干。你在手机或电脑上用的 v2rayN、NekoBox、Clash Verge，本身只是图形界面（GUI），真正干活的是背后集成的内核。

所以选客户端的时候，其实也在间接选内核。弄清内核之间的差别，能帮你判断一个客户端支持哪些协议、性能上限在哪、以后还能不能持续跟进。

## 三个内核的来历

### V2Ray

V2Ray 项目诞生于 2015-2016 年前后，创建者用的化名是 Victoria Raymond（V2Ray 这个名字就是从这来的）。

它一开始就没打算只做某一个协议，目标是一个通用的代理平台，也就是一个能承载多种协议的框架。

VMess 是 V2Ray 引入的原生协议，用 UUID 认证，加密方案是自己设计的。在当时，VMess 比传统的 SOCKS/HTTP 代理和早期的 Shadowsocks 安全性更强。

V2Ray 还设计了一套灵活的路由系统，以及 WebSocket、gRPC、HTTP/2 等多种传输方式。这套架构思路对后来所有代理项目的影响都很深。

2019 年左右，Victoria Raymond 逐渐淡出了项目。之后 V2Ray 由社区组织 V2Fly 接手维护，仓库名是 `v2fly/v2ray-core`。

[V2Fly](https://www.v2fly.org/) 团队维护期间，项目基本保持稳定，但开发节奏明显慢了下来，新功能推进的速度远赶不上审查技术演进的速度。

### Xray

2020 年末，开发者 RPRX 和 V2Fly 团队围绕 XTLS 产生了许可证分歧。

XTLS 是一项很重要的性能优化技术。在 TLS 代理场景下，它能避免对 TLS 内层数据重复加密，延迟和 CPU 开销都能降下来不少。

分歧的结果是 RPRX fork 了 v2ray-core，另起了 [Xray-core](https://github.com/XTLS/Xray-core)，归在 Project X 组织下。

Xray 在 V2Ray 的基础上加了不少关键技术：VLESS、XTLS（Vision）、Reality，还有 XHTTP 和 XMUX。

VLESS 协议比 VMess 轻量，去掉了 VMess 那层多余的加密（安全性交给外层 TLS），协议头部开销也小了。

VLESS 其实在分家前就由 RPRX 加进了 v2ray-core v4.27.0，之后主要在 Xray 这边演进，详细经过见[从 VMess 到 VLESS：协议演进史](/posts/vmess-to-vless-evolution/)。

XTLS（Vision）解决的是 TLS-in-TLS 的双重加密问题，在保持安全性的前提下，转发性能可以提升一大截。

Reality 是 2023 年推出的反检测技术，不需要域名和证书就能做 TLS 伪装，把代理流量伪装成访问真实网站的 TLS 1.3 连接。它是目前抗主动探测能力最强的方案之一。

XHTTP 是基于 HTTP 的新传输方式，XMUX 是它的多路复用扩展，给 CDN 中转这类场景多了更灵活的选择。

截至 2026 年，Xray-core 的开发活跃度远超 v2ray-core，协议创新主要是它在推。服务端部署这一块，Xray 占绝对主导。

### Sing-box

[Sing-box](https://github.com/SagerNet/sing-box) 走的是另一条路。作者 nekohasekai 也是 SagerNet 系列客户端的开发者，他没有去 fork V2Ray 或 Xray，直接用 Go 语言从零写了一个全新的内核。

这么做的理由是：V2Ray 的代码迭代了这么多年，已经很臃肿了，历史包袱重，模块之间耦合也高，很难在上面做大规模的结构优化。在旧地基上修修补补太费劲，干脆重新打一个地基。

Sing-box 的设计思路同样是“通用代理平台”：不绑定某个协议阵营，能支持的协议尽量都支持。Xray 生态的 VLESS + Reality 它支持，Hysteria2、TUIC 这些独立协议它也支持，另外还有一套类似 Clash 的规则路由系统，功能很强。

Sing-box 增长得很快。截至 2026 年，NekoBox、Hiddify 这类客户端都以 sing-box 为内核，v2rayN 也可以切换到 sing-box 内核。

它在 Android、iOS 这些移动端上表现尤其突出，因为架构比较现代，在资源受限的手机上内存管理更好，也更省电。

## 技术对比

| 特性 | v2ray-core | xray-core | sing-box |
|------|-----------|-----------|----------|
| 开发语言 | Go | Go | Go |
| 协议支持 | VMess、VLESS、Trojan、Shadowsocks、Hysteria2 | VMess、VLESS、Trojan、Shadowsocks、Hysteria2、Reality、XTLS、XHTTP | VMess、VLESS、Trojan、Shadowsocks、Reality、Hysteria2、TUIC |
| 招牌能力 | 无 | XTLS Vision、Reality、XHTTP、XMUX | Hysteria2/TUIC 原生支持、规则集路由 |
| 性能 | 中等 | 较高（XTLS 优化） | 较高 |
| 配置格式 | JSON | JSON（兼容 v2ray） | JSON（独立格式） |
| 路由功能 | 基础规则匹配 | 基础规则匹配 | 强大（类 Clash 规则集、逻辑运算、规则提供器） |
| 分流能力 | 域名/IP 匹配 | 域名/IP/进程等字段匹配 | 域名/IP/进程/规则集/逻辑组合 |
| 维护活跃度 | 低（还在发版，以维护为主） | 高 | 高 |
| 文档质量 | 一般 | 较好 | 好 |
| 移动端适配 | 一般 | 一般 | 优秀（原生库支持） |

“招牌能力”指首创或主打的东西，别的内核也可能支持（下面 sing-box 的配置示例里就同时用了 Vision 和 Reality）。

v2ray-core 已经很少有实质性的新东西了。项目还在发版，2026 年也有新版本，但多数更新是依赖升级和小修复，新功能零零星星（比如 2024 年 9 月的 v5.18.0 加了 Hysteria2）。Reality、XTLS Vision、XHTTP 它一直没有跟进，选它基本就是选了一个不怎么演进的平台。

Xray 和 Sing-box 在协议覆盖上高度重叠，侧重点不一样。Xray 更专注自家协议栈的创新（Reality、XHTTP），Sing-box 更专注跨协议兼容和路由功能。

Hysteria2 现在三家都有了：v2ray-core 从 v5.18.0 起支持，Xray 从 v26.1.23（2026 年 1 月）起有 Hysteria2 出站，v26.3.27 又补上了入站。TUIC 还是只有 sing-box 支持，Xray 的出站列表里没有它。

性能差异在实际使用中一般不是瓶颈。三个内核跑同一个协议，吞吐量差距通常在 5-15% 以内。

真正卡速度的几乎总是网络链路本身：你的线路质量、运营商的国际出口带宽、目标服务器的距离和负载，这些因素的影响都比内核差异大得多。

## 配置格式差异

三个内核的配置文件都是 JSON，但结构完全不一样。这里我们用“连一个 VLESS + Reality 节点”做例子，看看各自的出站（outbound）怎么写。

### v2ray-core / xray-core 格式

v2ray-core 和 xray-core 的配置结构是一样的（Xray 在这个基础上多了 Reality 等字段）：

```json
{
  "outbounds": [
    {
      "protocol": "vless",
      "settings": {
        "vnext": [
          {
            "address": "example.com",
            "port": 443,
            "users": [
              {
                "id": "uuid-here",
                "encryption": "none",
                "flow": "xtls-rprx-vision"
              }
            ]
          }
        ]
      },
      "streamSettings": {
        "network": "tcp",
        "security": "reality",
        "realitySettings": {
          "serverName": "www.microsoft.com",
          "fingerprint": "chrome",
          "shortId": "abcd1234",
          "publicKey": "public-key-here"
        }
      }
    }
  ]
}
```

`protocol` 指定协议类型，`settings` 写服务器和用户信息，`streamSettings` 写传输层和安全层参数。这种嵌套结构是 V2Ray 早期就定下来的。

### sing-box 格式

同一个节点，sing-box 这样写：

```json
{
  "outbounds": [
    {
      "type": "vless",
      "tag": "proxy",
      "server": "example.com",
      "server_port": 443,
      "uuid": "uuid-here",
      "flow": "xtls-rprx-vision",
      "tls": {
        "enabled": true,
        "server_name": "www.microsoft.com",
        "utls": {
          "enabled": true,
          "fingerprint": "chrome"
        },
        "reality": {
          "enabled": true,
          "public_key": "public-key-here",
          "short_id": "abcd1234"
        }
      }
    }
  ]
}
```

Sing-box 的结构扁平很多。服务器地址、端口、UUID 直接是出站对象的顶层字段，没有 v2ray 那种 `vnext > users` 的多层嵌套（一层套一层，手写时很容易数错括号）。TLS 和 Reality 参数都归到 `tls` 对象里。整体更好读，写错的概率也更低。

### 两种格式的区别

v2ray/xray 的配置层级深（protocol > settings > vnext > users），传输层参数单独放在 `streamSettings` 里。历史兼容性好，但结构冗余。

sing-box 的配置是扁平的，字段名用 snake_case（v2ray/xray 那边是 camelCase），TLS 和传输参数都整合在出站对象内部，语义更清楚。

普通用户一般不用管这些，现在的客户端靠分享链接（URI）或订阅自动生成配置。但如果你要手写或调试配置，sing-box 的格式对人明显更友好。

## 选择建议

### v2ray-core：已不推荐

2026 年了，基本没有选 v2ray-core 的理由。它不支持 Reality、XTLS Vision、XHTTP 这些现代协议特性，更新以维护为主，近几版多是依赖升级。安全修复倒是还在出，比如 2026 年 9 月的 [v5.54.2](https://github.com/v2fly/v2ray-core/releases/tag/v5.54.2) 修了 QUIC 传输会发出 V2Ray 特有握手参数的问题（写作时这一版在 GitHub 上还标着 Pre-release）。

唯一说得过去的场景，是你在维护一个老系统，迁移成本又太高。

如果你还在用基于 v2ray-core 的部署，强烈建议迁到 Xray 或 Sing-box。Xray 迁起来最简单，因为它兼容 v2ray 的配置格式。

### xray-core：协议创新的前沿

这几种情况选 Xray：需要 Reality 的完整实现和最新特性（Reality 就是从 Xray 出来的）；需要 XHTTP/XMUX 这类传输方式做 CDN 中转等进阶部署；用的是 v2rayN（Windows）、v2rayNG（Android）这类默认 Xray 内核的客户端；服务端部署需要最完整的协议选项；手上已经有 v2ray 格式的配置，想无缝升级。

Xray 是目前服务端部署最成熟的选择，社区经验积累最多，配置教程和排查资料也最多。

### sing-box：现代化的全能选手

这几种情况选 Sing-box：想要强大的路由和分流（按域名、IP、进程、规则集灵活分流）；用的是 NekoBox、Hiddify 这类以 sing-box 为内核的客户端；想在手机上拿到更好的性能和续航；需要 Hysteria2、TUIC 这类基于 QUIC 的协议（sing-box 两个都原生支持，Xray 到 2026 年才加上 Hysteria2，TUIC 至今没有）；希望配置文件更好读、更现代。

### 一个重要提醒

大多数用户不需要直接选内核。

你选的是客户端，内核是客户端内置的。v2rayN 内置 Xray，NekoBox 内置 Sing-box，Clash Verge Rev 用的是 Mihomo（又是另一个内核了）。选一个好用的客户端就行，内核的事交给客户端开发者去处理吧。

只有在服务端部署代理、手写配置，或者要在客户端之间做深度技术对比时，内核差异才真正要紧。客户端怎么挑，见[2026 各平台代理客户端推荐清单](/posts/client-recommendations-2026/)。

## 三者的关系

画成图大概是这样：

```
v2ray-core (2015)
    │
    ├──fork──→ xray-core (2020)
    │            ├── VLESS 协议优化
    │            ├── XTLS Vision 性能加速
    │            ├── Reality 反检测 (2023)
    │            └── XHTTP / XMUX 传输方式
    │
    └──inspired──→ sing-box (2022)
                    ├── 全新代码库，零历史包袱
                    ├── 多协议兼容（含 Hysteria2、TUIC）
                    └── 类 Clash 规则路由系统
```

Xray 和 V2Ray 是代码级的继承（fork），配置格式保持兼容。Sing-box 和 V2Ray 是理念上的继承（inspired），代码和配置都是独立的。

三家之间更多是互相促进。Xray 的协议创新（比如 Reality）sing-box 会跟进支持，sing-box 的路由设计也在影响其他项目的发展方向。这种良性竞争推着整个代理生态往前走。

## 常见问题

三者可以互相替换吗？大部分场景下可以。服务端用的是标准协议（比如 VLESS + Reality + Vision）的话，客户端用 Xray 还是 Sing-box 都能正常连。协议是通用的，内核只是同一个协议的不同实现。

差异出在高级功能上。XHTTP/XMUX 在这三家里目前只有 Xray 支持，官方 sing-box 内核的传输列表里没有它（三家之外，mihomo 倒是也支持了）。TUIC 是 sing-box 支持、Xray 不支持。Hysteria2 现在三家都能用。所以选内核之前，先确认你用的协议和传输方式在不在它的支持范围里。

哪个性能最好？实际差别很小。Xray 的 XTLS Vision 在代理 TLS 流量时有理论优势，它避免了内层 TLS 数据的重复加密和解密，CPU 开销更低。但真实使用中，网络延迟、丢包率、带宽限制的影响通常远大于内核层面的差异，对绝大多数人来说，三个内核在体感上没有区别。

如果你的场景对 CPU 开销特别敏感（比如在低性能 ARM 设备上跑高带宽代理），XTLS Vision 的优势会更明显。

Sing-box 会取代 Xray 吗？短期内不会，中长期更可能是两家一直共存，因为定位差得很远。

Xray 的强项在协议创新，Reality、XHTTP 这些技术都诞生在 Xray 社区，它更像代理协议的“研发实验室”。Sing-box 的强项在平台统一，用一个内核覆盖尽量多的协议和平台，配置体验和路由功能都一致，更像一个“集成平台”。两者在生态位上是互补的。

我在用 Clash，和这三个内核是什么关系呢？Clash（包括 Clash Meta / Mihomo）是一套独立的内核体系，有自己的配置格式和协议实现。它和 V2Ray/Xray/Sing-box 是平行关系，没有继承，也没有依赖。不过 Clash 也支持 VMess、VLESS、Trojan 这些协议，它们是通用标准嘛，哪个内核都可以自己实现。

注意，原版 Clash 已经停止维护了。现在是 [mihomo](https://github.com/MetaCubeX/mihomo)（原 Clash Meta）和 Clash Verge Rev 这些项目在继续推进 Clash 生态（来龙去脉见[Clash 系列全解](/posts/clash-family/)）。Clash Verge Rev 内置的是 mihomo 内核（可以切到 Alpha 版），内核选项里没有 sing-box。想在一个客户端里同时用 Xray、sing-box、mihomo 几个内核，可以看看 v2rayN。

## 写在最后

普通用户选一个好用的客户端，确认它支持你要用的协议就够了，内核一般客户端开发者已经帮你选好了。

进阶用户和自己搭服务端的，可以这样搭配：服务端用 Xray，拿到最完整的协议支持；客户端选 sing-box 系的，路由和分流更好用。

代理内核迭代得很快，这里的功能对比是按 2026 年的版本整理的，半年后可能又不一样了。拿不准的时候，以各项目的发布页为准。
