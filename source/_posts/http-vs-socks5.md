---
title: "HTTP 代理和 SOCKS5 有什么区别：CONNECT、UDP 与 socks5h"
date: 2026-11-29
updated: 2026-11-29
categories:
  - 协议与原理
tags:
  - SOCKS5
  - HTTP 代理
  - 协议
  - DNS
excerpt: "连本机代理客户端填混合端口即可，HTTP 和 SOCKS5 都接。写成 socks5:// 会在本地解析域名、撞上 DNS 污染，应该用 socks5h://；游戏既不读代理设置，也很少实现 UDP ASSOCIATE，填 SOCKS5 没用，得开 TUN。"
index_img: /images/posts/http-vs-socks5.svg
---

## 前言

客户端的端口设置里有 HTTP 端口、SOCKS 端口和混合端口，Telegram、浏览器扩展又让你在 HTTP 和 SOCKS5 之间选一个。网上讲两者区别的，大多只有一句“SOCKS5 更底层、支持 UDP”。可为什么填了 SOCKS5 游戏还是不走代理，为什么 `socks5://` 会撞上 DNS 污染，都没讲清楚。

连本机客户端的话，填混合端口即可，两种协议都能用。软件能把域名交给代理就选 SOCKS5（比如 Firefox 勾上 SOCKS v5 的远程 DNS），拿不准就选 HTTP（域名交给代理解析）。原因和例外见后面“推荐填法”一节。

## 两个协议所在的位置

HTTP 代理和 SOCKS5 管的是“软件到本地代理客户端”这一小段。浏览器、终端、Telegram 把请求交给 `127.0.0.1:7890` 这样的本机端口，用的就是这两种协议之一。

客户端收到以后，再用 VLESS、Trojan、Shadowsocks、Hysteria2 这些协议加密、伪装，发给境外的节点。过墙的是这后一段。

```text
浏览器、终端、Telegram
  │  HTTP 代理 / SOCKS5（本机 127.0.0.1:7890，明文）
  ▼
代理客户端（mihomo、sing-box、Xray 等）
  │  VLESS、Trojan、Shadowsocks、Hysteria2 等（加密、伪装）
  ▼
境外节点 ──→ 目标网站
```

所以填 HTTP 还是 SOCKS5，只影响本机这一小段，节点用 VLESS 还是 Trojan 照旧。翻墙的整体原理见 [科学上网是什么](/posts/what-is-proxy/)，节点协议怎么选见 [主流代理协议横向对比](/posts/protocol-comparison/)。

Shadowsocks 的地址格式沿用的就是 SOCKS5，它的本地组件 ss-local 对软件来说就是一个 SOCKS5 服务器。

Trojan 的请求头也照着 SOCKS5 设计，命令同样分 CONNECT 和 UDP ASSOCIATE，它的客户端相当于 Trojan 和 SOCKS5 之间的转换器。

## HTTP 代理

### 明文 HTTP 请求

访问 `http://` 开头的网址时，软件直接把请求发给代理，只是请求行里要写完整的网址。RFC 9112 规定，向代理发请求时都要用这种写法，只有 CONNECT 和 `OPTIONS *` 这种针对整台服务器的请求除外：

```http
GET http://example.com/index.html HTTP/1.1
Host: example.com
```

代理读到网址，自己去解析 `example.com`、连上目标、转发请求，再把响应传回来。

这时代理能看到全部内容，网址、请求头、Cookie、提交的表单都是明文。好在现在还用明文 HTTP 的网站已经不多了。

### HTTPS 与 CONNECT

访问 `https://` 网址时，软件先发前两行的 CONNECT 请求，让代理去连目标的 443 端口，代理连上后回最后一行：

```http
CONNECT www.google.com:443 HTTP/1.1
Host: www.google.com:443

HTTP/1.1 200 Connection established
```

CONNECT 定义在 RFC 9110 的 9.3.6 节，意思是请代理和目标之间建一条隧道。请求里只写主机名和端口，端口必须写。代理回任何一个 2xx，就表示隧道通了。

