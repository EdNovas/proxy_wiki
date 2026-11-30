---
title: DNS 泄漏是什么、怎么检测、怎么防
date: 2026-05-10
updated: 2026-11-29
categories:
  - DNS 专题
tags:
  - DNS泄漏
  - 隐私
  - TUN
  - Fake-IP
  - 安全
excerpt: DNS 泄漏多出在系统代理模式下：网页照常打开，不读代理设置的程序却还在把 DNS 查询发给运营商。开 TUN 堵得最彻底，检测先用 dnsleaktest.com，Wireshark 抓包看到发往 127.0.0.1 的查询不算泄漏。
index_img: /images/posts/dns-leak.png
---

## 前言

开了代理，网页也能正常打开，很容易就以为所有流量都走了代理。但 DNS 查询可能绕过了代理，直接发到本地网络上的 DNS 服务器（一般是运营商自动分配的那个），这种情况就叫 DNS 泄漏（DNS Leak）。

## 泄漏的后果

代理本身可能做得很好，数据全程加密，运营商看不到你访问的网页内容。但 DNS 查询会把你要去哪儿暴露出来。

运营商的 DNS 日志里会记得清清楚楚：这个用户在某个时间点查了 `google.com`、`twitter.com`、`youtube.com` 的 IP 地址。

后果分几层。

一是隐私暴露。运营商知道你在访问哪些网站，在中国大陆的网络环境下，这个信息本身就是敏感的。不需要看到你访问的内容，光是“你在试图访问 Google”这一条，就足够引起关注了。

二是 GFW 看得见。GFW 对 DNS 流量的监控是全面的。DNS 查询以明文发往运营商的 DNS 服务器时，GFW 可以轻松看到你在查什么域名。实际的数据流量走的是加密代理也没用，DNS 查询已经把你出卖了。

三是 DNS 污染可能把代理搞坏，这一点很多人会忽略。DNS 查询漏到本地网络上，GFW 就可以对它做 DNS 污染，返回一个伪造的 IP 地址。有些代理客户端在配置不当的情况下，会拿这个被污染的 IP 去建立连接，结果就是连接失败，或者被劫持到错误的目标。

四是拉低整体的安全性，节点再安全也一样。你花大价钱买了高质量的节点、用了最新的协议、选了最隐蔽的端口，一个 DNS 泄漏就把这些努力全抵消了（安全这事，看的是最短的那块板）。

## 泄漏的几种场景

DNS 泄漏不止一种触发方式。弄清楚每种是怎么发生的，才好对症下药。

### 系统代理模式

这是最常见、也最容易被忽视的原因。

系统代理（System Proxy）就是在操作系统层面设置一个 HTTP/SOCKS 代理地址。应用程序发起 HTTP 或 HTTPS 请求时，这些请求会转给代理客户端处理。

问题在于，系统代理只对主动去读它的程序有效。

