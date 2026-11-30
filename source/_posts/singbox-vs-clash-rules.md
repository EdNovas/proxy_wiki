---
title: Sing-box 的路由规则与 Clash 规则的区别
date: 2026-05-10
updated: 2026-11-29
categories:
  - 规则与分流
tags:
  - Sing-box
  - Clash
  - 规则
  - 路由
  - 对比
index_img: /images/posts/singbox-vs-clash-rules.jpg
excerpt: "Sing-box 的规则是 JSON 对象，同一字段里的多个值是 OR、不同字段之间是 AND，mihomo 则一行一条 TYPE,VALUE,POLICY。MRS 和 SRS 只差一个字母却互不兼容，MetaCubeX/meta-rules-dat 两种格式都提供。"
---

## 前言

一直用 Clash 系列客户端的话，可能从来没在意过规则格式，反正配置文件复制粘贴就能用嘛。

但 Sing-box 这几年发展得很快，NekoBox、Hiddify 这些客户端都是基于 Sing-box 内核的。换过去以后会发现，原来在 Clash 上跑得好好的规则，搬到 Sing-box 上完全不通用。

两边除了格式不同，路由规则的设计思路从根上就不一样。把这些差异弄清楚，在两个生态之间切换会轻松很多，挑客户端的时候心里也更有数。两个内核本身的区别之前写过，这里不再重复，见 [V2Ray vs Xray vs Sing-box：核心的区别与演进](/posts/core-comparison/)。

## Clash 的规则体系

### 配置格式：YAML

Clash 系列（包括 mihomo / Clash.Meta）的配置文件用 YAML。YAML 靠缩进表示层级，人读起来很舒服，但对缩进和格式十分敏感（缩进错一格就可能报错）。

一段常见的 Clash 规则长这样：

```yaml
rules:
  - DOMAIN-SUFFIX,google.com,Proxy
  - DOMAIN-SUFFIX,github.com,Proxy
  - DOMAIN-KEYWORD,facebook,Proxy
  - IP-CIDR,91.108.0.0/16,Proxy
  - GEOIP,CN,DIRECT
  - MATCH,Proxy
```

每条规则就是一个字符串，格式是 `类型,值,策略`，三个字段用逗号隔开。规则从上往下逐条匹配，命中一条就停。

### 规则类型

Clash 常用的规则类型里，域名类有 `DOMAIN`、`DOMAIN-SUFFIX`、`DOMAIN-KEYWORD` 三种，分别是精确匹配、后缀匹配和关键词匹配。IP 类有匹配 IPv4/IPv6 地址段的 `IP-CIDR` / `IP-CIDR6`，还有按 IP 地理位置匹配的 `GEOIP`。

`GEOSITE` 按域名分类匹配，这个是 mihomo 特有的。另外还有按进程名匹配的 `PROCESS-NAME`、引用外部规则集的 `RULE-SET`，以及兜底用的 `MATCH`。

mihomo 还有 `AND`、`OR`、`NOT` 三种逻辑规则，可以把几个条件拼成一条规则；`SUB-RULE` 则是条件命中以后，转到一组子规则里继续匹配。

### Rule Provider（外部规则集）

Clash 用 `rule-providers` 加载外部规则文件。我们在配置里定义一个 provider，写上 URL 和文件类型，客户端会自动下载并缓存：

```yaml
rule-providers:
  google:
    type: http
    behavior: domain
    url: "https://example.com/google-domains.yaml"
    path: ./ruleset/google.yaml
    interval: 86400

rules:
  - RULE-SET,google,Proxy
```

`behavior` 告诉客户端这个文件里装的是什么：`domain` 是纯域名列表，`ipcidr` 是 IP 段列表，`classical` 是混合类型。

Rule Provider 文件本身也是一个 YAML 格式的列表：

```yaml
payload:
  - DOMAIN-SUFFIX,google.com
  - DOMAIN-SUFFIX,googleapis.com
  - DOMAIN-SUFFIX,googleusercontent.com
  - DOMAIN,translate.google.com
```

mihomo 还支持 MRS 二进制格式，加载更快。Rule Provider 的细节之前单独写过，见 [Clash 的 Rule Provider 详解](/posts/clash-rule-providers/)。

### GeoIP / GeoSite

Clash 内置 `geoip.dat` 和 `geosite.dat` 两个数据库文件，GeoIP 也可以换成 MaxMind 的 mmdb 格式，用 `GEOIP` 和 `GEOSITE` 规则直接调用即可。原理见 [GeoIP / GeoSite 数据库](/posts/geoip-geosite/)。

```yaml
rules:
  - GEOSITE,google,Proxy
  - GEOSITE,cn,DIRECT
  - GEOIP,CN,DIRECT
```

