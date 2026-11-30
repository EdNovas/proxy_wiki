---
title: Surge 使用指南（iOS/macOS）
date: 2026-05-10
updated: 2026-11-29
categories:
  - 代理软件
tags:
  - Surge
  - iOS
  - macOS
  - 教程
  - 高级
index_img: /images/posts/surge-guide.webp
excerpt: Surge 的 iOS 和 Mac 授权各卖 $49.99，两端都用首次就要 100 美元左右，想一直拿新功能还得每年续费。钱主要花在 MitM、JavaScript 脚本和网络调试上，只拿来翻墙并不划算，而且它只支持 Apple 平台。
---

## 前言

Surge 一个平台就要 $49.99，iPhone 和 Mac 都想用的话，首次购买就是 100 美元左右。

花这个钱之前，最好先弄清楚它到底是干什么的，自己又用不用得上。

## Surge 的定位

很多人第一次听说 Surge，是把它当成一个“翻墙工具”。这么理解也没完全错，但远远不够准确。

Surge 的开发者 Yachen Liu 从一开始就把它定位成一个网络调试工具（Network Debugging Tool），代理只是它的功能之一。

再说准确一点，Surge 是一个可编程的网络中间件。它夹在设备的网络层和应用层之间，可以拦截、检查、修改和转发所有网络流量。可以把它想成一个跑在本地的迷你网关，所有网络请求都要先过它这一关。

所以它能做的事比普通代理工具多得多。

代理和规则是基本功，按域名、IP、进程名这些条件决定流量走直连还是代理。网络调试可以实时查看所有 HTTP/HTTPS 请求的详细信息。DNS 可以自定义解析行为，支持 DoH/DoT。

MitM 能对 HTTPS 流量做中间人解密，查看甚至修改加密的内容。脚本引擎用 JavaScript 对请求和响应做编程处理。模块（Module）系统用来扩展功能，社区里有大量现成的模块。

在 Apple 生态里，能把这些功能同时凑齐的，没有第二个工具。

## 定价与购买

Surge 的价格在所有主流代理工具里是最高的，这也是大家最犹豫的地方。

iOS 版（Surge for iOS）在 App Store 免费下载，Pro 授权 $49.99，可以在应用内买，也可以在官网买。一次性付费、永久使用，含一年的功能更新订阅。一年以后想解锁新功能，需要续订，价格是 $14.99/年。一个授权可以用在 3 台设备上，绑定 iCloud 后可以免费扩展到 6 台。

Mac 版（Surge for Mac）在官网买授权，按设备数量定价：1 台 $49.99，3 台 $69.99，5 台 $99.99。同样含一年免费更新，之后要续费才能拿到新版本。

注意 iOS 和 macOS 的授权是各自独立的，要分别购买。

所以 iPhone 和 Mac 都想用 Surge 的话，首次购买就要花大约 100 美元（$49.99 + $49.99），想一直拿到新功能还得每年续费。这个价格放在代理工具里算是相当贵了。对比一下，Clash Verge 完全免费，Quantumult X 也只要 $9.99。

Surge 有 7 天全功能试用，不需要信用卡，买之前可以先拿自己的配置跑一跑。

### 价格高的原因

那么它贵在哪呢？

一是开发成本。Surge 是一个极其复杂的网络工程项目，由个人开发者维护，代码质量和更新频率都很高。

二是功能深度。它提供的功能远超代理需求，网络调试、脚本引擎、MitM 这些，在其他工具里很难找到同等水平的实现。

三是定位。它本来就是给对网络有深度需求的专业用户做的，只需要代理的普通用户用不上这么多东西。

四是持续更新。买了以后一年内免费更新，之后可以按年续费；不续费也能永久使用已经解锁的功能（Mac 版是到期前的最后一个版本）。更新也一直比较勤。App Store 上的正式版差不多一个月一更（TestFlight 测试版更频繁）。截至 2026 年 11 月，iOS 版已经更新到 Surge 6，Mac 版到了 6.12。

所以只需要代理功能的话，Surge 这个价格确实不值。用得上它整套工具的，这个定价就算合理。

## 核心功能

### 代理与策略组

Surge 支持的代理协议很全：Shadowsocks、VMess、VLESS、Trojan、Hysteria 2、TUIC、AnyTLS、HTTPS/SOCKS5 代理，内置 WireGuard，还有 Surge 自研的 Snell 协议。

