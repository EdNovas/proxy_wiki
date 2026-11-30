---
title: 常用规则集推荐与对比（Loyalsoldier / MetaCubeX / ACL4SSR）
date: 2026-05-10
updated: 2026-11-29
categories:
  - 规则与分流
tags:
  - 规则集
  - Loyalsoldier
  - ACL4SSR
  - MetaCubeX
  - Clash
index_img: /images/posts/popular-rulesets.png
excerpt: "Clash 和 mihomo 最常用的三套规则集里，Loyalsoldier 教程最多，MetaCubeX 的 MRS 格式加载最快，ACL4SSR 把 Netflix、Disney+ 等服务逐个拆开。新手从 Loyalsoldier 起步，路由器上跑 mihomo 换 MetaCubeX，三家也能混着用。"
---

## 前言

写 Clash 或 mihomo 配置时，用得最多的规则集是这三家：Loyalsoldier/clash-rules、MetaCubeX/meta-rules-dat 和 ACL4SSR。

三家的定位、格式和覆盖范围各不相同。Loyalsoldier 用的人最多，兼容性好；MetaCubeX 是 mihomo 官方配套，加载速度最快；ACL4SSR 分类最细，还带整套预制配置。选哪家，主要看你是不是新手、用什么内核、想把分流做多细。

## 规则集是什么

已经看过[什么是分流规则](/posts/what-are-rules/)和[Clash 的 Rule Provider 详解](/posts/clash-rule-providers/)的话，这一节可以直接跳过。

代理客户端的分流逻辑很简单。每个请求进来，客户端拿着目标域名或 IP，从第一条规则开始逐条往下匹配，命中哪条就按哪条的策略处理。

但实际用起来，你总不能自己手写几千条规则，把常见网站都覆盖一遍吧。

规则集（Rule Set / Rule Provider）就是社区整理好的一大堆规则。配置文件里填上规则集的 URL 即可，客户端会自己下载，还会定期更新。哪些域名该直连、哪些该代理、哪些该拦截，这件繁琐的事社区开发者已经帮你做了。

## Loyalsoldier/clash-rules