之后软件在隧道里和网站做 TLS 握手，代理只管来回搬字节。代理能看到的只有 `www.google.com:443` 这个目标，以及流量的大小和时间，内容是加密的。

目标是 IPv6 地址时，地址外面加方括号即可，写成 `[2001:db8::1]:443`。

WebSocket 也走 CONNECT。RFC 6455 建议客户端经代理连 WebSocket 时，先发 CONNECT 让代理开一条到目标的 TCP 连接，明文的 `ws://` 也一样。

注意，CONNECT 这一行是明文的。哪怕访问的是 HTTPS 网站，沿途的网络设备也能看到你要连哪个域名（在本机上倒是无所谓，流量不出这台电脑）。

mihomo 收到 CONNECT 会先回 `200 Connection established`，再去连节点，节点不通时浏览器报的一般是连接被关闭。

### 认证

代理要求认证时，会回 `407 Proxy Authentication Required`，用 `Proxy-Authenticate` 头说明要哪种认证。软件再在请求里加上 `Proxy-Authorization` 头，带上用户名和密码。这两个头定义在 RFC 9110 的 11.7 节。

最常见的 Basic 认证，只是把“用户名:密码”做一次 Base64 编码，等于明文。浏览器遇到需要认证的代理，一般会弹一个登录框。

### 只能走 TCP

CONNECT 打通的是一条 TCP 隧道，普通的 HTTP 请求也跑在 TCP 上，所以 HTTP 代理只能转 TCP。

严格讲，RFC 9298 定义了经 HTTP 代理转发 UDP 的办法（`connect-udp`，MASQUE 那一套）。但它要求两头都专门实现，代理客户端给软件用的本地 HTTP 端口一般没有这个能力。平时说的 HTTP 代理，当它只能走 TCP 即可。

## SOCKS5

SOCKS5 定义在 RFC 1928。它不关心上面跑的是 HTTP 还是别的协议，只负责“帮我连到某个地址的某个端口”。

### 握手过程

连上以后，客户端先报自己支持哪几种认证方式。第一个字节是版本号 `05`，第二个字节是方式的个数，后面每个字节代表一种方式。

RFC 里定义的方式有 `00` 不需要认证、`01` GSSAPI、`02` 用户名密码。服务端从里面挑一个回过去，一个都不接受就回 `FF`，客户端只能断开。

RFC 要求实现必须支持 GSSAPI，可常见的代理客户端（mihomo、Xray 等）只做了“无认证”和“用户名密码”两种。

选了 `02` 的话，接下来走 RFC 1929 的用户名密码子协商。客户端发版本号 `01`、用户名长度和用户名、密码长度和密码，用户名和密码各最长 255 字节。服务端回 `00` 表示通过，回别的值就是失败，而且必须断开连接。

注意，RFC 1929 自己就写了，密码是明文发出去的，能被人抓包的网络里不建议用。

然后客户端发真正的请求：版本、命令、一个保留字节、地址类型、目标地址、目标端口。服务端回一个结果码，`00` 是成功，其他的比如 `05` 连接被拒绝、`07` 命令不支持、`08` 地址类型不支持。

一次不带认证、连 `www.google.com:443` 的过程，按字节写出来是这样的（十六进制）：

```text
客户端 → 05 01 00          版本 5，支持 1 种方式：00 无认证
服务端 → 05 00             选中 00
客户端 → 05 01 00 03 0e 7777772e676f6f676c652e636f6d 01bb
         版本 5，命令 01 CONNECT，保留 00，地址类型 03 域名，
         长度 14，"www.google.com"，端口 0x01bb = 443
服务端 → 05 00 00 01 7f000001 1ed2
         成功，绑定地址 127.0.0.1:7890
```

最后一行是 mihomo 的回法，它把自己监听的地址填了进去（别的实现填法可能不一样）。之后这条 TCP 连接就成了通往目标的管道，和 CONNECT 隧道一样只搬字节。

