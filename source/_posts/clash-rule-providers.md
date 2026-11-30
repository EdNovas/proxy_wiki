---
title: Clash 规则集详解：rule-provider 是什么、怎么用
date: 2026-05-10
updated: 2026-11-29
categories:
  - 规则与分流
tags:
  - Clash
  - rule-provider
  - 规则集
  - 配置
  - mihomo
index_img: /images/posts/clash-rule-providers.jpg
excerpt: Loyalsoldier 规则集的 .txt 文件里装的其实是 YAML，rule-provider 要是把 format 写成 text，整个规则集就等于空的。behavior 也得和文件内容严格对应（domain、ipcidr 或 classical），否则内核没法正确解析。
---

## 为什么需要 rule-provider

分流规则是一份代理配置里最要紧的部分。哪些流量走代理、哪些直连、哪些直接屏蔽，都靠它告诉客户端。

不用 rule-provider 的话，配置文件里会写满这样的东西：

```yaml
rules:
  - DOMAIN-SUFFIX,google.com,Proxy
  - DOMAIN-SUFFIX,googleapis.com,Proxy
  - DOMAIN-SUFFIX,youtube.com,Proxy
  - DOMAIN-SUFFIX,twitter.com,Proxy
  - DOMAIN-SUFFIX,facebook.com,Proxy
  # ... 还有几千条
  - IP-CIDR,91.108.4.0/22,Proxy
  - IP-CIDR,149.154.160.0/20,Proxy
  # ... 还有几百条 IP 段
```

这样写有三个很麻烦的问题。

第一个是配置文件膨胀。一套完整的分流规则通常有几千条：GFW 屏蔽的域名、国内直连的域名和 IP 段、广告域名、各种流媒体的域名。全写进主配置，文件动辄几百 KB，打开编辑都很困难。

第二个是没法自动更新。GFW 的屏蔽列表一直在变，新的域名不断被封，旧的 IP 段也可能被释放，广告域名变得更快。规则写死在配置里，就得自己盯着这些变化逐条改，实际操作中几乎做不到。

第三个是维护成本太高。比如想把 Netflix 从通用代理组挪到单独的流媒体组，就得在几千条规则里把相关条目一条条找出来改掉。

rule-provider 的思路和浏览器的广告拦截器完全一样：拦截规则不用自己写，订阅别人维护好的列表即可。维护者会一直更新列表，客户端定期拉最新版本，规则就始终是新的。

## rule-provider 的工作原理

整个过程分加载、更新、匹配三个阶段。

先是加载。Clash 启动时，会读配置文件里 `rule-providers` 段的定义。每个 provider 按 `type` 字段决定怎么加载：`http` 类型从指定的 URL 下载规则文件，`file` 类型从本地路径读取。下载下来的文件会缓存到 `path` 指定的本地路径。

然后是更新。`http` 类型的 provider，Clash 会按 `interval` 设定的间隔重新下载一次规则文件，单位是秒。如果下载失败，比如网络不通，Clash 会继续用上一次下载成功的缓存文件，不会中断服务。

最后是匹配。有流量进来时，Clash 按 `rules` 段的顺序逐条匹配。遇到 `RULE-SET` 类型的规则，就去对应 rule-provider 加载的规则列表里查。查到了，就按这条 `RULE-SET` 指定的策略组处理；查不到，继续看下一条规则。

规则文件本身支持三种格式。text 是纯文本，每行一条规则，最直观也最通用；yaml 是 YAML 格式，规则包在 `payload` 字段里；mrs 是 mihomo 专有的二进制格式，加载速度最快，但只有 mihomo 内核支持。

## 配置方法

### 基本语法

配置分两部分：先在 `rule-providers` 段定义规则集，再在 `rules` 段里引用它们。

```yaml
rule-providers:
  google:
    type: http
    behavior: domain
    url: "https://cdn.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/google.txt"
    path: ./ruleset/google.txt
    interval: 86400
    format: yaml   # 扩展名是 .txt，内容却是 payload 列表，不能写 text

  cn-cidr:
    type: http
    behavior: ipcidr
    url: "https://cdn.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/cncidr.txt"
    path: ./ruleset/cncidr.txt
    interval: 86400
    format: yaml

rules:
  - RULE-SET,google,Proxy
  - RULE-SET,cn-cidr,DIRECT
  - MATCH,Proxy
```

