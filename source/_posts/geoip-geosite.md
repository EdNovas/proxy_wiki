---
title: GeoIP / GeoSite 数据库：原理与更新
date: 2026-05-10
updated: 2026-11-29
categories:
  - 规则与分流
tags:
  - GeoIP
  - GeoSite
  - 规则
  - 数据库
  - Clash
index_img: /images/posts/geoip-geosite.jpg
excerpt: "GEOIP,CN 查的是 IP 归属地库，GEOSITE,cn 查的是按类别整理的域名表，两个文件默认不会自动更新，sing-box 1.12.0 起已改用 rule-set。国内网站误走代理时，在 GEOSITE 前加一条 DOMAIN-SUFFIX 直连规则即可。"
---

## 前言

分流规则里常见的 `GEOIP,CN,DIRECT`、`GEOSITE,cn,DIRECT`，背后靠的是两个数据库文件。

GeoIP 把 IP 地址对应到国家或地区，GeoSite 把域名分到 cn、google、netflix 这样的类别里。弄清楚它们的原理和更新方式，遇到分流不准的问题时会好查很多。

## GeoIP 是什么

### 定义

GeoIP 数据库做的事情很直观：给它一个 IP 地址，它告诉你这个 IP 属于哪个国家或地区。

代理客户端就是靠这个来分流的，最典型的规则是下面这条：

```
GEOIP,CN,DIRECT
```

意思是：客户端拦截到一个网络请求，解析出目标 IP 以后，去 GeoIP 数据库里查这个 IP 的归属地。结果是 CN 就走直连，不是就继续匹配后面的规则。

比如访问百度，客户端拿到的目标 IP 是 `39.156.66.10`，一查是 CN，命中 `GEOIP,CN,DIRECT`，直连。

访问 Google，目标 IP 是 `142.250.80.46`，一查是 US，不命中 CN 这条，继续往下匹配，最后走代理。

在整套分流规则里，`GEOIP,CN,DIRECT` 一般放在倒数第二条（最后一条是 `MATCH` 兜底），充当“所有中国 IP 一律直连”的安全网。

某个国内网站就算没被任何域名规则命中，只要它的服务器 IP 在数据库里标的是中国，也会被这条拦下来走直连。