按这个流程，不带认证要两个来回才能开始传数据，带认证要三个；HTTP 代理的 CONNECT 只要一个，明文请求直接就发了。在本机端口上，这点差别感觉不到。

### 三个命令

CONNECT（`01`）最常用，就是上面那种“帮我连过去”。

BIND（`02`）方向反过来，让代理替客户端开一个端口，等目标服务器连进来，是给 FTP 主动模式这类协议准备的，过程中服务端要回两次。现在基本用不上了，mihomo 不支持 BIND，收到后不回结果码，直接断开连接。

UDP ASSOCIATE（`03`）用来转 UDP，后面单独讲。

### 地址类型

地址类型有三种：`01` 是 4 字节的 IPv4，`04` 是 16 字节的 IPv6，`03` 是域名。域名前面用一个字节写长度，后面直接跟域名，结尾不带 `00` 字节。

`03` 这一种很要紧。软件可以把域名原样交给代理，也可以自己先解析成 IP，再用 `01` 或 `04` 发过去。选哪种由软件自己决定，协议不管，后面 DNS 一节的麻烦全出在这里。

### SOCKS4 与 SOCKS4a

SOCKS4 是更老的版本。目标地址只有 4 字节，只能填 IPv4，所以域名一定是软件在本地解析的。命令也只有 CONNECT 和 BIND，没有转 UDP 的办法。

SOCKS4a 是它的扩展：地址填一个 `0.0.0.x` 形式的无效 IP 作记号，再把域名附在后面，域名就能交给代理解析了。

现在还会碰到 SOCKS4，主要是在 Windows 的老式代理设置里，见后面系统代理一节。代理客户端的 SOCKS 端口一般 4、4a、5 都认。

## 域名的解析位置

### HTTP 代理：交给代理端

不管是明文请求里的完整网址，还是 CONNECT 后面的“主机:端口”，软件都是把网址里的主机名原样交给代理，自己不用查 DNS（软件本来就拿 IP 去连的除外，比如 Telegram）。

### SOCKS5：看软件

SOCKS5 两种都允许，于是每个软件各有各的做法。

curl 用 SOCKS5 的话，写 `socks5h://` 即可（`h` 指 hostname，域名原样交给代理）。写成 `socks5://` 的话，curl 会先在本地解析，再把 IP 交给代理。

SOCKS4 也一样，`socks4://` 本地解析，`socks4a://` 交给代理。不写协议头时 curl 当 HTTP 代理处理，不写端口默认是 1080（客户端的端口多半不是这个，记得写上）。

我们可以用下面三条命令对比一下（Windows 的 PowerShell 里要把 `curl` 写成 `curl.exe`）：

```bash
# 本机先解析 www.google.com，再把 IP 交给代理
curl -x socks5://127.0.0.1:7890 -I https://www.google.com
# 把域名交给代理解析
curl -x socks5h://127.0.0.1:7890 -I https://www.google.com
# HTTP 代理，同样是代理端解析
curl -x http://127.0.0.1:7890 -I https://www.google.com
```

没开 TUN 的话，第一条可能超时或报证书错误，因为本地查到的可能是被污染的 IP。后两条一般会正常返回响应头。

想看域名有没有交给代理，打开客户端日志对比即可：第一条箭头后面是 IP，后两条是 `www.google.com`。日志怎么看，见后面“查看软件实际用的协议”一节。

Python 的 requests 跟着 curl 的约定走，`socks5://` 在本地解析，`socks5h://` 交给代理。注意，用 SOCKS 之前要先装上 `requests[socks]` 这个依赖。

Git 的 HTTPS 传输、apt 也认 `socks5h://`。命令行里各工具怎么写、环境变量怎么设，之前写过，这里不再重复，见 [命令行与开发工具走代理](/posts/terminal-proxy/)。

Firefox 在连接设置里有两个勾：“使用 SOCKS v5 时代理 DNS 查询”和“使用 SOCKS v4 时代理 DNS 查询”。