### 参数详解

`type` 是加载方式。`http` 从远程 URL 下载规则文件，用公共维护的规则集就选它；`file` 从本地文件读取，适合自己写的规则，或者网络受限的环境。（mihomo 还支持 `inline`，把规则直接写在 provider 的 `payload` 里，这里不展开。）

`behavior` 是规则行为类型，也是最容易搞混的一个参数。它决定规则文件的内容按什么方式解析，三种取值对应三种不同的文件格式要求。`domain` 是每行一个域名，不带前缀只匹配该域名本身，写成 `+.google.com` 才同时匹配它和所有子域名；`ipcidr` 是每行一个 IP CIDR 段；`classical` 是每行一条完整的规则语法（带规则类型前缀）。

`url` 是规则文件的远程下载地址，只有 `type: http` 时才需要。建议用 CDN 加速地址（比如 jsdelivr），下载成功率高一些。

`path` 是本地缓存路径，下载下来的规则文件就存在这里，路径相对于 Clash 的配置目录。`http` 类型的 path 在 mihomo 里可以不填，官方文档写的是不填时会用 url 的 MD5 当文件名（`file` 类型要靠它找到文件，还是得写）。不过还是建议自己写上，缓存文件放在哪一眼就能找到。不同 provider 的 path 不能重复哦。

`interval` 是自动更新的间隔，单位是秒。`86400` 就是每 24 小时更新一次，设为 `0` 则不自动更新。

`format` 是文件格式。`text` 是纯文本，每行一条规则，最常用；`yaml` 的规则放在 `payload` 列表里；`mrs` 是 mihomo 的二进制格式，解析速度最快。

不写 `format` 时，mihomo 默认按 `yaml` 解析。

**`format` 要按文件的实际内容填，不能看扩展名。**

Loyalsoldier 的 `.txt` 文件，内容其实是 YAML（`payload:` 加 `- '…'` 列表）。如果写成 `text`，mihomo 只会逐行去掉首尾空白、跳过注释，把 `payload:` 和 `- '91.108.4.0/22'` 这样的行原样当成规则。结果全部无效，整个规则集等于是空的（扩展名和内容对不上，确实很容易看走眼）。

### 三种 behavior 的写法

三种 behavior 的区别，是新手最容易踩坑的地方。文件内容必须和声明的 behavior 严格对应，不然 Clash 没法正确解析。

domain 的文件里只写域名，不用规则类型前缀：

```text
+.google.com
+.googleapis.com
+.youtube.com
+.gstatic.com
```

`+.google.com` 会匹配 `google.com` 本身，以及 `mail.google.com`、`docs.google.com` 等所有子域名，效果相当于 DOMAIN-SUFFIX。如果只写 `google.com`，就只匹配 `google.com` 这一个域名，不含子域名。Loyalsoldier 的域名规则集里绝大多数条目都带 `+.` 前缀，就是这个原因。

在 `rules` 里引用时，直接写 `RULE-SET,google,Proxy` 即可，不用再指定匹配类型。

ipcidr 的文件里只写 IP CIDR 段：

```text
91.108.4.0/22
149.154.160.0/20
```

引用方式和 domain 一样。流量的目标 IP 落在这些 CIDR 范围里，规则就命中。

classical 的文件里写的是完整的规则语法，可以混着放多种规则类型：

```text
DOMAIN-SUFFIX,google.com
DOMAIN-KEYWORD,youtube
IP-CIDR,91.108.4.0/22,no-resolve
DOMAIN,api.openai.com
```

classical 是最灵活的，一个文件里能同时放域名规则、IP 规则、关键词规则等。代价是解析速度比 domain 和 ipcidr 略慢，因为 Clash 要逐行解析规则类型前缀。

选哪个看文件内容就行：只有域名，用 `domain`；只有 IP 段，用 `ipcidr`；混着各种类型，用 `classical`。公共规则集的文档一般会写明该用哪种 behavior。

### 在规则中引用 rule-provider

定义好 rule-provider 之后，在 `rules` 段里用 `RULE-SET` 关键字引用：

