---
title: 什么是分流规则？为什么需要它
date: 2026-05-10
updated: 2026-11-29
categories:
  - 规则与分流
tags:
  - 分流
  - 规则
  - Clash
  - 路由
  - 配置
index_img: /images/posts/what-are-rules.jpg
excerpt: 全部走代理的话，国内网站要绕境外一圈，流量白白扣掉，银行和微信支付还可能因为境外 IP 要验证。分流规则从上往下逐条比对、命中即停，没匹配上的交给 MATCH 兜底，订阅自带的规则对大多数人已经够用。
---

## 前言

分流规则决定了哪些流量走代理、哪些直连、哪些走特定节点。它是代理客户端的核心能力之一，上网速度、稳定性和使用体验都直接受它影响。

配置文件里那一长串 `rules` 看着吓人，逻辑其实很简单，刚入门的话从头看下去即可。

## 全部走代理的问题

很多刚接触科学上网的人会有一个很直接的想法：既然代理能打开被墙的网站，那把所有流量都走代理不就完了？

听起来没毛病，真这么用就会发现不少问题。

第一个是国内网站会变慢。访问百度、淘宝、B站这些国内网站时，如果也走代理，数据包的路线就变成了：你的设备 → 境外代理服务器 → 国内目标网站 → 境外代理服务器 → 你的设备。

本来一步就到的事，现在绕了一大圈。延迟从几毫秒变成几十甚至上百毫秒，打开网页能明显感觉到慢。

第二个是浪费代理流量。大多数机场按流量计费，看B站、刷抖音这些国内流量要是全走代理，每月几十 GB 很快就用完了。这些流量本来就不需要代理，钱花得很冤。如果流量已经用得很快，可以看[代理流量用得太快怎么查](/posts/traffic-usage/)。

第三个是部分国内服务可能出问题。一些网站和 App 会检查用户的 IP 地址，发现你是从境外 IP 来的，可能会触发安全验证、限制功能，甚至直接拒绝服务。比如微信支付、银行网银、政务服务网站，用境外 IP 访问可能导致账户异常，或者要你额外验证。

第四个是安全和隐私。银行网站、政务网站这类涉及敏感操作的服务，最好走直连。这些流量没必要、也不应该经过第三方的代理服务器。

所以正确的做法是只代理需要代理的流量，其他一律直连，这就是分流要做的事。

## 分流的基本逻辑

你的设备发出的每一个网络请求，都有一个明确的目标：一个域名（比如 `google.com`），或者一个 IP 地址（比如 `142.250.80.46`）。

代理客户端会拦下这些请求，拿目标信息和一串规则逐条比对。找到第一条匹配的规则，就按这条规则指定的方式处理。

处理方式通常有三种。PROXY 是交给代理服务器转发，用于被墙的、或者需要境外 IP 的网站；DIRECT 是直连，不经过代理，国内网站和不需要代理的服务走这个；REJECT 是直接丢掉这个请求，一般用来拦广告和保护隐私。

规则的匹配顺序是从上到下、逐条检查、命中即停。和看餐厅菜单差不多，从第一行往下看，看到想吃的就点单，不会再往下翻了。

看一个简化的例子：

```
规则1: DOMAIN-SUFFIX,google.com → Proxy     ← 访问 Google，走代理
规则2: DOMAIN-SUFFIX,baidu.com → Direct     ← 访问百度，直连
规则3: GEOIP,CN → Direct                    ← 目标 IP 属于中国，直连
规则4: MATCH → Proxy                        ← 以上都没匹配，走代理（兜底）
```


访问 `mail.google.com` 时，客户端从第一条开始查：`google.com` 是不是 `mail.google.com` 的后缀？是，匹配成功。于是这个请求走代理，后面的规则不再看。

访问 `www.baidu.com` 时，第一条对不上（后缀不是 `google.com`），继续看第二条：`baidu.com` 是不是 `www.baidu.com` 的后缀？是，匹配成功，走直连。

