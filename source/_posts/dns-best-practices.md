---
title: 各客户端 DNS 配置最佳实践
date: 2026-05-10
updated: 2026-11-29
categories:
  - DNS 专题
tags:
  - DNS
  - 配置
  - Clash
  - Surge
  - Shadowrocket
  - 最佳实践
excerpt: "Clash Verge 开 Fake-IP 时 nameserver 只要国内 DoH，Shadowrocket 关键是打开代理 DNS 解析，Surge 新版把 doh-server 改名成了 encrypted-dns-server。DNS 出问题先看客户端日志，确认域名命中了哪条分流规则。"
index_img: /images/posts/dns-best-practices.png
---

## 前言

DNS 是科学上网里最容易配错、也最影响体验的一环。

配错了，可能 DNS 泄漏，把你要访问什么暴露出去；可能解析失败，网页直接打不开；也可能国内网站变慢，因为走了错误的 CDN 节点。

这里按客户端分别给出推荐的 DNS 配置，每个参数背后的原理也一并讲清楚。

## DNS 麻烦在哪

用代理的时候，DNS 解析有一个绕不开的矛盾。

国内域名要用国内 DNS 解析，才能拿到最近的 CDN 节点；国外域名不能用国内 DNS 解析，否则会被污染，返回错误的 IP；而代理客户端要判断一个域名走直连还是走代理，这个判断本身又可能依赖 DNS 的结果。

举个例子，比如你要访问 `google.com`。系统得先把它解析成 IP 地址。

如果用国内 DNS（比如 114.114.114.114）去解析，GFW 会返回一个被污染的假 IP。代理客户端拿到这个假 IP，可能判断不出它该走代理；就算判断对了，这个假 IP 也建立不了连接。

反过来，如果所有域名都用海外 DNS 解析，像 `taobao.com` 这样的国内域名也会跑去海外 DNS 查。返回的 CDN 节点可能在美国或者香港，你再直连过去，速度自然很慢。

DNS 配置这么复杂，都是因为这个三角矛盾。Fake-IP 模式的出现，就是为了从根上解决它。

## Fake-IP 与 Redir-Host

配 DNS 之前，得先弄明白这两种模式。两者更细的对比之前写过，见 [Fake-IP vs Redir-Host](/posts/fake-ip-vs-redir-host/)，这里只讲配置时用得到的部分。

### Fake-IP 模式（推荐）

Fake-IP 的思路是：先不做真正的 DNS 解析，立刻返回一个假的 IP 地址，等确定了走哪条路，再去做真实解析。

还是拿 `google.com` 举例。浏览器请求解析它的时候，这个请求会被代理客户端内置的 DNS 服务器拦下来。

客户端不去问任何上游 DNS，直接从一个预设的 IP 段（通常是 `198.18.0.0/16`）里分一个假 IP 返回给应用，比如 `198.18.0.5`。

浏览器拿到 `198.18.0.5` 后，就向这个地址发起 TCP 连接。TUN 模式下代理客户端会拦截所有流量，这个连接自然就被客户端截住了（系统代理模式下，走代理的请求一般是浏览器直接把域名交给代理，用不到假 IP 这一步）。

客户端自己维护着一张 Fake-IP 到域名的映射表，拿 `198.18.0.5` 一查，就知道原始域名是 `google.com`。

拿到域名以后，客户端按规则列表判断 `google.com` 该走代理还是直连。

走代理的域名，客户端把域名本身发给远端代理节点，由节点在当地做真实的 DNS 解析并建立连接。这样解析出来的是离节点最近的 CDN 地址，延迟最低。

走直连的域名，客户端在本地用配置好的国内 DNS 做真实解析，比如腾讯 DoH、阿里 DoH，拿到正确的国内 CDN 节点 IP，然后直连。

这么绕一圈，换来的是解析快。DNS 请求在本地立刻就返回了，不用等任何上游 DNS 的网络往返，应用几乎感觉不到 DNS 延迟。

DNS 泄漏也能彻底避免。走代理的域名，真实解析发生在远端节点，国内 DNS 服务器完全看不到你访问了哪些国外域名（前提是 IP 类规则配得当，见下文 `nameserver` 的说明）。