```yaml
rules:
  # 广告拦截
  - RULE-SET,reject,REJECT
  # 私有地址直连
  - RULE-SET,private,DIRECT
  # 具体服务 → 专用策略组
  - RULE-SET,openai,AI
  - RULE-SET,google,Proxy
  - RULE-SET,apple,Apple
  - RULE-SET,netflix,Streaming
  - RULE-SET,telegram,Telegram
  # 国内流量直连
  - RULE-SET,cn-domain,DIRECT
  - RULE-SET,cn-cidr,DIRECT
  - GEOIP,CN,DIRECT
  # 兜底
  - MATCH,Proxy
```

这里的顺序非常重要。Clash 从上到下逐条匹配，第一条命中的规则生效。

所以 REJECT（广告拦截）放在最前面，保证广告域名不会被后面的规则放行；具体服务的规则放在通用规则前面，免得被更宽泛的规则先截走；GEOIP 和 MATCH 放在最后兜底。

## 常用规则集推荐

这里简单介绍三个，更细的对比之前单独写过，见[常用规则集推荐与对比](/posts/popular-rulesets/)。

### [Loyalsoldier/clash-rules](https://github.com/Loyalsoldier/clash-rules)

目前最流行的 Clash 规则集项目，社区维护活跃，覆盖也全面。规则按文件分类如下：

| 文件名 | 内容 | behavior |
|--------|------|----------|
| `reject.txt` | 广告、追踪器域名 | domain |
| `direct.txt` | 国内直连域名 | domain |
| `proxy.txt` | 需要代理的域名 | domain |
| `google.txt` | Google 服务域名 | domain |
| `apple.txt` | Apple 服务域名 | domain |
| `icloud.txt` | iCloud 域名 | domain |
| `private.txt` | 私有网络域名 | domain |
| `gfw.txt` | GFW 屏蔽域名 | domain |
| `cncidr.txt` | 中国大陆 IP 段 | ipcidr |
| `telegramcidr.txt` | Telegram IP 段 | ipcidr |
| `lancidr.txt` | 局域网 IP 段 | ipcidr |

URL 的基础路径是 `https://cdn.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/`，后面接文件名即可。

