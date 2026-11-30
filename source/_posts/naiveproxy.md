---
title: NaiveProxy：用 Chromium 网络栈做代理
date: 2026-05-10
updated: 2026-11-29
categories:
  - 协议与原理
tags:
  - NaiveProxy
  - Chromium
  - 协议
  - 抗检测
index_img: /images/posts/naiveproxy.jpg
excerpt: uTLS 只是照着 Chrome 复制 Client Hello，NaiveProxy 直接用 Chromium 的网络栈发流量，TLS 指纹和真 Chrome 一致。代价是编译麻烦、客户端少，服务端还得用带 forwardproxy 插件的 Caddy，适合对指纹特别敏感的人。
---

## 前言

NaiveProxy 的思路很“暴力”：代理流量不自己发，直接交给 Chromium 浏览器的网络栈去发。

这样一来，它的 TLS 指纹、HTTP/2 行为和连接特征，都和真实的 Chrome 浏览器完全一致。理论上这是抗指纹最彻底的做法，但真要部署起来，门槛也不低。

## 设计思路

大多数代理协议应对 TLS 指纹检测，用的办法是模拟。典型做法是用 [uTLS](https://github.com/refraction-networking/utls) 库伪造 TLS Client Hello，让代理的 TLS 握手看起来像是 Chrome、Firefox 这些真实浏览器发出来的。

uTLS 已经相当有效，但它终究是在模仿。它照着 Chrome 复制了 Client Hello 的参数，底下的网络栈还是 Go 语言的 `crypto/tls`。所以在 TLS 握手之外，比如 HTTP/2 的帧处理、TCP 参数、连接管理这些地方，仍然可能露出不像浏览器的特征。

uTLS 本身也有争议。截至 2026 年 10 月，sing-box 文档已经把它标成了不推荐，还建议真要抗 TLS 指纹时改用 NaiveProxy（来龙去脉见 [TLS 指纹识别](/posts/tls-fingerprinting/)）。

NaiveProxy 的作者 klzgrad 换了个更激进的思路：别模拟浏览器了，直接用浏览器自己的网络代码。

NaiveProxy 的客户端就是基于 Chromium 的网络栈（`net` 模块）构建的。它没有在另一个 TLS 库上伪造 Chrome 的指纹，调用的就是 Chrome 用的那套网络代码。

所以它的流量在这几层都和真实的 Chrome 一致。TLS 指纹（JA3/JA4）完全一样，因为用的是同一套 TLS 代码（BoringSSL）。HTTP/2 的帧大小、流优先级、HPACK 压缩这些行为也完全一样。ALPN 协商的过程同样和 Chrome 相同。

TCP 这一层稍微特殊一点。TCP 协议本身是操作系统内核实现的（Chromium 也是调用系统的 socket 接口来建连接），初始窗口大小、拥塞控制这些行为看的是系统设置。NaiveProxy 和同一台机器上的 Chrome 走的是同一个系统 TCP 栈，这一层自然也一样。

程序自己能决定的，是建连接时设的几个 socket 选项。Chromium 会关掉 Nagle 算法（`TCP_NODELAY`），把 keepalive 设成 45 秒。NaiveProxy 用的是同一份代码，这几项也和 Chrome 一样（Go 写的客户端用的是 Go 自己的默认值）。

打个比方，uTLS 是戴上面具扮成 Chrome，NaiveProxy 是直接克隆了一个 Chrome。理论上，后者当然更彻底。

## 工作原理

NaiveProxy 分成客户端和服务端两部分。

### 服务端：Caddy + forwardproxy

服务端基于 [Caddy](https://caddyserver.com/) 这个 Web 服务器，再配一个特殊的 `forwardproxy` 插件。

Caddy 本身是一个功能完善的 Web 服务器，可以正常托管网站。`forwardproxy` 插件在它上面加了正向代理的功能，通过身份验证的客户端，就可以让 Caddy 帮忙转发流量。

服务端的配置写在 Caddyfile 里，域名、邮箱、用户名密码和伪装站点换成自己的即可：

```
:443, your-domain.com
tls your@email.com
route {
  forward_proxy {
    basic_auth user password
    hide_ip
    hide_via
    probe_resistance
  }
  reverse_proxy https://your-camouflage-site.com {
    header_up Host {upstream_hostport}
  }
}
```

这里 Caddy 监听 443 端口，用 Let's Encrypt 自动申请 TLS 证书。

`forward_proxy` 这一段提供正向代理功能，需要用户名密码认证。`hide_ip` 让转发时不在 Forwarded 头里带上用户的 IP，`hide_via` 让它不加 Via 头（带着这个头，很容易看出是走了代理）。

`probe_resistance` 用来抵抗主动探测：没有正确认证的请求，拿到的是看起来像普通网站的内容。

最后的 `reverse_proxy` 把未认证访问者的请求反向代理到伪装站点。

从审查者的角度看，这台服务器就是一个普通的 HTTPS 网站。只有带着正确凭证的 NaiveProxy 客户端，才能用上它的代理功能。

### 客户端：Chromium 网络栈

客户端是一个经过修改的 Chromium 网络栈。启动以后，它会在本地开一个 SOCKS5 或 HTTP 代理端口，其他应用把流量发到这个端口就行。

客户端收到流量后，用 Chromium 的网络代码和服务端建立 HTTPS 连接，再通过 HTTP/2 CONNECT 方法把流量转发出去。

客户端配置十分简单，一行本地监听地址，一行服务端地址：

```json
{
  "listen": "socks://127.0.0.1:1080",
  "proxy": "https://user:password@your-domain.com"
}
```

`proxy` 也可以写成 `quic://user:password@your-domain.com` 这种形式，改走 HTTP/3（官方的说法是哪个效果好就用哪个，网络对 UDP 友好的话可以试试哦）。

### 流量路径

完整的流量路径是这样的：

```
应用程序 → 本地 SOCKS5 → NaiveProxy 客户端 → HTTPS (Chromium 网络栈) → Caddy 服务器 → forward_proxy → 目标网站
```

在审查者眼里，客户端和服务器之间就是一条普通的 HTTPS 连接。TLS 指纹和 HTTP/2 行为都是真正的 Chrome，连接模式也和正常的浏览器访问对得上。

## 优势

### 完美的 TLS 指纹

这是 NaiveProxy 最核心的优势。它直接用 Chromium 的 BoringSSL，产生的 JA3/JA4 指纹和真实的 Chrome 浏览器完全相同，一点不差。

对于靠 JA3/JA4 指纹给流量分类的审查系统，NaiveProxy 的流量和正常的 Chrome HTTPS 流量区分不出来。

### 指纹以外的一致性

它的优势也不止 TLS 指纹这一项。用的是完整的 Chromium 网络栈，所以 HTTP/2 帧行为（SETTINGS 帧参数、流量控制、HPACK 动态表大小等）也和 Chrome 一致。

证书验证用的是 Chromium 自带的验证逻辑，OCSP（在线证书状态协议）的处理方式也跟着 Chromium 走。

至于 TCP 层的初始拥塞窗口、重传策略这些，前面说过是系统内核管的，和本机的 Chrome 本来就是同一套；几个 socket 选项也是 Chromium 同一份代码设的。

所以即使审查者开发出比 JA3 更高级的指纹技术，比如分析 HTTP/2 帧序列或者 TCP 行为模式，NaiveProxy 也能自然地通过检测。

### 内置的抗主动探测

服务端的 `probe_resistance` 负责防御主动探测。审查者直接去连服务器，看到的是一个正常的 HTTPS 网站（reverse_proxy 反代过来的伪装站）。只有带着正确认证信息的请求，才会交给 forward_proxy 处理。

## 劣势与局限

NaiveProxy 理论上抗检测能力最强，但实际部署时有好几个明显的短板。

### 编译复杂度

这是 NaiveProxy 最大的实际障碍。客户端基于 Chromium 网络栈，想自己构建客户端，就得编译 Chromium 的一部分代码。这可不是一个 `go build` 或 `cargo build` 就能解决的。

Chromium 的代码库非常庞大。NaiveProxy 已经把源码裁到了原版的 0.3% 左右，但构建走的还是 Chromium 那一套流程。

构建依赖也复杂，需要特定版本的编译器、Python 脚本和系统库。在普通硬件上编译，可能要好几个小时。

好在项目提供了预编译的二进制文件和 GitHub Actions 构建脚本，平时直接下载即可。这套构建脚本覆盖的平台也不少，Windows、Android、Linux、macOS 都有，OpenWrt 也有一长串架构。

麻烦的是 Chromium 更新导致构建失败的时候。想自己修，就得对 Chromium 的构建系统有很深的了解。

服务端同样要编译一个带 forwardproxy 插件的特制 Caddy，不过比客户端简单多了，用 `xcaddy` 工具一条命令就能搞定（klzgrad 的 forwardproxy 仓库 Releases 里也有编译好的版本）：

```bash
xcaddy build --with github.com/caddyserver/forwardproxy=github.com/klzgrad/forwardproxy@naive
```

### 跟进 Chromium 更新的压力

Chrome 大约每四周发布一个新的主要版本。每次更新都可能改变网络栈的行为，包括 TLS 参数、HTTP/2 设置等。

NaiveProxy 得跟着这些更新走。不然它的 TLS 指纹会慢慢落后于真实的 Chrome，反而可能成为特征。

这给项目维护者带来了持续的压力。如果 NaiveProxy 用的 Chromium 版本落后太多，审查者甚至可以靠“这个 TLS 指纹来自一个过时版本的 Chrome”把它认出来。所以官方 README 也提醒用户始终用最新版，好让特征和 Chrome 保持一致。

### 资源占用较高

NaiveProxy 嵌入了 Chromium 的网络栈，二进制体积和内存占用都明显高于其他代理。大致的数字是：NaiveProxy 二进制约 15 MB，运行内存约 30-50 MB；Xray（VLESS）二进制约 10 MB，运行内存约 15-25 MB；sing-box 二进制约 15 MB，运行内存约 20-35 MB。

在现在的设备上，这些数字并不算大。但放到路由器、低配 VPS 这种资源紧张的环境里，可能就得掂量一下了。

### 客户端支持有限

NaiveProxy 的客户端生态远不如 VLESS 或 Trojan 丰富。

独立客户端只有官方的 naive 命令行工具。专门的图形化客户端几乎没有，v2rayN 这类通用客户端倒是集成了它。

移动端方面，Android 上可以配合 Exclave、husi、NekoBox 这几个第三方客户端使用。iOS 上的支持就非常有限了（sing-box 1.13.0 起的 NaiveProxy 出站写明支持 Apple 平台，算是一条路）。

代理平台里，sing-box 支持 NaiveProxy 协议，Clash/mihomo 不支持。

所以用 NaiveProxy，一般得搭配别的代理工具。比如在 sing-box 里配一个 NaiveProxy 出站（outbound），或者在系统里设置 SOCKS5 代理，指向 NaiveProxy 的本地端口。

### 协议单一

NaiveProxy 说到底就是一个 HTTPS 代理，走 HTTP/2 CONNECT（前面说过，也可以用 `quic://` 改走 HTTP/3）。WebSocket、gRPC 这些传输方式它都不支持。

HTTPS 本身已经足够隐蔽了。但在一些需要特殊传输方式的场景，比如 CDN 中转，NaiveProxy 就没有 VLESS + WebSocket 这类方案灵活。

## NaiveProxy 和 VLESS + Reality

这两个都把抗检测当成核心目标，走的技术路线却完全不同。Reality 的原理之前写过，这里不再重复，见 [VLESS + Reality 深度解析](/posts/vless-reality-deep-dive/)。

| 维度 | NaiveProxy | VLESS+Reality |
|------|-----------|--------------|
| 抗指纹策略 | 使用真实 Chromium 网络栈 | 使用 uTLS 模拟指纹，探测者被转发到真实站点（看到的是真证书） |
| 指纹完美度 | 完美（就是 Chrome） | 接近 Chrome（uTLS 模拟，研究者多次找到过可区分的缺陷） |
| 部署难度 | 高（需编译 Chromium 组件） | 低（Xray/sing-box 原生支持） |
| 客户端支持 | 有限 | 极为丰富 |
| 维护成本 | 高（需跟进 Chromium 更新） | 日常维护低（升级内核即可），但指纹跟不跟得上浏览器要看 uTLS，sing-box 文档认为这个库缺乏积极维护 |
| 传输灵活性 | 低（只有 HTTP/2 或 HTTP/3 CONNECT） | 高（支持多种传输） |
| CDN 兼容 | 不支持 | 不支持（但 VLESS+WS 可以） |
| 社区活跃度 | 较低 | 很高 |
| 实际被封概率 | 极低 | 极低 |

单看理论上的抗检测能力，NaiveProxy 确实最强，毕竟它用的就是 Chrome 的代码。

但实际使用中，VLESS + Reality 的 uTLS 方案一般够用，能应付基于 JA3/JA4 的常规被动指纹检测，目前看两者被检测到的概率都很低。只是 uTLS 终究是在模仿，研究者多次找到过它和真实浏览器的差别。sing-box 文档把它标成不推荐，理由就包括这些指纹缺陷和库本身缺乏积极维护（Xray 的 Reality 客户端目前仍然靠 uTLS，`fingerprint` 是必填项）。

再算上 Reality 在部署、日常维护和客户端支持上的明显优势，对绝大多数用户来说，Reality 仍然是更实际的选择。对指纹特别敏感的，再考虑 NaiveProxy。

NaiveProxy 更像一个“理论最优解”。它证明了直接用浏览器网络栈做代理这条路走得通，安全性上也确实做到了最高水平。只是工程上的代价摆在那里，很难在实际中广泛推广。

## 当前状态

截至 2026 年，NaiveProxy 仍然在活跃开发，版本号直接跟着 Chrome 的版本走。但它的更新频率和社区活跃度，都不如 Xray 和 sing-box。

它更多被定位成一个小众但可靠的选择，适合对安全性要求极高、又有能力处理部署麻烦的人。

NaiveProxy 最大的贡献，可能是它提出的思路：用真实的浏览器网络栈做代理。uTLS 走的是另一条路：继续模仿，隔一段时间照着新版浏览器补一份指纹。

uTLS 的 master 分支 2026 年还有提交，比如 10 月加了 Chrome 155 的指纹。但最后一个发布版本还是 2026 年 1 月的 v1.8.2，下游项目想早点用上新指纹，可以直接引用 master 上的提交（写作时 Xray-core 就是这么做的）。sing-box 文档批评的是它缺乏积极维护、代码质量差，仓库本身并没有停更。

## 常见问题

NaiveProxy 适合普通用户吗？不太适合。部署和维护比 VLESS + Reality、Trojan 这些方案麻烦得多。除非你有特殊的安全需求，也有相应的技术能力，否则建议直接用 Reality。

sing-box 支持 NaiveProxy 吗？支持。sing-box 可以配置 NaiveProxy 类型的出站（outbound），这样在 sing-box 里就能用 NaiveProxy 协议，sing-box 的规则系统和 GUI 客户端也都能用上。注意这个出站是 sing-box 1.13.0 才加的，而且只在 Apple 平台、Android、Windows 和部分 Linux 构建上可用（具体要求见文末的 sing-box 文档链接）。

NaiveProxy 会被检测到吗？理论上极难检测。但要注意，任何代理都可能通过流量模式分析被识别出来，这和指纹无关。比如长时间、大流量的单一连接，在统计上就不像正常的浏览行为。NaiveProxy 主要解决的是指纹问题。它会给每条代理流开头的 8 次读写做长度填充，能缓解一部分按包长度做的分析，但长连接、大流量这种统计特征它解决不了。

为什么不直接用 Chrome 浏览器做代理呢？因为 Chrome 浏览器本身不提供正向代理功能。NaiveProxy 把 Chromium 的网络栈提取了出来，剥掉了渲染引擎、JavaScript 引擎这些用不到的部分，只留下网络通信的核心代码。

NaiveProxy 的服务端可以和其他服务共存吗？可以。服务端就是 Caddy，同一台服务器上可以一边托管网站，一边跑 NaiveProxy。Caddy 本身就是一个高性能的 Web 服务器，代理功能只是一个插件。

forwardproxy 插件和标准 Caddy 的 forwardproxy 一样吗？不一样。NaiveProxy 用的是 klzgrad 维护的一个分支，主要是加上了 NaiveProxy 的填充层（padding），上游的 forwardproxy 没有这一层。至于 `probe_resistance`、`hide_ip`、`hide_via` 这几个选项，上游的 forwardproxy 本来就有。

## 外部链接

- [NaiveProxy GitHub 仓库](https://github.com/klzgrad/naiveproxy)
- [Caddy 官方网站](https://caddyserver.com/)
- [uTLS 项目](https://github.com/refraction-networking/utls)
- [sing-box NaiveProxy 出站配置](https://sing-box.sagernet.org/configuration/outbound/naive/)
