---
title: Fake-IP 模式下的 DNS 问题排查
date: 2026-05-10
updated: 2026-11-29
categories:
  - 排障手册
tags:
  - Fake-IP
  - DNS
  - 排障
  - Clash
  - 配置
index_img: /images/posts/fake-ip-dns-issues.png
excerpt: Fake-IP 模式下一关代理网页就打不开，系统和浏览器里还缓存着 198.18 段的假 IP，ipconfig /flushdns 后再清一次 Chrome 的缓存。Windows 显示无 Internet、游戏 P2P 匹配不上，往 fake-ip-filter 里补域名就能解决。
---

## 前言

Fake-IP 是现在主流代理客户端推荐的 DNS 处理模式。客户端收到 DNS 请求，直接回一个假 IP，这样能避开 DNS 泄漏和污染。

但也正因为 IP 是假的，它会带来一些特有的问题：关掉代理后网页打不开，某些应用用不了，局域网里找不到设备，Windows 一直提示没网，时间同步失败，游戏联不了机。除了第一个是缓存问题，其余几个都是往 `fake-ip-filter` 里加域名解决的。

## 关掉代理后网页打不开

Clash、Mihomo 这类客户端开着 Fake-IP 用的时候一切正常。可一关代理，部分或者全部网页就打不开了，浏览器报连接超时，或者 DNS 解析失败。

重启浏览器后可能会恢复，但有时候要等挺久才能正常上网。

问题出在 DNS 缓存上。Fake-IP 模式下，代理客户端给 DNS 请求回的是 `198.18.x.x` 段的假 IP，而操作系统和浏览器都会把解析结果缓存下来。

代理关掉以后，系统的 DNS 缓存里还留着 `google.com → 198.18.0.5` 这样的假映射。浏览器照着去连 `198.18.0.5`，可这个地址只是代理客户端的虚拟地址段，代理一关，就没有程序在监听了。于是连接超时，网页打不开。

浏览器自己也有一份 DNS 缓存（Chrome 就有独立的 DNS cache），所以这个问题更顽固：就算系统的 DNS 缓存清掉了，浏览器缓存里的假 IP 还是可能让连接失败。

注意，假 IP 能进系统缓存，前提是系统的 DNS 请求交给了代理客户端，比如开着 TUN（DNS 请求被劫持过去），或者系统 DNS 直接填的是客户端的地址。只开系统代理时，走代理的请求是浏览器把域名交给代理、在代理端解析的，系统缓存里一般不会留下假 IP。

那么关掉代理之后，先清一下系统的 DNS 缓存：

```bash
# Windows
ipconfig /flushdns

# macOS
sudo dscacheutil -flushcache && sudo killall -HUP mDNSResponder

# Linux
sudo systemd-resolve --flush-caches
```

Linux 那条只对用了 systemd-resolved 的系统有效（新一点的发行版也可以写成 `resolvectl flush-caches`）。

浏览器的缓存要单独清。Chrome 里打开 `chrome://net-internals/#dns`，点“Clear host cache”即可。Firefox 等浏览器也有类似的内部页面（Firefox 是 `about:networking#dns`）。

部分 Clash 客户端（比如 Clash Verge Rev）支持在关闭时自动刷新系统 DNS 缓存，可以在客户端设置里找找相关选项，有就打开。还有部分客户端在 TUN 模式下关闭时，会自动恢复系统的网络配置，DNS 缓存也一起清掉。

如果关掉代理后浏览器报的是 `ERR_PROXY_CONNECTION_FAILED`，那要查的是系统代理和 PAC 有没有还原，见[系统代理残留的排查与清理](/posts/system-proxy-leftover/)。

## 部分应用用不了

开了 Fake-IP 以后，大多数应用都正常，但个别应用会出问题：登录不上、功能不全，或者直接报错。常见的有部分游戏客户端、某些企业 VPN、物联网设备的配套 App、部分银行类 App。

这些应用要拿到目标域名的真实 IP 地址才能正常工作，原因各不一样。

某些游戏会用 IP 地址做连接验证或者 P2P 匹配，拿到假 IP 就验证失败，或者匹配不到玩家。企业 VPN 的客户端可能会检查 DNS 解析结果在不在预期的 IP 范围里，假 IP 自然不在。物联网 App 的设备发现协议，依赖本地网络里的真实 IP 通信。银行 App 的安全检测机制，可能会检查 DNS 解析结果合不合理。