前一个对应 `network.proxy.socks5_remote_dns`，Firefox 128 起默认就是开的。后一个对应 `network.proxy.socks_remote_dns`，默认关着。打开它就相当于改用 SOCKS4a，只支持 SOCKS4 的代理可能就连不上了，所以 Mozilla 没改这个默认值。

Chrome 没有选项可调：SOCKS5 一律在代理端解析，SOCKS4 一律在本地解析，SOCKS4a 不支持。DNS 预取这类组件还可能绕开代理自己查，处理办法见 [浏览器怎么走代理](/posts/browser-proxy/) 的启动参数一节。

### 本地解析的后果

域名在本地解析的话，查询走的是本机的 DNS。系统 DNS 一般是运营商的，用的是明文的 UDP 53，你要访问哪些域名，运营商和墙都看得到。这就是 DNS 泄漏，检测和防护见 [DNS 泄漏是什么、怎么检测、怎么防](/posts/dns-leak/)。

被墙的域名，在国内 DNS 上查到的往往是假地址。软件把这个假 IP 交给代理，代理只能老老实实去连它，结果多半是超时，或者证书对不上。

分流规则也可能用不上。代理客户端只收到一个 IP，`DOMAIN-SUFFIX` 这类按域名写的规则就可能匹配不到，流量落到别的规则上，甚至直连出去。

有一种情况会好一些：开着 TUN 和 Fake-IP 时，软件在本地查到的是客户端发的假 IP，客户端还能把它认回域名，两种写法的效果可能差不多。原理见 [Fake-IP vs Redir-Host](/posts/fake-ip-vs-redir-host/)。

所以用 SOCKS5 时，先确认域名是交给代理解析的。curl、requests 这类写 `socks5h://`，Firefox 看一眼那个勾即可。

## UDP 的问题

### UDP ASSOCIATE 的流程

SOCKS5 转 UDP 分两步。软件先在 TCP 连接上发一个 UDP ASSOCIATE 请求，代理回一个地址和端口，告诉它 UDP 包往哪发。

之后软件每发一个 UDP 包，都要在前面加一个头：两个保留字节、一个分片号、地址类型、目标地址、目标端口，后面才是数据。代理拆掉头，替它发给目标；收到回包，再加上同样的头传回来。

按 RFC 1928，这个 UDP 关联跟着那条 TCP 连接走，TCP 一断，关联就结束。分片是可选功能，不支持的实现遇到分片号不为 0 的包直接丢掉。代理只收登记过的那个来源 IP 发来的包。

软件要一直开着那条 TCP 连接，还要给每个包加头、拆头，得专门写代码支持。

### 软件的支持情况

Chrome 的 SOCKS5 就只代理基于 TCP 的请求，不转 UDP。

游戏和语音软件大多用自己的网络库直接发 UDP，压根不看代理设置，更不会去走 UDP ASSOCIATE。

SOCKS5 协议本身能转 UDP，但要软件自己实现 UDP ASSOCIATE 才用得上。想让游戏、语音这类流量走代理，要开 TUN 模式，见 [TUN 模式 vs 系统代理](/posts/tun-vs-system-proxy/) 和 [代理能打游戏吗](/posts/gaming-and-proxy/)。

浏览器的 QUIC 走的是 UDP 443，开了 TUN 以后也会被接管，节点不支持 UDP 时有坑，见 [浏览器怎么走代理](/posts/browser-proxy/) 的 QUIC 一节。

### 客户端这一侧的 UDP

软件真走 UDP ASSOCIATE 的话，客户端这边也得接得住。

mihomo 的 `socks-port` 和 `mixed-port` 会在同一个端口号上同时监听 TCP 和 UDP，SOCKS5 的 UDP 能进来。单独的 `port`（HTTP 端口）只有 TCP。

UDP 进来以后要过分流规则，选中的节点还得写上 `udp: true`。这个字段默认是 `false`（Hysteria2、TUIC 这类基于 UDP 的协议默认就开着），节点不支持 UDP 时规则会接着往下匹配，细节见 [mihomo 配置文件逐段详解](/posts/mihomo-config-anatomy/)。