这种写法好在简洁，不用单独定义 rule-providers，规则直接写在配置文件里即可。

## Sing-box 的规则体系

### 配置格式：JSON

Sing-box 的配置文件用 JSON。JSON 是严格的结构化格式，每个字段的类型都是定好的，不会有 YAML 那种缩进出错的问题。

代价是读起来、改起来都没有 YAML 顺手（括号和逗号一多就容易看花眼）。

一段常见的 Sing-box 路由配置：

```json
{
  "route": {
    "rules": [
      {
        "domain_suffix": [".google.com", ".googleapis.com"],
        "outbound": "proxy"
      },
      {
        "domain_keyword": ["facebook"],
        "outbound": "proxy"
      },
      {
        "ip_cidr": ["91.108.0.0/16"],
        "outbound": "proxy"
      },
      {
        "geoip": ["cn"],
        "outbound": "direct"
      }
    ],
    "final": "proxy"
  }
}
```

注意例子里的 `geoip` 字段只有老版本能用。Sing-box 从 1.8.0 起把 GeoIP 和 Geosite 标成了弃用，1.12.0 已经移除（见官方的[弃用说明](https://sing-box.sagernet.org/deprecated/)），新版本要换成后面讲的 rule_set。

和 Clash 一行一个字符串的写法不同，Sing-box 的每条规则都是一个独立的 JSON 对象，里面放匹配条件和出站。这样写有个好处：一条规则里可以同时放好几个匹配条件。

### 规则类型

Sing-box 常用的规则字段，域名用 `domain` / `domain_suffix` / `domain_keyword` / `domain_regex`，IP 段用 `ip_cidr`，进程用 `process_name` / `process_path`，端口用 `port` / `port_range`。

`protocol` 按协议类型匹配，比如 QUIC、STUN；`network` 按网络类型匹配，分 TCP 和 UDP；`rule_set` 用来引用外部规则集。

另外还有按 IP 地理位置匹配的 `geoip` 和按域名分类匹配的 `geosite`，上面说了，1.12.0 起已经移除，只有老版本还能用。

### 条件组合：AND 逻辑

Sing-box 规则有个很好用的地方：同一条规则里的多个条件，默认是 AND 关系，全部满足才算命中。比如这样写：

```json
{
  "domain_suffix": [".example.com"],
  "port": [443],
  "network": "tcp",
  "outbound": "proxy"
}
```

意思是目标域名以 `.example.com` 结尾、端口是 443、而且是 TCP 连接，三个条件同时满足才走代理。

mihomo 里要写出同样的效果，可以用 `AND` 逻辑规则，官方文档的例子是 `AND,((DOMAIN,baidu.com),(NETWORK,UDP)),DIRECT`（括号很容易写错，官方也专门提醒了）。也可以用 `SUB-RULE`，或者拆成多条规则配合。

如果要的是 OR 逻辑，满足任意一个条件就命中，Sing-box 提供了 `logical` 规则类型：

```json
{
  "type": "logical",
  "mode": "or",
  "rules": [
    { "domain_suffix": [".google.com"] },
    { "domain_suffix": [".youtube.com"] }
  ],
  "outbound": "proxy"
}
```

### Rule Set（外部规则集）

Sing-box 用 `rule_set` 加载外部规则。和 Clash 的 rule-providers 差不多，先在 `route.rule_set` 里定义来源，再在规则里引用：

```json
{
  "route": {
    "rule_set": [
      {
        "tag": "geosite-google",
        "type": "remote",
        "format": "binary",
        "url": "https://raw.githubusercontent.com/SagerNet/sing-geosite/rule-set/geosite-google.srs"
      }
    ],
    "rules": [
      {
        "rule_set": ["geosite-google"],
        "outbound": "proxy"
      }
    ]
  }
}
```

### SRS 格式

Sing-box 的二进制规则集格式叫 SRS（Sing-box Rule Set）。它和 mihomo 的 MRS 是两套完全不同的二进制编码，互相不兼容（名字就差一个字母，下载的时候别拿错哦）。

SRS 文件在构建时就把规则编译成了优化过的数据结构，所以加载比纯文本快。

Sing-box 也支持 JSON 格式的纯文本规则集，写成 `"format": "source"` 即可。但日常使用还是推荐 SRS，性能最好。

## 关键差异对比

| 对比维度 | Clash (mihomo) | Sing-box |
|---------|---------------|----------|
| 配置格式 | YAML | JSON |
| 规则写法 | 逐行字符串 `TYPE,VALUE,POLICY` | 结构化 JSON 对象 |
| 条件组合 | 普通规则只有一个条件，多条件用 `AND` / `OR` / `NOT` 逻辑规则 | 一条规则内多个条件默认 AND，`logical` 支持 AND/OR |
| 外部规则集 | rule-providers | route.rule_set |
| 规则集格式 | YAML 文本 / MRS 二进制 | JSON 文本 / SRS 二进制 |
| GeoIP 格式 | mmdb / dat | 1.12.0 前为 mmdb / db（自有格式），之后改用 SRS 规则集 |
| GeoSite 格式 | dat（v2fly 格式） | 1.12.0 前为 db（自有格式），之后只用 SRS |
| 兜底规则 | `MATCH,策略` | `"final": "策略"` |
| 进程匹配 | `PROCESS-NAME` | `process_name` / `process_path` |
| 正则匹配 | `DOMAIN-REGEX`（mihomo） | `domain_regex` |
| 协议匹配 | 不支持 | 支持 `protocol` 字段 |
| DNS 规则 | dns 部分独立配置 | dns.rules 结构与路由规则统一 |

### 匹配逻辑的差异

两边都是从上往下逐条匹配、命中就停，区别在于 Sing-box 的“一条规则”里能装下更复杂的条件组合。

在 Clash 里，想让 Google 和 YouTube 走同一个策略组，一般要写两条规则，或者用一个同时包含两者的 RULE-SET：

```yaml
rules:
  - DOMAIN-SUFFIX,google.com,Proxy
  - DOMAIN-SUFFIX,youtube.com,Proxy
```

Sing-box 可以在一条规则里列多个域名后缀，同一个数组里的多个值是 OR 关系：

```json
{
  "domain_suffix": [".google.com", ".youtube.com"],
  "outbound": "proxy"
}
```

但如果同一条规则里混了不同类型的条件，比如同时写了 `domain_suffix` 和 `port`，它们之间就是 AND 关系了。这比 Clash 一条一个字符串的写法灵活，但写的时候也得把逻辑关系想清楚（同一个数组里是 OR，不同字段之间是 AND）。

顺带一提，Sing-box 的 `domain_suffix` 开头带不带点是有区别的。写 `google.com` 会匹配 google.com 本身和它所有的子域名，写 `.google.com` 只匹配子域名（www.google.com 这种）。想和 Clash 的 `DOMAIN-SUFFIX,google.com` 完全对上，把开头的点去掉即可。

### DNS 规则的差异

Clash 的 DNS 配置和路由规则是分开的两块。DNS 怎么解析，由 `dns` 部分的 `nameserver-policy` 等字段决定，和 `rules` 是平级的。

Sing-box 则把 DNS 规则和路由规则做成了差不多的结构。`dns.rules` 的语法和 `route.rules` 基本一致，同样可以用域名、IP、进程这些条件，来决定一个 DNS 查询交给哪个 DNS 服务器：

```json
{
  "dns": {
    "rules": [
      {
        "domain_suffix": [".cn"],
        "server": "local-dns"
      },
      {
        "domain_suffix": [".google.com"],
        "server": "remote-dns"
      }
    ]
  }
}
```

这样 DNS 策略和路由策略写起来是一个思路，配置体验更一致。

## 从 Clash 迁移到 Sing-box

### 配置文件格式转换

最基础的工作是把 YAML 改写成 JSON。缩进换成花括号只是一方面，更麻烦的是字段名要按 Sing-box 的来。

两边的字段命名完全不同：Clash 的 `proxy-groups` 对应 Sing-box 的 `outbounds`，Clash 的 `rules` 对应 Sing-box 的 `route.rules`，诸如此类。

社区里有一些工具可以辅助转换。但两个内核的功能覆盖并不完全对等，自动转换出来的结果一般还得手动调整。

### 规则集替换

Clash 的 Rule Provider 文件，不管是 YAML 还是 MRS 格式，都没法直接拿到 Sing-box 里用，需要找对应的 Sing-box 格式规则集。

Sing-box 这边常用的规则集来源包括：[SagerNet/sing-geosite](https://github.com/SagerNet/sing-geosite)，从 v2fly/domain-list-community 转换来的 SRS 格式规则集；[SagerNet/sing-geoip](https://github.com/SagerNet/sing-geoip)，从 GeoLite2 转换来的 SRS 格式 GeoIP 规则集；[MetaCubeX/meta-rules-dat](https://github.com/MetaCubeX/meta-rules-dat)，同时提供 Clash 和 Sing-box 两种格式。

### GeoIP/GeoSite 数据库替换

Clash 用的是 v2fly 格式的 `geoip.dat` 和 `geosite.dat`，Sing-box 老版本用的是自己的 `geoip.db` 和 `geosite.db`，两边的文件不通用。

1.12.0 起 Sing-box 已经不认这两个 db 文件了，GeoIP 和 GeoSite 要全部换成上面那些 SRS 规则集。还在用 1.12.0 之前的版本，才需要去下载 Sing-box 专用的 db 文件。

### 逻辑适配

Clash 有些高级功能，在 Sing-box 里实现方式不一样，或者暂时不支持。

比如 Clash 的 `SUB-RULE`，在 Sing-box 里可以靠规则内的多条件组合实现一部分。Clash 的策略组 `proxy-groups`，在 Sing-box 里由 `outbounds` 的 `selector` / `urltest` 等类型实现。Clash 的 `script` 规则类型，Sing-box 里没有对应的功能（mihomo 的规则列表里也没有这一项）。

## 从 Sing-box 迁移到 Clash

反过来迁移，格式和逻辑同样要转换。

Sing-box 里一条多条件的 AND 规则，到 mihomo 里可以改写成 `AND` 逻辑规则，或者拆成多条规则、用 `SUB-RULE`。Sing-box 的 `protocol` 匹配，Clash 不直接支持。SRS 文件则要换成 YAML 或 MRS 格式的对应规则集。

从 Sing-box 迁到 Clash，通常比反过来更容易。Clash 的规则语法更简单直接，大部分 Sing-box 规则都能在 Clash 里找到对应写法。

## 两边各自的长处

哪个更强大，没有绝对的答案，要看按什么标准衡量。

规则表达能力上，Sing-box 更强。一条规则里可以直接组合多个条件，有协议类型匹配，DNS 规则也和路由规则用同一套语法，所以能用更少的规则做更精确的控制。逻辑组合和正则匹配 mihomo 其实也有，就是 `AND` / `OR` / `NOT` 逻辑规则和 `DOMAIN-REGEX`，只是逻辑规则得写成括号嵌套的字符串。

易用性和生态上，Clash 更成熟。YAML 比 JSON 好读好写，rule-providers 的教程和现成规则集也更丰富，社区里攒下了大量能直接复用的配置模板。

性能上两边各有优化。mihomo 的 MRS 和 Sing-box 的 SRS 都是针对各自内核优化过的二进制格式，在各自的内核上加载都很快，跨内核使用时就没有这个优势了。

所以对大多数人来说，规则系统的差异不该成为选内核的决定因素。挑客户端时更该看协议支持、平台覆盖、GUI 体验这些。规则系统能满足你的分流需求就够了，目前两个内核都能覆盖绝大多数使用场景。

## 常见问题

Clash 的规则文件能直接拿到 Sing-box 里用吗？不能。两边的规则文件格式完全不同，Clash 用 YAML 文本或 MRS 二进制，Sing-box 用 JSON 文本或 SRS 二进制。需要用格式转换工具转一下，或者直接找对应的 Sing-box 版本规则集。MetaCubeX/meta-rules-dat 同时提供两种格式，跨内核用的话选它比较方便。

Sing-box 的 JSON 配置写起来很麻烦，有没有省事点的办法呢？有几个选择。可以用 Hiddify 这种带模板功能的客户端，它会帮你生成基础配置；也可以用订阅转换服务，填入机场的订阅链接，输出格式选 Sing-box，自动生成完整配置（公共转换服务能看到你的订阅链接，风险和自建方法见[订阅转换与管理](/posts/subscription-management/)）；还可以拿社区分享的配置模板当起点，在上面改。

两个内核的规则匹配速度有差别吗？用各自的二进制格式（MRS / SRS）时都很快，日常使用感觉不到差别，瓶颈一般在网络延迟上。如果用的是几万条的纯文本超大规则集，第一次加载可能要等几秒，但加载完以后匹配速度一样很快。

我的客户端同时支持 Clash 和 Sing-box 内核，规则要分别配吗？要。切换内核时配置文件也得跟着换。有些客户端只支持 Clash/mihomo 的配置格式，比如 Clash Verge Rev；有些只支持 Sing-box 格式，比如 NekoBox。少数客户端支持双内核切换，但配置文件照样得准备两套。

GeoIP/GeoSite 数据在两个内核里通用吗？不通用。Clash/mihomo 用 v2fly 的 dat 格式或 MaxMind 的 mmdb 格式，Sing-box 老版本用自己定义的 db 格式（1.12.0 起干脆移除了，改用 SRS 规则集）。两边的文件名只差一个扩展名（`geoip.dat` 和 `geoip.db`），内部编码不同，互相读不了。下载时注意选对应内核的版本。

规则集项目怎么选，可以看 [常用规则集推荐与对比](/posts/popular-rulesets/)。两个内核各自的配置细节，以 [Clash Wiki](https://wiki.metacubex.one/) 和 [sing-box 官方文档](https://sing-box.sagernet.org/) 为准。
