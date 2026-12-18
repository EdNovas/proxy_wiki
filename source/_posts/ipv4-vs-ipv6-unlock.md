---
title: "IPv4 与 IPv6 在解锁中的作用"
date: 2026-05-10
updated: 2026-11-29
categories:
  - 流媒体与解锁
tags:
  - IPv4
  - IPv6
  - 解锁
  - 流媒体
  - IP
excerpt: "同一台 VPS，IPv4 出口被 Netflix 判成代理、IPv6 出口却能解锁，是因为 IP 信誉数据库对 IPv6 覆盖得少，不少段还登记在 ISP 名下。走哪个出口由节点决定，客户端里的 ipv6、ip-version 大多只管你这一端。"
index_img: /images/posts/ipv4-vs-ipv6-unlock.jpg
---

## 前言

现在不少代理节点同时有 IPv4 和 IPv6 两个出口。看流媒体的时候，这两个出口的表现可能完全不同：同一台服务器，IPv4 被 Netflix 判成代理，IPv6 却能正常解锁，这种情况很常见。

另外，客户端里那几个 IPv6 选项，很容易被当成“切到 IPv6 出口”的开关。它们大多管的是你这一端，节点用哪种出口去访问网站，主要看节点那边的设置。

## IPv4 与 IPv6 基础回顾