解决办法是把这些应用用到的域名加进 `fake-ip-filter`。列在 `fake-ip-filter` 里的域名不会拿到假 IP，客户端会给它做真实的 DNS 解析。

```yaml
# Clash / Mihomo 配置
dns:
  enable: true
  enhanced-mode: fake-ip
  fake-ip-range: 198.18.0.1/16
  fake-ip-filter:
    # 特定应用域名
    - "*.battlenet.com"
    - "*.blizzard.com"
    - "+.stun.*.*"
    - "+.stun.*.*.*"
    - "lens.l.google.com"
    - "*.n]intendoserver.net"
    - "*.srv.nintendo.net"
    - "*.stun.playstation.net"
    - "+.sonyentertainmentnetwork.com"
```

不知道该加哪些域名的话，先在代理客户端的日志里找到这个应用发出的 DNS 请求。然后把相关域名逐个加进 `fake-ip-filter`，再测试应用有没有恢复正常。

## 局域网设备发现失败

开了 Fake-IP 以后，局域网里的其他设备找不到了。比如 AirPlay 找不到 Apple TV，Chromecast 投屏失败，NAS 不在文件管理器里显示，打印机搜不到。

局域网设备发现用的协议（比如 mDNS/Bonjour、SSDP/UPnP）会用到 `.local`、`.lan` 这类特定的域名后缀。Fake-IP 模式下，这些域名的 DNS 请求也被拦了下来，拿到的是假 IP，设备发现协议就没法正常工作了。

mDNS（多播 DNS）用 `.local` 后缀在局域网里发现设备，`.local` 域名被回了假 IP，设备之间的通信就被破坏了。

SSDP 用组播地址 `239.255.255.250` 发现设备，它本身不直接走 DNS，但部分实现可能依赖 DNS 解析。

NetBIOS 和 LLMNR 是 Windows 环境下的局域网名称解析协议，同样会受到 Fake-IP 的干扰。

把局域网相关的域名后缀加进 `fake-ip-filter` 即可：

```yaml
dns:
  fake-ip-filter:
    # 局域网设备发现
    - "*.local"
    - "*.lan"
    - "*.home.arpa"
    - "*.localdomain"
    - "+.local"
```

## Windows 显示“无 Internet 连接”

开着 Fake-IP 代理时，Windows 任务栏的网络图标显示“无 Internet 连接”（一个小地球，或者黄色感叹号），但网页其实能正常打开。部分应用看到系统报告“无网络”，还会直接拒绝联网。

Windows 靠 NCSI（Network Connectivity Status Indicator）机制检测网络连接状态。它会去访问几个特定的微软域名：`www.msftconnecttest.com` 做 HTTP 连接测试，`dns.msftncsi.com` 做 DNS 解析测试，`ipv6.msftconnecttest.com` 做 IPv6 连接测试。

Fake-IP 模式下，这几个域名拿到的都是假 IP。NCSI 去连假 IP，连接失败或者返回的内容不对，就判定成“没有 Internet 连接”了。

解决办法是把微软的网络连接检测域名加进 `fake-ip-filter`。macOS（访问 `captive.apple.com` 检测）和 Android（访问 `connectivitycheck.gstatic.com` 检测）也会有同样的问题，下面的配置里一并加上了：

```yaml
dns:
  fake-ip-filter:
    # Windows 网络连接检测
    - "*.msftconnecttest.com"
    - "*.msftncsi.com"
    - "www.msftconnecttest.com"
    - "www.msftncsi.com"
    - "ipv6.msftconnecttest.com"
    
    # macOS / iOS 网络连接检测
    - "captive.apple.com"
    - "*.apple.com.cn"
    
    # Android 网络连接检测
    - "connectivitycheck.gstatic.com"
    - "connectivitycheck.android.com"
    - "clients3.google.com"
```

## NTP 时间同步异常

系统时间出现偏差，或者手动同步时间时失败。严重的时候，时间偏差可能导致 TLS 证书验证失败（证书的有效期就是按时间判断的），代理连接也跟着出问题。

NTP（Network Time Protocol）客户端要先解析时间服务器的域名，才能拿到它的 IP。常见的时间服务器有 `time.windows.com`、`ntp.aliyun.com` 等。Fake-IP 模式下它拿到的是假 IP，时间同步的包能不能送到，就全看代理客户端了。

