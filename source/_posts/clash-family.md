---
title: Clash 系列全解：Clash Premium / Clash Meta / mihomo 的关系
date: 2026-05-10
updated: 2026-11-29
categories:
  - 代理软件
tags:
  - Clash
  - mihomo
  - Clash Verge
  - OpenClash
  - 客户端
index_img: /images/posts/clash-family.png
excerpt: 2023 年 11 月删库后，原版 Clash 和 Clash Premium 停了更新，接班的是 Clash Meta 改名而来的 mihomo。Clash Verge Rev、OpenClash、Clash Meta for Android 跑的都是它，旧的 YAML 配置基本能照用。
---

## 前言

现在搜“Clash”，能搜出 Clash、Clash Premium、Clash Meta、mihomo、Clash Verge、Clash Verge Rev 一大堆名字。第一次接触的话，很容易分不清该下哪个（名字确实一个比一个像）。

这些名字背后，是 Clash 生态这几年经历的开源、闭源、删库、fork 和改名。把这段经过理清楚，现在该用哪个版本也就清楚了。

## Clash 的诞生

2018 至 2019 年间，开发者 Dreamacro 用 Go 语言写出了 Clash，一个基于规则的代理客户端。它的出现彻底改变了中文代理社区的格局。

在 Clash 之前，代理客户端大多靠图形界面点选，或者手写 JSON，灵活性和可读性都有限。

Clash 引入了 YAML 配置文件。YAML 结构清晰、好维护，比 JSON 的门槛低了一大截。一份 YAML 就能写下所有的代理节点、分流规则、DNS 设置和策略组，直观又强大，而且可读、能做版本控制、能复用。

然后是代理组（Proxy Groups）。它支持自动选择、负载均衡、故障转移等策略，管理节点从“挑一个用”变成了“设好策略让它自己选”。

规则分流系统靠 DOMAIN、GEOIP、IP-CIDR 等规则类型，精确控制每一条连接走代理还是直连。

Clash 还支持混合代理模式，HTTP 代理、SOCKS5 代理和透明代理可以同时开，一个客户端就能覆盖所有场景。

rule-provider 可以把规则集单独托管，客户端自动拉取更新，不用每次手动改配置文件。RESTful API 提供了外部控制接口，Web UI 和第三方工具都可以借它远程管理 Clash。

凭着这些设计，Clash 很快成了中文代理社区最主流的框架。它还带出了一整个生态：基于 Clash 的图形化客户端、规则集、配置模板、订阅转换服务遍地开花。

### Clash 与 Clash Premium

Clash 很早就分成了两个版本。

开源版就叫 Clash，核心功能完整，代码开源在 GitHub 上，社区可以审计，也可以贡献代码。

Clash Premium 是闭源版，在开源版的基础上加了高级功能，只发二进制，不开放源码。

Premium 多出来的关键功能包括：TUN 模式（在系统层面接管所有流量，不只管配置了代理的应用）；rule-provider（原版里只有 Premium 支持）；Script 脚本（用 Python 3 写自定义的分流逻辑）。

“核心开源、高级功能闭源”这种模式，在当时并不少见。Premium 的功能确实强，但闭源也给后来的变故埋了雷：作者一旦停止维护，闭源那部分代码社区是没法接手的。

## 2023 年 11 月的大删库

2023 年 11 月，Dreamacro 突然删除了 GitHub 上的 Clash 仓库。

几乎同一时间，基于 Clash 的多个重要项目也纷纷下线。最流行的 Windows 图形化客户端 Clash for Windows 宣布停止维护，Clash for Android 归档，一系列相关工具和文档也被清理掉了。

这在中文代理社区引起了很大的震动。Clash 当时已经是“基础设施”级别的项目，无数用户每天上网靠它，无数机场的配置格式也是围绕它做的。

删库的原因，Dreamacro 本人没有详细公开说明过。社区里普遍的推测有三种：一是监管压力，据传 Clash for Windows 的开发者受到了约谈或警告，引发了连锁反应；二是个人决定，长期维护开源项目，压力和风险越积越多；三是规避法律风险，主动下架，免得担上潜在的法律责任。