网络基础之前写过，这里只快速过一遍两种协议的区别，详细的见 [IPv4 与 IPv6 基础](/posts/ipv4-vs-ipv6-basics/)。mihomo 配置的完整文档在 [Clash Wiki](https://wiki.metacubex.one/)。

IPv4 用 32 位地址，写出来是 `203.0.113.1` 这样的四段十进制数字，理论上约有 43 亿个。听着挺多的吧，但放到全球几十亿台联网设备面前，早就不够用了。

IANA 在 2011 年就把最后的 IPv4 地址块分配完了，各地区注册机构也在之后几年里相继耗尽了分配池。现在想拿新的 IPv4 地址，主要靠二级市场交易，价格不便宜。

IPv6 用 128 位地址，写成 `2001:db8::1` 这样的十六进制，地址空间大得难以想象：理论上有 2^128 个，约 3.4×10^38 个。给地球上每个人都分一个 /48 的 IPv6 前缀，分完剩下的仍然是天文数字。

现在最常见的部署方式是双栈（Dual Stack），一台服务器同时有 IPv4 和 IPv6 地址。连接目标网站时用 IPv4 还是 IPv6，取决于 DNS 返回的是 A 记录（IPv4）还是 AAAA 记录（IPv6），以及发起连接那一方的协议偏好（走代理时，去连目标网站的是节点）。

在解锁这件事上，出口用 IPv4 还是 IPv6，可能直接决定你能不能看到想看的内容。

## IPv6 在解锁中越来越重要的原因

### IPv4 地址已被大量标记

Netflix、Disney+、HBO Max 这些流媒体平台，花了多年时间建起一套庞大的 IPv4 地址信誉数据库。

数据中心的 IP 段是被批量标记的。AWS、GCP、Azure、OVH、Hetzner、Vultr 这些主要云服务商的 IPv4 段，早就被 IP2Location、MaxMind、IPinfo 等 IP 信誉数据库清楚地标成了“数据中心（Datacenter/Hosting）”类型。流媒体平台直接接入这些数据库的 API，发现请求来自数据中心 IP，就会触发地区限制，或者直接拒绝访问。

地址复用还会带来连坐。IPv4 地址紧张，回收和再分配很频繁。一个 IP 上个月可能还在某家 VPN 服务商手里，这个月就分到了你租的 VPS 上。

可平台的黑名单不会因为 IP 换了使用者就自动清掉，一旦被标成代理/VPN 用途，这个污点可能长期存在。你什么都没做错，分到的 IP 已经“有前科”了（碰上了可以找商家换个 IP 试试）。

商业 VPN 加快了这个污染过程。NordVPN、ExpressVPN、Surfshark 这些主流商业 VPN 用户很多，大家共用同一批 IPv4 地址。几百甚至几千个用户同时从一个 IP 访问 Netflix，平台的检测系统很容易识别出这种异常的共享模式，接着就把整个 IP 段拉进黑名单。

商业 VPN 的用户基数这么大，被它们用过的 IPv4 段，在各大平台的黑名单上基本“无一幸免”。

### IPv6 地址的天然优势

相比之下，IPv6 在解锁上占了几个结构性的便宜。

地址空间大，封起来很费劲。一个标准的 IPv6 /48 分配就有约 1.2×10^24 个地址（2^80 个）。平台封了其中一些，运营者在同一段里换个地址就行。要直接封整个 /48 甚至 /32 段呢，对平台来说风险又太大，因为同一个前缀下面可能还服务着大量正常用户。

IP 信誉数据库对 IPv6 覆盖不足。前面说的 IP2Location、MaxMind 这些库，在 IPv4 上已经非常成熟，几乎每个 IPv4 地址都能给出准确的类型分类。IPv6 的地址空间太大，这些库的覆盖率远不如 IPv4，很多 IPv6 段还没被准确分类，或者干脆没收录。

平台去查一个 IPv6 地址的类型时，数据库可能返回“未知”，或者默认把它当成非数据中心地址，这对解锁是有利的。

ISP 分配的 IPv6 天然带“住宅”属性。很多数据中心和 VPS 提供商的 IPv6，是从上游 ISP 那里拿到的分配。由于历史原因和分配策略的差异，这些 IPv6 段在 WHOIS 信息里可能登记在 ISP 名下，看不到托管商。流媒体平台查到的归属是 ISP，就更倾向于把它当成住宅或普通用户的 IP。

部分提供商还会专门采购“干净”的 IPv6。一些专做解锁业务的代理服务商，会特意从本地 ISP 购买住宅类型的 IPv6 前缀，或者和 ISP 合作拿 IPv6 地址分配。这些地址从注册信息到路由公告都指向正规 ISP，在信誉数据库里被归为住宅 IP，解锁成功率因此明显高于数据中心的 IPv4。

### 实际中的典型场景

这种差异在日常使用中非常常见。

比如日本节点。一台部署在东京的 VPS，IPv4 来自某云服务商的数据中心段，Netflix 一检测就直接封，显示代理/VPN 错误页面。但同一台服务器的 IPv6 来自日本本地 ISP（比如 NTT、KDDI）的分配段，Netflix 把它识别成日本本地用户的正常连接，完整的日区内容库都能正常访问。

新加坡也差不多。新加坡的 IPv4 被代理服务大量使用，主要的数据中心段几乎全被 Disney+、Netflix 这些平台标记了。但部分提供商手里有 SingTel 或 StarHub 这类本地 ISP 分配的 IPv6 段，这些地址目前还能正常解锁。

美国是 IPv6 部署最积极的国家之一，Comcast、AT&T、Verizon 这些大 ISP 都已经给终端用户大规模分配了 IPv6。一些机场运营者会拿这些 ISP 分配的 IPv6 段来搭解锁节点，成功率比用 AWS 或 DigitalOcean 的 IPv4 地址高得多。

平台之间也有差异。同一个 IPv6 地址，可能在 Netflix 上能解锁、在 Disney+ 上被封，反过来也有。每个平台用的 IP 信誉数据库和检测策略都不完全一样，同一个 IPv6 有多“干净”，各家的评价也不同。

## 代理客户端中的 IPv4/IPv6 设置

原理说完，回到用户这边。流量最后从节点的 IPv4 还是 IPv6 出口出去，取决于 DNS 解析结果，以及由谁来解析、由谁来选。

### DNS 解析与协议选择的关系

我们通过代理节点访问 `netflix.com` 时，流程大致是这样：代理客户端（或远端节点）对 `netflix.com` 做 DNS 查询，DNS 服务器返回 A 记录和/或 AAAA 记录，发起连接的一方选用其中一种，最后代理节点从对应的 IPv4 或 IPv6 出口连上目标网站。

这里容易搞混的是括号里那个“或”。走代理的 TCP 连接，mihomo 一般会把域名原样交给节点，由节点自己去查 A 和 AAAA，再按节点自己的出站设置挑用哪个。所以节点有没有 IPv6 出口、出站策略是不是优先 IPv6，才决定 Netflix 最后看到的是哪个地址（UDP 流量例外，mihomo 会先在本地把目标域名解析成 IP，再交给节点）。

mihomo 的 DNS 默认不解析 AAAA 记录（下面配置里的 `ipv6` 默认是 false）。这个默认值影响的主要是本机程序拿到的解析结果和直连流量。走代理的 TCP 连接把域名交给了节点，节点照样可以用 IPv6 出口。

### Clash / [mihomo](https://github.com/MetaCubeX/mihomo) 中的 IPv6 配置

在 Clash 或 mihomo 里，和 IPv6 有关的配置主要在两个地方。

一个是全局 DNS，控制要不要解析 AAAA 记录：

```yaml
dns:
  enable: true
  ipv6: true  # 允许解析 AAAA 记录，默认为 false
  enhanced-mode: fake-ip
  nameserver:
    - https://dns.google/dns-query
    - https://cloudflare-dns.com/dns-query
```

把 `ipv6` 设成 `true` 后，DNS 查询会同时请求 A 和 AAAA 记录；设成 false 时，mihomo 会给 AAAA 查询回一个空结果。它管的是 mihomo 自己这一端的解析，比如本机程序查到的地址、直连流量用的地址。走代理的 TCP 连接用不用 IPv6 出口，跟这一项关系不大。

另一个是节点级别的 `ip-version`，mihomo 提供了更细的控制：

```yaml
proxies:
  - name: "JP-Node-IPv6"
    type: vless
    server: jp-server.example.com
    port: 443
    uuid: your-uuid-here
    network: tcp
    tls: true
    ip-version: prefer-ipv6  # mihomo 特有选项
    # 可选值：dual（默认）、ipv4、ipv6、prefer-ipv4、prefer-ipv6

  - name: "US-Node-IPv4-Only"
    type: vless
    server: us-server.example.com
    port: 443
    uuid: your-uuid-here
    network: tcp
    tls: true
    ip-version: ipv4  # 强制 IPv4
```

注意，上面示例里的 `ip-version: prefer-ipv6`，以及注释里的 `prefer-ipv4`、`prefer-ipv6`，写法都不对。

mihomo [官方文档](https://wiki.metacubex.one/config/proxies/)给的可选值是 `dual`、`ipv4`、`ipv6`、`ipv4-prefer`、`ipv6-prefer`，默认 `dual`。写错的值不会报错，会直接按 `dual` 处理（所以照抄上面的示例，等于没改）。自己写配置时，记得用 `ipv6-prefer`。

各个值的意思：`dual` 是默认值，A 和 AAAA 都请求，两种地址同时去连，谁先连上用谁；`ipv4` 只请求 A 记录，强制用 IPv4；`ipv6` 只请求 AAAA 记录，强制用 IPv6；`ipv4-prefer` 两种都请求，优先用 IPv4；`ipv6-prefer` 两种都请求，优先用 IPv6。

这个参数管的范围也要搞清楚。官方文档的说明是，对 direct 以外的出站，它影响的是 `server` 填域名时用哪个 IP。放到普通节点上，它决定的是 mihomo 把 `server` 里的域名解析成 IPv4 还是 IPv6，即你用哪种地址去连节点。节点去连 Netflix 时用哪个出口，它管不到（UDP 流量会多受一点影响，因为前面说过，UDP 的目标是在本地解析好再发给节点的）。

所以靠改 `ip-version` 来“切到 IPv6 解锁”，一般改变不了机场节点的出口。它真正有用的场景是：节点的 `server` 域名同时有 A 和 AAAA 记录，你想指定用哪种地址去连它。

分流上，推荐把 IPv6 解锁节点和默认的 IPv4 路由结合起来，大概这样写（示例里全局开了 `ipv6: true`，照抄的时候可以改回默认的 false，原因见下面的配置注意事项）：

```yaml
dns:
  enable: true
  ipv6: true
  enhanced-mode: fake-ip

proxy-groups:
  - name: "Streaming"
    type: select
    proxies:
      - JP-IPv6-Unlock
      - US-IPv6-Unlock
      - SG-IPv6-Unlock
      - JP-IPv4-Fallback

  - name: "General"
    type: select
    proxies:
      - HK-Node
      - JP-Node
      - US-Node

rules:
  - DOMAIN-SUFFIX,netflix.com,Streaming
  - DOMAIN-SUFFIX,nflxvideo.net,Streaming
  - DOMAIN-SUFFIX,disneyplus.com,Streaming
  - DOMAIN-SUFFIX,disney-plus.net,Streaming
  - MATCH,General
```

思路是让流媒体流量走专门的 IPv6 解锁节点（节点那一端用 IPv6 出口），其他流量继续走默认的 IPv4 节点。这样既用上了 IPv6 的解锁优势，又不影响日常使用的稳定性。

Streaming 组里的 `JP-IPv4-Fallback` 是留着 IPv6 不灵时手动切回去的（这个组是 `select` 类型，不会自动切换；改成 `fallback` 类型也只在节点连不上时才切）。

### 配置注意事项

全局的 `ipv6: true` 别盲目开。如果你本地网络的 IPv6 不通，或者节点列表里有些服务器不支持 IPv6（没有 AAAA 记录、没有 IPv6 出口，或者 IPv6 路由不通），客户端一旦在本地解析出 IPv6 地址拿去用，部分连接就可能失败或超时。

保持默认的 `ipv6: false` 一般就行（上面分流示例里的 `ipv6: true` 也可以改回 false），节点有 IPv6 出口的话，走代理的 TCP 流量照样能用上。

节点的 `ip-version` 也一样。只有节点的 `server` 域名有 AAAA 记录、你本地也有 IPv6 的时候，改成 `ipv6` 或 `ipv6-prefer` 才有意义。本地没有 IPv6 还强制用 `ipv6`，可能直接连不上节点。

那你的本地网络需不需要 IPv6 呢？严格来说不需要。解锁要的 IPv4/IPv6 选择发生在节点服务器的出口端：你的设备用 IPv4 连到代理节点，代理节点再从 IPv6 出口去连目标网站。本地网络只要能连通代理节点即可，自己有没有 IPv6 连通性都不影响。

Fake-IP 模式下要多想一步。这个模式下客户端给所有域名分配虚拟 IP，走代理时把域名交给节点，实际的 DNS 解析在远端完成（Fake-IP 的原理之前写过，见 [Fake-IP vs Redir-Host](/posts/fake-ip-vs-redir-host/)）。所以 Fake-IP 下想用 IPv6 解锁，主要看节点，客户端的 `ipv6: true` 帮不上太多忙。

要留意的是 `fake-ip-filter`。被它排除的域名拿到的是真实 IP，mihomo 要靠映射记录把域名找回来。找不回来的时候，交给节点的就只是这个 IP（`ipv6: false` 时还只会是 IPv4），节点也就没法按自己的策略去选 IPv6。所以如果你用 Fake-IP 模式、又想靠 IPv6 解锁，确保 `fake-ip-filter` 里没有意外排除流媒体域名。

## IPv6 解锁的局限性

IPv6 也有它的边界，别把它当成万能的解锁方案。

平台不一定都完整支持 IPv6。Netflix、YouTube、Google 系服务这些主流平台已经全面支持 IPv6，但部分地区性平台或者小一些的流媒体服务，可能只有 A 记录，只支持 IPv4。碰上这种平台，你的 IPv6 出口再干净也没用，人家根本不接受 IPv6 连接嘛。

IPv6 黑名单也在变长。流媒体平台不会一直不管 IPv6，用 IPv6 解锁的代理服务越来越多，平台对 IPv6 地址的检测和标记力度也在加大。IP2Location 这类信誉数据库每次更新，都会扩大 IPv6 的覆盖范围。今天能解锁的 IPv6 地址，半年后可能就被标记了。

数据中心的 IPv6 一样会被封。IPv6 地址从哪来同样重要，如果你的 IPv6 地址分配记录明确归属于 AWS、GCP 这些云服务商，迟早也会被标成数据中心 IP。IPv6 的优势主要体现在 ISP 分配的“干净”地址上，并不是所有 IPv6 地址都天然能解锁。

还有按前缀封锁的潜在威胁。逐个封 IPv6 地址不现实，但平台可以选择封整个前缀，比如某个 /48 或 /32 段。一个前缀下如果有多个地址被发现用于代理，平台可能就对整个前缀动手。这比 IPv4 的封锁粒度粗（可能误伤），但趋势上是可行的。

所以 IPv6 是现阶段一个十分好用的解锁手段，但这个优势有时间窗口，别把它当成永久的解决方案。

## 用户提升 IPv6 解锁成功率的做法

先确认你的代理服务有没有 IPv6 节点。看看机场的节点列表或技术文档，部分服务商会标明“IPv6 解锁”或“Native IPv6”。文档没说的话，可以问客服，或者直接测试。

IPv4 节点解锁不了的时候，换一个 IPv6 出口的节点试试，然后重新打开流媒体网站，看能不能解锁。前面说过，节点的出口由服务端决定，在客户端把 `ip-version` 改成 `ipv6-prefer` 或 `ipv6`，一般只会改变连节点用的地址。节点是自建的话，就去服务端把出站改成优先 IPv6（见后面运营者那一节）。

机场如果有专门的流媒体解锁节点，并且标了 IPv6 支持，优先用这些，把流媒体规则指向它们，通常是最简单有效的做法。

然后验证一下 IPv6 连通性。开着代理访问 `test-ipv6.com` 或 `ipv6-test.com`，确认流量确实是从 IPv6 出口出去的（测之前看一眼，这两个网站走的是不是你要测的那个节点）。测出来没有 IPv6 连通性，说明节点配置可能有问题，或者这个节点确实不支持 IPv6。

IPv4 节点要留着当后备。IPv6 解锁有平台差异，也有时效问题，别把 IPv4 节点全扔了哦。在分流规则里设一个自动故障转移（fallback）到 IPv4 节点，是个好选择（fallback 按健康检查判断节点能不能用，节点能连上但解锁失败的话，它一般不会切）。

## 作为运营者的考量

如果你在运营或者自建代理节点，IPv6 是一个值得关注的解锁手段。

IPv6 资源方面，从本地 ISP 拿住宅类型的 IPv6 前缀，是目前性价比最高的解锁方案之一。比起买高价的“原生 IPv4 住宅 IP”，ISP 分配的 IPv6 前缀成本低得多，地址空间也充裕，一个 /48 前缀就够轮换用很长时间。

部署上推荐双栈：IPv4 出口跑一般流量，IPv6 出口专门用于流媒体解锁。通过节点端的路由策略或 DNS 配置，让流媒体域名优先走 IPv6 出口，其他流量走 IPv4。这样分工明确，既保证了解锁成功率，又不影响其他流量的稳定性。

以 Xray 为例，freedom 出站用 IPv4 还是 IPv6 去解析目标域名，由 `sockopt` 里的 `domainStrategy` 控制（默认 `AsIs`，交给系统去解析）。可以建两个 freedom 出站，一个设成 `UseIPv6v4`（先解析 IPv6，解析不到再用 IPv4），一个设成 `UseIPv4`，再用路由规则把流媒体域名指到前一个。各个取值的细节见 [Xray 文档](https://xtls.github.io/config/transports/sockopt.html)。

持续监控也少不了。IPv6 的解锁状态会变，建议每天或每周定期用自动化脚本检测各平台的 IPv6 解锁情况。某个 IPv6 前缀被标记了，要能快速切到备用前缀。解锁服务想长期稳定运行，靠的就是这种自动监控和切换的能力。

## 常见问题

开了 IPv6 会不会影响速度？通常不会有明显影响。IPv6 和 IPv4 走的可能是不同的路由，理论上可能有速度差，但实际中很少大到能感觉出来。某些线路上 IPv6 的路由甚至可能更好（IPv6 网络整体的拥塞程度通常比 IPv4 低），速度还会略快一点。如果开了 IPv6 之后明显变慢，更可能是这个节点的 IPv6 路由质量不行，和 IPv6 协议本身关系不大，这时切回 IPv4 即可。

我的本地网络不支持 IPv6 怎么办？不影响使用。这里要分清两段：一段是你的本地网络，从设备到代理节点；一段是节点的出口网络，从节点到目标网站。解锁要的 IPv6 是后者，节点出口用 IPv6 去访问流媒体网站，你的设备到节点之间完全可以走 IPv4。所以就算家里宽带运营商没分配 IPv6、路由器也不支持 IPv6，都不妨碍你用有 IPv6 出口的节点来解锁。

所有机场都支持 IPv6 吗？不是。要支持 IPv6，需要节点服务器本身配好了 IPv6 网络（有 IPv6 地址和路由），代理软件也正确配置了 IPv6 出口策略。并不是所有 VPS 提供商都默认开 IPv6，有些还要额外付费。如果你对流媒体解锁有需求，选机场时可以把“有没有 IPv6 解锁节点”当成一个参考项，部分机场会在节点名称或说明里标出 IPv6 支持情况。

IPv6 解锁以后也会被封吗？趋势上会。流媒体平台在逐步完善 IPv6 地址的检测和分类，IP 信誉数据库每次更新都会覆盖更多的 IPv6 地址段。不过 IPv6 地址空间是 IPv4 的 2^96 倍，平台想做到 IPv4 那样的覆盖率，还需要相当长的时间。目前来看，IPv6 的“窗口期”还远没关闭，但长期看，单靠地址类型绕过检测会越来越难。运营者需要持续关注 IP 信誉数据库的更新节奏，及时换掉被标记的地址段。

怎么判断节点现在是用 IPv4 还是 IPv6 访问目标网站？最直接的办法是开着代理去访问检测网站。这里我们打开 `test-ipv6.com`，它会显示你的出口 IPv4 和 IPv6 地址，只显示 IPv4 的话，说明当前连接没有走 IPv6。也可以访问 `ip.sb` 或者 [ipinfo.io](https://ipinfo.io/)，它们会显示当前连接的 IP 地址和类型。显示的是 IPv6 格式的地址（冒号分隔的十六进制数字），就说明你正在通过 IPv6 出口访问。

IPv6 和“原生 IP”有什么关系？“原生 IP”指的是 IP 地址的注册地和服务器物理位置一致，比如一个 IP 注册在日本、服务器也在日本，就是日本原生 IP（几种 IP 类型的区别见[原生 IP、广播 IP、住宅 IP](/posts/ip-types/)）。原生 IP 的概念对 IPv4 和 IPv6 都适用。IPv6 本身不一定就是原生的，它的优势来自信誉数据库覆盖率低、来自 ISP 分配的概率高。一个来自日本 ISP 的原生 IPv6 地址，解锁效果上通常最理想：既是原生 IP，又是 ISP 住宅类型，还赶上了 IPv6 信誉数据库覆盖不足的窗口期。