Xray 的 socks 入站也有一个 `udp` 开关，默认 `false`。自己手写 Xray 配置的话，别忘了打开它。

## 系统代理里的 HTTP 与 SOCKS

系统代理只是写在系统设置里的一个地址，软件愿意读就读。几个平台能填的协议还不一样。

### Windows

Windows 11 在“设置 > 网络和 Internet > 代理”，在“手动设置代理”下面点“使用代理服务器”旁边的“设置”。

弹出的“编辑代理服务器”窗口里，填地址的只有“代理 IP 地址”和“端口”两栏，下面是例外列表和一个本地地址的勾选框。这里填的就是 HTTP 代理，没有选 SOCKS 的地方。

Clash Verge Rev 打开系统代理时，写进去的也只是一个 `127.0.0.1:端口`。

旧的“Internet 选项”里倒是还有 SOCKS 一栏。这里我们 Win + R 输入 `inetcpl.cpl` 打开它，进“连接 > 局域网设置”，勾上“为 LAN 使用代理服务器”再点“高级”，能看到 HTTP、安全、FTP、套接字四栏（套接字就是 SOCKS，不同版本的叫法可能不一样）。

这一栏还是别填了吧。Windows 自带的 WinINet 只支持 SOCKS4，不支持 SOCKS4a 和 SOCKS5，微软的 WinINet 文档里有一张功能对比表写着。

Chrome 读到这一栏，也会默认按 SOCKS4 处理，不过只拿它兜底：HTTP、安全两栏没管到的请求才走它。只填了这一栏的话，请求全按 SOCKS4 走，域名在本地解析，而且只能连 IPv4。

### macOS

macOS 在“系统设置 > 网络”，选中正在用的网络服务，点“详细信息”，再点“代理”。其中和这篇有关的是“网页代理 (HTTP)”“安全网页代理 (HTTPS)”和“SOCKS 代理”三项。

“安全网页代理 (HTTPS)”这个名字容易让人误会。它指的是“访问 https 网址时用哪个代理”，代理本身还是普通的 HTTP 代理，填混合端口即可。

Clash Verge Rev 在 macOS 上会把这三项都填成同一个混合端口。Chrome 读 macOS 的设置时，把 SOCKS 一项当 SOCKS5，但只在 HTTP、HTTPS 两项都管不到的请求上才用它。三项都填了的话，网页请求实际走的是 HTTP 代理。

### 手机

Android 和 iPhone 的 Wi-Fi 设置里都能手动填代理，填的都是 HTTP 代理，而且只对这一个 Wi-Fi 生效。

Android 上这个设置只接进了系统自带的 HTTP 库，别的网络库要 App 自己去读，所以不少 App 根本不认它。手机上一般用客户端的 VPN 模式即可，见 [浏览器怎么走代理](/posts/browser-proxy/) 的手机一节。

这几个系统设置都只管 TCP，UDP 本来就不在系统代理的范围里。

## mihomo 的三个端口

桌面端只开 `mixed-port` 即可（HTTP 和 SOCKS5 都接，SOCKS5 的 UDP 也在这个端口上）。官方文档的说法是它同时支持 HTTP(S) 和 SOCKS5，任何支持 HTTP 或 SOCKS 代理的程序都能连。

另外两个是单独的端口。`port` 是 HTTP(S) 代理端口，`socks-port` 是 SOCKS 端口，socks4、4a、5 都接。

混合端口分得清两种协议，是因为它们开头不一样。mihomo 看连接发来的第一个字节：`05` 是 SOCKS5，`04` 是 SOCKS4，其余的一律当 HTTP 处理（HTTP 请求总是以 `GET`、`CONNECT` 这类字母开头）。

```yaml
mixed-port: 7890        # HTTP 和 SOCKS5 共用，桌面端只开这一个即可
# port: 7891            # 单独的 HTTP 端口，一般不需要
# socks-port: 7892      # 单独的 SOCKS 端口，一般不需要
allow-lan: false        # 默认就是 false，只给本机用
```

