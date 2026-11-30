---
title: AS 号与 IP 归属查询：怎么看一个节点的 IP 质量
date: 2026-05-10
updated: 2026-11-29
categories:
  - 网络知识
tags:
  - ASN
  - IP
  - BGP
  - 查询
  - 工具
index_img: /images/posts/as-number-lookup.png
excerpt: "机场宣传的原生 IP 真不真，查出口 IP 的 ASN 就能看出大概：AWS、Vultr、Hetzner 属于数据中心，Comcast、NTT、PCCW 属于 ISP。数据中心 IP 就算暂时能解锁流媒体，状态也很脆弱，ipinfo.io 和 bgp.tools 都能查归属。"
---

## 前言

机场宣传里的“原生 IP”是真是假，查一下节点出口 IP 的 ASN 就能看出个大概。

每个公网 IP 都属于一个自治系统（AS），每个 AS 都有一个唯一编号（ASN）。查到 ASN，就知道这个 IP 归谁：是大型云服务商的数据中心，还是给普通用户上网的 ISP。这一点直接关系到节点的流媒体解锁能力、被封风险和长期稳定性。

## AS 和 ASN

### 互联网的组织方式

互联网是由数万个各自独立管理的网络拼接起来的。

这有点像全球的铁路：各国的铁路公司各管各的线路，但列车可以在它们之间跨线、换乘。

每一个独立管理的网络叫一个自治系统（Autonomous System，AS）。一个 AS 由一个组织运营，有自己的一组 IP 地址和一套统一的路由策略。这个组织可以是电信运营商（比如中国电信）、云服务商（比如 AWS）、大学、政府机构，甚至是一家大企业。

每个 AS 都有一个全球唯一的编号，叫 ASN（Autonomous System Number）。ASN 由 IANA 统一分配，再通过五大 RIR（地区互联网注册机构）分发给各个组织。

### 常见的 ASN 示例

有些 ASN 平时可能会经常碰到，混个眼熟就行。

CDN 和云服务这边，AS13335 是 Cloudflare, Inc.，AS15169 是 Google LLC（云服务和 ISP 都算），AS16509 是 Amazon.com（AWS），AS14061 是 DigitalOcean, LLC，AS20473 是 Vultr 背后的 The Constant Company，AS24940 是 Hetzner Online GmbH，AS16276 是 OVH SAS。

国内三家运营商：中国电信骨干网 CHINANET 是 AS4134，中国联通骨干网 China169 是 AS4837，中国移动是 AS9808。

海外的 ISP 里，日本的 KDDI Corporation 是 AS2516，NTT Communications（OCN）是 AS4713；美国的 Comcast Cable Communications 是 AS7922，AT&T Services, Inc. 是 AS7018；台湾的中华电信（Chunghwa Telecom / HiNet）是 AS3462；香港的 PCCW Limited 是 AS4515，Hong Kong Broadband Network 是 AS9269。

代理里常碰到的数据中心和 ISP 的 ASN，文末各整理了一张表，查到不认识的可以去对一下。

### AS 之间的通信：BGP

不同的 AS 之间通过 BGP（Border Gateway Protocol，边界网关协议）交换路由信息，流量该往哪儿送，就看这些路由信息。

可以把 BGP 理解成“AS 之间的通讯协议”。每个 AS 通过 BGP 告诉邻居：“我这里有这些 IP 段，你要去这些 IP 的话，可以把流量交给我。”

比如从国内访问一个美国网站，数据包可能要经过好几个 AS 接力：中国电信（AS4134）→ 某个过境 AS → 美国某家 ISP → 目标服务器所在的 AS。BGP 负责在这些 AS 之间找出最优路径。

这些 BGP 路由信息都是公开可查的，各种 ASN 查询工具就是靠这个工作的。

## ASN 里能看出的东西

### IP 的所有者

ASN 直接对应一个注册组织的名字，看名字就知道这个 IP 归谁。比如看到 AS16509，马上就知道是 AWS 的；看到 AS7922，就是 Comcast 的。

### IP 的类型：数据中心还是 ISP

这是代理场景里最关键的一个判断。

数据中心（Hosting）IP 属于云服务商或托管服务商的 AS。这些 IP 大量用来托管服务器，很少给终端用户上网用。流媒体平台和 AI 服务会把数据中心 IP 标成高风险，因为从数据中心发出的请求，大概率来自代理或 VPN。