先看会读系统代理的程序，比如浏览器。浏览器访问 `https://google.com` 时，会向代理客户端发送 `CONNECT google.com:443`，把域名原样交给代理，本地不会为 `google.com` 发起 DNS 查询。[Chromium 的代理文档](https://chromium.googlesource.com/chromium/src/+/HEAD/net/docs/proxy.md)写的是：Chrome 用 HTTP 代理时，域名解析总是交给代理；用 SOCKS5 代理时，也总是在代理端解析。

系统代理模式下的泄漏，主要来自三个地方。

一个是不读系统代理的程序。很多命令行工具、游戏和部分桌面应用根本不看系统代理设置，照常调用操作系统的 DNS 解析，查询走 UDP 53 直接发往运营商的 DNS 服务器。这些 DNS 查询，系统代理完全管不到。

另一个是代理客户端为了匹配 IP 类规则做的解析。客户端收到的是域名，但遇到 `GEOIP`、没加 `no-resolve` 的 `IP-CIDR` 这类按目标 IP 匹配的规则时，得先把域名解析成 IP 才能判断（见 [mihomo 规则文档](https://wiki.metacubex.one/config/rules/)）。这次解析走的是客户端自己的 DNS 设置，那里要是配的是运营商的明文 DNS，域名一样会暴露。

还有就是 SOCKS5 本地解析的写法。有些程序用 SOCKS5 代理时，会先在本机解析域名，再把 IP 交给代理。比如 curl 的 `socks5://`（改成 `socks5h://` 才由代理端解析），详见[命令行与开发工具走代理](/posts/terminal-proxy/)。

这种泄漏完全无感。浏览器设好了代理，网页也能正常打开，看起来一切正常。但不读系统代理的程序、在本机解析域名的 SOCKS5 写法、客户端为匹配规则发出的 DNS 查询，可能一直在本地网络上裸奔。

所以这句话要单独拿出来说：

**系统代理模式管不住不读代理设置的程序，DNS 泄漏很难完全杜绝。如果你在意隐私，请使用 TUN 模式。**

> 系统代理和 TUN 模式的详细对比，见 [TUN 模式 vs 系统代理](/posts/tun-vs-system-proxy/)。

### 客户端 DNS 配置错误

就算用了 TUN 模式，DNS 配置错了也可能漏。

最典型的错误，是在 `nameserver` 里直接填国际 DNS 的明文地址：

```yaml
# ❌ 错误配置
dns:
  nameserver:
    - 8.8.8.8       # Google DNS，明文 UDP
    - 1.1.1.1       # Cloudflare DNS，明文 UDP
```

这样配，DNS 查询会用明文 UDP 发到 `8.8.8.8`。这些查询包要经过你的运营商网络，运营商能看到查询内容，GFW 也能看到。更糟的是，GFW 会主动劫持发往 `8.8.8.8:53` 的 DNS 查询，返回被污染的结果。

结果就是，你以为自己在用 Google DNS，拿到的其实是 GFW 伪造的响应。被污染的域名拿到错误的 IP，代理客户端再拿这个错误的 IP 做路由判断，整条链路都被带偏了。

还有一种常见的错误配置：在 Fake-IP 模式下配了 `fallback`，而且 fallback 指向海外 DNS。

Fake-IP 模式下 nameserver 只会收到直连域名的查询，但 fallback 一存在，就会有额外的 DNS 查询发往海外。这些查询走明文还是加密通道，取决于你的配置。不管哪种，都多出了一块不必要的暴露面。

> Fake-IP 模式下为什么不需要 fallback，见 [Fake-IP vs Redir-Host](/posts/fake-ip-vs-redir-host/)。

### 应用自带 DNS

有些程序不走操作系统的 DNS 解析流程，自己直接发 DNS 查询，这种行为叫“硬编码 DNS”。

比如 Chrome 浏览器，在某些配置下会用自己内置的 DNS 解析逻辑，绕过系统 DNS 设置。尤其是开了 Chrome 的“安全 DNS”、还指定了某个 DNS 服务器的时候，这些查询不会经过代理客户端的 DNS 拦截。

开 TUN 的时候，这一条要特别注意。安全 DNS 是加密的 443 连接，客户端劫持不到，会绕开 Fake-IP，按域名写的规则就可能失效（mihomo 的 sniffer 能找回一部分）。所以开 TUN 时建议把浏览器的安全 DNS 关掉，开关在哪，见[浏览器代理设置](/posts/browser-proxy/)。

Android 上的部分应用会把 DNS 服务器地址写死，比如写成 `8.8.8.8`，直接从 UDP 53 端口发查询，完全绕过系统 DNS 和代理客户端。

还有部分即时通讯软件，为了连得快会用 HTTPDNS（通过 HTTP 接口查 DNS，不走传统的 UDP 53 端口），代理客户端可能拦不住这些查询。

系统代理模式下，Android 应用、IM 软件这类自带 DNS 的查询不经过代理，会直接走本地网络，造成泄漏。Chrome 的情况不一样，前面系统代理那一节说过，它通过系统代理访问网站时，会把域名交给代理，不会在本地解析目标域名。

就算是 TUN 模式，如果 TUN 的 DNS 劫持配置不完善，某些应用的非标准 DNS 查询也可能漏网。

### IPv6 DNS 泄漏

这个场景越来越常见，但经常被忽略。

很多家庭网络同时有 IPv4 和 IPv6 连接，而代理客户端通常默认只处理 IPv4 流量。系统有 IPv6 地址时，操作系统可能会通过 IPv6 网络发 DNS 查询，这些查询完全绕过了代理客户端。

具体是这样的：代理客户端通过 TUN 模式接管了 IPv4 网络栈，但 IPv6 网络栈没有被接管。操作系统发起 DNS 查询时，可能优先用 IPv6。于是 IPv6 的 DNS 查询直接走了运营商的 IPv6 DNS 服务器，泄漏了。

这种泄漏特别隐蔽，因为大多数人不知道自己的网络有 IPv6。可以访问 `test-ipv6.com` 看看自己的网络有没有 IPv6 连接。

更麻烦的情况是，即使代理客户端在 TUN 模式下同时接管了 IPv4 和 IPv6，如果 DNS 配置里没有正确处理 AAAA 记录（IPv6 的 DNS 记录），客户端在处理 IPv6 DNS 响应时也可能出错，导致某些查询从旁路走掉。

### WebRTC 泄漏

WebRTC（Web Real-Time Communication）是浏览器内置的实时通信功能，主要用在视频通话、语音聊天这类场景。

严格来说，WebRTC 泄漏不属于 DNS 泄漏。但它经常和 DNS 泄漏放在一起讨论，因为后果类似，都会暴露你的真实网络信息。

WebRTC 的麻烦在于，它可以直接拿到你的本地 IP 地址和公网 IP 地址，完全绕过代理。

它用 STUN 协议来发现你的公网 IP 和 NAT 类型，这个过程既不走 HTTP 代理通道，也不走 SOCKS 代理。就算你已经通过代理上网，一个恶意网页只要几行 JavaScript 代码，就能通过 WebRTC 拿到你的真实 IP。

Chrome 和 Firefox 默认都开着 WebRTC。所以除非你主动关掉，否则真实 IP 随时可能被网页拿到。

## 检测方法

检测有三种办法，从简单到深入依次是在线工具、客户端日志和 Wireshark 抓包。

### 在线检测工具

这是最简单、最直观的方式，谁都能用。

先确认代理已经连上，并且你正在通过代理上网。可以先访问 `google.com`，确认代理正常工作。

然后打开浏览器，访问 [dnsleaktest.com](https://dnsleaktest.com/)。

页面加载完以后，点 Extended test（扩展测试）。Standard test 只检测一次，Extended test 会跑多轮查询，结果更准。

等它测完再看结果，一般要 30 秒左右。

没有泄漏的话，结果里只有你代理节点所在地的 DNS 服务器。比如你用的是香港节点，结果应该显示香港或海外的 DNS 服务器（Cloudflare、Google DNS 之类）。

有泄漏的话，结果里会出现中国大陆的 DNS 服务器 IP，或者你运营商的 DNS 地址。说明至少有一部分 DNS 查询没走代理，直接到了本地运营商的 DNS。

还有一种是部分泄漏：结果里海外和国内的 DNS 服务器同时出现。说明 DNS 查询一部分走了代理、一部分走了本地，这也算泄漏。

除了 `dnsleaktest.com`（DNS Leak Test，最经典的 DNS 泄漏检测工具），还有几个工具可以交叉验证。BrowserLeaks DNS（`browserleaks.com/dns`）会同时检测 DNS 和其他浏览器信息泄漏；IPLeak（`ipleak.net`）把 IP、DNS、WebRTC 泄漏放在一起测；Mullvad DNS Check（`mullvad.net/check`）是 Mullvad VPN 提供的检测工具，界面简洁。

建议至少用两个工具交叉验证，单一工具的结果有时会因为网络波动不够准。

![DNS 泄漏检测结果示例](/images/inline/dns-leak-test.png)
*图片来源：[Reddit](https://www.reddit.com/)*

### 客户端日志

用 Clash Verge、mihomo 这类代理客户端的话，可以直接通过日志看 DNS 查询去了哪。

以 Clash Verge 为例，打开 Clash Verge 进入设置，把日志级别设成 `debug`。然后打开日志面板（或者直接看日志文件），正常浏览网页，观察日志里和 DNS 有关的条目。

要看的是三样：每条 DNS 查询的目标域名，这条查询发给了哪个 DNS 服务器，以及查询是怎么发起的（UDP、DoH、Fake-IP 映射等）。

如果 `google.com`、`youtube.com` 这些本该走代理的域名出现在本地 DNS 查询日志里，就说明有泄漏。Fake-IP 模式下，这些域名不应该触发任何真实的 DNS 查询，它们应该直接拿到假 IP，然后在远端解析。

### Wireshark 抓包

Wireshark 是网络协议分析工具，可以抓到你网卡上的所有数据包。这是最精确的检测方法，适合想深入分析的人。

先下载安装 [Wireshark](https://www.wireshark.org/)。打开以后，选你正在用的网络接口（Wi-Fi 或有线网卡），在过滤器里输入 `udp.port == 53`，只显示 DNS 流量。

然后开始抓包，正常用浏览器访问几个不同的网站，再看抓到的 DNS 数据包。

没有泄漏的话，代理开着的时候，`udp.port == 53` 这个过滤器应该几乎抓不到包。因为在 TUN + Fake-IP 模式下，DNS 查询要么在本地被 Fake-IP 拦下、直接返回假 IP（不产生真实的 UDP DNS 查询），要么通过 DoH 发出去（走 HTTPS，不走 UDP 53）。网卡上不应该出现明文 DNS 流量。

有泄漏的话，你会看到发往本地 DNS 的查询（比如路由器地址 `192.168.1.1`，或者运营商分配的 DNS 地址）。点开数据包能看到查询的域名，里面要是有 `google.com`、`youtube.com` 这些需要代理的网站，就可以确认泄漏了。

还可能看到 DoH 查询。比如有发往 `223.5.5.5`（阿里 DNS）或 `1.12.12.12`（腾讯 DNS）的 HTTPS 流量（TCP 443），但没有 UDP 53 流量，说明你的代理客户端在用 DoH 发 DNS 查询。只要这些查询的目标是国内域名，就不算泄漏，属于正常现象。

抓包还能用来查 IPv6 DNS 泄漏。把过滤器改成 `udp.port == 53 && ipv6`，代理开着的时候如果还能抓到 IPv6 DNS 查询，说明 IPv6 这边正在漏。

## 防泄漏的方案

查出泄漏的话，可以按下面这五个方案来修，顺序就是推荐程度。

### TUN 模式（最有效）

TUN 模式是防止 DNS 泄漏最根本的方案。

TUN（网络隧道）模式会在操作系统层面创建一张虚拟网卡。TCP、UDP、ICMP 等各种协议的流量都会经过这张网卡，被代理客户端接管。

和系统代理比，区别在接管范围。系统代理只接管遵循系统代理设置的 HTTP/HTTPS 流量，DNS（UDP 53）不在接管范围内。TUN 模式在网络栈的最底层接管流量，DNS 查询也在里面，程序用什么协议、什么端口都一样。

所以在 TUN 模式下，程序就算硬编码了 DNS 服务器（比如 `8.8.8.8`），这些走 53 端口的 DNS 查询也会被代理客户端拦下来处理。

但有两个例外。一个是前面说的浏览器安全 DNS 这类 DoH，它是普通的加密 443 连接，DNS 劫持认不出来。另一个是 [mihomo 的 TUN 文档](https://wiki.metacubex.one/config/inbound/tun/)写明，在 macOS 和 Windows 上无法自动劫持发往局域网的 DNS 请求（比如系统 DNS 填的是路由器地址），这种情况可以对照后面常见问题里检查系统 DNS 的那一步。

开启方法以 [Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev) 为例：打开 Clash Verge，进入设置，找到 TUN 模式的开关，打开即可。第一次开可能需要管理员权限（要安装虚拟网卡驱动）。

TUN 模式需要管理员权限，因为它要在系统层面创建虚拟网卡。某些企业网络环境可能会限制 TUN 模式的使用。另外，它和其他 VPN 软件可能冲突，同一时间只能有一个 TUN 设备接管网络。

> 关于 TUN 模式的详细原理和配置，见 [TUN 模式 vs 系统代理](/posts/tun-vs-system-proxy/)。

### Fake-IP 模式

Fake-IP 是从 DNS 解析这一层杜绝泄漏。

Fake-IP 模式下，代理客户端不会为需要走代理的域名发起任何真实的 DNS 查询。浏览器请求解析 `google.com` 时，客户端直接返回一个假 IP（比如 `198.18.0.1`）。等到建立数据连接时，再把域名交给远端代理节点，由节点在海外完成真正的 DNS 解析。

从头到尾，`google.com` 的真实 DNS 查询都没有在你的本地网络上发生过。运营商和 GFW 看不到任何关于 `google.com` 的 DNS 请求，因为确实没有这样的请求存在。

直连的域名，比如 `baidu.com`，Fake-IP 模式会用 `nameserver` 里配置的国内 DNS 做真实解析。这些查询会到国内 DNS 服务器，但查的只是国内域名，不构成泄漏，毕竟你访问 `baidu.com` 本来就是正常行为。

Fake-IP + TUN 的组合，是目前防止 DNS 泄漏最好的方案。TUN 确保所有流量都被接管，Fake-IP 确保代理域名从不在本地解析，两个一起用，DNS 泄漏的可能性降到接近零。

推荐的配置如下：

```yaml
# ✅ 推荐配置
dns:
  enable: true
  enhanced-mode: fake-ip
  fake-ip-range: 198.18.0.1/16
  nameserver:
    - https://doh.pub/dns-query
    - https://dns.alidns.com/dns-query
```

> 关于 Fake-IP 的详细原理，见 [Fake-IP vs Redir-Host](/posts/fake-ip-vs-redir-host/)。

### DNS 加密

就算用不了 TUN 模式（比如某些企业环境有限制），把 DNS 加密配好，也能大幅降低泄漏的风险。

传统 DNS 查询走 UDP 53 端口明文传输，运营商和 GFW 可以轻松读取查询内容，还能篡改。DoH（DNS over HTTPS）和 DoT（DNS over TLS）把 DNS 查询包在加密通道里，就算查询被截获，第三方也看不到查的是哪个域名。

```yaml
dns:
  enable: true
  enhanced-mode: fake-ip
  nameserver:
    - https://doh.pub/dns-query          # 腾讯 DoH — 加密传输
    - https://dns.alidns.com/dns-query   # 阿里 DoH — 加密传输
  # 不要使用：
  # - 8.8.8.8          ← 明文 UDP，会被劫持
  # - 114.114.114.114   ← 明文 UDP，可被运营商篡改
```

DoH 能防三样东西。防窃听，运营商看不到你查了什么域名。防篡改，GFW 没法对 DoH 查询做 DNS 污染（但可以封 DoH 服务器的 IP）。防运营商劫持，有些运营商会劫持明文 DNS 查询，插广告或者重定向，DoH 完全避开了这个问题。

注意，DoH 替代不了 TUN 模式。

系统代理模式下，客户端里的 `nameserver` 只用于客户端自己发起的解析（比如直连连接、为匹配 IP 类规则做的解析）。不读系统代理的程序还是调用操作系统的 DNS 解析，这些查询不经过代理客户端，客户端的 DoH 配置管不到它们。

另外，DoH 只加密了 DNS 查询的传输过程。内容虽然加密了，运营商还是能通过 IP 地址看出你在连某个 DoH 服务器。DoH、DoT 这几种加密 DNS 怎么选，之前写过，见 [DoH / DoT / DoQ](/posts/encrypted-dns/)。

### 禁用 IPv6

如果你用不到 IPv6，关掉它是消除 IPv6 DNS 泄漏最简单的办法。

在代理客户端的 DNS 配置里关掉 IPv6：

```yaml
dns:
  ipv6: false
```

这样代理客户端就不处理 AAAA 记录（IPv6 的 DNS 记录），所有 DNS 查询只返回 A 记录（IPv4）。

也可以在操作系统层面关掉 IPv6。

Windows 上打开“网络和 Internet 设置”，点当前连接的网络适配器，找到“Internet 协议版本 6 (TCP/IPv6)”，取消勾选即可。

macOS 打开终端，执行 `sudo networksetup -setv6off Wi-Fi`。

关掉 IPv6 不会影响正常上网，2026 年的绝大多数网站和服务仍然完全支持 IPv4 访问。除非你有明确的 IPv6 需求（比如 BT 下载要靠 IPv6 改善 NAT 穿透，或者运营商要求用 IPv6），否则关掉 IPv6 是一个没有副作用的安全措施。

### 关闭 WebRTC

WebRTC 泄漏严格来说不算 DNS 泄漏，但它能暴露你的真实 IP，后果一样严重。

Chrome 有两种办法。一种是装浏览器扩展，搜“WebRTC Leak Prevent”或者“WebRTC Control”，这类扩展可以控制 WebRTC 的行为，不让它泄漏你的真实 IP。

另一种是用 Chrome flags。地址栏输入 `chrome://flags`，搜“WebRTC”，按能看到的选项调整（不同 Chrome 版本能用的 flags 可能不一样）。

Firefox 的控制方式更直接。地址栏输入 `about:config`，搜 `media.peerconnection.enabled`，把它的值改成 `false` 即可。

这样会完全禁用 WebRTC。代价是基于 WebRTC 的网页视频通话和语音聊天都用不了了（比如部分网页版视频会议工具）。需要这些功能的话，建议用的时候临时打开，用完再关。

最好的办法还是交给 TUN 模式。开了 TUN，WebRTC 的 STUN 请求也会被代理客户端接管，STUN 服务器看到的是你代理节点的 IP（前提是这些请求按规则走了代理）。这种情况下 WebRTC 不会造成泄漏，也不用手动禁用它。

## 泄漏检测清单

防泄漏配置做完以后，可以按这个清单逐项检查一遍，看有没有漏掉的。

- [ ] 代理模式：用的是 TUN 还是系统代理？TUN 更安全。系统代理模式管不住不读代理设置的程序，DNS 泄漏很难完全杜绝。
- [ ] DNS 增强模式：Fake-IP 还是 Redir-Host？Fake-IP 更安全，它从根上避免了代理域名的本地 DNS 查询。
- [ ] DNS 加密：nameserver 用的是 DoH/DoT 还是明文 UDP？DoH/DoT 更安全，明文 DNS 查询可以被运营商和 GFW 读取、篡改。
- [ ] IPv6：需不需要 IPv6？不需要就关掉，IPv6 DNS 查询是很容易被忽略的泄漏渠道。
- [ ] 在线检测：`dnsleaktest.com` 的 Extended test 通过了没有？结果里应该只有海外 DNS 服务器。
- [ ] WebRTC：关掉了没有，或者交给 TUN 模式处理了没有？可以在 `browserleaks.com/webrtc` 检测。

上面几项都满足的话，DNS 泄漏的风险就已经降到接近零了。

## 常见问题

DNS 泄漏有什么实际危险？你的运营商，以及通过运营商的 GFW，能看到你查询的所有域名。有 TLS 加密，他们看不到你访问的具体内容，但“你在查询 google.com / twitter.com”这条信息本身，在特定环境下就是敏感的。DNS 查询日志可以完整还原你的浏览历史：什么时候访问了什么网站、频率多少、持续多久。这些元数据有时候比内容本身还值钱。在极端情况下，持续的敏感域名查询记录可能引起不必要的关注。

用了 Fake-IP 就不会泄漏了吗？Fake-IP 能大幅降低泄漏风险，但不能说百分之百消除哦。如果你用的是系统代理模式，没开 TUN，有些程序仍然可能绕过代理客户端的 DNS 拦截，直接向系统 DNS 或硬编码的 DNS 服务器发查询。Fake-IP + TUN 才是最安全的组合：TUN 确保所有流量被代理客户端接管，Fake-IP 确保代理域名从不触发本地真实 DNS 查询，两个缺一不可。

检测显示有泄漏怎么办？按这个优先级排查。

先确认代理模式。如果是系统代理，切换到 TUN 模式，这一步就能解决绝大多数 DNS 泄漏问题。

如果已经是 TUN 模式，再检查 DNS 配置。确认 `enhanced-mode` 设成了 `fake-ip`，`nameserver` 里只有国内 DoH 服务器（比如腾讯 DoH、阿里 DoH），没有明文 DNS，也没有海外 DNS。

然后检查 IPv6。网络有 IPv6 的话，确认代理客户端的 DNS 配置里是 `ipv6: false`，或者 TUN 模式同时接管了 IPv6。

接着看有没有别的 VPN 或代理软件冲突。同时运行两个 VPN/代理客户端，可能让 DNS 路由乱掉，确保只有一个代理客户端在运行。

最后检查操作系统的 DNS 设置。有些系统更新可能会重置 DNS 设置，把它改回运营商默认的 DNS。确认你的系统 DNS 指向代理客户端的本地监听地址（一般是 `127.0.0.1`，或者代理客户端自动设置的地址）。

手机上也会 DNS 泄漏吗？iOS 和 Android 上的代理客户端（比如 Shadowrocket、Quantumult X、Clash for Android、sing-box）通常是通过系统的 VPN 接口工作的。这个接口的工作方式和电脑上的 TUN 模式差不多，在系统层面接管所有网络流量，DNS 查询也包括在内。所以手机上的 DNS 泄漏风险通常比电脑低。

但也有例外。如果你在手机上用的是简单的 HTTP 代理模式，没用 VPN 模式，那么不读这个代理设置的应用，DNS 查询还是会走本地网络，有泄漏风险。

另外，Android 从 9.0 开始有“私人 DNS”功能（其实就是 DNS over TLS）。这个功能要是配了和代理客户端冲突的 DNS 服务器，DNS 查询可能会走到意料之外的路径。mihomo 的 TUN 文档也写了，Android 上开了私人 DNS，就无法自动劫持 DNS 请求。

所以建议在手机上确认一下，代理客户端用的是 VPN 模式（状态栏应该会出现 VPN 图标），别用简单的 HTTP 代理模式。

DoH 和 Fake-IP 有什么区别，解决的是同一个问题吗？不是同一个问题，它们管的是 DNS 安全的不同层面。

DoH 管的是 DNS 查询的传输安全。它把 DNS 查询加密，防止中间人（运营商、GFW）读取或篡改查询内容。但 DoH 不改变 DNS 查询发生的位置，查询还是在本地发起，只是传输过程变成加密的了。

Fake-IP 管的是 DNS 查询在哪儿发生。它让需要代理的域名根本不在本地做真实的 DNS 查询，本地只分配一个假 IP 占位，真正的 DNS 查询在远端代理节点完成。

两个互相补充，可以一起用。推荐的配置是 Fake-IP 模式 + DoH 格式的 nameserver：Fake-IP 确保代理域名不在本地解析，DoH 确保直连域名的 DNS 查询（发往国内 DNS）也是加密的，不会被运营商劫持或篡改。

Wireshark 抓包看到有 DNS 查询，但目标地址是 127.0.0.1，这算泄漏吗？不算。发往 `127.0.0.1`（本地回环地址）的 DNS 查询，是程序发给代理客户端本地 DNS 监听端口的请求。这些查询不会离开你的设备，也不经过任何外部网络，会被代理客户端接收并处理：走 Fake-IP 映射，或者通过配置好的 DNS 服务器做加密查询。

真正的泄漏，是 DNS 查询发往了外部的 IP 地址（比如你运营商的 DNS 服务器地址）。