格式是 YAML。文件扩展名虽然是 `.txt`，内容却是 `payload:` 列表，所以 `format` 写 `yaml`，或者干脆不写（[README](https://github.com/Loyalsoldier/clash-rules) 的示例就没写），就是不能写 `text`。

大多数用户用它就够了。规则分类清楚，文件格式统一，文档也完善。

### [MetaCubeX/meta-rules-dat](https://github.com/MetaCubeX/meta-rules-dat)

mihomo（Clash Meta）官方维护的规则数据集，提供 MRS 二进制格式。

MRS 格式的规则文件加载速度明显快于文本格式。规则数量较大、到了数万条的时候，MRS 的解析时间可以比 text 格式快数倍。

规则数据来自 v2fly/domain-list-community 和 Loyalsoldier/geoip 等上游项目，覆盖全面。它还同时提供 GeoSite 和 GeoIP 数据，可以搭配 `GEOSITE` 和 `GEOIP` 规则使用。

客户端用的是 mihomo 内核的话（Clash Verge Rev、Clash Nyanpasu 这类），建议优先考虑这个项目，加载性能最好。

### [ACL4SSR](https://github.com/ACL4SSR/ACL4SSR)

历史悠久的规则项目，最大的特点是提供预制的完整配置文件。rule-provider 定义和 rules 段都写好了，开箱即用。

它的规则分得非常细，对流媒体也有详细拆分，Netflix、Disney+、HBO、Amazon Prime Video、Spotify 等都有单独的规则文件。另外还提供适用于不同机场订阅转换服务的配置模板。社区讨论也活跃，遇到问题比较容易找到解决办法。

需要给每个流媒体单独配路由的，可以用它。比如想让 Netflix 走美国节点、Disney+ 走新加坡节点，ACL4SSR 的细粒度分类就很方便。

## 完整配置示例

下面是一套完整配置，可以直接用，也可以在它的基础上改。广告拦截、国内直连、常用海外服务分组都有，流媒体、AI 服务和 Telegram 也单独分了路由。

```yaml
# ==================== 规则集定义 ====================
rule-providers:
  # 广告拦截
  reject:
    type: http
    behavior: domain
    url: "https://cdn.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/reject.txt"
    path: ./ruleset/reject.txt
    interval: 43200
    format: yaml

  # 私有网络
  private:
    type: http
    behavior: domain
    url: "https://cdn.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/private.txt"
    path: ./ruleset/private.txt
    interval: 86400
    format: yaml

  # 国内直连域名
  cn-domain:
    type: http
    behavior: domain
    url: "https://cdn.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/direct.txt"
    path: ./ruleset/direct.txt
    interval: 86400
    format: yaml

  # 国内 IP 段
  cn-cidr:
    type: http
    behavior: ipcidr
    url: "https://cdn.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/cncidr.txt"
    path: ./ruleset/cncidr.txt
    interval: 86400
    format: yaml

  # Google 服务
  google:
    type: http
    behavior: domain
    url: "https://cdn.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/google.txt"
    path: ./ruleset/google.txt
    interval: 86400
    format: yaml

  # Apple 服务
  apple:
    type: http
    behavior: domain
    url: "https://cdn.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/apple.txt"
    path: ./ruleset/apple.txt
    interval: 86400
    format: yaml

  # iCloud
  icloud:
    type: http
    behavior: domain
    url: "https://cdn.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/icloud.txt"
    path: ./ruleset/icloud.txt
    interval: 86400
    format: yaml

  # Telegram IP 段
  telegram-cidr:
    type: http
    behavior: ipcidr
    url: "https://cdn.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/telegramcidr.txt"
    path: ./ruleset/telegramcidr.txt
    interval: 86400
    format: yaml

  # 流媒体 - Netflix
  netflix:
    type: http
    behavior: classical
    url: "https://cdn.jsdelivr.net/gh/ACL4SSR/ACL4SSR@master/Clash/Providers/Ruleset/Netflix.yaml"
    path: ./ruleset/netflix.yaml
    interval: 86400

  # 流媒体 - Disney+
  disney:
    type: http
    behavior: classical
    url: "https://cdn.jsdelivr.net/gh/ACL4SSR/ACL4SSR@master/Clash/Providers/Ruleset/DisneyPlus.yaml"
    path: ./ruleset/disney.yaml
    interval: 86400

  # AI 服务 (OpenAI, Claude 等)
  ai-services:
    type: file
    behavior: classical
    path: ./ruleset/ai-services.txt
    format: text

  # GFW 列表
  gfw:
    type: http
    behavior: domain
    url: "https://cdn.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/gfw.txt"
    path: ./ruleset/gfw.txt
    interval: 86400
    format: yaml

  # 需要代理的域名
  proxy-domain:
    type: http
    behavior: domain
    url: "https://cdn.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/proxy.txt"
    path: ./ruleset/proxy.txt
    interval: 86400
    format: yaml

# ==================== 分流规则 ====================
rules:
  # 1. 广告拦截 - 最高优先级
  - RULE-SET,reject,REJECT

  # 2. 私有地址和局域网 - 必须直连
  - RULE-SET,private,DIRECT

  # 3. AI 服务 - 单独分组，方便切换节点地区
  - RULE-SET,ai-services,AI

  # 4. 流媒体 - 单独分组，走专用解锁节点
  - RULE-SET,netflix,Streaming
  - RULE-SET,disney,Streaming

  # 5. Telegram - 基于 IP 段匹配
  #    加 no-resolve：否则走到这里的每个域名请求都要先用 nameserver 解析一次（fake-ip 模式也一样）
  - RULE-SET,telegram-cidr,Telegram,no-resolve

  # 6. Google 服务
  - RULE-SET,google,Proxy

  # 7. Apple 服务 - 国内 CDN 可直连，部分服务需要代理
  - RULE-SET,apple,Apple
  - RULE-SET,icloud,Apple

  # 8. 国内域名和 IP - 直连
  - RULE-SET,cn-domain,DIRECT
  - RULE-SET,cn-cidr,DIRECT,no-resolve

  # 9. GFW 列表和通用代理域名
  - RULE-SET,gfw,Proxy
  - RULE-SET,proxy-domain,Proxy

  # 10. GeoIP 兜底 - 中国 IP 直连
  - GEOIP,CN,DIRECT

  # 11. 最终兜底 - 未匹配的流量走代理
  - MATCH,Proxy
```

Netflix 和 Disney+ 这两个没写 `format`，按默认的 yaml 解析，和 ACL4SSR 的 `.yaml` 文件正好对得上。

`ai-services` 用的是 `type: file`，这个文件需要我们自己手动创建。内容可以参考下面这份，保存为 `./ruleset/ai-services.txt` 即可：

```text
DOMAIN-SUFFIX,openai.com
DOMAIN-SUFFIX,ai.com
DOMAIN-SUFFIX,chatgpt.com
DOMAIN-SUFFIX,oaistatic.com
DOMAIN-SUFFIX,oaiusercontent.com
DOMAIN-SUFFIX,anthropic.com
DOMAIN-SUFFIX,claude.ai
DOMAIN-SUFFIX,claude.com
DOMAIN-SUFFIX,googleapis.com
DOMAIN-SUFFIX,gemini.google.com
DOMAIN-SUFFIX,bard.google.com
DOMAIN-SUFFIX,deepmind.google
DOMAIN-SUFFIX,copilot.microsoft.com
DOMAIN-SUFFIX,perplexity.ai
```

配置里还引用了 `AI`、`Streaming`、`Telegram`、`Apple` 这些策略组名，需要在 `proxy-groups` 段里自己定义。每个组具体放哪些节点，取决于你用的代理服务提供商。

## 自定义规则集

公共规则集能覆盖绝大多数场景，但总有些个性化的需求，得自己写规则（更多写法见[如何自定义规则](/posts/custom-rules/)）。

### 创建自定义规则文件

以公司内网域名直连为例，新建一个纯文本的 `company.txt`：

```text
internal.mycompany.com
gitlab.mycompany.com
jira.mycompany.com
wiki.mycompany.com
vpn.mycompany.com
```

这几行都没加 `+.`，所以只匹配这几个域名本身。想把子域名也一起匹配上，写成 `+.mycompany.com` 这样即可。

### 在配置中引用

本地文件这样写：

```yaml
rule-providers:
  company:
    type: file
    behavior: domain
    path: ./ruleset/company.txt
    format: text

rules:
  - RULE-SET,company,DIRECT
  # ... 其他规则
```

如果把文件托管到 GitHub 或者自己的服务器上，就换成 `http` 类型：

```yaml
rule-providers:
  company:
    type: http
    behavior: domain
    url: "https://raw.githubusercontent.com/yourname/rules/main/company.txt"
    path: ./ruleset/company.txt
    interval: 86400
    format: text
```

### 用法举例

比如游戏加速。有些游戏的服务器 IP 需要走特定节点，才能拿到最低的延迟。可以建一个 `gaming.txt`，behavior 用 ipcidr，把游戏服务器的 IP 段路由到延迟最低的节点组。

再比如开发工具。GitHub、npm、Docker Hub 这些开发相关服务的域名，可以集中放进一个规则文件，路由到稳定性最好的节点。

还有内容过滤。除了用公共的广告拦截规则，也可以自己建一个屏蔽列表，把不想看到的域名加进去，策略用 REJECT。

## 常见问题

rule-provider 下载失败怎么办？这是最常见的“先有鸡还是先有蛋”问题：下载规则文件需要代理，但规则文件还没下载完，代理又没法正常工作。

可以换成 CDN 或加速地址，不用去连 GitHub raw 域名。jsdelivr（`cdn.jsdelivr.net`）是 CDN，但各个子域在不同地区、不同时期的可达性时好时坏，`cdn.jsdelivr.net` 不行的话，可以换 `fastly.jsdelivr.net`、`testingcf.jsdelivr.net` 试试。

ghproxy（`ghproxy.com`）这类是公共的 GitHub 加速代理，域名变动频繁，用前先确认能不能访问（`ghproxy.com` 写这篇时会跳转到 `ghfast.top`）。

也可以手动下载。先通过别的方式（比如已经能翻墙的手机）把规则文件下下来，放到 `path` 指定的本地路径，再把 `type` 改成 `file`。

还可以先用精简配置启动。第一次用的时候，先拿一个精简的配置（不含 rule-provider，只有几条基本规则）连上代理，再切换到带 rule-provider 的完整配置。

另外，很多机场的订阅链接已经内置了 rule-provider 配置，用的也是能访问到的 CDN 地址，直接导入即可。

mihomo 的 rule-provider 还支持 `proxy` 字段，用来指定下载和更新经过哪个代理。

规则集多久更新一次合适？看规则集的类型。广告拦截规则（reject）建议 12 小时（`43200` 秒），广告域名变得快，更新勤一点拦截效果更好。常规分流规则（direct、proxy、gfw 等）24 小时（`86400` 秒）足够，这类规则变化频率比较低。IP 段规则（cncidr、telegramcidr 等）24-72 小时都可以，IP 段的分配变化很慢。自定义规则（本地文件）设为 `0` 即可，由自己手动维护。

interval 也别设得太小，像每小时更新一次这种就不建议。频繁下载不光浪费带宽，还可能触发 CDN 的速率限制，反而下载失败。

domain 和 classical behavior 选哪个？优先用 domain 或 ipcidr，原因有三个。

一是解析速度更快。domain 和 ipcidr 的规则文件格式简单，Clash 可以把它们高效地加载进内存里的哈希表或前缀树，查询复杂度接近 O(1)。classical 包含多种规则类型，只能逐条线性匹配，效率低一些。

二是文件更小。domain 文件每行只有一个域名，不需要 `DOMAIN-SUFFIX,` 前缀，文件体积小，下载也快。

三是不容易出错。格式简单，手动编辑的时候就不容易写错。

必须用 classical 的情况是：规则文件里混着不同类型的规则（域名 + IP + 关键字），或者规则来源只提供 classical 格式。ACL4SSR 项目的部分规则文件就是 classical 格式。

规则集之间冲突了怎么办？所谓冲突，就是同一个域名或 IP 出现在好几个 rule-provider 的规则列表里，而这些 rule-provider 对应的是不同的策略组。

Clash 的处理方式是先匹配先生效（first match wins），`rules` 段里排在前面的 `RULE-SET` 优先级更高。

比如 `youtube.com` 同时出现在 `google.txt` 和 `proxy.txt` 里。如果 `rules` 里先写了 `RULE-SET,google,Proxy`，再写 `RULE-SET,proxy-domain,Proxy`，YouTube 会命中 Google 的规则。两者策略相同时没有实际影响；策略不同的话，调整 `rules` 里的顺序即可。

再比如 Netflix 的域名同时出现在 `netflix` 规则集和通用的 `proxy-domain` 规则集里。把 `RULE-SET,netflix,Streaming` 放到 `RULE-SET,proxy-domain,Proxy` 前面，Netflix 就会走 Streaming 组，不走通用的 Proxy 组。

排查的时候，在 Clash 的日志或连接面板里看看某个域名命中了哪条规则即可。[Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev) 的“连接”页面会显示每个连接匹配的规则名称和策略组，查冲突很方便。直接跑内核的，用 Web 面板的连接页也能看到，见[mihomo 的 Web 控制面板](/posts/clash-dashboard/)。更多配置细节可以参考 [mihomo 官方文档](https://wiki.metacubex.one/)。

使用 MRS 格式要注意什么呢？MRS（Meta Rule Set）是 mihomo 引入的二进制规则格式，加载速度最快，但有几个限制：只有 mihomo 内核支持，原版 Clash Premium 和其他内核都用不了；没法直接用文本编辑器查看或编辑文件内容；需要用 mihomo 提供的工具（`mihomo convert-ruleset`）把文本规则编译成 MRS 格式。另外官方文档写明，MRS 目前只支持 `domain` 和 `ipcidr` 两种 behavior，classical 的规则集转不了。

如果客户端基于 mihomo 内核（Clash Verge Rev、Clash Nyanpasu 等），而且规则集比较多、总条目到了数万条这个级别，换成 MRS 格式可以明显缩短启动时加载规则的时间。规则条目不多的话，text 格式已经够快，差异可以忽略。

能同时用 GEOSITE/GEOIP 和 rule-provider 吗？可以，两者并不冲突。`GEOSITE` 和 `GEOIP` 是 Clash 内置的规则类型，用预编译的数据库来匹配；`RULE-SET` 则引用外部的 rule-provider 文件（这两个数据库之前单独写过，见[GeoIP / GeoSite 数据库](/posts/geoip-geosite/)）。

实际配置里常见的搭配是：需要精细控制的服务（Netflix、Telegram、AI 等）交给 rule-provider，再用 `GEOIP,CN,DIRECT` 作为中国 IP 的兜底规则，两者互相补充。