NTP 走的是 UDP。mihomo 收到发往假 IP 的 UDP 包，会先在映射记录里查回原来的域名，查不到就直接把包丢掉。TCP 遇到这种情况，开了 sniffer 的话还能从流量里认出域名，UDP 没有这条退路。客户端没在运行的时候，假 IP 更是谁都连不上。

所以时间服务器的域名还是直接加进 `fake-ip-filter` 吧，让它拿真实 IP：

```yaml
dns:
  fake-ip-filter:
    # NTP 时间同步
    - "time.*.com"
    - "time.*.gov"
    - "time.*.edu.cn"
    - "time.*.apple.com"
    - "time-ios.apple.com"
    - "time-macos.apple.com"
    - "ntp.*.com"
    - "ntp.aliyun.com"
    - "pool.ntp.org"
    - "*.pool.ntp.org"
    - "time.windows.com"
```

## 游戏 P2P 联机失败

一些靠 P2P（点对点）连接的网游联不了机，可能提示“NAT 类型严格”，或者干脆匹配不到其他玩家。

P2P 联机要先通过 STUN（Session Traversal Utilities for NAT）服务器，检测自己的 NAT 类型和公网地址。STUN 请求需要拿到服务器的真实 IP，而且用 UDP 通信，Fake-IP 回的假 IP 没法用于 STUN。

另外，某些游戏平台（比如任天堂的在线服务）会验证 STUN 返回的 IP 和实际连接的 IP 是否一致，假 IP 会让验证失败。

把 STUN 服务器和游戏平台的域名加进 `fake-ip-filter`：

```yaml
dns:
  fake-ip-filter:
    # STUN 服务器
    - "+.stun.*.*"
    - "+.stun.*.*.*"
    - "+.stun.*.*.*.*"
    - "stun.*.*"
    - "stun.*.*.*"
    
    # 游戏平台
    - "*.n]intendoserver.net"
    - "*.srv.nintendo.net"
    - "*.stun.playstation.net"
    - "+.sonyentertainmentnetwork.com"
    - "+.battlenet.com.cn"
    - "+.wargaming.net"
```

游戏流量走代理以后，NAT 类型还取决于整条代理链路，之前写过，这里不再重复，见[代理能打游戏吗](/posts/gaming-and-proxy/)。

## 排查方法

### 调试日志

遇到说不清原因的 Fake-IP 问题，可以先在 Clash 配置文件里把日志级别设成 `debug`：

```yaml
log-level: debug
```

然后在日志里搜问题应用发出的 DNS 请求。如果某个本该拿真实 IP 的域名被分到了 `198.18.x.x` 的地址，问题就找到了。

### DNS 解析路径

用 `nslookup` 或 `dig`，在代理开着和关着的时候分别查同一个域名：

```bash
# 代理开启时查询
nslookup example.com 127.0.0.1

# 如果返回 198.18.x.x，说明这个域名走了 Fake-IP
# 如果需要真实 IP，就应该加入 fake-ip-filter
```

nslookup 默认查的是 53 端口。如果客户端的 DNS 监听在别的端口（比如后面模板里的 1053），nslookup 要加上 `-port=1053`，dig 用 `-p 1053`。

### Clash Dashboard

大多数 Clash 客户端都带了 Dashboard（控制面板），能看到实时的 DNS 查询记录和连接日志。哪些域名分到了假 IP、哪些走了真实解析，在面板里能直观地看到。面板怎么装、怎么用，见 [mihomo 的 Web 控制面板](/posts/clash-dashboard/)。

## 完整的 fake-ip-filter 模板

把上面几类场景合在一起，就是下面这个完整的 `fake-ip-filter` 配置模板：

```yaml
dns:
  enable: true
  listen: 0.0.0.0:1053
  enhanced-mode: fake-ip
  fake-ip-range: 198.18.0.1/16
  fake-ip-filter:
    # === 局域网 / 设备发现 ===
    - "*.local"
    - "*.lan"
    - "*.home.arpa"
    - "*.localdomain"
    
    # === 系统网络连接检测 ===
    # Windows
    - "*.msftconnecttest.com"
    - "*.msftncsi.com"
    # macOS / iOS
    - "captive.apple.com"
    # Android
    - "connectivitycheck.gstatic.com"
    - "connectivitycheck.android.com"
    
    # === NTP 时间同步 ===
    - "time.*.com"
    - "time.*.gov"
    - "time.*.edu.cn"
    - "time.*.apple.com"
    - "time-ios.apple.com"
    - "time-macos.apple.com"
    - "ntp.*.com"
    - "ntp.aliyun.com"
    - "pool.ntp.org"
    - "*.pool.ntp.org"
    - "time.windows.com"
    
    # === STUN / P2P ===
    - "+.stun.*.*"
    - "+.stun.*.*.*"
    - "+.stun.*.*.*.*"
    - "stun.*.*"
    - "stun.*.*.*"
    
    # === 游戏平台 ===
    - "*.srv.nintendo.net"
    - "*.stun.playstation.net"
    - "+.sonyentertainmentnetwork.com"
    - "+.battlenet.com.cn"
    
    # === 其他需要真实 IP 的服务 ===
    - "lens.l.google.com"
    - "+.nflxvideo.net"
    - "*.mcdn.bilivideo.cn"
```