分流也更准。判断按 `google.com` 这个域名来做，不看 IP，域名匹配不受 DNS 污染影响，规则命中率高。

DNS 污染也影响不到代理连接本身。走代理的域名是以域名的形式交给远端节点解析的，就算本地为了匹配 IP 类规则先解析过一次，那次的结果也不会拿来建立代理连接。

Fake-IP 也有它的毛病。部分应用（尤其是一些游戏和即时通讯软件）可能会缓存之前拿到的 Fake-IP，比如 `198.18.x.x`。关掉代理以后，应用还在连这个不存在的假 IP，自然就连不上。

这种情况关掉代理后重启一下相关应用即可，或者清一下系统 DNS 缓存（Windows 下执行 `ipconfig /flushdns`）。Fake-IP 下更多的 DNS 问题，见 [Fake-IP 模式下的 DNS 问题排查](/posts/fake-ip-dns-issues/)。

还有些服务不能用 Fake-IP，必须拿到真实 IP 才能正常工作，这些域名要写进 fake-ip-filter。

比如局域网设备发现，mDNS、SSDP 这些协议要靠真实 IP 找设备（`*.local`、`*.lan`）；NTP 时间同步需要真实的服务器 IP（`time.*.com`、`ntp.*.com`）；Windows 会通过特定域名检测网络是否可用（`*.msftconnecttest.com`）；WebRTC 这类要用 STUN 服务器的场景，也需要真实 IP（`+.stun.*.*`）。

### Redir-Host 模式

Redir-Host 模式下，客户端会真的去做 DNS 解析。

拦到 DNS 请求后，它向上游 DNS 服务器发起真实查询，拿到真实 IP，再用这个 IP 去匹配分流规则（比如用 GeoIP 判断 IP 归属地），最后按匹配结果决定走代理还是直连。