三个都不写的话，内核不会监听任何代理端口。别的字段见 [mihomo 配置文件逐段详解](/posts/mihomo-config-anatomy/)。

图形客户端的端口以界面显示为准。Clash Verge Rev 默认的混合端口是 7897，v2rayN 从 7.3.0 起把 SOCKS 和 HTTP 合成了一个端口 10808。sing-box 的 `mixed` 入站同时是 socks4、socks4a、socks5 和 http 服务器。各客户端的端口在哪看，见 [命令行与开发工具走代理](/posts/terminal-proxy/) 的“准备工作：本地端口和地址写法”一节。

用混合端口的好处是，“填 HTTP 还是 SOCKS5”只剩协议本身的区别，不用再担心协议和端口对不上（老版本 v2rayN 的 SOCKS 是 10808、HTTP 是 10809，填混了就连不上）。

## 查看软件实际用的协议

填完以后，想确认软件到底用的是哪种协议、域名有没有交给代理，看客户端的日志或连接列表即可。

这里我们把 mihomo 的 `log-level` 设成 info 或 debug，图形客户端一般在设置里就能改。这样每条连接都会记一行，大致是这个格式：

```text
[TCP] 127.0.0.1:52344 --> www.google.com:443 match DomainSuffix(google.com) using ...
[TCP] 127.0.0.1:52351 --> 203.0.113.10:443 match Match using ...
```

箭头后面是目标。显示域名，说明软件把域名交了过来；只显示 IP，要么是软件在本地解析过，要么它本来就拿 IP 去连（比如 Telegram 连自己的数据中心）。

注意，开了域名嗅探（sniffer）的话，客户端可能从 TLS 握手里把域名补回来。这时看到域名，也不一定是软件交过来的。

每条连接的信息里还有一个入站类型：`HTTP` 是明文 HTTP 请求，`HTTPS` 是经 HTTP 代理发来的 CONNECT（名字容易误会哦，和代理本身加没加密无关），`Socks5`、`Socks4` 就是对应的 SOCKS。在 Web 面板的连接列表里能看到，面板怎么装见 [mihomo Web 面板](/posts/clash-dashboard/)。

浏览器那边，Chrome 实际在用哪个代理，可以打开 `chrome://net-internals/#proxy` 看，用法见 [浏览器怎么走代理](/posts/browser-proxy/) 的排障一节。

## 推荐填法

软件两种都支持，又能确认它把域名交给代理，选 SOCKS5 即可（软件要是实现了 SOCKS5 的 UDP 转发，这部分流量也能一起走代理）。比如 Firefox 选 SOCKS v5，再勾上“使用 SOCKS v5 时代理 DNS 查询”。

拿不准软件怎么处理域名，就选 HTTP（域名交给代理解析，不会撞上 DNS 污染）。curl 和命令行的环境变量也建议写 `http://`，认它的工具最多。临时想用 SOCKS5 的话，写 `socks5h://` 即可。

只支持其中一种的，那就用那一种，比如 Windows 系统代理只能填 HTTP。

Chrome 系浏览器两种都行。但客户端开了认证、又没把本机地址放进 `skip-auth-prefixes` 的话，只能选 HTTP（Chrome 的 SOCKS5 不支持用户名密码）。

需要 UDP 的场景，比如 iOS 上让 Telegram 的通话也走代理，就只能用 SOCKS5（各平台的差别见 [Telegram 代理设置](/posts/telegram-proxy-guide/)）。其他需要 UDP 的软件，直接开 TUN 吧。