`listen` 写成 `0.0.0.0:1053` 的话，局域网里的其他设备也能访问这个 DNS。只给本机用，改成 `127.0.0.1:1053` 即可。

## 常见问题

Fake-IP 和 Redir-Host 该选哪个？绝大多数场景推荐 Fake-IP。它速度更快（DNS 请求在本地直接返回，不用等上游解析），更安全（走代理的域名不在本地做 DNS 解析，避免 DNS 泄漏），规则匹配也更准确。Redir-Host 只在极少数对真实 IP 依赖很强、`fake-ip-filter` 又覆盖不了的场景，才需要考虑。详见 [Fake-IP vs Redir-Host 详解](/posts/fake-ip-vs-redir-host/)。

`fake-ip-filter` 加太多条目会影响性能吗？不会有明显影响。filter 列表的匹配是很高效的字符串匹配，就算有几百条规则，对性能的影响也可以忽略不计。但 filter 里的域名会走真实 DNS 解析，这些域名第一次访问时会多一点延迟。

198.18.0.0/16 这个网段会和我的网络冲突吗？一般不会。`198.18.0.0/15` 是 RFC 2544 定义的基准测试保留地址段，正常网络不会用到。如果你的环境里确实用了这个网段（这种情况极少见），把配置里的 `fake-ip-range` 改成别的没用到的网段即可，比如 `28.0.0.1/8`（严格来说这一段不是私有地址，IANA 把 28.0.0.0/8 登记给了 DSI-North）。

为什么加进 filter 以后，有些域名还是返回假 IP？可能是通配符写错了，注意 `*` 和 `+` 的区别：`*` 一次只匹配一级，`*.baidu.com` 能匹配 `tieba.baidu.com`，匹配不到 `baidu.com` 和 `123.tieba.baidu.com`；`+` 类似 DOMAIN-SUFFIX，`+.baidu.com` 连 `baidu.com` 本身和多级子域名都能匹配（见[官方文档的通配符说明](https://wiki.metacubex.one/handbook/syntax/)）。也可能是改完配置没重启客户端，或者没重新加载配置。还有一种可能是浏览器或系统的 DNS 缓存里还留着旧的假 IP 记录。

可以所有域名都不用 Fake-IP 吗？技术上可以，把 `enhanced-mode` 设成 `redir-host` 就是这个效果。但这样 Fake-IP 的好处也就全没了。更合理的做法是保持 Fake-IP 模式，只把确实需要真实 IP 的域名加进 filter。

TUN 模式和 Fake-IP 必须一起用吗？不是必须的，但推荐一起用。TUN 模式接管系统的全部流量，配合 Fake-IP 能把 DNS 防泄漏做到最完善。如果用的是系统代理模式，部分应用可能绕过代理，直接发起 DNS 查询，Fake-IP 对这些查询不起作用。开 TUN 时建议把浏览器的安全 DNS（DoH）关掉，它走的是加密的 443 连接，客户端劫持不到，会绕开 Fake-IP，按域名写的规则也就失效了（开了 sniffer 能找回一部分）。详见 [DNS 最佳实践](/posts/dns-best-practices/)。

## 相关阅读

- [Fake-IP vs Redir-Host 详解](/posts/fake-ip-vs-redir-host/)：两种 DNS 模式的详细对比
- [DNS 配置最佳实践](/posts/dns-best-practices/)：各客户端的 DNS 推荐配置
- [Clash Meta Wiki](https://wiki.metacubex.one/)：Clash Meta 官方文档
- [RFC 2544](https://datatracker.ietf.org/doc/html/rfc2544)：定义了 198.18.0.0/15 这个地址段