问题就出在这个“真实 IP”上。如果用国内 DNS 解析 `google.com`，拿到的是被 GFW 污染的假 IP，和 Google 毫不相干。[USENIX Security 2021 的一篇测量论文](https://arxiv.org/abs/2106.02167)统计过，GFW 伪造的 IPv4 地址属于 Facebook、Twitter、Dropbox 等境外公司，光 Facebook 就占了 44%。

代理客户端拿这个假 IP 去做 GeoIP 判断，依据本身就是错的，分流结果靠不住，可能导致无法访问。

为了对付污染，Redir-Host 得配 fallback DNS，通常填海外 DNS。主 DNS 返回的结果被判定为可疑时，就改用 fallback 的结果。fallback、fallback-filter 再加上 geoip 判断，这一整套配置起来复杂，也很容易出错。

解析延迟也更高。每次 DNS 请求都得等真实解析完成，配了 fallback 的话还可能触发并行查询，延迟再加一截。

另外还有 DNS 泄漏的风险。就算是走代理的域名，DNS 查询也发生在本地，国内 DNS 服务器能看到你在查 `google.com`。

所以除非有特殊需求（比如某些必须依赖真实 IP 分流的场景），2026 年统一用 Fake-IP 模式即可。速度、安全性、配置难度这几方面，Fake-IP 全都比 Redir-Host 强。

## Clash Meta / Clash Verge 配置

Clash Meta（现在的 [mihomo](https://github.com/MetaCubeX/mihomo) 内核）是目前桌面端用得最广的代理客户端之一，[Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev) 则是它最流行的图形界面。

### 推荐配置

推荐的 DNS 配置如下：

```yaml
dns:
  enable: true
  listen: 0.0.0.0:1053
  ipv6: false  # 除非你的网络完整支持 IPv6，否则建议关闭
  enhanced-mode: fake-ip
  fake-ip-range: 198.18.0.1/16
  
  # ⚠️ 关键：Fake-IP 模式下只需要 nameserver，不需要 fallback
  nameserver:
    - https://doh.pub/dns-query        # 腾讯 DoH
    - https://dns.alidns.com/dns-query  # 阿里 DoH
  
  # Fake-IP 过滤：这些域名返回真实 IP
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

`listen: 0.0.0.0:1053` 是 DNS 服务的监听地址。只给本机用的话，可以改成 `127.0.0.1:1053`；要给局域网当网关（比如软路由），就得监听 `0.0.0.0`。

`ipv6: false` 是关掉 IPv6 的 DNS 解析。大多数人的网络环境并不支持完整的 IPv6 链路，开了可能导致部分连接异常，或者 DNS 泄漏（后面 IPv6 那一节细说）。

`enhanced-mode: fake-ip` 就是开启 Fake-IP 模式，这一项是关键。

`fake-ip-range: 198.18.0.1/16` 是 Fake-IP 分配用的地址段，用默认值即可。这是一个保留地址段，不会和实际网络冲突。

`nameserver` 是上游 DNS 服务器，这里只填国内 DNS 就行。因为 Fake-IP 模式下，只有直连域名才会真正触发 DNS 解析。

但这有个前提：`GEOIP,CN` 这类 IP 类规则加了 `no-resolve`，或者代理域名已经被前面的域名规则命中了。

一个域名请求如果一路走到不带 `no-resolve` 的 `GEOIP`、`IP-CIDR` 或者 ipcidr 规则集，mihomo 会先用 `nameserver` 把它解析一次再去匹配，代理域名也不例外（见 [mihomo 规则文档](https://wiki.metacubex.one/config/rules/) 的 no-resolve 一节）。

`nameserver` 里推荐填 DoH（DNS over HTTPS），防止 DNS 请求被运营商劫持。

### 最常见的配置错误

**Fake-IP 模式下不要配置 fallback 和 fallback-filter。**

这是大陆用户遇到最多的 DNS 配置错误，没有之一。

错误的源头在教程上。网上大量流传的 Clash DNS 配置教程，是从 Redir-Host 时代直接抄过来的。

Redir-Host 模式下确实需要 fallback 来对付 DNS 污染：nameserver（国内 DNS）返回被污染的结果时，用 fallback（海外 DNS）的结果来纠正。但到了 Fake-IP 模式，这套机制完全多余。

为什么说多余呢？Fake-IP 模式下，`nameserver` 原则上只负责解析直连域名，就是那些匹配了直连规则（比如 `GEOSITE,cn,DIRECT`）的域名。它们本来就是国内域名（比如 `baidu.com`、`taobao.com`），用国内 DNS 解析正合适，根本不存在被污染的问题。

走代理的域名（比如 `google.com`），只要在碰到不带 `no-resolve` 的 IP 类规则之前已经被域名规则命中，就根本不会触发本地 DNS 解析，域名直接发给远端代理节点处理。

没被提前命中的，会先由 `nameserver` 解析一次，用来匹配 IP 规则，但最后发给节点的仍然是域名。

加了 fallback，一是会增加不必要的延迟。每次解析直连域名，都会同时向 nameserver 和 fallback 发查询，再等 fallback-filter 的判断逻辑跑完。国内域名本来秒回就行，这一步纯属浪费性能。

二是可能引发 DNS 泄漏。fallback 一般填的是海外 DNS（比如 `8.8.8.8`、`1.1.1.1`），部分国内域名的查询会被发到这些海外 DNS 上，白白多泄露一份信息。

三是配置更复杂，更容易出错。fallback-filter 里的 `geoip`、`geosite`、`ipcidr` 这些过滤条件，每多一项就多一分出错的可能。

所以正确的做法是：Fake-IP 模式下，把所有 `fallback` 和 `fallback-filter` 相关的配置删掉，只留 `nameserver`，填可靠的国内 DNS 即可（推荐[腾讯 DNSPod DoH](https://www.dnspod.cn/) 或者[阿里 DNS DoH](https://alidns.com/)）。

## Shadowrocket 配置

Shadowrocket 是 iOS 上最主流的代理客户端之一，界面简洁，DNS 配起来也比较简单。

### 推荐配置

这里我们打开 Shadowrocket，进入设置 → DNS。

DNS 服务器填 `system`（用系统 DNS），或者手动指定一个国内 DNS，比如 `https://doh.pub/dns-query`。

备用 DNS 可以留空。Fake-IP 模式下，不需要拿海外 DNS 当备用。

代理 DNS 解析（Proxy DNS）要开。这是关键选项，它保证走代理的域名由远端节点做 DNS 解析，本地的 DNS 污染影响不到。

Fake-IP 这一项，如果你用的 Shadowrocket 版本比较新、支持 Fake-IP 模式，建议开启。

### 注意事项

Shadowrocket 默认用的就是 `system` DNS，跟着系统的 DNS 设置走。大多数场景下这是最简单也有效的配法，系统 DNS 通常是运营商分配的国内 DNS，解析国内域名又快又准。

开了代理 DNS 解析以后，所有命中代理规则的域名，都会通过代理服务器在远端解析。这和 Fake-IP 里“走代理的域名交给远端节点处理”是同一个逻辑。

如果国内域名变慢了，先检查分流规则是不是把国内域名错分进了代理组。Shadowrocket 的规则是从上往下匹配的，国内直连规则要放在前面。

## Surge 配置

Surge 是 iOS 和 macOS 上功能最完善的代理客户端，DNS 的配法和 Clash 有些不一样。

### 推荐配置

在 Surge 配置文件的 `[General]` 段里加上这几行：

```ini
[General]
dns-server = 223.5.5.5, 119.29.29.29
doh-server = https://dns.alidns.com/dns-query, https://doh.pub/dns-query
always-real-ip = %APPEND% *.lan, *.local, time.*.com, ntp.*.com, *.msftconnecttest.com
hijack-dns = *:53
```

注意，Surge 官方手册里现在写的参数名是 `encrypted-dns-server`。上面的 `doh-server` 是早期教程里常见的写法，新版本建议按手册改成 `encrypted-dns-server`（见 [Surge 手册的 Encrypted DNS 一节](https://manual.nssurge.com/dns/encrypted-dns.html)）。

### 配置说明

`dns-server` 填传统 DNS，这里是阿里 DNS（223.5.5.5）和腾讯 DNS（119.29.29.29）。按官方手册的说法，配置了加密 DNS 以后，传统 DNS 只用来测试网络连通性、解析加密 DNS 地址里的域名，其他域名都交给加密 DNS 解析。

`doh-server` 填 DoH 服务器地址。DNS 查询走 DoH，请求本身就不会被运营商劫持或篡改。

`always-real-ip` 的作用和 Clash 的 `fake-ip-filter` 一样，列在里面的域名始终返回真实 IP。`%APPEND%` 是 Surge 的语法，表示在默认列表的基础上往后追加。

`hijack-dns` 会劫持所有发往 53 端口的 DNS 请求。这样就算应用写死了 DNS 服务器（比如 `8.8.8.8:53`），也会被 Surge 接管。

### 与 Clash 的主要区别

Surge 的 DNS 策略更自动化。处理逻辑大多是内置的，不需要用户自己选 Fake-IP 还是 Redir-Host，Surge 4+ 默认的行为就已经类似 Fake-IP 的逻辑了。

DNS 劫持是 Surge 原生支持的，`hijack-dns` 可以强制接管所有 DNS 流量。Clash 要做到这一点，得配合 TUN 模式或者 iptables。

配置语法也不一样，Surge 用 INI 风格的配置文件，Clash 用 YAML。不过思路是一致的：国内域名用国内 DNS，代理域名交给远端解析。

## 特殊场景

### 透明代理（OpenWrt / 软路由）下的 DNS

在软路由上跑透明代理（比如 OpenClash、Passwall、ShellCrash）时，DNS 要比在本机用客户端复杂一些，因为局域网里所有设备的 DNS 请求都得被正确处理。

透明代理劫持 DNS 主要有两种方式。

一种是 redirect（DNAT）。用 iptables 的 NAT 规则，把所有发往 53 端口的 UDP/TCP 流量重定向到 Clash 的 DNS 监听端口。这是最常用的方式，配置简单，兼容性也好。示例规则：`iptables -t nat -A PREROUTING -p udp --dport 53 -j REDIRECT --to-port 1053`。

另一种是 tproxy（透明代理）。用 TPROXY 目标把流量透明转发，不修改数据包的目标地址。和 redirect 比，tproxy 保留了原始的目标信息，某些情况下可以处理得更精确。代价是配置更复杂，需要内核支持，还要额外的路由规则。

OpenWrt 默认用 dnsmasq 做 DNS 服务。部署了透明代理以后，推荐这样配合：dnsmasq 的上游 DNS 指向 Clash 的 DNS 监听地址（比如 `127.0.0.1#1053`），局域网设备通过 DHCP 拿到的 DNS 指向路由器本身（dnsmasq）。

这样 DNS 请求的路径就是：设备 → dnsmasq → Clash DNS → 实际处理（Fake-IP 返回 / 上游查询）。dnsmasq 的缓存和本地域名解析功能都保留了，外部域名又都经过了 Clash 的 Fake-IP 处理。

透明代理下最容易被忽略的是硬编码 DNS。部分设备和应用会绕开系统分配的 DNS，直接向写死的 DNS 地址发查询。

比如 Google 的设备（Chromecast、Google Home）默认用 `8.8.8.8`，部分 Android 手机的 Private DNS 功能会直接连 DoT 服务器，还有些 IoT 设备和智能电视内置了固定的 DNS 地址。

解决办法是在 iptables 里加强制劫持规则，把所有发往外部 53 端口的流量都重定向到 Clash DNS：

```bash
# 劫持所有外发的 DNS 请求（排除路由器本身发出的）
iptables -t nat -A PREROUTING -p udp --dport 53 -j REDIRECT --to-port 1053
iptables -t nat -A PREROUTING -p tcp --dport 53 -j REDIRECT --to-port 1053
```

注意，用 DoH/DoT 的设备（比如 Android 的 Private DNS）走的是 443/853 端口，不是 53 端口，上面的规则劫持不到。这种只能在防火墙层面屏蔽它们访问外部 DoH/DoT 服务器，逼它们退回普通 DNS。

### IPv6 环境

IPv6 的 DNS 一般建议关掉，原因有三个。

一是双栈泄漏。就算代理把 IPv4 流量处理得好好的，只要设备同时有 IPv6 地址，某些应用就可能优先通过 IPv6 直连目标网站，完全绕过代理，造成严重的隐私泄漏。

二是路由规则不完善。很多规则集对 IPv6 地址的覆盖不如 IPv4，GeoIP 数据库判断 IPv6 地址段归属的准确度也比 IPv4 低。

三是运营商支持参差不齐。国内各地运营商的 IPv6 部署进度不一样，很多人的 IPv6 链路其实并不稳定，开了以后可能出现间歇性的连接问题。

所以推荐在代理客户端里把 `ipv6` 设成 `false`。用软路由的话，还可以在防火墙层面禁止 IPv6 DNS 请求外发。

只有确认自己的网络完整支持 IPv6，而且代理规则也覆盖了 IPv6 地址，再考虑打开。

## 诊断方法

怀疑 DNS 有问题时，可以从客户端日志开始，按下面的顺序一项项排查。

### 查看客户端日志

打开 Clash 的日志页面（Clash Verge 里点日志按钮），把日志级别调成 `debug`。

这里主要看三样：DNS 请求发给了哪个上游服务器，解析结果是真实 IP 还是 Fake-IP，分流规则有没有匹配对。

### 确认分流规则命中

在日志里搜目标域名，看它命中了哪条规则。

常见的问题有两种。国内域名错配到了代理规则，走代理节点访问，速度就慢；国外域名错配到了直连规则，本地 DNS 解析被污染，就打不开。

### 手动查询对比

然后用系统自带的 DNS 查询工具单独验证一下：

```powershell
# Windows 下使用 nslookup
nslookup google.com 223.5.5.5
nslookup google.com 8.8.8.8

# 或使用 dig（需安装）
dig google.com @223.5.5.5
dig google.com @8.8.8.8
```

对比两个 DNS 返回的结果。如果国内 DNS 返回的 IP 明显不合理（比如 `127.0.0.1`，或者一个和目标网站毫不相干的地址），说明这个域名被 DNS 污染了。

Fake-IP 模式下这不影响代理域名。但如果你用的是 Redir-Host 模式，问题的根源就在这里。

注意 `8.8.8.8` 那一行：在国内直接用明文去查海外 DNS，GFW 一样会在半路伪造应答（之前写过，见 [DNS 泄漏是什么、怎么检测、怎么防](/posts/dns-leak/)），所以它返回的也不一定是真结果。开着 TUN 的话，这条查询还可能被客户端劫持，直接拿到一个 198.18 开头的 Fake-IP。

### 检测 DNS 泄漏

打开 [dnsleaktest.com](https://dnsleaktest.com) 或者 [browserleaks.com/dns](https://browserleaks.com/dns)，点 Extended Test。

结果里如果出现了国内 DNS 服务器的地址，说明存在 DNS 泄漏，你访问国外网站的 DNS 请求被国内 DNS 看到了。

### 验证 CDN 节点

如果是国内网站变慢，可以这样检查 CDN 节点对不对：

```powershell
# 查看域名解析到的 IP
nslookup cdn.example.com

# 查询该 IP 的归属地
# 可以访问 ipinfo.io/IP地址 或 ip.sb 查看
```

如果一个国内域名的 CDN 解析到了海外 IP，说明 DNS 配置有问题。可能是走了海外 DNS 解析，也可能是规则把这个域名错分进了代理组。

## 常见问题

用了代理以后，国内网站反而变慢了？最常见的原因是 DNS 解析到了错误的 CDN 节点。要么是国内域名的 DNS 查询走了海外 DNS 服务器，拿回来的是离海外节点最近的 CDN IP；要么是国内域名错配到了代理规则，DNS 解析发生在代理节点所在的地区。

解决办法是确保直连域名只用国内 DNS 解析。Fake-IP 模式下，检查 `nameserver` 是不是只配了国内 DNS（腾讯 DoH、阿里 DoH 等），再检查分流规则，确保 `GEOSITE,cn` 或者对应的国内域名规则匹配到 `DIRECT`。

有些网站打不开，浏览器却不报错，这是为什么？这种“无声失败”一般有两种原因。一种是 Fake-IP 缓存残留：之前开着代理时访问过某个域名，浏览器或系统缓存了它的 Fake-IP（`198.18.x.x`），关掉代理以后浏览器还在连这个假 IP，结果连接超时，却不会显示明确的错误信息。清掉浏览器缓存和系统 DNS 缓存（`ipconfig /flushdns`）即可。

另一种是 DNS 解析超时：上游 DNS 服务器响应慢或者连不上，解析超时了，客户端可能静默失败，不返回错误页面。这种去日志里找 DNS 超时的记录，换个上游 DNS 服务器试试。

如果关掉代理以后是整台电脑都上不了网，那可能是系统代理没清干净，见 [关掉代理软件后上不了网](/posts/system-proxy-leftover/)。

DoH 和 DoT 选哪个？推荐 DoH（DNS over HTTPS）。两个都是加密 DNS 协议，作用一样，都是防止 DNS 请求被中间人窃听或篡改，区别在这几个地方：

| 对比项 | DoH | DoT |
|--------|-----|-----|
| 端口 | 443（与 HTTPS 网页流量共用） | 853（专用端口） |
| 伪装性 | 高，与普通 HTTPS 流量混在一起，难以区分 | 低，使用专用端口，容易被识别和封锁 |
| 封锁难度 | 高，封锁 443 端口等于封锁整个互联网 | 低，直接封锁 853 端口即可 |
| 性能 | 略高开销（HTTP/2 头部） | 略低开销 |

国内网络环境下，DoT 用的 853 端口已经被部分运营商封锁或限速了。DoH 走 443 端口，和正常的 HTTPS 网页访问流量完全一致，运营商几乎不可能单独封锁，所以实际可用性更高。DoQ 等其他加密 DNS 怎么选，见 [DoH / DoT / DoQ](/posts/encrypted-dns/)。

Clash 的 `nameserver` 里直接填 DoH 地址即可。