VLESS 是新加的，要 Surge iOS 6.0.0 或 Surge Mac 6.12.0 以上才有，支持 REALITY 和 XTLS Vision。旧版本是没有 VLESS 的，节点以 VLESS 为主的话记得先升级哦。除了这些，Surge 还支持 MASQUE、TrustTunnel、SSH、Tailscale 等，这里就不一一展开了。

策略组（Policy Group）是 Surge 规则系统的核心概念，可以建好几种类型：

```ini
[Proxy Group]
Auto = url-test, Server-A, Server-B, Server-C, url=http://www.gstatic.com/generate_204, interval=600
Streaming = select, HK-Server, JP-Server, US-Server
Fallback = fallback, Server-A, Server-B, Server-C
```

url-test 是自动测速，选延迟最低的节点；select 是手动选节点；fallback 是自动故障转移；load-balance 是负载均衡，上面的示例里没写这一种。另外还有 smart 和 subnet 两种策略组，有需要可以自行翻官方文档。

### 规则系统

规则系统是 Surge 最核心的能力之一。规则从上到下按顺序匹配，支持很多种匹配条件：

```ini
[Rule]
DOMAIN-SUFFIX,google.com,Proxy
DOMAIN-KEYWORD,youtube,Proxy
IP-CIDR,91.108.0.0/16,Proxy
GEOIP,CN,DIRECT
PROCESS-NAME,Telegram,Proxy
URL-REGEX,^https?://api\.example\.com,REJECT
FINAL,Proxy
```

Surge 的规则类型不止下面这几种，表里列的是其中一部分：

| 规则类型 | 匹配对象 | 示例 |
|----------|----------|------|
| DOMAIN | 精确域名 | `DOMAIN,www.google.com,Proxy` |
| DOMAIN-SUFFIX | 域名后缀 | `DOMAIN-SUFFIX,google.com,Proxy` |
| DOMAIN-KEYWORD | 域名关键词 | `DOMAIN-KEYWORD,google,Proxy` |
| IP-CIDR | IP 地址段 | `IP-CIDR,10.0.0.0/8,DIRECT` |
| GEOIP | IP 归属国家 | `GEOIP,US,Proxy` |
| PROCESS-NAME | 进程名 | `PROCESS-NAME,Telegram,Proxy` |
| RULE-SET | 外部规则集 | `RULE-SET,https://example.com/rules,Proxy` |
| URL-REGEX | URL 正则 | 对 HTTP 请求的 URL 进行正则匹配 |

### DNS 控制

Surge 对 DNS 的控制很细：

```ini
[DNS]
dns-server = 119.29.29.29, 223.5.5.5
doh-server = https://dns.alidns.com/dns-query
encrypted-dns-follow-outbound-mode = true

[Host]
*.google.com = server:8.8.8.8
```

可以给不同域名指定不同的 DNS 服务器，支持 DNS over HTTPS (DoH) 和 DNS over TLS (DoT)，还支持 DoH3 和 DoQ，甚至可以修改 DNS 查询结果。几种加密 DNS 的区别之前写过，这里不再重复，见[DoH / DoT / DoQ：加密 DNS 协议选择](/posts/encrypted-dns/)。

注意，官方文档里 `dns-server` 和加密 DNS 都写在 `[General]` 段，加密 DNS 的键名是 `encrypted-dns-server`。上面示例用的 `[DNS]` 段名和 `doh-server` 键名跟官方写法对不上，照抄之前最好对照一下。

`encrypted-dns-follow-outbound-mode = true` 这一行管的是加密 DNS 自己的连接怎么走。默认情况下它一律走 DIRECT、不过规则系统；改成 true 以后，它会跟着出站模式走规则，还可以用 `PROTOCOL,DOH` 这类规则单独指定它的去向。

`[Host]` 段相当于加强版的 hosts 文件。示例里那一行是让 google.com 的子域名都交给 8.8.8.8 解析（`*.google.com` 不包括 google.com 本身）。

### MitM 中间人解密

这是 Surge 最强大、也最“危险”的功能之一。开了 MitM 以后，Surge 会生成一个自签名的根证书，装进设备的信任存储里，然后对指定域名的 HTTPS 流量做解密：