项目地址：[https://github.com/Loyalsoldier/clash-rules](https://github.com/Loyalsoldier/clash-rules)

这是目前中文社区里用得最广的 Clash 规则集项目。它从 v2ray-rules-dat（同一个作者维护的 V2Ray 规则数据）衍生而来，专门给 Clash 系列客户端（包括 mihomo）打包成 YAML 格式的 Rule Provider 文件。

数据源整合了好几家。域名数据主要来自 v2ray-rules-dat 和 v2fly/domain-list-community（V2Fly 社区维护的域名分类数据库）。Apple 和 Google 两个列表的域名来自 felixonmars/dnsmasq-china-list。中国大陆的 IPv4 地址用的是 17mon/china_ip_list。

规则文件按功能分成多个类别，用 GitHub Actions 每天自动构建（北京时间早上 6:30）。

### 分类与文件

主要的规则文件有这些（项目里还有 `tld-not-cn` 和 `applications` 两个，这里没列）：

| 文件名 | 用途 | 典型策略 |
|--------|------|---------|
| `reject` | 广告域名、追踪器、恶意网站 | REJECT |
| `proxy` | 需要代理的域名（被墙或国外常用服务） | Proxy |
| `direct` | 国内域名，应该直连 | DIRECT |
| `gfw` | GFWList 域名列表 | Proxy |
| `google` | Google 在中国大陆可直连的域名（标注慎用，示例规则里也走代理） | Proxy |
| `apple` | Apple 在中国大陆可直连的域名 | DIRECT 或 Proxy |
| `icloud` | iCloud 相关域名 | DIRECT 或 Proxy |
| `private` | 局域网、保留地址等私有域名 | DIRECT |
| `cncidr` | 中国大陆的 IP 段 | DIRECT |
| `telegramcidr` | Telegram 使用的 IP 段 | Proxy |
| `lancidr` | 局域网及保留 IP 段 | DIRECT |

### 使用方式

在 Clash / mihomo 的配置文件里，用 `rule-providers` 引用这些文件：

```yaml
rule-providers:
  reject:
    type: http
    behavior: domain
    url: "https://cdn.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/reject.txt"
    path: ./ruleset/reject.yaml
    interval: 86400

  proxy:
    type: http
    behavior: domain
    url: "https://cdn.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/proxy.txt"
    path: ./ruleset/proxy.yaml
    interval: 86400

  direct:
    type: http
    behavior: domain
    url: "https://cdn.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/direct.txt"
    path: ./ruleset/direct.yaml
    interval: 86400
```

上面三个都是域名列表。如果要加 `cncidr`、`telegramcidr`、`lancidr` 这几个 IP 段文件，behavior 要写成 `ipcidr`。

然后在 `rules` 里引用：

```yaml
rules:
  - RULE-SET,reject,REJECT
  - RULE-SET,proxy,Proxy
  - RULE-SET,direct,DIRECT
  - GEOIP,CN,DIRECT
  - MATCH,Proxy
```

### 优点和不足

它的社区认知度最高，中文教程和讨论最多，新手遇到问题容易搜到答案。分类按用途划分，清晰直观。文件是文本格式（YAML），人能直接看、直接改，排查问题很方便。数据源质量稳定，每天自动更新。

不足也有。文本格式的加载速度比不上二进制格式，规则多的时候初次加载会稍慢一点。分类粒度相对粗，Netflix、Disney+、Steam 这些服务没有单独拆出来。它主要面向 Clash 系列，Sing-box 等其他内核要先转换才能用。

## MetaCubeX/meta-rules-dat

项目地址：[https://github.com/MetaCubeX/meta-rules-dat](https://github.com/MetaCubeX/meta-rules-dat)

这是 mihomo（原 Clash.Meta）团队官方的规则数据项目，算是 mihomo 的“亲儿子”，所以和 mihomo 内核的兼容性是最好的。它还提供 MRS（Meta Rule Set）二进制格式的规则集。

数据同样来自 v2fly/domain-list-community 和 GeoLite2 等上游源，但在打包格式上做了很多 mihomo 特有的优化。

### MRS 格式的速度优势

这个项目最大的技术亮点就是 MRS 格式。

传统的规则集文件是纯文本（YAML 或文本列表），客户端每次启动都要逐行解析，再构建内部的数据结构。规则到了几万条，这部分解析开销就不能忽略了。

MRS 是 mihomo 定义的二进制格式，规则在生成阶段就已经编译成优化过的数据结构。客户端加载时直接读进内存即可，省掉了文本解析这一步。

根据社区测试，MRS 格式的加载速度比纯文本快数倍，在路由器、旧手机这类低性能设备上差异更明显。

注意 MRS 也有限制：[mihomo 文档](https://wiki.metacubex.one/config/rule-providers/)写明，`mrs` 格式的 behavior 目前只支持 `domain` 和 `ipcidr`，classical 类型的规则集没法做成 MRS。

### GeoSite / GeoIP 集成

除了 Rule Provider 格式的文件，meta-rules-dat 还提供完整的 `geosite.dat` 和 `geoip.dat` 数据库文件，mihomo 内置的 `GEOSITE` 和 `GEOIP` 规则类型直接用的就是它们。GeoIP 和 GeoSite 之前写过，这里不再重复，见[GeoIP / GeoSite 数据库：原理与更新](/posts/geoip-geosite/)。

用 GeoSite 规则的配置示例：

```yaml
rules:
  - GEOSITE,category-ads-all,REJECT
  - GEOSITE,cn,DIRECT
  - GEOSITE,google,Proxy
  - GEOSITE,netflix,Streaming
  - GEOIP,CN,DIRECT
  - MATCH,Proxy
```

这种写法不用单独配 rule-providers，规则直接写在配置文件里，更简洁。

### Rule Provider 写法

更习惯 Rule Provider 写法的话，meta-rules-dat 也有对应的文件：

```yaml
rule-providers:
  google:
    type: http
    behavior: domain
    format: mrs
    url: "https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/google.mrs"
    path: ./ruleset/google.mrs
    interval: 86400
```

注意 `format: mrs` 这一行，它告诉 mihomo 按 MRS 二进制格式解析这个文件。

### 优点和不足

它是 mihomo 官方出品，兼容性最好，新功能第一时间支持。MRS 格式加载最快，对低性能设备友好。GeoSite/GeoIP 数据库和 Rule Provider 文件都提供，两种用法随意选。分类覆盖也全面，有上百个服务类别。

不足是 MRS 格式只有 mihomo 能用，其他 Clash 内核（比如原版 Clash Premium）不支持。二进制文件没法直接打开查看和编辑，排查规则问题时不如文本格式方便。文档和教程也相对少，主要靠 mihomo Wiki。

## ACL4SSR

项目地址：[https://github.com/ACL4SSR/ACL4SSR](https://github.com/ACL4SSR/ACL4SSR)

ACL4SSR（Access Control List for SSR/SS/Clash）是个老牌规则集项目，历史比前面两个都长。它最初是给 ShadowsocksR 设计的，后来才扩展支持了 Clash。

它最大的特点有两个：分类极细，以及提供完整的预制配置文件。

### 极细的分类

ACL4SSR 对流媒体和常用服务拆得非常细，几乎每个主流服务都有自己的规则文件，放在 `Ruleset/` 目录下（仓库里的完整路径是 `Clash/Ruleset/`）。

比如 Netflix 是 `Ruleset/Netflix.list`，Disney+ 是 `Ruleset/DisneyPlus.list`，YouTube 是 `Ruleset/YouTube.list`，Spotify 是 `Ruleset/Spotify.list`，Telegram 是 `Ruleset/Telegram.list`。

游戏和其他服务也一样：Steam 是 `Ruleset/Steam.list`，Epic Games 是 `Ruleset/Epic.list`，Microsoft 是 `Ruleset/Microsoft.list`，Apple 是 `Ruleset/Apple.list`，巴哈姆特（Bahamut）是 `Ruleset/Bahamut.list`。

拆这么细的好处是每个服务都能单独指定策略组。比如 Netflix 走美国节点，Spotify 走日本节点，Telegram 走新加坡节点，Steam 走香港节点，每个服务都走最合适的线路。

### 预制配置

ACL4SSR 除了规则文件，还提供了好几套拿来就能用的完整 Clash 配置，都放在仓库的 `Clash/config/` 目录下。这对新手很友好，不用自己从零拼配置，直接挑一套就能用。

主要的几套里，`ACL4SSR_Online.ini` 是默认方案，国内直连、国外代理，大多数人用它即可。

`ACL4SSR_Online_Full.ini` 是完整方案，包含所有细分规则（Netflix、Disney+、Telegram 等都单独分组）。

`ACL4SSR_Online_Mini.ini` 是精简方案，只保留最基本的直连和代理分流。

`ACL4SSR_Online_NoAuto.ini` 没有自动测速，所有策略组都是手动选择。

这些预制配置一般配合订阅转换服务用。把机场的订阅链接丢进 subconverter 这类转换工具时，规则方案选 ACL4SSR 的模板，输出的就是一份带完整规则分组的 Clash 配置文件。

用公共转换服务的话，订阅链接会经过别人的服务器（介意的话可以自己搭，见[订阅转换与管理](/posts/subscription-management/)）。

### 优点和不足

它的服务分类最细，可以逐个服务精细路由。有开箱即用的预制配置，新手友好。和订阅转换工具结合得很深，用起来流程简单。历史久，社区基础也扎实。

不足是更新频率不如 Loyalsoldier 和 MetaCubeX 活跃，大部分规则还是手动维护（每天跑的自动任务只负责 GFWList 规则和 MRS 文件）。主力的 `.list` 规则文件格式比较老：2026 年 6 月起仓库里多了一个 `Clash/mrs/` 目录，由自动任务生成 MRS 文件（按 `_domain.mrs` 和 `_ip.mrs` 拆开），但预制配置里引用的还是 `.list` 文件。分类太细也可能让配置变复杂，策略组一多，管理起来就累。部分规则的覆盖也可能有滞后。

## 三家对比

| 对比维度 | Loyalsoldier/clash-rules | MetaCubeX/meta-rules-dat | ACL4SSR |
|---------|------------------------|------------------------|---------|
| 定位 | 通用 Clash 规则集 | mihomo 官方规则集 | 老牌全功能规则集 |
| 文件格式 | YAML 文本 | MRS 二进制 / YAML / dat | 文本列表（2026-06 起另有 MRS） |
| 加载速度 | 中等 | 最快（MRS 格式） | 中等（用 MRS 文件会快一些） |
| 分类粒度 | 中等（按大类） | 全面（上百类别） | 最细（逐服务） |
| 预制配置 | 无 | 无 | 有多套方案 |
| 更新频率 | 每日 | 每日 | 不定期（GFWList 每日自动） |
| mihomo 兼容性 | 好 | 最佳 | 好 |
| Sing-box 支持 | 需转换 | sing 分支提供 SRS | 需转换 |
| 社区教程 | 最多 | 较少 | 较多 |
| 适合谁 | 大多数用户 | mihomo 用户 / 路由器用户 | 需要精细分流的用户 |

## 在三家之间切换

已经在用一套、想换成另一套的话，改起来并不复杂。

先换 `rule-providers` 下的 URL，把旧项目的地址换成新项目的。注意各家的文件命名和路径格式都不一样，要对照新项目的文档去找对应的文件地址。

然后调整 behavior 和 format。不同规则集的文件行为类型可能不一样，比如 Loyalsoldier 的域名规则用 `behavior: domain`，换成 meta-rules-dat 的 MRS 格式时还要加上 `format: mrs`。

接着检查分类映射。各家的分类名称不完全一致，Loyalsoldier 的 `proxy` 在 ACL4SSR 里可能对应好几个细分文件。`rules` 里引用的规则集名称，要和 `rule-providers` 里定义的名称一一对应。

最后清一下缓存。换完建议删掉客户端缓存的旧规则文件（一般在配置目录的 `ruleset` 子目录下），让客户端重新下载新规则。

从 Loyalsoldier 换到 MetaCubeX 的 MRS 格式，前后对比是这样的：

```yaml
# 切换前（Loyalsoldier，YAML 文本格式）
rule-providers:
  proxy:
    type: http
    behavior: domain
    url: "https://cdn.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/proxy.txt"
    path: ./ruleset/proxy.yaml
    interval: 86400

# 切换后（MetaCubeX，MRS 二进制格式）
rule-providers:
  proxy:
    type: http
    behavior: domain
    format: mrs
    url: "https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/geolocation-!cn.mrs"
    path: ./ruleset/proxy.mrs
    interval: 86400
```

## 选择建议

新手选 Loyalsoldier。它的文档最全，社区教程最多，出了问题容易搜到解决办法。分类按大类划分，不会一上来就面对几十个策略组手足无措。

用 mihomo 内核、又在意性能的，选 MetaCubeX/meta-rules-dat。MRS 格式在路由器这类低性能设备上优势明显，而且它是官方项目，和 mihomo 的兼容性永远是最好的。

需要给每个流媒体、每个服务单独选线路的，选 ACL4SSR。比如 Netflix 走美国、Disney+ 走新加坡、Spotify 走日本，这种逐服务的精细控制，ACL4SSR 的细分类别最对得上。

要在几个内核之间切换的，优先考虑 Loyalsoldier 的文本格式，兼容性最广。MRS 是 mihomo 专用格式，换到别的内核就没法直接用了。

当然，这三个项目并不互斥，完全可以混着用：大部分规则用 Loyalsoldier，流媒体细分那部分用 ACL4SSR 的文件。只要 `rule-providers` 里每个文件的来源配置正确，客户端并不在乎它们来自哪个项目。

## 常见问题

规则集需要手动更新吗？不需要。配置里的 `interval` 参数就是自动更新间隔（单位是秒），设成 `86400` 就是每天更新一次，客户端会在后台自己下载最新的规则文件。想立刻更新的话，也可以在客户端界面里手动触发一下。

规则集文件下载失败怎么办？最常见的原因是网络问题：规则文件一般托管在 GitHub 上，而 GitHub 在国内可能访问不畅。解决办法有两个，一是换成 CDN 加速地址（比如 `cdn.jsdelivr.net`），二是先把代理开起来再更新规则（先手动连一个节点，再触发规则更新）。CDN 地址也有代价：Loyalsoldier 的 README 里写了，走 `cdn.jsdelivr.net` 的话，内容更新会有 12 小时的延迟。jsDelivr 各个子域在国内的可达性也时好时坏，见[Rule Provider 详解](/posts/clash-rule-providers/)。

三个项目会互相冲突吗？不会。它们只是规则的来源不同，最后在客户端里都是当 Rule Provider 加载的，配置文件里给它们起不同的名字，客户端就会分别下载和管理。但要注意，别让同一个域名在不同规则集里指向不同策略，先匹配到的那条规则会生效。

用了规则集还需要 GeoIP/GeoSite 吗？两者可以互补着用。典型做法是规则集处理已知的域名，`GEOIP,CN,DIRECT` 作为兜底规则，处理剩下的中国 IP 流量。如果用的是 MetaCubeX 的 GeoSite 规则，它本身就顶替了域名规则集的角色，两者选一个即可，不用重复配置。

Sing-box 能用这些规则集吗？不能直接用。Clash 的规则集格式（YAML 文本或 MRS 二进制）和 Sing-box 的规则集格式（JSON / SRS 二进制）不一样。用 Sing-box 的话，需要专门给 Sing-box 准备的规则集（比如 meta-rules-dat 的 sing 分支），或者用转换工具转一下。两边规则的差异见[Sing-box 的路由规则与 Clash 规则的区别](/posts/singbox-vs-clash-rules/)。