不管真实原因是什么，原版 Clash 和 Clash Premium 从此彻底停止了更新。没有新功能，没有 bug 修复，也没有新协议适配。

社区 fork 成了唯一能延续下去的路。好在 Clash 的开源版本在删库前就已经被大量 fork 过，其中最重要的 Clash Meta，删库之前就已经是一个成熟、独立发展的项目了。

## 现在的 Clash 家族

### Clash Premium：已停止维护

Clash Premium 是原版的闭源增强版，曾经是功能最完整的 Clash 内核。TUN 模式、rule-provider、Script 脚本这些高级功能它都有，很长一段时间里都是高级用户和机场配置的首选内核。

但它闭源，又已经停更，问题也就跟着来了。安全更新没有了，已知的漏洞不会再修；VLESS、Reality、Hysteria2 这些 2023 年后成为主流的协议，它完全不支持；官方分发渠道也关了，网上流传的版本来源不明，有安全隐患。

**如果你还在用 Clash Premium，强烈建议尽快迁移到 mihomo。**

迁移成本几乎为零，mihomo 兼容 Clash Premium 的配置格式。只有用到 Script 的配置要改一下哦，具体见文末的常见问题。

### 从 Clash Meta 到 mihomo

mihomo（原名 Clash.Meta）是现在 Clash 生态里最重要的项目，实际上就是 Clash 的“正统继承者”。

它由 MetaCubeX 团队维护，创建得比删库事件早。最开始它只是 Clash 的一个增强 fork，目标是加上原版 Clash 和 Clash Premium 都不支持的新协议和新功能。

删库事件之后，Clash.Meta 改名成了 mihomo。名字看着随意，背后是出于法律和安全考虑的慎重决定：和“Clash”这个品牌脱钩，项目因为名字被牵连的风险就小了。

mihomo 的定位很明确：在兼容 Clash 配置格式的前提下，持续跟进最新的代理协议和技术。

目前 mihomo 维护很活跃，更新频率高，新协议一般发布后很快就能跟上。它已经取代了原版 Clash 和 Clash Premium 的位置，成为绝大多数 Clash 系客户端的底层内核。