| 对比项 | HTTP 代理 | SOCKS5 |
|------|------|------|
| 标准 | RFC 9110、RFC 9112 | RFC 1928、RFC 1929 |
| 能转的流量 | 只有 TCP | TCP；UDP 要软件支持 UDP ASSOCIATE |
| 域名在哪解析 | 代理端（软件不用本地解析） | 看软件，`socks5h` 或勾上远程 DNS 才在代理端 |
| 认证 | `Proxy-Authorization`，Basic 等于明文 | 用户名密码，明文；Chrome 不支持 |
| 建连往返 | 明文请求 0 次，CONNECT 1 次 | 无认证 2 次，有认证 3 次 |
| 系统代理 | Windows、macOS、手机 Wi-Fi 都能填 | Windows 设置页和手机 Wi-Fi 都填不了，macOS 能填 |
| 代理能看到 | 明文 HTTP 的全部内容；HTTPS 只有主机和端口 | 目标地址和端口；上层是明文的话也能看到内容 |

## 安全

两种协议都不加密。在本机 `127.0.0.1` 上用没问题，流量不出这台电脑。

开了局域网连接（`allow-lan`）以后，同一网络里的设备都能连你的端口。建议加上认证：mihomo 用 `authentication` 设用户名密码，再用 `skip-auth-prefixes` 放过本机地址（认证只防别人蹭用，流量和密码在局域网里照样是明文）。共享给手机、电视的完整做法见 [局域网共享代理](/posts/lan-proxy-sharing/)。

**不要把没有认证的 HTTP 或 SOCKS5 端口开在公网上。**

公网上一直有程序在扫开放的代理。RFC 9110 在 CONNECT 一节就提醒过，替人连任意端口风险很大，比如连到别人的 25 端口，就能被拿去转发垃圾邮件。SOCKS5 还能转 UDP，被滥用的方式更多。

被扫到以后，别人干的坏事都会挂在你的服务器 IP 上（VPS 商家收到滥用投诉，可能直接停机）。在 VPS 上自己写配置时，socks、http 这类入站要么只监听 `127.0.0.1`，要么设上用户名密码。

也别把它们直接当翻墙协议用。两者的握手格式固定，又都是明文：目标域名就写在请求里（CONNECT 那一行，或者 SOCKS5 地址类型 `03` 后面那串），用户名密码也能直接读出来。墙一眼就能看出你要去哪，直连境外的 SOCKS5 服务器在大陆基本行不通。

### HTTPS 代理

给 HTTP 代理套一层 TLS 就是 HTTPS 代理。代理地址写成 `https://`，软件和代理之间这一段就加密了，CONNECT 那一行也不再是明文。

curl 和 Chrome 都支持这种代理（Chrome 和 HTTPS 代理之间可以协商 HTTP/2，但不走 QUIC），Windows 的系统代理设置一般填不了。

mihomo 在 `listeners` 里写一个 `type: mixed` 的入站，填上 `certificate` 和 `private-key`，也能开 TLS（顶层的 `mixed-port` 没有这个选项）。

NaiveProxy 走的就是 HTTPS 代理这条路（HTTP/2 CONNECT），再借 Chromium 的网络栈让指纹和真浏览器一致，见 [NaiveProxy](/posts/naiveproxy/)。

## 常见问题

填了 SOCKS5，为什么游戏还是不走代理？游戏一般不读任何代理设置，就算读了，也很少有游戏实现 UDP ASSOCIATE。开 TUN 即可。

Clash 的混合端口要不要拆成 HTTP 和 SOCKS 两个？不用。混合端口两种都接，SOCKS5 的 UDP 也在同一个端口上，拆开只会多一个记错端口的机会嘛。

为什么 Windows 系统代理里填不了 SOCKS5？新版设置页只有一个地址和端口，就是 HTTP 代理。旧的 Internet 选项里那个“套接字”栏就是 SOCKS，只支持 SOCKS4，只填这一栏的话，Chrome 会按 SOCKS4 连、在本地解析域名。

环境变量 `https_proxy` 要写成 `https://` 吗？不用。变量名里的 https 指“访问 https 网站时用哪个代理”，值照样写 `http://127.0.0.1:7890`。写成 `https://` 的话，curl 会把它当成 HTTPS 代理，先对本地端口做 TLS 握手，自然连不上（更多写法见 [命令行与开发工具走代理](/posts/terminal-proxy/)）。