ISP（互联网服务提供商）IP 属于给终端用户提供接入服务的运营商的 AS。这类 IP 通常分给家庭或企业用户，所以被认为更“干净”。流媒体平台看到 Comcast 或 NTT 的 IP，会倾向于认为这是一个正常用户。

IP 类型对解锁的影响之前单独写过，这里不再展开，见[什么是原生 IP、广播 IP、住宅 IP](/posts/ip-types/)。

### IP 的地理归属

ASN 信息里通常带着注册组织所在的国家/地区。再结合 GeoIP 数据库的查询结果，就能判断这个 IP 是不是“原生 IP”，即 IP 的 ASN 归属国家和服务器的物理位置一致。

### IP 的网络规模和声誉

一个 AS 管着多少 IP、和多少其他 AS 有 BGP 连接（peer）、上游 AS 是谁，这些都能帮你判断这个网络的规模和可靠性。

大型 ISP 的 AS 通常有大量 peer 连接，网络覆盖很广；小型 VPS 提供商的 AS 可能只有几个上游连接。

## 查询工具

### ipinfo.io

网址：[https://ipinfo.io/](https://ipinfo.io/)

ipinfo.io 是最常用的 IP 信息查询工具之一。除了 ASN，它还会标出 IP 的使用类型（ISP / Hosting / Business / Education）、地理位置，以及隐私相关的标记（是不是 VPN、代理或 Tor 出口）。

用起来很简单，我们在浏览器里直接打开 `https://ipinfo.io/IP地址` 即可：

```
https://ipinfo.io/203.0.113.1
```

命令行里也可以查：

```bash
curl ipinfo.io/203.0.113.1
```

返回的 JSON 里，`org` 是所属组织和 ASN（比如“AS16509 Amazon.com, Inc.”），`city` / `region` / `country` 是地理位置，`company.type` 是组织类型（isp / hosting / business / education）。

注意 `company.type` 要付费套餐才会返回，不带 token 直接 curl 的话，结果里只有 `org`、地理位置这些基础字段（想看类型，直接上网页版查更方便哦，ASN 那一栏会标出 ASN Type）。

ipinfo.io 的免费版本每月有查询次数限制，但偶尔查几个 IP 完全够用。

### bgp.tools

网址：[https://bgp.tools/](https://bgp.tools/)

bgp.tools 专门做 BGP 和 ASN 分析，信息比 ipinfo.io 更深。想看一个 AS 的路由关系、上下游连接、前缀公告这些技术细节，就用它。

在首页搜索框里输入 IP 地址或 ASN 编号，可以看到 AS 的基本信息（名称、国家、注册日期）、这个 AS 公告的所有 IP 前缀、它的上游 / 下游 / peer AS 列表，以及前缀的路由路径和历史变化。

对代理用户来说，bgp.tools 有用的地方在于能看一个 AS 的全部前缀，借此判断它是大型 ISP（前缀和 peer 一大堆），还是小型托管商（只有几个前缀，上游也有限）。

### bgpview.io（已关站）

网址：[https://bgpview.io/](https://bgpview.io/)

bgpview.io 原本和 bgp.tools 功能差不多，界面更直观一些，还有 AS 关系的可视化图表，能看出一个 AS 在互联网拓扑里的位置。当时输入 IP 地址、ASN 编号或组织名称都能搜，结果里有 AS 的详细注册信息、前缀列表和路由状态、AS 之间的连接关系图，以及 Whois 原始数据。

不过 bgpview.io 已经在 2025 年 11 月 26 日停止服务，现在打不开了。它关站前在首页挂了公告，推荐的替代品就是上面的 bgp.tools。

另外，Hurricane Electric 的 [bgp.he.net](https://bgp.he.net/) 也能按 IP、ASN 查前缀、peer 和 Whois，可以和 bgp.tools 换着用。

### 其他工具

[ipapi.is](https://ipapi.is/) 能检测 IP 类型（datacenter/residential/VPN/proxy），对代理用户十分实用。

[whoer.net](https://whoer.net/) 是综合隐私检测，可以看你当前的出口 IP、DNS 泄漏、WebRTC 泄漏等。

[ipleak.net](https://ipleak.net/) 专门查隐私泄漏。

## 看懂查询结果

### 从组织名判断类型

拿到 ASN 查询结果，看组织名称和类型就行。

组织名里带 Amazon / AWS / EC2、Google Cloud / GCP、Microsoft Azure、DigitalOcean、Vultr / Choopa / The Constant Company、OVH / OVHcloud、Hetzner、Linode / Akamai Connected Cloud、Bandwagon Host / IT7 Networks（搬瓦工）、CloudInnovation（DMIT）这些的，大概率是数据中心或云服务商。

组织名里带 Telecom / 电信 / Telekom、Broadband / 宽带、Communications、Cable、Mobile / 移动，或者干脆就是某个国家的知名 ISP 名字，比如 Comcast、NTT、KDDI、PCCW、SingTel 等，通常是 ISP。

ipinfo.io 这类工具通常会直接在结果里标上 `type: isp` 或 `type: hosting`，连判断这一步都省了。

### 数据中心 IP 的影响

节点用的如果是 AWS、Vultr、Hetzner 这类数据中心 IP，流媒体解锁大概率受限。Netflix、Disney+、HBO Max 这些主流平台都会把数据中心 IP 列进黑名单。就算这个 IP 暂时还没被封，数据中心 IP 段已经被系统性地标记过了，解锁能力本身就很脆弱。

AI 服务也可能受限。ChatGPT、Claude 这些 AI 服务同样会检测数据中心 IP，从数据中心 IP 访问可能会触发验证、限制功能，或者直接拒绝服务（几家 AI 服务的 IP 策略之前单独写过，见[ChatGPT / Claude / Gemini 的 IP 策略与解锁](/posts/ai-services-unlock/)）。

另外还容易被“连坐”。数据中心的 IP 段被大量代理和 VPN 服务共用，一个 IP 被平台标记后，同段的其他 IP 也可能跟着受牵连。

### ISP IP 的情况

节点用的如果是 Comcast、NTT、PCCW 这类 ISP 的 IP，情况通常好得多。

流媒体解锁成功率高，平台倾向于把 ISP IP 当成正常用户，除非这个 IP 本身有大量异常使用记录。AI 服务的限制也少，ISP IP 通常不会触发数据中心检测。

代价嘛，就是贵。ISP IP 获取难度大，价格远高于数据中心 IP，这也是提供“原生 IP”或“住宅 IP”节点的机场往往更贵的原因。

## 干净 IP

“干净 IP”是代理社区里很常见的说法，指的是没有被流媒体平台、AI 服务或者 IP 信誉数据库标记成代理/VPN 的 IP 地址。

“脏 IP”则是已经被一个或多个平台拉黑、没法用来解锁服务的 IP。

想判断一个 IP 干不干净，可以先用上面的工具查 ASN 和类型。如果是数据中心 IP，先天就不太“干净”。

然后可以连上这个节点直接测试解锁，访问 Netflix、Disney+、ChatGPT 这些服务，看会不会被拦（常用的检测方法见[常见流媒体解锁检测工具与方法](/posts/unlock-testing-tools/)）。

也可以用专门的检测工具，比如 [ipapi.is](https://ipapi.is/) 能查一个 IP 有没有被标记成 VPN/代理。

还可以看 IP 信誉评分。ipinfo.io 的 privacy 检测会显示一个 IP 有没有被标记为 VPN、代理或 Tor 出口（网页上能直接看，API 里这一项要付费套餐才有）。

注意，“干净”是相对的，也会变。同一个 IP 可能在 Netflix 上干净、在 Disney+ 上是脏的，因为不同平台用的黑名单不一样。

今天干净的 IP，明天也可能被封，原因可能是被大量用户共用，也可能是被扫描检测到了。

反过来，一个曾经脏的 IP 也可能随着时间慢慢“变干净”：如果它很长时间没被拿去做代理，平台可能会解除标记。

## 实际应用示例

### 评估一个新机场

假设你订阅了一个新机场，想知道它的节点质量怎么样。这里我们连上一个日本节点，先查一下出口 IP：

```bash
curl ipinfo.io
```

如果返回结果显示：
```
org: AS20473 The Constant Company, LLC
```

那就是 Vultr 的数据中心 IP 了。解锁能力一般，Netflix 日本大概率不行（除非这个 IP 碰巧还没被封）。

如果返回的是：
```
org: AS2516 KDDI Corporation
```

这就是日本 KDDI 的 ISP IP，属于原生日本 IP，解锁能力强，品质相对较高。

### 排查解锁失败

美国节点之前能看 Netflix，突然不行了，同样先查一下出口 IP 的 ASN。

如果 ASN 属于某个云服务商，大概率是这个 IP 段被 Netflix 新加进了黑名单。可以试试切到同机场的其他美国节点（可能用的是别的 IP 段），或者找机场客服反馈。

如果 ASN 属于 ISP，那可能是这个 IP 被太多用户共用，被单独标记了。这种情况下，可能需要机场运营者去轮换 IP 地址。

### 选机场时的参考

对比几个机场的时候，可以分别试用，再查查它们节点 IP 的归属。用 ISP IP（特别是本地 ISP IP）的机场，在解锁能力和稳定性上通常比用便宜云服务商 IP 的要好，当然价格也会更高。

数据中心 IP 的节点也有它的用处。单纯翻墙上网、不需要解锁流媒体或 AI 服务的话，数据中心 IP 完全够用。但如果你主要就是冲着流媒体解锁或 AI 服务去的，IP 质量就得重点看。

## 常见的数据中心 ASN

下面是代理场景里最常遇到的数据中心 ASN，查到节点 IP 属于这些 AS，就说明它是数据中心 IP：

| ASN | 组织 | 说明 |
|-----|------|------|
| AS16509 | Amazon (AWS) | 全球最大的云平台 |
| AS14061 | DigitalOcean | 中等价位 VPS |
| AS20473 | Vultr / The Constant Company | 热门 VPS |
| AS24940 | Hetzner | 欧洲热门廉价 VPS |
| AS16276 | OVH | 欧洲大型云服务商 |
| AS63949 | Linode (Akamai) | 知名 VPS |
| AS13335 | Cloudflare | CDN / 网络服务 |
| AS396982 | Google Cloud | GCP |
| AS8075 | Microsoft Azure | 微软云 |
| AS25820 | IT7 Networks (搬瓦工) | 华人用户常用 |
| AS906 | DMIT | 面向亚洲优化的 VPS |
| AS51847 | Nearoute (IPLC 提供商) | 专线服务 |

## 常见的 ISP ASN

下面是各地区常见的 ISP ASN，节点用的是这些 AS 的 IP，通常意味着解锁能力更好：

| 地区 | ASN | 组织 |
|------|-----|------|
| 日本 | AS2516 | KDDI Corporation |
| 日本 | AS4713 | NTT Communications (OCN) |
| 日本 | AS17676 | SoftBank (BBTEC) |
| 美国 | AS7922 | Comcast |
| 美国 | AS7018 | AT&T |
| 美国 | AS701 | Verizon |
| 香港 | AS4515 | PCCW |
| 香港 | AS9269 | HKBN (Hong Kong Broadband) |
| 台湾 | AS3462 | 中华电信 (HiNet) |
| 新加坡 | AS4657 | StarHub |
| 新加坡 | AS9506 | SingTel |
| 韩国 | AS4766 | Korea Telecom (KT) |
| 韩国 | AS3786 | LG Uplus |
| 英国 | AS5089 | Virgin Media |
| 德国 | AS3320 | Deutsche Telekom |

## 常见问题

一个 IP 可以属于多个 AS 吗？通常不会。一个 IP 前缀在某一时刻只由一个 AS 公告。特殊情况下（比如 anycast 服务），同一个前缀可能从多个物理位置的路由器公告出去，但它们仍然属于同一个 AS。

ASN 查询的结果会变吗？会。IP 地址可以在不同组织之间转让，AS 也可以变更自己公告的前缀。一个 IP 今天属于 AS-A，几个月后可能就转让给 AS-B 了。不过在代理场景里，这种变化通常不会很频繁。

为什么有些节点的 IP 查不到 ASN？极少数情况下，有的 IP 可能没被任何 AS 公告（属于未使用或保留的地址段），也可能是查询工具的数据库更新有延迟。这时候换一个查询工具试试吧。

数据中心 IP 完全没法解锁吗？也不绝对。某些数据中心的特定 IP 段可能还没被平台标记，仍然能解锁，但这种“能用”的状态通常不稳定，随时可能被封。相比之下，ISP IP 的解锁持久性要好得多。另外，一些机场运营者会用 DNS 解锁之类的技术手段配合数据中心 IP 来实现解锁，原理见[DNS 解锁与原生解锁的区别](/posts/dns-vs-native-unlock/)。

查 ASN 对普通用户有用吗？如果只是日常翻墙看看网页，不用关心 ASN。但如果你看重流媒体解锁、AI 服务访问或者节点稳定性，懂一点 ASN 的基础知识，能帮你更理性地选机场、评估节点质量，不容易被宣传话术带偏。