项目地址：[MetaCubeX/mihomo](https://github.com/MetaCubeX/mihomo)

### 其他分支

删库后还冒出过一些别的 fork 和衍生项目。但不管看活跃度、功能完整度还是社区采用度，mihomo 都是压倒性的主流，其他项目的影响力比较有限。

MetaCubeX 团队还同时维护着现代化的 Clash Web 面板 metacubexd 等配套工具，生态是完整的。面板的安装和用法见[mihomo 的 Web 控制面板](/posts/clash-dashboard/)。

## 基于 mihomo 的客户端

mihomo 本身是一个命令行内核，大多数人是通过图形化客户端来用它的。这些客户端内置或者调用 mihomo 核心，再套一层界面方便操作。

FlClash、Clash Party（2025 年 8 月由 Mihomo Party 改名而来）等其他 mihomo 客户端，以及各平台之间的对比，放在了[2026 各平台代理客户端推荐清单](/posts/client-recommendations-2026/)里，这里只挑三款有代表性的说。

### Clash Verge Rev（桌面端首选）

Clash Verge Rev 支持 Windows、macOS 和 Linux，基于 Tauri（Rust + Web 前端），是现在桌面端最推荐的 Clash 系客户端。

它是原 Clash Verge 项目的社区继承版。原版 Clash Verge 在大删库后也停更了，社区 fork 过来继续维护，起名 Clash Verge Rev。README 开头写的是“Continuation of Clash Verge”（Clash Verge 的延续），但没有解释名字里的 Rev 指什么，官方文档里也没提。

界面比老旧的 Clash for Windows 清爽不少。内存占用也低，Tauri 的后端是 Rust，比 Electron 方案省内存得多。

功能上，mihomo 的全部功能它都支持，TUN 模式、规则集管理、节点测速都有。社区也一直在维护，跟得上 mihomo 的新版本。

项目地址：[clash-verge-rev/clash-verge-rev](https://github.com/clash-verge-rev/clash-verge-rev)

### OpenClash（路由器端首选）

[OpenClash](https://github.com/vernesong/OpenClash) 是 OpenWrt 路由器上最流行的代理插件。它通过 LuCI 网页界面来管理，支持 mihomo 内核，可以在路由器这一层给整个局域网做透明代理。

对家庭用户来说，路由器上跑了 OpenClash，手机、平板、电视、游戏机，所有连这个路由器的设备都会自动走代理，不用一台一台地装客户端、改配置。

手头没有 OpenWrt 路由器的话，也可以让电脑上的客户端开局域网共享，见[局域网共享代理设置](/posts/lan-proxy-sharing/)。

### Clash Meta for Android（Android 端）

Clash Meta for Android 是 Android 上的 mihomo 图形化客户端，界面是 Material Design 风格，功能覆盖了 mihomo 的主要特性。

导入订阅链接、管理规则集、切换节点和代理模式都能做。对 Android 用户来说，它是比较直接的 Clash 系选择。

注意 Android 上现在也有 sing-box 等替代方案，而且发展得很快。

## 兼容 Clash 配置的非 mihomo 客户端

也有一些客户端没用 mihomo，只是兼容 Clash 的配置格式，底层是自己开发的内核。

### Stash（iOS 端）

[Stash](https://apps.apple.com/app/stash-rule-based-proxy/id1596063349) 支持 iOS、macOS、tvOS 和 visionOS，是 App Store 上架的付费应用。

它没用 mihomo 内核，用的是 Stash 团队自研的闭源内核。但它兼容 Clash 的 YAML 配置格式，给 Clash/mihomo 写的配置文件可以直接导进 Stash 用。

iOS 上 Stash 和 Shadowrocket 是两个主要选择。Stash 更偏“Clash 生态”，Shadowrocket 则更通用一些。

## mihomo 相比原版 Clash 的改进

mihomo 在功能上已经远远超过了原版 Clash Premium，主要差别见下表。

| 特性 | 原版 Clash Premium | mihomo |
|------|-------------------|--------|
| VLESS 协议 | 不支持 | 完整支持 |
| Reality 协议 | 不支持 | 完整支持 |
| Hysteria2 | 不支持 | 完整支持 |
| TUIC 协议 | 不支持 | 完整支持 |
| TCP Brutal | 不支持 | 支持 |
| Sub-Rule | 不支持 | 支持嵌套规则 |
| GeoSite 数据库 | 不支持（规则里没有 GEOSITE 类型） | 完整支持 |
| XHTTP 传输 | 不支持 | 支持 |
| SSH 协议代理 | 不支持 | 支持 |
| 维护状态 | 已停止（2023 年 11 月） | 活跃开发中 |

VLESS + Reality 是目前抗检测能力最强的协议组合之一。mihomo 支持它，在 Clash 的配置体系下就能直接用上这类新协议，不用换到别的内核，详见[VLESS + Reality 深度解析](/posts/vless-reality-deep-dive/)。

Hysteria2 和 TUIC 是两个基于 QUIC（UDP）的协议，在高延迟、高丢包的网络下优势明显，原理见[Hysteria2 与 TUIC](/posts/quic-protocols/)。原版 Clash 不支持任何基于 QUIC 的代理协议（Premium 后来加过用户态 WireGuard 出站，但 WireGuard 不基于 QUIC），mihomo 补上了这块空白。

Sub-Rule（子规则）可以在规则匹配之后再进一步细分处理逻辑，配置灵活了很多。

## 配置兼容性

从 Clash Premium 迁到 mihomo，大多数人最关心的就是配置还能不能用。好消息是，mihomo 对 Clash Premium 的配置格式保持了高度的向后兼容。

标准的 Clash YAML 配置文件，mihomo 可以直接解析使用，几乎不用改。

rule-provider（Premium 引入的）和 proxy-provider（开源版就有）在 mihomo 里都完全支持。url-test、fallback、load-balance 等代理组策略，语法和行为都和原版一致。DNS 配置的格式和逻辑也是兼容的。

原版没有的协议和特性，mihomo 用扩展的 YAML 语法来写。比如添加一个 VLESS + Reality 节点，写法是这样的：

```yaml
proxies:
  - name: "vless-reality"
    type: vless
    server: your.server.com
    port: 443
    uuid: your-uuid
    network: tcp
    tls: true
    udp: true
    flow: xtls-rprx-vision
    servername: www.microsoft.com
    reality-opts:
      public-key: your-public-key
      short-id: your-short-id
```

这些扩展语法不影响已有的 Clash 配置，旧配置照常能用，只有要用新协议的时候才需要写新语法。

订阅转换这块，像 [subconverter](https://github.com/tindy2013/subconverter) 这样的主流订阅转换服务，都已经支持输出 mihomo 兼容格式，大多数机场的订阅链接也默认适配了 mihomo。订阅链接直接能用的话，就不需要做任何转换了。

## 常见问题

现在搜“Clash”搜到的是哪个版本呢？在搜索引擎里搜“Clash 代理”“Clash 下载”，搜到的几乎都是基于 mihomo 的产品，比如 Clash Verge Rev、OpenClash、Clash Meta for Android。原版 Clash 和 Clash Premium 的下载链接已经不存在了。2024 年以后再说“Clash”，实际上已经等同于“mihomo 生态”。

我的 Clash 配置文件还能用吗？标准的 Clash YAML 格式，几乎 100% 可以直接在 mihomo 下用，直接导入即可。唯一可能需要调整的，是用了 Clash Premium Script 功能（用 Python 脚本自定义分流逻辑）的配置。mihomo 没有 Script 模式，`mode` 只有 `rule`、`global`、`direct` 三种，规则里也没有 `SCRIPT` 类型。这部分需要改写成普通规则，复杂一点的条件可以用 AND、OR、NOT 逻辑规则或者 SUB-RULE 来写。

Clash Verge 和 Clash Verge Rev 是什么关系？Clash Verge 是原版客户端，由 zzzgydi 开发，删库事件后也停止了更新。Clash Verge Rev 是社区基于原版的 fork，由新的维护团队接着开发。两者的界面和交互很像，但 Rev 修了旧版的 bug，跟进了 mihomo 的新功能，性能和稳定性也更好。推荐用 Rev 版。

还有必要用 Clash 系吗，sing-box 不是更新吗？sing-box 确实是更新的代理框架，架构设计更现代，性能也有一定优势。但 Clash 系的 mihomo 也有两方面的长处。

一是规则系统成熟。Clash 的 rule-provider 生态已经非常完善，社区维护着大量成熟的规则集（Loyalsoldier、MetaCubeX、ACL4SSR 等），覆盖了绝大多数分流场景。这些规则集经过多年迭代，准确性高，维护也频繁。

二是社区庞大。配置模板、教程文档、问题解答，围绕 Clash/mihomo 的社区资源极其丰富。遇到问题时，能搜到解决办法的概率远高于 sing-box。

所以对大多数用户来说，Clash Verge Rev（mihomo 内核）仍然是上手最快、维护成本最低的选择。对 sing-box 有兴趣的话，可以看看[Sing-box 使用指南](/posts/singbox-guide/)和[Sing-box TUN vs Clash Verge TUN：实际体验对比](/posts/singbox-vs-clash-tun/)。

mihomo 这名字怎么这么奇怪？这个名字没有什么特别深的含义，改名主要是为了和“Clash”品牌脱钩，降低因为名称关联带来的法律和安全风险。叫什么不用太在意，记住它就是目前最活跃、功能最完整的开源 Clash 兼容内核即可。

我是新用户，该从哪个客户端开始？按平台来选吧。Windows、macOS、Linux 用 Clash Verge Rev，下载安装后导入订阅链接就能用；Android 用 Clash Meta for Android 或 v2rayNG；iOS 用 Stash（付费，兼容 Clash 配置）或 Shadowrocket（付费，更通用）；OpenWrt 路由器用 OpenClash。

第一次用代理的话，建议先看[第一次使用代理：从零开始的配置指南](/posts/first-time-setup/)。以前用过 Clash 的也不用担心，之前的知识和配置都还有效，换到 mihomo 内核的客户端接着用即可。