```ini
[MITM]
hostname = api.example.com, *.google.com
ca-passphrase = your-passphrase
```

`ca-passphrase` 是证书的密码（不能留空），一般让 Surge 自己生成证书即可。

开了以后，在 Surge 的 Dashboard 里就能看到这些 HTTPS 请求的完整内容，请求头、请求体、响应内容都有。

开发的时候可以拿来调试 API，检查 App 和后端之间到底传了什么。也可以用来去广告，精确识别和拦截广告请求。还可以配合脚本，修改特定 API 的响应（比如解锁某些功能）。

有些 App 做了证书锁定（certificate pinning），对它们开解密会直接连不上。

注意，MitM 会影响安全性。

**只对你信任的域名开 MitM，也不要在不信任的网络环境里用。**

### JavaScript 脚本引擎

Surge 内置了一个 JavaScript 脚本引擎，可以在请求的不同阶段跑自定义脚本：

```ini
[Script]
cron-job = type=cron,cronexp=0 8 * * *,script-path=morning-check.js
http-response = type=http-response,pattern=^https://api\.example\.com/user,script-path=modify-response.js,requires-body=true
```

第一行是每天早上 8 点跑一次 `morning-check.js`。第二行是在 api.example.com/user 的响应回来时，交给 `modify-response.js` 处理，`requires-body=true` 表示脚本要拿到响应体。

脚本能做的事很多：修改 HTTP 请求和响应、定时执行任务（cron）、自动签到、解锁某些服务的会员功能、生成通知和报告。

社区已经攒了大量现成的脚本，从去广告到功能增强都有。

### Dashboard 仪表盘

Surge 的 Dashboard 是一个直观的图形界面，用来实时监控和管理网络流量。

macOS 版的 Dashboard 尤其强。实时连接列表和流量统计、请求详情（URL、状态码、响应时间、大小）、DNS 查询记录、规则匹配日志、网络接口状态，都能在里面看到。

对开发者来说，某些场景下 Surge Dashboard 甚至能替代 Charles 或 Proxyman 这类专业抓包工具。

## 适用人群

Surge 并不适合所有人。

推荐用 Surge 的：需要调试网络请求、分析 API 通信的 iOS/macOS 开发者；需要深度控制 DNS、路由和网络行为的网络工程师；需要复杂规则、多策略组、脚本自动化的高级代理用户；需要用 MitM 分析加密通信的安全研究人员。

不推荐的：只需要基本代理功能的（Clash Verge 免费而且完全够用）；预算有限的（只拿来当代理的话，100 美元的性价比极低）；Android、Windows、Linux 用户（Surge 只支持 Apple 平台）；新手（学习曲线比较陡，配置复杂度比 Clash 高）。

## 基本配置流程

决定用 Surge 的话，我们从一份最简单的配置开始。

### 添加代理节点

在配置文件的 `[Proxy]` 段里加上节点信息：

```ini
[Proxy]
HK-Server = trojan, hk.example.com, 443, password=your-password
JP-Server = vmess, jp.example.com, 443, username=your-uuid, tls=true
US-Server = ss, us.example.com, 8388, encrypt-method=aes-256-gcm, password=your-password
```

格式是“名字 = 协议, 服务器, 端口, 参数”，VMess 的 UUID 填在 username 里。

大多数机场都会提供订阅链接，用订阅导入节点也可以，不用一个个手写。

### 配置策略组

```ini
[Proxy Group]
Auto = url-test, HK-Server, JP-Server, US-Server, url=http://www.gstatic.com/generate_204
Streaming = select, HK-Server, JP-Server, US-Server
```

这里建了两个组：Auto 自动测速，选延迟最低的节点；Streaming 手动选，留给看流媒体用。

### 编写规则

```ini
[Rule]
DOMAIN-SUFFIX,google.com,Auto
DOMAIN-SUFFIX,youtube.com,Streaming
DOMAIN-SUFFIX,netflix.com,Streaming
GEOIP,CN,DIRECT
FINAL,Auto
```

规则从上往下匹配，最后的 FINAL 兜底，前面都没匹配上的流量走 Auto。

### 启用增强模式（可选）

在 Surge 的设置里开启增强模式（Enhanced Mode）。它会接管系统的 DNS 解析，流量控制更完整。

