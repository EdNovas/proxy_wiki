---
title: Fake-IP vs Redir-Host：一次讲清楚
date: 2026-05-10
updated: 2026-11-29
categories:
  - DNS 专题
tags:
  - Fake-IP
  - Redir-Host
  - DNS
  - Clash
  - 配置
excerpt: "Fake-IP 先按域名匹配规则，代理域名直接交给节点远端解析；Redir-Host 先做真实解析再按 IP 分流，延迟更高，还容易被 CDN 地址带偏。2026 年直接用 Fake-IP，老教程里的 fallback 和混进 nameserver 的海外 DNS 都该删掉。"
mermaid: true
index_img: /images/posts/fake-ip-vs-redir-host.png
---

## 前言

Fake-IP 和 Redir-Host 是代理客户端处理 DNS 的两种模式。选错模式或者配置不当，是代理用起来出问题最常见的来源。

网上还有大量过时的教程在推荐 Redir-Host + fallback 的配置，放到 Fake-IP 时代，这套配置是错的。

只想知道选哪个的话：2026 年，绝大多数用户直接用 Fake-IP 即可。Redir-Host 还有存在的价值，但适用的场景已经很少了。

## DNS 模式决定了什么

在代理客户端里，DNS 模式决定的是一个很根本的问题：客户端在什么时候、用什么方式做 DNS 解析。

它直接影响三件事：连接速度、隐私、分流准不准。DNS 解析越快，网页打开就越快；DNS 请求如果泄漏，你的 ISP（网络运营商）和 GFW 就知道你在访问什么；规则匹配的依据是域名还是 IP，直接决定流量能不能被正确分流。

先补一个基础知识：DNS 解析就是把域名翻译成 IP 地址，比如把 google.com 翻译成 142.250.80.46。任何网络连接都得先知道目标 IP 才能建立，所以不管用哪种模式，DNS 解析这一步都跳不过去，区别只在于谁来做、什么时候做。

DNS 的基础概念之前写过，这里不再重复，不太熟的话建议先看 [DNS 基础：为什么代理和 DNS 总是一起出问题](/posts/dns-basics-for-proxy/)。

## Fake-IP 模式

### Fake-IP 的思路

Fake-IP 的思路一句话就能说完：先不做真正的 DNS 解析，给应用一个假 IP 占位，等确定了这条连接怎么走，再决定要不要真的去解析。

这种“延迟解析”的做法，直接绕开了传统 DNS 遇到的大部分问题。

### 代理域名的处理流程

我们拿一个需要走代理的域名 google.com 来看一遍。

浏览器想访问 google.com，先向操作系统发起 DNS 查询。客户端接管了系统 DNS，所以这个请求会被代理客户端拦下来。

客户端这时候不去解析 google.com，直接从预设的假 IP 段里分一个地址出来，比如 `198.18.0.1`。同时它在内部的映射表里记一笔：`198.18.0.1 = google.com`。

浏览器收到 `198.18.0.1` 这个“解析结果”，以为 google.com 就在这个地址，于是向它发起 TCP 连接。

这个连接又被客户端拦了下来。客户端查映射表，发现 `198.18.0.1` 对应的是 google.com，就拿 google.com 去匹配分流规则，命中 google.com → Proxy（走代理）。

然后客户端把域名 google.com 发给远端的代理节点，由节点在境外做真正的 DNS 解析、拿到内容，再通过加密通道返回给你。

注意，从头到尾，google.com 的真实 DNS 解析都没有在你本地设备上发生过。你的 ISP 和 GFW 完全不知道你查询过 google.com（因为你确实没查过）。

```mermaid
graph TD
    A[应用请求 google.com] --> B[代理客户端拦截 DNS]
    B --> C[返回假 IP: 198.18.0.1]
    C --> D[应用连接 198.18.0.1]
    D --> E[客户端查表: 198.18.0.1 = google.com]
    E --> F{匹配分流规则}
    F -->|Proxy| G[发送到代理节点]
    G --> H[节点远端解析 google.com]
    H --> I[返回内容]
    F -->|Direct| J[本地 DNS 解析]
    J --> K[直连目标]
    
    style G fill:#4a9,color:#fff
    style J fill:#48f,color:#fff
```