![GeoIP 全球 IP 地理位置分布](/images/inline/geoip-map.jpg)
*图片来源：[Stack Overflow](https://stackoverflow.com/)*

### 数据来源

GeoIP 的数据有好几个来源。

MaxMind GeoLite2 是最知名的一家。MaxMind 的商业版 GeoIP2 被大量企业和安全服务在用，GeoLite2 是它的免费版，精度略低，但拿来做代理分流完全够用。

MaxMind 收集各级互联网注册机构（RIR）公开的 IP 分配数据，再结合自己的网络探测和用户反馈，做出全球的 IP 地理位置数据库。注册账号以后就能免费下载，Country 库每周二、周五各更新一次。

DB-IP 是另一家 IP 地理位置数据提供商，同样有免费版。覆盖范围和 MaxMind 差不多，两家的数据可以互相补充。

不过对科学上网的用户来说，更要紧的是社区维护的专用版本。原版 MaxMind 数据很通用，但没有专门为代理场景优化过，社区项目在它的基础上做了调整。

[Loyalsoldier/geoip](https://github.com/Loyalsoldier/geoip) 是最流行的社区 GeoIP 项目。它默认用 MaxMind GeoLite2 Country 的数据生成各个国家和地区的列表，但中国大陆的 IPv4、IPv6 段换成了 gaoyifan/china-operator-ip（按国内运营商整理的 IP 列表），CN 数据更准。

它还额外加了 cloudflare、google、netflix、telegram 这类按服务分的类别，每周四自动发布一次。拿来做代理分流，这个项目的数据比原版 MaxMind 更可靠。

[MetaCubeX/meta-rules-dat](https://github.com/MetaCubeX/meta-rules-dat) 是 mihomo（原 Clash Meta）官方维护的规则数据项目，打包了给 mihomo 内核用的 GeoIP 数据，和 mihomo 的兼容性最好。

如果你用的是 [Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev) 这类基于 mihomo 的客户端，优先用这个项目的数据即可。

### 数据格式

不同的代理内核用的 GeoIP 格式不一样，这是很多人踩坑的地方：下错了格式，客户端根本读不了。

`.mmdb` 即 MaxMind Database，是最通用的格式。它是 MaxMind 设计的二进制数据库，查询快，体积适中，Clash、mihomo、Surge、Shadowrocket 这些主流客户端都支持。文件名一般是 `Country.mmdb`，mihomo 还支持一种优化过的变体 `geoip.metadb`，加载更快。

`.dat` 是 V2Ray 和 Xray 用的 Protobuf 格式，文件名是 `geoip.dat`。主要是 v2rayN、Xray 这些 V2Ray 系客户端在用（mihomo 把 `geodata-mode` 设成 `true` 时也读 dat 格式的 GeoIP）。

`.db` 是 sing-box 的专有格式，sing-box 内核的客户端需要这个格式的文件。注意 sing-box 1.12.0 已经把 GeoIP 和 Geosite 移除了，后面更新那一节再细说。

选格式只看一点：你用什么客户端，就下对应格式的文件。搞不清的话，去客户端的文档或者 GitHub 仓库看一眼它要什么文件名和格式。

### 准确性

GeoIP 数据库做不到百分之百准确，这是 IP 地址分配的方式决定的。

IP 段会被重新分配。一个 IP 段今天还属于国内的运营商，过几个月可能就被交易到了别的国家的运营商手里。数据库要追着这些变化更新，但总会有一点延迟。

新分配的 IP 段可能没有及时收录。一个新的 IP 段刚分给某个国家的运营商，数据库可能还没来得及更新。在这段空窗期里，这些 IP 可能被标成“未知”，或者被归到错误的国家。

Anycast 和 CDN 的地址比较特殊。Anycast IP 比如 Cloudflare 的 `1.1.1.1`，在全球多个数据中心同时用同一个 IP，严格说它不属于任何一个国家。

CDN 的边缘节点也差不多，同一个域名在不同地区解析出不同的 IP，这些 IP 分散在世界各地。数据库对这类 IP 的归属判断可能不稳定。

不过对代理分流来说，这些不准的情况影响很小。绝大多数国内网站的服务器 IP 都能被正确识别为 CN，绝大多数境外网站的 IP 也能被正确识别为非 CN，偶尔一两个判断失误，不影响整体体验。

如果发现某个网站的路由不对，用 `DOMAIN-SUFFIX` 这类域名规则单独处理它就行，不用依赖 GeoIP。

## GeoSite 是什么

### 定义

GeoSite 和 GeoIP 正好互补：GeoIP 按 IP 地址分类，GeoSite 按域名分类。

它把互联网上的域名按用途和属性分成一个个组，每组有一个标签名。客户端查一下 GeoSite，就知道某个域名属于哪一类，再决定它怎么走。

常见的类别有：`cn`，中国网站的域名，比如 baidu.com、taobao.com、bilibili.com；`google`，所有 Google 相关的域名，比如 google.com、googleapis.com、youtube.com；`netflix`，Netflix 相关域名；`category-ads-all`，广告和追踪器域名的汇总。

另外还有 `geolocation-cn`，需要用中国 DNS 解析的域名集合；`geolocation-!cn`，不应该用中国 DNS 解析的域名集合；`tld-cn`，所有用 `.cn` 顶级域名的域名。

这些类别来自社区维护的域名列表项目，有大量贡献者在持续更新和审核。

### 用法示例

在 Clash（mihomo）的配置里，GeoSite 用 `GEOSITE` 规则类型来写：

```yaml
rules:
  - GEOSITE,category-ads-all,REJECT        # 屏蔽广告域名
  - GEOSITE,cn,DIRECT                       # 中国网站直连
  - GEOSITE,google,Proxy                    # Google 走代理
  - GEOSITE,netflix,Streaming               # Netflix 走流媒体节点组
  - GEOSITE,telegram,Proxy                  # Telegram 网页与链接域名；客户端还需 IP 规则，见 /posts/telegram-proxy-guide/
  - GEOIP,CN,DIRECT                         # 中国 IP 直连（兜底）
  - MATCH,Proxy                             # 其余走代理（最终兜底）
```

这套规则是这样跑的：客户端拦截到一个请求后，取出目标域名，先查它在 GeoSite 里属于哪一类，然后从上往下逐条匹配。

域名在 `category-ads-all` 里就 REJECT，在 `cn` 里就 DIRECT，在 `google` 里就走 Proxy。所有 GeoSite 规则都没命中，再按 IP 地址检查 GeoIP，最后由 MATCH 兜底。

Telegram 那一条只管网页和链接用的域名，Telegram 客户端本身还要配 IP 规则，具体见 [Telegram 的分流规则](/posts/telegram-proxy-guide/)。

在 V2Ray/Xray 的配置里，用法差不多，只是语法不一样：

```json
{
  "routing": {
    "rules": [
      {
        "type": "field",
        "domain": ["geosite:category-ads-all"],
        "outboundTag": "block"
      },
      {
        "type": "field",
        "domain": ["geosite:cn"],
        "outboundTag": "direct"
      }
    ]
  }
}
```

### 数据来源

GeoSite 的上游主要是下面几个项目。

[v2fly/domain-list-community](https://github.com/v2fly/domain-list-community) 是 GeoSite 数据的源头，由 V2Ray 社区维护，任何人都可以提 Pull Request 加新域名或者新类别。

它的数据用纯文本存，一个类别一个文件，文件内容就是这个类别下的域名列表。编译工具再把这些纯文本的列表打包成二进制的 `geosite.dat`。

Loyalsoldier 的增强版本在 v2fly/domain-list-community 的基础上合并了额外的数据源，域名覆盖得更多，分类也更准。社区里很多人实际用的就是这个增强版。

MetaCubeX/meta-rules-dat 是 mihomo 官方的数据项目，把上游数据编译成 mihomo 内核能用的格式。用 Clash Verge Rev 这类基于 mihomo 的客户端，GeoSite 数据一般就来自这里。

## GeoIP、GeoSite 与 Rule-Provider

这三种机制都是拿来分流的，但工作方式和适用场景不一样。

| 特性 | GeoIP | GeoSite | Rule-Provider |
|------|-------|---------|---------------|
| 匹配对象 | IP 地址 | 域名 | IP 或域名（取决于 behavior） |
| 数据格式 | 二进制数据库（.mmdb/.dat/.db） | 二进制数据库（.dat/.db） | 文本/YAML/MRS 文件 |
| 更新方式 | 需替换整个文件 | 需替换整个文件 | 客户端自动通过 URL 定期更新 |
| 粒度 | 按国家/地区（CN、US、JP 等） | 按类别（cn、google、netflix 等） | 完全自定义，可以是任意域名/IP 组合 |
| 加载速度 | 快（预编译的二进制数据结构） | 快（预编译的二进制数据结构） | 中等（需运行时解析纯文本） |
| 自定义难度 | 难（需重新编译整个数据库） | 难（需重新编译整个数据库） | 简单（文本编辑器修改即可） |
| 典型文件大小 | 5-15 MB | 3-10 MB | 单个文件通常 10-500 KB |

### 各自适合做什么

GeoIP 适合做国家级别的 IP 路由。最经典的用法就是 `GEOIP,CN,DIRECT`，把所有中国 IP 一律直连。中国的 IP 段你不需要、也不可能逐条列出来，GeoIP 数据库替你搞定了。

GeoSite 适合按域名类别路由。比如 `GEOSITE,google,Proxy`，会把所有 Google 相关的域名（google.com、googleapis.com、gstatic.com、youtube.com 等几百个）一次性送去代理。Google 到底有多少个域名，你不用管，GeoSite 帮你维护这份列表。

Rule-Provider 适合精细控制特定服务的路由。比如让 Netflix 单独走流媒体节点、AI 服务走特定地区的节点，或者把公司内网的一组域名设成直连。

Rule-Provider 的好处是灵活：文本格式的规则文件可以随意改，加删域名都行，客户端还能自动从 URL 拉更新。它的写法之前单独写过，见 [Clash 规则集详解](/posts/clash-rule-providers/)。

实际配置里三者是同时用的。典型的分法是：Rule-Provider 处理 Netflix、Telegram、AI 这些需要精细控制的特定服务，GeoSite 处理 cn 直连、广告屏蔽这类大类域名，GeoIP 在 IP 层面做 CN 直连的兜底，最后 MATCH 兜底一切。

## GeoIP / GeoSite 的更新

和 rule-provider 不一样，这两个数据库文件默认不会自己更新，需要你主动拿新版本替换旧文件。

mihomo 内核其实可以在配置里打开 `geo-auto-update`，再用 `geo-update-interval` 设间隔（单位是小时），只是默认关着，见 [mihomo 配置文件逐段详解](/posts/mihomo-config-anatomy/)。

### Clash Verge Rev

Clash Verge Rev 一般会在客户端版本更新时一并更新 GeoIP 和 GeoSite 数据库（安装包里自带了 `Country.mmdb`、`geosite.dat` 这些文件，启动时发现自带的比现有的新，就会覆盖过去）。

想手动更新的话，我们打开设置页，在“Clash 设置”里找到“更新 GeoData”，点一下即可。具体位置因版本而异，旧版本不一定有这个按钮。

客户端没有内置更新功能的话，也可以自己下载文件，放进它的数据目录。这个目录叫 `io.github.clash-verge-rev.clash-verge-rev`：Windows 在 `%APPDATA%` 下，macOS 在 `~/Library/Application Support/` 下，Linux 一般在 `~/.local/share/` 下。

路径记不住也没关系，设置页里点“配置目录”就能直接打开。

### 手动更新

mihomo / Clash 系列客户端需要下载两个文件：GeoIP 用 `Country.mmdb` 或 `geoip.metadb`，GeoSite 用 `geosite.dat` 或 `GeoSite.dat`。

下载地址是 `github.com/MetaCubeX/meta-rules-dat/releases`。下好以后放到 mihomo 的配置目录，覆盖同名的旧文件，重启客户端生效。

V2Ray / Xray 系列客户端需要 GeoIP 的 `geoip.dat` 和 GeoSite 的 `geosite.dat`，从 `github.com/Loyalsoldier/v2ray-rules-dat/releases` 下载。

文件放到 V2Ray/Xray 的资源目录，一般就是可执行文件所在的目录，覆盖旧文件，重启生效。

sing-box 用的是 GeoIP 的 `geoip.db` 和 GeoSite 的 `geosite.db`，下载地址是 `github.com/SagerNet/sing-geoip/releases` 和 `github.com/SagerNet/sing-geosite/releases`。

但这两个文件只有 1.12.0 之前的 sing-box 能用。sing-box 从 1.8.0 起把 GeoIP 和 Geosite 标成弃用，1.12.0 正式移除，新版本只能用 rule-set 替代。rule-set 的写法见 [sing-box 和 Clash 规则的区别](/posts/singbox-vs-clash-rules/)，迁移细节以 sing-box 官方文档为准。

### 更新频率

GeoIP 和 GeoSite 的上游项目一般每周或每月发一次新版本（比如 Loyalsoldier/geoip 是每周四）。普通用户没有必要每天更新。

正常使用的话，每 1-3 个月更新一次就够了，IP 分配和域名归属的变化并不频繁。

遇到问题的时候先更新。比如发现一个新开的国内网站走了代理，或者某个境外服务没有正确路由，先换上新的数据库文件试试，很可能新版本已经修好了。

更新代理客户端的时候，也顺带看一眼数据库文件要不要一起更新。

不用追求“实时最新”。数据库的变化是一点一点来的，隔几周更新一次不会错过什么关键变化。

## GeoSite 类别速查

下面是 GeoSite 里常用的类别名和含义，写分流规则时可以对着查：

| 类别名称 | 包含内容 | 典型用法 |
|----------|---------|---------|
| `cn` | 中国网站域名 | `GEOSITE,cn,DIRECT` |
| `geolocation-cn` | 需要用中国 DNS 解析的域名 | DNS 分流规则 |
| `geolocation-!cn` | 不应用中国 DNS 解析的域名 | DNS 分流规则 |
| `google` | Google 全系服务 | `GEOSITE,google,Proxy` |
| `youtube` | YouTube 相关域名 | `GEOSITE,youtube,Proxy` |
| `facebook` | Facebook/Meta 服务 | `GEOSITE,facebook,Proxy` |
| `twitter` | Twitter/X 服务 | `GEOSITE,twitter,Proxy` |
| `telegram` | Telegram 相关域名（不含客户端连接的 IP 段） | `GEOSITE,telegram,Proxy` |
| `netflix` | Netflix 域名 | `GEOSITE,netflix,Streaming` |
| `openai` | OpenAI/ChatGPT 域名 | `GEOSITE,openai,AI` |
| `apple` | Apple 服务 | `GEOSITE,apple,Apple` |
| `microsoft` | Microsoft 服务 | `GEOSITE,microsoft,Proxy` |
| `category-ads-all` | 广告和追踪器域名汇总 | `GEOSITE,category-ads-all,REJECT` |
| `tld-cn` | `.cn` 顶级域名 | `GEOSITE,tld-cn,DIRECT` |
| `private` | 私有域名（localhost 等） | `GEOSITE,private,DIRECT` |

注意，不同数据源支持的类别可能略有差异，以你实际用的 GeoSite 文件里有的类别为准。

不确定某个类别有没有的话，去对应项目的 GitHub 仓库翻一下目录结构吧（v2fly/domain-list-community 的类别都放在 `data` 目录下，一个文件就是一个类别）。

## 常见问题

为什么某个国内网站走了代理？一般有两个原因。一是域名不在 GeoSite 的 cn 列表里：GeoSite 覆盖面虽然广，也不可能收录每一个国内网站的域名，一些新建的网站、小众的网站，或者用了非常规域名的网站，可能就没被收进去。二是 IP 不在 GeoIP 的 CN 范围内：部分国内服务用了境外的 CDN 或服务器（比如用 Cloudflare 加速的国内网站），IP 被 GeoIP 标成了非 CN。

解决办法是手动加一条 `DOMAIN-SUFFIX` 或 `DOMAIN` 规则，把这个网站设成 DIRECT，放在 GEOSITE 和 GEOIP 规则前面。或者等数据库更新，这个网站有点知名度的话，社区贡献者迟早会把它加进列表。

GeoIP 和 GeoSite 需要同时用吗？推荐同时用。两者匹配的维度不同，正好互补。GeoSite 匹配域名，在 DNS 解析之前就能判断路由，速度更快，精度也更高（域名是确定的，一个域名只属于一个网站）。GeoIP 匹配 IP 地址，在域名规则没命中时兜底，能覆盖那些没被 GeoSite 收录的域名，只要服务器 IP 在中国就走直连。

只用 GeoSite 不用 GeoIP，可能漏掉一些没收进 cn 类别的国内域名，它们的流量会走代理。只用 GeoIP 不用 GeoSite，所有域名都得先做 DNS 解析拿到 IP 才能判断路由，效率低一些；而且某些用了境外 CDN 的国内网站可能被错误地代理。所以两者配合着用最稳妥。

数据库文件放在哪里？每个客户端都不一样。Clash Verge Rev 放在前面说的数据目录 `io.github.clash-verge-rev.clash-verge-rev` 里（Windows、macOS、Linux 各自的位置见上面更新那一节）。

v2rayN（Windows）新版本放在程序目录下的 `bin` 文件夹里（`bin/xray/` 这类子目录放的是各个内核），老版本可能直接和 v2rayN.exe 在同一个目录。

sing-box（1.12.0 之前的版本）的路径由 `route.geoip.path` 和 `route.geosite.path` 决定，留空时默认用工作目录下的 `geoip.db`、`geosite.db`。注意别和 `experimental.cache_file` 搞混，那个管的是缓存文件 `cache.db`。

具体路径一般都能在客户端的设置界面里找到，大多数客户端都有“打开配置目录”之类的入口（各家叫法不太一样）。

用了 rule-provider 还需要 GEOIP/GEOSITE 吗？可以共存，也推荐共存。rule-provider 负责特定服务的精细控制，比如单独管 Netflix、Telegram、AI 服务这些流量的路由策略；GEOSITE 和 GEOIP 负责撒一张“大网”，保证所有中国域名和中国 IP 直连、所有广告域名被屏蔽。

典型的配置结构是这样的：

```yaml
rules:
  # rule-provider 处理特定服务（精细控制）
  - RULE-SET,reject,REJECT
  - RULE-SET,netflix,Streaming
  - RULE-SET,openai,AI
  - RULE-SET,telegram,Proxy

  # GEOSITE 处理大类（宏观路由）
  - GEOSITE,cn,DIRECT

  # GEOIP 兜底（IP 层面）
  - GEOIP,CN,DIRECT

  # 最终兜底
  - MATCH,Proxy
```

这样分层，既有精细控制的灵活性，又有大范围路由当安全网。

GeoSite 和 rule-provider 的 domain behavior 有什么区别？功能上几乎一样，都是按域名来匹配流量。GeoSite 是预编译的二进制数据库，所有类别打包在一个 `geosite.dat` 文件里，加载速度极快，但改起来麻烦（要重新编译）。rule-provider 的 domain behavior 用的是纯文本格式，一个类别一个独立文件，客户端可以自动从 URL 更新，改起来也简单，文本编辑器打开就行。

不需要自定义域名列表的话，两者都能用；需要经常修改或添加域名，rule-provider 更方便；追求极致的加载速度，GeoSite 略有优势。很多配置模板也是两者混着用的：GeoSite 处理基础的 CN 直连和广告屏蔽，rule-provider 处理需要精细控制的特定服务。