Telegram 填 SOCKS5 还是 HTTP？连本机客户端的话两个都行。Telegram 交给代理的本来就是 IP，不存在本地解析的问题；HTTP 类型只有 Telegram Desktop 才有。

socks5 和 socks5h 写错了会怎样？写成 `socks5://` 的话，域名在本地解析，国内网站照常，被污染的网站可能打不开。连本机代理客户端，一律写 `socks5h://` 即可。

某个软件填 SOCKS5 打不开，换成 HTTP 就好了，这是为什么？多半是它在本地解析域名，直接用 HTTP 即可。

> 参考自：[RFC 1928：SOCKS Protocol Version 5](https://www.rfc-editor.org/rfc/rfc1928)、[RFC 1929：SOCKS V5 用户名密码认证](https://www.rfc-editor.org/rfc/rfc1929)、[RFC 9110：HTTP Semantics](https://httpwg.org/specs/rfc9110.html)、[RFC 9112：HTTP/1.1](https://httpwg.org/specs/rfc9112.html)、[RFC 6455：The WebSocket Protocol](https://www.rfc-editor.org/rfc/rfc6455)、[RFC 9298：Proxying UDP in HTTP](https://www.rfc-editor.org/rfc/rfc9298)、[SOCKS4 协议](https://www.openssh.org/txt/socks4.protocol)、[SOCKS4A 扩展](https://www.openssh.org/txt/socks4a.protocol)、[curl 手册](https://curl.se/docs/manpage.html)、[Everything curl：SOCKS 代理](https://everything.curl.dev/usingcurl/proxies/socks.html)、[Requests：SOCKS 代理](https://requests.readthedocs.io/en/latest/user/advanced/#socks)、[Chromium 代理文档 proxy.md](https://chromium.googlesource.com/chromium/src/+/HEAD/net/docs/proxy.md)、[Chromium SOCKS 代理说明](https://www.chromium.org/developers/design-documents/network-stack/socks-proxy/)、[Chromium proxy_config.cc](https://chromium.googlesource.com/chromium/src/+/HEAD/net/proxy_resolution/proxy_config.cc)、[Chromium proxy_chain_util_apple.cc](https://chromium.googlesource.com/chromium/src/+/HEAD/net/proxy_resolution/proxy_chain_util_apple.cc)、[Firefox Bug 1741375：SOCKS v5 默认代理 DNS](https://bugzilla.mozilla.org/show_bug.cgi?id=1741375)、[Firefox 连接设置界面文案](https://github.com/mozilla-l10n/firefox-l10n/blob/main/zh-CN/browser/browser/preferences/connection.ftl)、[WinINet vs. WinHTTP](https://learn.microsoft.com/en-us/windows/win32/wininet/wininet-vs-winhttp)、[在 Windows 中使用代理服务器](https://support.microsoft.com/en-us/windows/use-a-proxy-server-in-windows-03096c53-0554-4ffe-b6ab-8b1deee8dae1)、[在 Mac 上更改代理设置](https://support.apple.com/zh-cn/guide/mac-help/mchlp2591/mac)、[Android ProxyInfo](https://developer.android.com/reference/android/net/ProxyInfo)、[mihomo 代理端口](https://wiki.metacubex.one/config/inbound/port/)、[mihomo 通用配置](https://wiki.metacubex.one/config/general/)、[mihomo mixed 入站（listeners）](https://wiki.metacubex.one/config/inbound/listeners/mixed/)、[mihomo listener 与 SOCKS5 实现](https://github.com/MetaCubeX/mihomo/tree/Meta/listener)、[sing-box mixed 入站](https://sing-box.sagernet.org/configuration/inbound/mixed/)、[Xray Socks 入站](https://xtls.github.io/en/config/inbounds/socks.html)、[Clash Verge Rev sysproxy-rs](https://github.com/clash-verge-rev/sysproxy-rs)、[Shadowsocks 协议说明](https://shadowsocks.org/doc/what-is-shadowsocks.html)、[Trojan 协议](https://trojan-gfw.github.io/trojan/protocol)