![Fake-IP 模式工作原理图](/images/inline/fake-ip-diagram.png)
*图片来源：[csl.cool](https://www.csl.cool/)*

### 直连域名的处理流程

访问 baidu.com 这种直连域名时，前半段几乎一样。浏览器发起 DNS 查询，客户端拦下来，返回一个假 IP，比如 `198.18.0.2`，并记下 `198.18.0.2 = baidu.com`。

浏览器向 `198.18.0.2` 发起 TCP 连接，客户端拦截以后查表，找到 baidu.com。

区别在后面。客户端匹配分流规则，结果是 baidu.com → Direct（直连）。这时候客户端才用配置的国内 DNS（比如腾讯 DoH、阿里 DoH）去真正解析 baidu.com，拿到真实 IP，再直接连过去。

所以真实的 DNS 解析发生在路由决策之后。只有确认要直连的域名，才会触发本地 DNS 查询，`nameserver` 里配的 DNS 服务器也就只会收到国内域名的查询，这正是我们想要的。

但这里有个前提。域名在规则链里碰到 IP 类规则（`GEOIP`、`IP-CIDR`、ipcidr 类规则集等）之前，得先被域名规则命中；或者这些 IP 类规则都加了 `no-resolve`。

mihomo 处理 Fake-IP 连接时只拿域名去匹配规则。一旦走到一条不带 `no-resolve` 的 IP 类规则，它就会先用 `nameserver`（或者匹配到的 `nameserver-policy`）把域名真实解析一次，再拿解析结果去匹配。

**常见的写法是在 `MATCH` 前面放一条不带 `no-resolve` 的 `GEOIP,CN,DIRECT`，这时所有没被域名规则命中的境外域名，都会先交给国内 DNS 查一遍。**

### Fake-IP 的好处

DNS 不泄漏。在 IP 类规则都加了 `no-resolve`、或者域名规则先命中的前提下，走代理的域名不会在本地解析。DNS 查询只发生在远端代理节点所在的网络，你的 ISP 和 GFW 看不到这些域名的 DNS 请求。

反过来，如果规则链里不带 `no-resolve` 的 IP 类规则排在前面，Fake-IP 也挡不住这次本地解析（见 [mihomo 文档中 no-resolve 的说明](https://wiki.metacubex.one/config/rules/)）。而在 Redir-Host 模式下，就算最后走了代理，DNS 查询本身也已经暴露了你想访问哪里。

速度极快。DNS 请求在本地瞬间就能拿到一个假 IP，没有任何网络往返，应用几乎感觉不到 DNS 延迟。Redir-Host 就得等真实的 DNS 查询完成（通常几十到几百毫秒），配了 fallback 的话，还可能要等多个 DNS 服务器响应、再比较一遍。

规则按域名匹配，准确得多。客户端拿到的是原始域名 google.com，直接拿去和分流规则里的域名规则比，比如 `DOMAIN-SUFFIX,google.com`。域名是确定的，不会被篡改。Redir-Host 则要靠 `GEOIP,CN` 这类 IP 规则来匹配，IP 的归属地可能不准，CDN 的 IP 也可能随时在变。

配置简单。不需要 fallback，不需要 fallback-filter，也不用操心 DNS 污染，在 nameserver 里配好可靠的国内 DNS 就够了。

### 假 IP 用的地址段

IANA（互联网号码分配机构）保留了 `198.18.0.0/15` 这一段地址，从 `198.18.0.0` 到 `198.19.255.255`，专门留给基准测试用，真实的互联网上不会用到它。Fake-IP 的假地址就是从这一段里拿的。

大多数客户端的配置里写的是 `198.18.0.1/16`，mihomo 的 `fake-ip-range` 默认值就是它。它只用了这个保留段的前一半，即 `198.18.0.0` 到 `198.18.255.255`。

在 mihomo 里，`198.18.0.1` 默认是 TUN 虚拟网卡自己的地址，假 IP 从 `198.18.0.4` 开始分配（文中和示意图里的 `198.18.0.1`、`198.18.0.2` 只是举例，方便看）。

这些 IP 只存在于你的设备和代理客户端之间，不会和任何真实的网络地址冲突，也永远不会被路由到互联网上，对你的局域网同样没有影响。

所以默认值一般不用改。除非你的网络环境极其特殊，比如内网恰好用了 198.18 段（这种情况几乎碰不到）。

### fake-ip-filter

Fake-IP 适合绝大多数场景，但确实有一些服务要拿到真实 IP 才能正常工作。`fake-ip-filter` 就是用来告诉客户端：这些域名别给假 IP，老老实实做真实的 DNS 解析，把真实 IP 返回去。

局域网设备发现是一类。mDNS、SSDP 这些协议用来在局域网里自动发现设备（打印机、NAS、智能音箱之类），它们依赖真实的局域网 IP 来建立设备之间的连接。返回一个 `198.18.x.x` 的假地址，设备发现就会完全失败。要过滤的域名有 `*.lan`、`*.local`、`*.localhost`。

Windows 的网络连接检测也要过滤。Windows 会访问几个特定域名来判断当前有没有联网，系统托盘的网络图标就是据此显示“已连接”或者“无 Internet 连接”的。这些域名拿到假 IP 的话，Windows 可能误判成没网。要过滤的有 `*.msftconnecttest.com`、`dns.msftncsi.com`。

NTP 时间同步也一样。系统同步时间要连真实的 NTP 服务器，返回假 IP 的话时间就同步不了，进而可能导致 TLS 证书验证出错（证书有有效期，时间不准就没法正确验证）。要过滤的有 `time.*.com`、`ntp.*.com`。

然后是 STUN 协议。WebRTC（视频通话、语音聊天）和部分 VoIP 服务靠 STUN 服务器来发现自己的公网 IP 和 NAT 类型。STUN 服务器的域名拿到假 IP，NAT 穿透就会失败，通话也就建立不起来。要过滤的是 `+.stun.*.*`。

还有部分游戏。少数在线游戏的联机系统（尤其是 P2P 模式的游戏）需要知道真实 IP，才能在玩家之间建立直连。如果发现某个游戏联机有问题，可以试试把它相关的域名加进 fake-ip-filter。

一个典型的 fake-ip-filter 配置如下：

```yaml
fake-ip-filter:
  - '*.lan'
  - '*.local'
  - '*.localhost'
  - 'dns.msftncsi.com'
  - 'www.msftncsi.com'
  - '*.msftconnecttest.com'
  - 'time.*.com'
  - 'ntp.*.com'
  - '+.stun.*.*'
  - '+.stun.*.*.*'
  - 'localhost.ptlogin2.qq.com'
  - 'lens.l.google.com'
```

## Redir-Host 模式

### Redir-Host 的思路

Redir-Host 走的是传统思路：先做真实的 DNS 解析，拿到 IP 之后再决定怎么走。

听起来挺直观的吧，但在中国大陆的网络环境下，它会撞上一个根本性的问题：DNS 污染。

### Redir-Host 的处理流程

还是访问 google.com。浏览器发起 DNS 查询，代理客户端拦下来，然后真的去解析，向配置的 DNS 服务器发查询。

第一个问题就出在这里。如果用的是国内 DNS（比如 114.114.114.114），GFW 会拦截查询，返回一个被污染的假 IP。

为了解决这个问题，Redir-Host 模式引入了 fallback 机制：同时向 nameserver（通常是国内 DNS）和 fallback（通常是海外 DNS，比如 Google 的 DoH）发查询。

用哪边的结果，按 fallback-filter 的规则来判断。nameserver 返回的 IP 经 GEOIP 查询属于中国，就认为没被污染，用 nameserver 的结果；不属于中国，就认为可能被污染了，改用 fallback 的结果。

客户端拿到最终的 IP，再去匹配基于 IP 的分流规则，比如 `GEOIP,CN`，根据结果决定走代理还是直连。

### Redir-Host 的问题

延迟更高。每个新域名第一次访问，都得等真实的 DNS 解析完成。配了 fallback 的话，碰上要用 fallback 结果的域名，还得等海外 DNS 回来。海外 DNS 就算用了 DoH，从中国大陆访问也至少要 100-300 毫秒，这些延迟会直接加到每一个新连接的建立过程里。

fallback 的判断逻辑本身也不可靠。上面的判断依据是“nameserver 返回的 IP 归属地是不是中国”，这个逻辑有明显的漏洞。

有些境外网站用了国内的 CDN 节点（IP 归属地是中国），按这个逻辑会被认为“没被污染”，于是用了 nameserver 的结果，但 nameserver 返回的可能恰恰就是被污染的 IP。

另外，GFW 的 DNS 污染不一定返回传统的 `127.0.0.1`，也可能返回一个境外 IP。这时 GEOIP 一看“不是中国 IP”，就会触发 fallback，可 fallback 用的海外 DNS 同样可能被干扰。

基于 IP 的路由匹配，也不如基于域名准确。Redir-Host 拿到的是 IP 地址，路由匹配只能靠 `GEOIP` 和 `IP-CIDR` 这类规则。

可 CDN 的 IP 地址经常变，今天这个 IP 属于香港，明天可能就分到了新加坡。有些 CDN 的 IP 归属地在境外，实际服务的却是国内用户，GEOIP 会把它误判成“需要代理”。同一个 IP 段，也可能同时服务需要代理和不需要代理的网站。

DNS 泄漏风险也在。不管最后路由结果如何，DNS 查询已经发生了，你的 ISP 能看到你在查 google.com、youtube.com 这些域名。DoH 能加密 DNS 查询，不被运营商劫持，但查询的目标服务器（比如 8.8.8.8）本身就在告诉 GFW：你可能在访问境外服务。

配置也复杂得多。nameserver、fallback、fallback-filter 三部分都得配对，每部分都有自己的参数和注意事项，出错的概率比 Fake-IP 模式高得多。

### 还需要 Redir-Host 的场景

坦白说，2026 年普通用户几乎碰不到非用 Redir-Host 不可的场景。仅存的少数例外：某些企业内网的应用依赖真实的 DNS 解析结果做内部路由或认证，Fake-IP 会干扰这些流程；极少数应用会检查 DNS 返回的 IP 是否“合理”，收到 198.18.x.x 就拒绝连接；还有一些高级用户，需要根据解析出的真实 IP 做细粒度的路由决策。

就算碰上这些情况，更好的办法通常也是继续用 Fake-IP，把有特殊需求的域名加进 `fake-ip-filter`。只有 fake-ip-filter 解决不了的极端情况，才需要考虑换成 Redir-Host。

## 两种模式对比

| 维度 | Fake-IP | Redir-Host |
|------|---------|------------|
| DNS 解析时机 | 路由决策后（先匹配规则，再解析） | 路由决策前（先解析，再匹配规则） |
| 解析速度 | 极快（本地瞬间返回假 IP） | 较慢（需要等待真实 DNS 查询） |
| DNS 泄漏风险 | 几乎为零（IP 类规则加 `no-resolve` 时，代理域名不在本地解析） | 需要精心配置才能降低 |
| 规则匹配方式 | 基于域名（精确、稳定） | 基于 IP（可能不准确、受 CDN 影响） |
| 配置复杂度 | 简单（只需 nameserver） | 复杂（需要 nameserver + fallback + filter） |
| CDN 兼容性 | 好（直连域名在本地用国内 DNS 解析） | 可能出问题（fallback 逻辑可能返回错误节点） |
| 对应用的影响 | 极少数应用可能缓存假 IP（关代理后需清缓存） | 无 |
| DNS 污染影响 | 无（代理连接把域名交给节点远端解析） | 大（需要 fallback 机制来对抗） |
| 适合的用户 | 所有用户 | 有特殊需求的高级用户 |

## 最常见的配置错误

### Fake-IP 模式下还配了 fallback

这是最高频的 DNS 配置错误，没有之一。在网上搜“Clash DNS 配置”，至少一半的教程会给出类似这样的配置：

```yaml
# ❌ 错误配置
dns:
  enhanced-mode: fake-ip
  nameserver:
    - https://doh.pub/dns-query
  fallback:                          # ← Fake-IP 下不需要这个
    - https://dns.google/dns-query
    - https://cloudflare-dns.com/dns-query
  fallback-filter:                   # ← 这个也不需要
    geoip: true
    geoip-code: CN
    ipcidr:
      - 240.0.0.0/4
```

fallback 是 Redir-Host 的概念，用来对抗 DNS 污染。Redir-Host 模式下客户端要做真实的 DNS 解析，国内 DNS 的结果可能被污染，所以要拿海外 DNS 当 fallback 来交叉验证。

Fake-IP 模式下，nameserver 主要负责解析直连域名。这些域名本来就是 baidu.com、taobao.com 这样的国内域名，用国内 DNS 解析完全正确，不存在被污染的问题。

google.com、youtube.com 这些走代理的域名，只要先被域名规则命中，或者 IP 类规则都加了 `no-resolve`，就不会触发本地 DNS 解析。

这时候再加 fallback，先是多出没必要的延迟。每次解析直连域名，客户端都会同时向 nameserver 和 fallback 发查询。nameserver 返回的都是国内 IP 时，客户端直接用，不等 fallback；但只要返回的 IP 被 fallback-filter 判定要换（比如不在国内），就得等 fallback 回来。

fallback 配的又是 Google DNS、Cloudflare DNS 这类海外服务，从中国大陆访问要多等几百毫秒。直连域名本来就该秒回，一旦触发 fallback 就得陪着多等这几百毫秒，纯属性能浪费。

还可能导致 DNS 泄漏。部分国内域名的查询请求会被发到海外 DNS 服务器，内容虽然是国内域名，但这些查询流量本身会经过 GFW，可能引起不必要的关注。

配置也更复杂、更容易出错。fallback-filter 里的 geoip、geosite、ipcidr 这些条件都得配对，任何一个参数写错，都可能导致 DNS 解析异常。

### nameserver 里混进了海外 DNS

```yaml
# ❌ 错误配置
dns:
  enhanced-mode: fake-ip
  nameserver:
    - https://doh.pub/dns-query
    - https://dns.google/dns-query    # ← 不应该放在这里
```

Fake-IP 模式下，nameserver 主要用来解析直连域名。nameserver 里要是有海外 DNS，国内域名的解析请求也会被发到 Google DNS。

Google DNS 返回的 CDN 节点可能在美国或者香港，结果你直连去访问这些海外 CDN，速度会大幅下降。

所以 nameserver 里只放国内 DNS 服务器即可，它主要就是用来解析直连的国内域名的。

### Fake-IP 和自定义 hosts 一起用

```yaml
# ⚠️ 需要注意的配置
dns:
  enhanced-mode: fake-ip
  use-hosts: true
  hosts:
    'example.com': 1.2.3.4
```

在 Fake-IP 模式下配了 hosts 的话，被 hosts 覆盖的域名会直接返回你指定的 IP，绕过 Fake-IP 的映射机制。

这些域名的流量不会经过代理客户端的规则匹配，会直接被发到你指定的 IP。如果这个 IP 需要走代理才能访问，连接就会失败。

确实要用 hosts 的话，只给不需要代理的域名用就好。

### 正确的配置

```yaml
# ✅ 正确的 Fake-IP DNS 配置
dns:
  enable: true
  listen: 0.0.0.0:1053
  ipv6: false
  enhanced-mode: fake-ip
  fake-ip-range: 198.18.0.1/16

  nameserver:
    - https://doh.pub/dns-query        # 腾讯 DoH
    - https://dns.alidns.com/dns-query  # 阿里 DoH

  fake-ip-filter:
    - '*.lan'
    - '*.local'
    - '*.localhost'
    - 'dns.msftncsi.com'
    - 'www.msftncsi.com'
    - '*.msftconnecttest.com'
    - 'time.*.com'
    - 'ntp.*.com'
    - '+.stun.*.*'
    - '+.stun.*.*.*'
    - 'localhost.ptlogin2.qq.com'
    - 'lens.l.google.com'

  # 不需要 fallback
  # 不需要 fallback-filter
```

这份配置的逻辑很清楚：`enhanced-mode: fake-ip` 打开 Fake-IP 模式；`nameserver` 只放国内 DNS，因为用到它的主要是直连域名；`fake-ip-filter` 列出需要真实 IP 的域名；没有 fallback，因为 Fake-IP 模式用不着它。

各个客户端里具体怎么配，见 [各客户端 DNS 配置最佳实践](/posts/dns-best-practices/)。

## Fake-IP 的技术细节

这部分偏内部实现，只想把配置弄好的话，可以直接跳过哦。

### 映射表

代理客户端内部维护着一张双向映射表，大概长这样：

```
198.18.0.1 ↔ google.com
198.18.0.2 ↔ baidu.com
198.18.0.3 ↔ youtube.com
198.18.0.4 ↔ taobao.com
...
```

这张表的大小受 fake-ip-range 地址空间的限制。以 `198.18.0.1/16` 为例，可用的地址大约有 65,534 个。地址用完以后，客户端会按 LRU（Least Recently Used）策略回收最久没用的地址，再重新分配。

对绝大多数用户来说，65,534 个地址绰绰有余。一个重度互联网用户一天内访问的不同域名，通常也就几百到几千个，远低于这个上限。

### TTL 与缓存

Fake-IP 模式下，客户端返回给应用的 DNS 应答通常会设一个很短的 TTL，比如 1 秒。这样应用不会长时间缓存这个假 IP，下次访问同一个域名时，会重新向客户端发起 DNS 查询。

mihomo 里这个值由 `fake-ip-ttl` 控制，默认就是 1，官方文档写的是非必要情况下不要改。

这么设计是因为，如果应用长时间缓存了假 IP，用户关掉代理以后，应用还会去连那个不存在的 198.18.x.x 地址，连接就失败了。短 TTL 能降低这种问题出现的概率。

但问题没法完全消除。有些应用（尤其是一些桌面客户端和游戏）会无视 TTL，在进程活着的时候一直缓存 DNS 结果。所以关掉代理以后，有时候得重启应用，或者清一下系统 DNS 缓存。

### 和 TUN 模式配合

Fake-IP 通常和 TUN 模式配合使用，效果最好。TUN 模式会在系统里创建一块虚拟网卡，所有网络流量都从这块网卡经过，代理客户端可以完整地拦截和处理每一个连接请求。

系统代理模式下，只有走 HTTP/SOCKS 代理的流量才会被处理。有些应用不遵守系统代理设置，会直接发起网络连接，绕过代理。TUN 模式能解决这个问题，所有应用的流量（包括 DNS 请求）都会交给代理客户端接管。

注意，开了 TUN 以后，浏览器自带的安全 DNS（DoH）是一条加密的 443 连接，客户端劫持不到。浏览器会拿着真实 IP 直接去连，绕开 Fake-IP，按域名写的规则就失效了（sniffer 能找回一部分）。所以开 TUN 时建议把浏览器的安全 DNS 关掉，开关在哪见 [浏览器怎么走代理](/posts/browser-proxy/)。

TUN 模式和系统代理的区别，见 [TUN 模式 vs 系统代理](/posts/tun-vs-system-proxy/)。

## 常见问题

关掉代理后网页打不开，是 Fake-IP 的问题吗？很可能是。代理开着的时候，浏览器访问某个域名拿到的是假 IP（比如 198.18.0.5），并且把这个结果缓存了下来。关掉代理以后，客户端不再拦截流量，浏览器还去连 198.18.0.5，这个地址在互联网上根本不存在，自然连不上。

解决方法有三种，从快到慢：清浏览器的 DNS 缓存，在 Chrome 里访问 `chrome://net-internals/#dns`，点“Clear host cache”；清系统 DNS 缓存，打开命令提示符运行 `ipconfig /flushdns`；或者重启浏览器，把所有窗口关掉再重新打开。

经常开关代理的话，养成关代理后清一下 DNS 缓存的习惯，能省掉很多麻烦。清完缓存还是打不开的话，也可能是系统代理没关干净，见 [关掉代理软件后上不了网](/posts/system-proxy-leftover/)。

Fake-IP 会影响网速吗？不会。Fake-IP 只影响 DNS 这一环，改变的是 DNS 解析的方式和时机，不涉及实际的数据传输。连接建立以后，数据走的路径和速度，跟没有 Fake-IP 时完全一样。实际上 Fake-IP 还会让连接建立得更快：传统的 DNS 解析要等网络往返（通常几十毫秒），Fake-IP 在本地瞬间返回，这部分等待就省掉了。

游戏能用 Fake-IP 吗？绝大多数在线游戏在 Fake-IP 模式下都能正常工作，少数可能出问题，原因通常是下面三种。

P2P 联机游戏要通过 STUN 服务器发现自己的公网 IP，才能在玩家之间直连，解决方法是把游戏相关的 STUN 服务器域名加进 fake-ip-filter。某些游戏的反作弊系统会检查网络环境，看到 198.18.x.x 的地址可能触发异常检测，解决方法是把游戏域名加进 fake-ip-filter。还有少数游戏自己做 DNS 解析、不走系统 DNS，这时 Fake-IP 拦不到它的 DNS 请求，解决方法是用 TUN 模式，确保所有流量都被接管。

遇到游戏联机问题，先试着把游戏相关域名加进 fake-ip-filter。问题还在的话，看一下代理客户端的连接日志，确认游戏流量有没有被正确路由。

为什么网上很多教程还在教 Redir-Host + fallback 呢？主要有三个原因。

一是教程过时。这些教程大多写于 2020-2022 年，那时候 Fake-IP 功能在部分客户端里还不够成熟，Redir-Host + fallback 是当时的主流方案。到了 2026 年，Fake-IP 在 Clash Meta（[mihomo](https://github.com/MetaCubeX/mihomo)）、Surge、Shadowrocket 等所有主流客户端里都已经非常成熟稳定了，更多信息可以看 [mihomo 官方文档](https://wiki.metacubex.one/)。

二是互相抄。大量中文教程互相抄袭，一篇错的教程会被复制到几十个不同的博客和论坛。很多作者并不真正理解 DNS 配置的原理，只是搬了别人的配置文件。源头教程要是 Redir-Host 时代的产物，下游就会一直把错误信息传下去。

三是对 Fake-IP 有误解。有些人一看到“假 IP”就犯嘀咕：假的 IP 能正常上网吗？这个顾虑完全没必要。Fake-IP 只是 DNS 环节的占位符，代理域名实际连接用的是远端解析出来的真实 IP，直连域名用的是本地解析出来的真实 IP，数据传输从来不经过假 IP。

用了 Fake-IP 但某个网站打不开，怎么排查？先打开代理客户端的连接日志，找到这个网站的域名，看它匹配了哪条规则，走的是代理还是直连。

走了代理的话，问题可能在代理节点本身，比如节点挂了、IP 被封了、节点网络异常，换个节点试试。走了直连的话，问题可能在分流规则，一个该走代理的域名被误判成了直连，检查一下你的规则配置。

如果这个域名在 fake-ip-filter 里，它拿到的就是真实 IP，而这个 IP 可能被 GFW 封锁了。可以考虑把它从 fake-ip-filter 里移除，让它走正常的 Fake-IP 流程。

最后清一下浏览器缓存和系统 DNS 缓存，排除缓存导致的问题。更系统的排查方法，见 [Fake-IP 模式下的 DNS 问题排查](/posts/fake-ip-dns-issues/)。

Fake-IP 模式下 nameserver 应该配几个 DNS？推荐配 2 个国内 DNS 服务器做冗余，最常见的组合是腾讯 DoH（`https://doh.pub/dns-query`）和阿里 DoH（`https://dns.alidns.com/dns-query`）。

不建议配太多。每多一个 DNS 服务器，客户端都可能把查询并行发给所有服务器，白白多出网络流量。2 个就足够保证可用性了，一个挂了还有另一个嘛。

也不建议用 `114.114.114.114` 这类传统的明文 DNS。Fake-IP 模式下 nameserver 主要解析国内域名，被 GFW 污染的风险不大，但明文 DNS 查询可能被运营商劫持或篡改（比如把你重定向到运营商的广告页面）。DoH 把 DNS 请求本身加密了，可以避免运营商劫持。