![Clash Verge 规则界面](/images/inline/clash-rules-tab.webp)
*图片来源：[Clash Verge](https://clashverge.net/)*

访问一个规则里没写到的境外网站时，前面的域名规则都对不上。客户端查到第三条 `GEOIP,CN`，看目标 IP 属于哪个国家，不是中国就继续往下，最后命中第四条 `MATCH`（匹配一切），走代理。

分流的核心逻辑就这么多。

## 常用的规则类型

不同客户端支持的规则类型略有差异，但下面这几类，几乎所有主流客户端（比如 [mihomo](https://github.com/MetaCubeX/mihomo)）都支持。

规则的基本写法是“类型,匹配内容,策略”。

下面例子里的 Proxy、Direct 是为了好读。真写进 mihomo 配置时，Proxy 要换成你自己的策略组名，直连和拒绝要写成全大写的 `DIRECT`、`REJECT`（策略名区分大小写，写成 `Direct` 加载配置时会报错，提示找不到这个策略）。

### 域名规则

域名规则是最常用、也最精准的一类，按请求的目标域名来决定怎么走。

DOMAIN 是精确匹配，只认完全相同的域名，子域名不算。

```
DOMAIN,www.google.com,Proxy
```

这条只匹配 `www.google.com`，`mail.google.com` 和 `google.com` 都不会命中。需要精确控制某一个具体域名的时候用它。

DOMAIN-SUFFIX 是后缀匹配，指定的域名和它所有的子域名都算，实际使用中最常见的就是它。

```
DOMAIN-SUFFIX,google.com,Proxy
```

这条会匹配 `google.com`、`www.google.com`、`mail.google.com`、`drive.google.com` 等所有以 `google.com` 结尾的域名（按点分隔的层级算，`content-google.com` 这种只是字符串结尾相同的不算）。

绝大多数情况下，想代理一个网站，用 `DOMAIN-SUFFIX` 就够了。

DOMAIN-KEYWORD 是关键词匹配，域名里只要包含这个词就算。

```
DOMAIN-KEYWORD,google,Proxy
```

这条会匹配所有域名里带 `google` 的请求，`www.google.com`、`googleapis.com`、`googleusercontent.com` 都会命中。

它的覆盖面很广，但也可能误伤：如果哪个国内网站的域名碰巧带了这个词，也会被拉去走代理，用的时候留意一下哦。

### IP 规则

有些请求的目标直接就是 IP 地址，没有域名（有些应用或服务就是这么连的）。还有些时候，你想按目标服务器所在的国家来分流。这两种情况就要用 IP 规则。

IP-CIDR 匹配一段 IP 地址范围，CIDR 是表示 IP 段的标准写法。

```
IP-CIDR,149.154.160.0/20,Proxy,no-resolve
```

这条匹配 `149.154.160.0` 到 `149.154.175.255` 之间的 IP。例子里这段是 Telegram 官方公布的 IP 段之一，完整列表以 [core.telegram.org/resources/cidr.txt](https://core.telegram.org/resources/cidr.txt) 为准。只写这一条覆盖不了 Telegram 的全部服务器，完整写法见 [Telegram 代理与分流规则](/posts/telegram-proxy-guide/)。

末尾的 `no-resolve` 意思是：目标是域名的请求查到这条规则时，不会专门为它去做 DNS 解析；手上没有现成的解析结果，就当作不匹配，继续往下查。

GEOIP 按目标 IP 对应的国家或地区代码来匹配。

```
GEOIP,CN,Direct
```

意思是目标 IP 属于中国就直连。这条拿来兜底非常实用，就算某个国内网站没被其他规则命中，只要它的服务器在中国，也会被这条捞住走直连。

客户端内置了 IP 地理位置数据库（通常是 MaxMind 的 GeoIP 数据库或 GeoLite2），查一下数据库就知道这个 IP 属于哪个国家。数据库从哪来、怎么更新，见 [GeoIP / GeoSite 数据库](/posts/geoip-geosite/)。更多规则类型的说明，可以查 [mihomo 官方文档](https://wiki.metacubex.one/)。

### 进程规则

进程规则不管你访问的目标是什么，只看请求是哪个应用程序发出来的。

```
PROCESS-NAME,telegram.exe,Proxy
PROCESS-NAME,wechat.exe,Direct
```

第一条的意思是，只要是 Telegram 这个程序发出的请求，不管连的是什么地址，全部走代理。第二条让微信的所有流量都直连。

有些程序连的地址不固定，或者很难用域名、IP 规则覆盖全，这时候用进程规则可以一刀切地解决。

注意进程规则需要客户端有读取进程信息的权限，在移动设备上的支持可能受限（mihomo 文档里写了安卓上可以用它匹配应用包名）。Windows 和 macOS 上通常都能正常工作。

### 其他规则

RULE-SET 引用的是规则集（Rule Provider），也就是把大量规则打包成一个外部文件或者在线列表，客户端定期从 URL 下载更新。

```
RULE-SET,https://example.com/proxy-list.yaml,Proxy
```

注意上面只是示意。在 mihomo 里，`RULE-SET` 后面跟的是 `rule-providers` 里定义好的规则集名字，不能直接填 URL，URL 写在 rule-provider 的配置里。

规则集的好处是不用自己维护成百上千条规则。社区维护的规则集会持续更新，新被墙的网站、新的广告域名会被及时加进去，这也是目前最推荐的规则管理方式。具体怎么配，单独写了一篇：[Clash 规则集详解](/posts/clash-rule-providers/)。

`MATCH` 是兜底规则，匹配一切请求，不做任何条件判断。它放在最后一条，接住前面所有规则都没命中的流量。

```
MATCH,Proxy
```

意思就是“前面的规则都没匹配上，那就走代理”。也可以写成 `MATCH,Direct`，让默认行为变成直连，这个看自己的习惯和需求吧。

`MATCH` 设成代理，相当于“宁可多代理，也不漏掉需要代理的”；设成直连，就是“宁可多直连，也不浪费代理流量”。两种各有取舍，后面那个典型方案用的是前一种（前面再放一条 GEOIP 规则把国内 IP 兜住）。

DST-PORT 和 SRC-PORT 按目标端口或源端口来匹配。使用场景不多，一般是特殊用途。

```
DST-PORT,22,Direct
```

这条表示所有目标端口是 22（SSH）的流量都走直连。

## 代理策略组（Proxy Groups）

前面讲的规则，最后都指向一个“策略”：Proxy、Direct 或 Reject。但“走代理”这件事还能再细一点：你手上可能有好几个节点，该用哪一个呢？

策略组（Proxy Group）就是管这个的。它是一组代理节点，加上一种选择方式。规则指向策略组，再由策略组决定最后用哪个节点。

### select（手动选择）

最直观的一种，自己从列表里挑一个节点。

```yaml
- name: "Overseas"
  type: select
  proxies: [HK-01, HK-02, JP-01, US-01, SG-01]
```

适合对节点有明确偏好的人。比如你知道某个香港节点速度最好，手动选它就行。

### url-test（自动选最快）

客户端定期测组里所有节点访问指定 URL 的延迟，自动用延迟最低的那个。

```yaml
- name: "Auto-Fast"
  type: url-test
  proxies: [HK-01, HK-02, JP-01, US-01]
  url: http://www.gstatic.com/generate_204
  interval: 300
```

`interval: 300` 表示每 300 秒（5 分钟）测一次。当前节点变慢了，客户端会自动切到更快的节点。这是懒人首选，设置好之后基本不用管。

### fallback（故障转移）

按列表顺序，优先用第一个可用的节点。第一个挂了，自动切到第二个，依此类推。

```yaml
- name: "Reliable"
  type: fallback
  proxies: [HK-01, HK-02, JP-01]
  url: http://www.gstatic.com/generate_204
  interval: 300
```

它和 url-test 的区别在于，fallback 不追求最快，只要能用就行，当前节点不可用了才会切换。适合更看重稳定的人。

### load-balance（负载均衡）

把流量分散到组里的多个节点上，免得单个节点负载太高。

```yaml
- name: "Balance"
  type: load-balance
  proxies: [HK-01, HK-02, HK-03]
  strategy: consistent-hashing
```

一般用户用到 load-balance 的场景不多，它更适合有大量并发连接需求的人。

### 策略组的嵌套

实际配置里，策略组是可以嵌套的，一个策略组的成员可以是另一个策略组：

```
规则                    → 策略组              → 实际节点
google.com              → "Overseas" (select)  → [Auto-HK, Auto-JP, Auto-US, Direct]
netflix.com             → "Streaming" (select) → [US-Netflix, SG-Netflix]
openai.com / claude.ai  → "AI-Services" (select) → [US-01, JP-01]
baidu.com               → DIRECT
```

访问 Google 时，流量进入“Overseas”策略组。你可以在“Auto-HK”（自动选最快的香港节点）、“Auto-JP”（自动选最快的日本节点）这些子组之间手动切换。

访问 Netflix 时进入“Streaming”策略组。Netflix 对 IP 限制得很严，所以这里放的是专门能解锁 Netflix 的节点。

访问 OpenAI 或 Claude 时进入“AI-Services”策略组。这些 AI 服务对 IP 所在地区有要求，得用特定地区的节点。

访问百度这类国内网站，就走直连。

这样分层以后，不同类型的流量就能用不同的节点策略，结构也清楚。

## 一个典型的分流方案

把前面讲的组合起来，一份实际的分流配置大概长这样：

```yaml
rules:
  # 第一层：广告拦截（优先级最高）
  - RULE-SET,reject-list,REJECT

  # 第二层：国内直连
  - RULE-SET,cn-direct,DIRECT
  - DOMAIN-SUFFIX,cn,DIRECT
  - DOMAIN-SUFFIX,com.cn,DIRECT

  # 第三层：流媒体（需要特定地区节点）
  - RULE-SET,netflix,Streaming
  - RULE-SET,disney,Streaming
  - RULE-SET,youtube,Overseas

  # 第四层：AI 服务（需要特定节点）
  - RULE-SET,openai,AI-Services
  - RULE-SET,claude,AI-Services

  # 第五层：其他常见代理需求
  - RULE-SET,telegram,Overseas
  - RULE-SET,twitter,Overseas
  - RULE-SET,google,Overseas

  # 第六层：兜底
  - GEOIP,CN,DIRECT
  - MATCH,Overseas
```

这里的 `reject-list`、`cn-direct`、`netflix` 这些是 rule-provider 的名字，`Streaming`、`Overseas`、`AI-Services` 是策略组名，都要先在配置里定义好，不然加载配置时会报错。

从上往下看，最先处理的是广告：已知的广告域名和追踪器直接拒绝，一点带宽都不浪费。

然后是国内流量，已知的国内域名直连，不走代理。

接着是有特殊需求的境外流量。流媒体和 AI 服务要用特定地区的节点，分别指向各自的策略组。

再往下是其他常见的境外流量，Google、Telegram、Twitter 这些常用服务走通用的“Overseas”策略组。

最后兜底：用 GEOIP 保证所有中国 IP 直连，剩下所有没命中的流量走代理。

## 分流规则从哪来

作为普通用户，没必要、也不应该自己一条条手写几千条规则。

很多机场的订阅链接里已经包含了基本的分流规则，导入订阅后，客户端会自动用上。对大多数人来说，这些自带的规则就够用了。

开源社区也维护着大量高质量的规则集（Rule Providers），覆盖各种常见网站和服务。比较知名的有这几个：[Loyalsoldier clash-rules](https://github.com/Loyalsoldier/clash-rules) 是基于 v2ray/Clash 的规则集，分类清晰，更新及时；[ACL4SSR](https://github.com/ACL4SSR/ACL4SSR) 是老牌规则集项目，适用于 Clash 系列客户端，提供多种预配置方案；blackmatrix7 覆盖面很广，按应用和服务分类。

这些规则集一般以在线 URL 的形式提供，在客户端配置里引用它们的地址即可，客户端会自动下载、定期更新。几套规则集的对比见[常用规则集推荐与对比](/posts/popular-rulesets/)。

现有规则没覆盖到的网站，可以自己加自定义规则。比如一个小众网站被墙了，但哪个规则集里都没有，手动加一条 `DOMAIN-SUFFIX` 规则就解决了。

另外，一些客户端软件自带默认的分流规则或规则模板，比如 Clash Verge Rev 提供了内置的规则配置模板，新手可以直接用。

## 常见问题

规则是不是越多越好？并不是。规则的数量直接影响匹配速度，每个请求都要从第一条规则开始逐条检查，规则越多，查得越久。现在的设备扛几千条规则没什么压力，但组织得好的规则集，要比一大堆杂乱的规则高效得多。

更好的做法是用规则集，别把所有规则都直接写进配置文件。规则集在加载时会被优化成高效的数据结构，匹配速度比逐条检查快得多。

规则顺序重要吗？非常重要。分流规则是“先到先得”的，第一条匹配上的规则决定流量去哪，后面的规则不会再查。举个例子：

```
规则1: DOMAIN-KEYWORD,google,Proxy
规则2: DOMAIN-SUFFIX,google.cn,Direct
```

访问 `google.cn`（谷歌中国）时，规则1会先匹配上，因为域名里包含“google”这个关键词，结果 `google.cn` 走了代理。但 `google.cn` 本来是可以直连访问的国内服务，走代理反而变慢了。正确的做法是把更具体的规则放在更通用的规则前面：

```
规则1: DOMAIN-SUFFIX,google.cn,Direct    ← 具体规则在前
规则2: DOMAIN-KEYWORD,google,Proxy       ← 通用规则在后
```

记住两条就行：具体规则在前，通用规则在后；`MATCH` 永远放最后一条。

怎么知道某个网站走了代理还是直连？大多数代理客户端都有连接日志，可以实时看到每个请求匹配了哪条规则、最后走的是代理还是直连。

以 Clash Verge Rev 为例，在“连接”（Connections）页面里能看到所有活跃的网络连接，每条都会显示目标地址、匹配的规则、用的策略组和具体节点。哪个网站走得和预期不一样，在这里很快就能找到原因。其他客户端也有类似功能：v2rayN 有日志面板，Surge 有请求查看器，Shadowrocket 有日志页面。

机场订阅已经带了规则，还需要自己配吗？大多数人用机场自带的规则就足够应付日常了，常见国内网站直连、常见国外网站代理，一般都已经写好。

需要自己动手的情况，通常是某个网站分流不对（该直连的走了代理，或者该代理的直连了）、想让特定服务走特定地区的节点（比如 Netflix 走美国节点）、想加广告拦截规则，或者有些小众需求机场默认规则没覆盖。遇到这些，在现有规则的基础上加几条自定义规则就够了，不用从头配一整套，具体加法见[如何自定义规则](/posts/custom-rules/)。

不同客户端的规则语法一样吗？大体相同，细节上有差异。`DOMAIN-SUFFIX`、`DOMAIN`、`IP-CIDR`、`GEOIP`、`MATCH` 这些基本规则类型，在 Clash、Surge、Shadowrocket、Quantumult X 等主流客户端里都通用，差异主要在配置文件格式（YAML、JSON，或者各家自己的格式）和一些高级规则类型上。

如果你用的是机场提供的订阅链接，客户端一般会自动转换成适合自己的格式，不用手动处理这些差异。