iOS 上它默认就是开的，Mac 上要手动开。原理是建一块虚拟网卡（VIF）当默认路由，DNS 查询一律回一个 198.18.0.0/15 段里的假 IP，这样那些不认系统代理设置的 App 也能被接管。思路和 TUN 模式差不多，见[TUN 模式 vs 系统代理](/posts/tun-vs-system-proxy/)。

## Surge vs Clash Verge

这是最常被问到的对比。两者的定位差得挺远：

| 维度 | Surge | Clash Verge（mihomo） |
|------|-------|----------------------|
| 定价 | iOS $49.99 + macOS $49.99 | 完全免费 |
| 平台 | iOS / macOS | Windows / macOS / Linux |
| 规则格式 | INI 风格 | YAML |
| 网络调试 | 内置 Dashboard，功能强大 | 基础连接查看 |
| MitM | 支持 | 不支持 |
| 脚本引擎 | JavaScript | 不支持（mihomo 有有限的脚本能力） |
| TUN 模式 | 支持 | 支持 |
| WireGuard | 内置支持 | 通过 mihomo 支持 |
| 上手难度 | 较高 | 中等 |
| 社区规则 | 丰富 | 极其丰富 |

对 90% 以上的用户来说，Clash Verge 完全够用。Surge 的优势主要在 iOS 平台的深度集成、MitM、脚本引擎和网络调试这几块。用不上这些功能的话，没必要花钱买 Surge。

## Surge 和 Clash 的规则格式

两者的规则格式差别不小。Surge 用 INI 风格的配置文件，Clash 用 YAML。拿同一条规则来比，Surge 里这么写：

```ini
DOMAIN-SUFFIX,google.com,Proxy
```

Clash 里这么写：

```yaml
rules:
  - DOMAIN-SUFFIX,google.com,Proxy
```

单条规则的语法差不多，但整个配置文件的结构差得很远。Surge 的配置按 Section（段落）划分，Clash 的配置是一整个 YAML 文档。规则本身大部分可以互相转换，社区也有不少转换工具。

注意 Surge 支持的一些高级规则类型，比如 URL-REGEX、USER-AGENT，在 Clash 里可能没有直接对应。

## 常见问题

Surge 支持订阅链接吗？支持。Surge 可以通过托管配置（Managed Configuration）或者订阅模块导入节点，大部分主流机场都提供 Surge 格式的订阅链接。没有的话，可以用 [Sub-Store](https://github.com/sub-store-org/Sub-Store) 这类工具转一下格式。订阅转换之前写过，见[订阅转换与管理](/posts/subscription-management/)。

Surge 能在 Apple TV 上用吗？可以。Surge 5 开始支持 tvOS，但需要 iOS 版的授权。官方知识库的说法是，已经买了 Surge iOS 的直接就能用，不用另外购买，也不用额外的功能订阅。

买了以后能多设备用吗？iOS 版 Pro 授权是个人授权，最多同时在 3 台自己的 iOS 设备上用，绑定 iCloud 账户后可以免费扩展到 6 台。macOS 版的授权按设备数量计费（1 / 3 / 5 台）。

Surge 和 Quantumult X、Loon 怎么选？这三个都是 iOS 上的高级代理工具。Quantumult X（$9.99）和 Loon（$7.99）价格更低，功能也不弱，对大多数 iOS 用户来说 Quantumult X 的性价比最高。Surge 适合对网络调试和脚本有深度需求的用户。

Surge 安全吗？Surge 是商业软件，代码不开源，但在 Apple 生态里已经做了很多年，口碑不错。MitM 确实有安全风险，不过这是你自己主动开的功能，而且只对你指定的域名生效。

Surge 适合新手吗？不太适合，配置比较复杂，价格也高。新手建议先从免费的 Clash Verge 开始，可以看[Clash Verge Rev 使用指南](/posts/clash-verge-guide/)。熟悉了代理的基本概念以后，再按需求决定要不要升级到 Surge。如果只是要代理，免费的开源方案完全够用。

## 外部链接

- [Surge 官方网站](https://nssurge.com/)
- [Surge 官方文档](https://manual.nssurge.com/)
- [Surge 社区模块仓库](https://github.com/Surge-Modules)
- [Sub-Store 订阅转换](https://github.com/sub-store-org/Sub-Store)
