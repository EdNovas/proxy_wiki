---
title: "TLS 指纹识别：JA3/JA4 与反检测策略"
date: 2026-05-10
updated: 2026-11-29
categories:
  - GFW 与审查
tags:
  - TLS
  - JA3
  - JA4
  - 指纹
  - uTLS
  - Reality
excerpt: "Client Hello 是明文发出的，JA3/JA4 一算就能分出浏览器和用 Go 原生 TLS 的代理程序。uTLS 负责模仿 Chrome 指纹，Reality 再借用真实网站的握手；ECH 主要加密 SNI，对指纹帮不上忙。"
index_img: /images/posts/tls-fingerprinting.jpg
---

## 前言

很多人觉得节点套了 TLS 就安全了。但 TLS 握手的第一条消息 Client Hello 是明文发出去的，里面那一串参数，足够让审查者看出你用的是浏览器还是代理程序。

这就是 TLS 指纹识别。流量内容加密得再好，握手这一步也会暴露客户端是什么软件。没做指纹伪装的代理程序，从指纹上就能和浏览器区分开。

审查设备也有拿指纹做规则的能力：2025 年泄露的积至 TSG 资料显示，它的签名可以直接用特定应用的 JA3/JA4 做条件（见 [积至泄露那篇](/posts/gfw-leak-2025/)）。至于 GFW 是否、在多大范围按指纹封锁代理，公开证据有限。

## TLS 握手中暴露了什么

TLS 连接建立时，客户端要先给服务器发一个 Client Hello，这是整个握手的第一步。这条消息是明文的，里面写满了客户端自己支持什么。

先是支持的 TLS 版本列表，比如 TLS 1.2、TLS 1.3。然后是加密套件（Cipher Suites）列表，排的顺序就代表优先级。不同的 TLS 实现选哪些套件、怎么排，差别非常大。

扩展（Extensions）列表用来协商额外的功能，比如支持的协议、密钥交换方式。不同客户端带哪些扩展、带几个、怎么排，都各有特征。

支持的椭圆曲线（Supported Groups）用于密钥交换，比如 x25519、P-256、P-384。签名算法（Signature Algorithms）用于验证证书，比如 ECDSA、RSA-PSS。

ALPN（Application-Layer Protocol Negotiation）是应用层协议协商，告诉服务器想用哪个上层协议，比如 h2（HTTP/2）或 http/1.1。SNI（Server Name Indication）是服务器名称指示，明文写着要连的域名。

这些参数凑在一起，特征非常明显。

![TLS 握手过程示意图](/images/inline/tls-handshake.png)
*图片来源：[Cloudflare](https://www.cloudflare.com/)*

不同的 TLS 库发出来的 Client Hello 差别很大，比如浏览器内置的 BoringSSL、Go 语言的 crypto/tls、Python 的 ssl 模块、Java 的 JSSE。

这有点像每个人走路的姿势都不一样。审查者只要看一眼这条明文的握手消息，就能推断出对面用的是什么客户端软件，哪怕后面的通信内容全是加密的。

## JA3 指纹

JA3 是 Salesforce 的安全团队在 2017 年提出的一种 TLS 客户端指纹方法。思路很直观：从 Client Hello 里挑出最有辨识度的字段，拼成一个字符串，再算个哈希当指纹。

它取的是五个字段：TLS 版本（客户端声明的协议版本号）、加密套件（Cipher Suites）编号列表、扩展（Extensions）编号列表、椭圆曲线（Elliptic Curves）编号列表，以及椭圆曲线点格式（EC Point Formats）列表。

这五个字段的值按顺序用逗号连成一个长字符串，格式如下：

```
TLSVersion,Ciphers,Extensions,EllipticCurves,ECPointFormats
```

然后对这个字符串取 MD5 哈希，得到一个 32 字符的十六进制字符串，这就是 JA3 指纹。例如：

```
769,47-53-5-10-49161-49162-49171-49172-50-56-19-4,0-10-11,23-24-25,0
→ MD5
→ ada70206e40642a3e4461f35503241d5
```

有了这个指纹，就能区分不同的客户端实现。Chrome 用 BoringSSL，Firefox 用 NSS，两边对加密套件和扩展的选择完全不同，JA3 自然也不一样。

Go 语言标准库的 TLS 实现也有自己独特的一套参数组合，和任何主流浏览器都对不上。

同一个浏览器的不同版本，指纹也可能不同。浏览器升级后加了新的加密算法或者新扩展，Client Hello 跟着变，JA3 也就变了。

所以 JA3 有点像 TLS 客户端的“身份证号”，不能保证百分之百唯一，但大多数场景下足够用来区分客户端类型了。

![JA3 指纹示例](/images/inline/ja3-fingerprint.png)
*图片来源：[Ntop](https://www.ntop.org/)*

## JA4 与 JA3 的区别

JA4 是 FoxIO 在 2023 年推出的下一代 TLS 指纹方案，用来补 JA3 的几个短板。

JA3 的毛病在于：MD5 把所有信息压成一串看不懂的字符，结构信息全丢了，而且 MD5 本身就有碰撞风险。另外 JA3 只针对 TCP 上的 TLS 设计，管不到基于 UDP 的 QUIC。

JA4 的指纹分成几段，每段都有意义。可以粗略理解成 `协议类型_TLS版本_SNI标志_加密套件数量_扩展数量_ALPN首选项_加密套件哈希_扩展哈希` 这几项（官方格式其实只有两个下划线，分成三段，见下面的例子）。

比如 `t13d1516h2_8daaf6152771_b186095e22b6`。第一段 `t13d1516h2` 是把前六项直接拼在一起：t 是 TCP 上的 TLS，13 是 TLS 1.3，d 表示带了 SNI，15 和 16 分别是加密套件和扩展的数量，h2 是 ALPN 首选项。后两段是加密套件和扩展的哈希（SHA256 取前 12 位）。

所以不用查表，也能直接从指纹里读出一部分信息，比如客户端用的是 TLS 1.3 还是 1.2，有没有带 SNI。

算哈希之前，JA4 会先把加密套件和扩展按编号排好序。扩展要排序，是因为 Chromium 从 2023 年起会随机打乱扩展的排列顺序，Chrome 按原顺序算出来的 JA3 几乎每次连接都不一样，排过序的 JA4 就稳定了（扩展那一段还加进了签名算法，排序之后照样分得开）。

JA4 计算时也考虑了更多的 Client Hello 字段，比如签名算法和 ALPN（这两样的具体取值 JA3 都不算进去），所以区分得更细。

JA4 还明确支持从 QUIC 的 Client Hello 里提取指纹（指纹第一个字母就是 q），JA3 对此没有定义。HTTP/3 越来越普及，这一点也越来越重要。

另外 JA4 其实是一个指纹家族，包括 JA4（TLS 客户端）、JA4S（TLS 服务端）、JA4H（HTTP 客户端）、JA4X（X.509 证书）等多个变体，合起来是一整套流量指纹体系。

对代理用户来说，JA4 就是审查者手里一把更精确、也更难躲开的指纹工具。

## 和代理的关系

问题出在：代理客户端的 TLS 指纹和真实浏览器不一样。

大多数主流代理工具都是用 Go 语言写的，比如 V2Ray、Xray、Sing-box。Go 标准库的 `crypto/tls` 有自己的 TLS 实现，它发出的 Client Hello 在加密套件选择、扩展排列、椭圆曲线偏好这些地方，和任何主流浏览器都有明显差异。

举个例子吧，假设你用 VLESS+TLS 连一台伪装成 `apple.com` 的服务器。

在 GFW 看来，SNI 显示这是去 apple.com 的连接，看起来很正常。但 JA3 指纹显示客户端是个 Go 程序，这就不对劲了，正常用户访问 apple.com 用的是浏览器，不会用 Go 程序。

指纹和 SNI 一对不上，这条连接就和真正的浏览器访问区分开了。审查设备如果拿这类特征做判断，就可以对连接干扰、限速或者直接封锁。这种能力是有的，泄露的 TSG 资料里就有 JA3 加域名条件组合成的签名。但 GFW 是否真这样封代理、范围多大，公开证据有限（现有的证据整理在 [GFW 检测机制那篇](/posts/gfw-detection-overview/)）。

TLS 加密的是握手之后的应用层数据，握手本身（特别是 Client Hello）是明文的。代理工具用的 TLS 库如果和浏览器差得很远，那握手这一步就等于在告诉审查者：“我不是浏览器，我是一个代理程序。”

具体来说，Go 的 crypto/tls 发出的 Client Hello，典型的露馅点有这些：加密套件的选择和顺序与浏览器不同；携带的 TLS 扩展集合与浏览器不同；缺少浏览器特有的 GREASE（Generate Random Extensions And Sustain Extensibility）值；椭圆曲线和签名算法的偏好列表也和浏览器不同。

这些差异都写在明文的 Client Hello 里。能看到这段流量的设备，算一下 JA3/JA4 就能把它和浏览器区分开，用不着解密。

## 各协议的应对方案

### uTLS：模拟浏览器指纹

[uTLS](https://github.com/refraction-networking/utls) 是目前用得最广的应对方案。它是一个 Go 语言库，作用就是手动构造 Client Hello，让它看起来和某个浏览器发出的完全一致。

原理不复杂。uTLS 事先收集了各种浏览器（Chrome、Firefox、Safari、Edge 等）在不同版本下的 Client Hello 参数模板。代理客户端发起 TLS 连接时，uTLS 不用 Go 标准库的默认参数，改为照着选定的浏览器模板来构造 Client Hello，加密套件列表及顺序、扩展列表及顺序、椭圆曲线选择这些全部照搬。

在 [Xray-core](https://github.com/XTLS/Xray-core) 里，我们用 `fingerprint` 参数指定要模拟哪个浏览器（Sing-box 里对应的是 `utls` 字段下的 `enabled` 和 `fingerprint`）：

```json
{
  "fingerprint": "chrome"
}
```

可选的值通常有 `chrome`、`firefox`、`safari`、`edge`、`randomized` 等。一般填 `chrome` 即可（原因放在文末的常见问题里）。

uTLS 也有局限。

一个是更新滞后。浏览器更新很频繁，每次更新都可能改掉 Client Hello 的参数。uTLS 得一直跟着改，跟得不及时，模拟出来的指纹就可能和当前最新版浏览器对不上。

另一个是 GREASE 不好模拟。GREASE 是浏览器引入的一种机制，会在 Client Hello 里随机插入一些未知的扩展值或加密套件值，确保服务端能正确忽略不认识的参数。浏览器每次连接的 GREASE 值都会变，uTLS 的 GREASE 实现够不够随机、符不符合真实浏览器的分布规律，一直是个难题。

还有，uTLS 只解决了 Client Hello 的问题。TLS 握手不只有 Client Hello，客户端在后续阶段的行为（比如密钥交换方式、Session Resumption 行为）也有特征。uTLS 主要管的是 Client Hello 这一层，对握手其他阶段覆盖得有限。

尽管如此，uTLS 仍然是目前最容易部署的方案，能应付基于 JA3/JA4 的常规被动指纹检测。但它终究是在“模仿”，也有争议。

截至 2026 年 10 月，[sing-box 的 TLS 文档](https://sing-box.sagernet.org/configuration/shared/tls/)把 uTLS 标为“不推荐”（Not Recommended），理由有三个：研究者多次发现它的指纹有缺陷；各家浏览器的 TLS 栈（Chrome 用 BoringSSL、Firefox 用 NSS）没法靠复制 Client Hello 的结构完全模仿；库本身缺乏积极维护（仓库还在更新，但发版很慢）。文档建议真正需要抗指纹时改用 [NaiveProxy](/posts/naiveproxy/)。

一个具体的例子是 2026 年 2 月公开的 [CVE-2026-27017](https://advisories.gitlab.com/golang/github.com/refraction-networking/utls/CVE-2026-27017/)。uTLS 的 Chrome 模板在 GREASE ECH 里，有一半概率组合出真实 Chrome 不会产生的加密套件搭配。受影响的是 1.6.0 到 1.8.0，修复在 2025 年 10 月发布的 v1.8.1 里就带上了，公告比修复晚了几个月。同一天公开的还有 [CVE-2026-26995](https://github.com/refraction-networking/utls/security/advisories/GHSA-rrxv-pmq9-x67r)：Chrome 120 的非后量子（non-PQ）模板漏掉了 padding 扩展，到 2026 年 1 月的 v1.8.2 才修复。

另一方面，Xray 的 Reality 仍然依赖 uTLS，客户端的 `fingerprint` 是必填项（见 [Xray REALITY 文档](https://xtls.github.io/config/transports/reality.html)）。

### Reality：借用真实网站的身份

Reality 协议由 XTLS 团队开发，集成在 Xray-core 里。它并不取代 uTLS，客户端仍然靠 uTLS 模拟浏览器指纹。

它补上的是服务端这一侧。服务端不用自己的域名和证书，直接借用一个真实大网站的身份，让审查者不管是被动观察握手还是主动探测，看到的都尽量和访问那个网站一样。

流程上，客户端先用 uTLS 构造一个模拟浏览器指纹的 Client Hello，发给 Reality 服务端。从 GFW 的角度看，这个 Client Hello 的指纹接近真实浏览器，但上一节说的那些 uTLS 局限，在这里同样存在。

服务端收到 Client Hello 后，把它原封不动地转发给一个预先配置好的真实目标网站（比如 `apple.com` 或 `www.microsoft.com`）。同时它会检查这个 Client Hello 里有没有藏着认证信息，这个认证信息只有持有服务端公钥和 shortId 的客户端才生成得出来。

目标网站正常处理这个 Client Hello，返回自己的 Server Hello 和后续握手消息。Reality 服务端借此知道目标网站选用了什么加密套件、什么密钥交换方式，以及每条握手消息有多长。

然后按认证结果分流。对通过认证的客户端，服务端自己来完成握手：沿用目标 Server Hello 的参数，换上自己的密钥交换公钥，以 TLS 1.3 服务端的身份把握手做完，并参照目标网站的消息长度给后续握手记录做填充。目标网站的响应不会转发给这个客户端。

服务端出示的是一张临时证书，由本次连接的“临时认证密钥”签发，客户端据此确认对端确实是 Reality 服务端。

没通过认证的连接（包括审查者的主动探测）会被直接转发给目标网站，对方拿到的是目标网站真实的握手和真实的证书。

握手是在客户端和 Reality 服务端之间真正完成的，之后的代理数据（比如 VLESS）就在这条 TLS 1.3 连接里加密传输。

这样一来，GFW 看到的握手和访问目标网站高度相似。Client Hello 的指纹模仿浏览器（来自 uTLS），Server Hello 的参数和后续握手记录的长度都参照目标网站。TLS 1.3 的证书又是加密传输的，旁观者看不到通过认证的客户端收到的其实是临时证书。

主动探测也识别不出来。审查者主动去连 Reality 服务端，会被直接代理到真实的目标网站，看到的就是一个正常运行的网站，完全没法判断服务端背后有没有跑着代理。

Reality 服务端也不需要自己的 TLS 证书，不用申请和维护：通过认证的客户端收到的是服务端临时签发的证书，主动探测者被转发到目标网站，看到的是目标网站的真实证书。这样也就不会因为证书特征（比如 Let's Encrypt 的签发模式）被认出来。

注意别和 ShadowTLS 搞混。让客户端和目标网站完成真实握手、服务端只负责转发的，是 ShadowTLS 的做法，Reality 不这么做。两者的逐项差异见 [Shadowsocks 2022 与 ShadowTLS](/posts/ss2022-shadowtls/) 里的对比表。

用 Reality 主要得注意目标网站（dest）怎么选：应该选支持 TLS 1.3、支持 HTTP/2、在目标地区能正常访问、而且不会频繁变化的大型网站。具体怎么挑，见 [VLESS + Reality 那篇](/posts/vless-reality-deep-dive/)。

### ECH (Encrypted Client Hello)：未来方向

[ECH（Encrypted Client Hello）](https://www.rfc-editor.org/rfc/rfc9849) 是 TLS 协议层面的一项标准化工作（草案叫 [draft-ietf-tls-esni](https://datatracker.ietf.org/doc/draft-ietf-tls-esni/)，2026 年 3 月发布为 RFC 9849）。它的设计目的是把 Client Hello 里的敏感字段加密，主要是 SNI，还有 ALPN 列表这类可能透露访问目标的参数。

ECH 的做法是：服务器先通过 DNS 记录（HTTPS RR）发布一个公钥，客户端用这个公钥加密真正的 Client Hello（叫 Inner Client Hello），再把它放进一个明文发送的 Outer Client Hello 里。Outer Client Hello 的 SNI 一般填一个公开的掩护域名（比如 CDN 的域名），敏感的扩展换成无害的值。服务器收到后用对应的私钥解开 Inner Client Hello，拿到客户端真正的请求参数。

如果 ECH 能广泛部署，最大的变化在 SNI。真实域名被加密了，审查者在握手里只看得到外层的掩护域名，看不出你访问的是哪个网站。

指纹这一块，ECH 帮不上什么忙。Outer Client Hello 是真正发到网上的那条 Client Hello，加密套件、扩展列表、椭圆曲线这些字段还是明文，一般也跟着客户端自己的 TLS 栈走（RFC 9849 允许外层照抄内层的字段，随机数除外）。RFC 里也写明了，客户端放进 Outer Client Hello 的信息，被动观察者都看得到。所以 ECH 藏的主要是 SNI 和内层的扩展，审查者照样能对外层算 JA3/JA4。

但现阶段 ECH 还没法当成可靠的反审查手段。

GFW 已经在让 ECH 用不起来。FOCI 2025 有一篇论文（[Encrypted Client Hello (ECH) in Censorship Circumvention](https://petsymposium.org/foci/2025/foci-2025-0016.php)），2025 年 3 月在国内测过：GFW 没有直接封带 ECH 扩展的 Client Hello，卡的是 DNS 这一步。Firefox 默认的 DoH 服务器被封，拿不到 ECH 配置（改走明文 DNS 也不行，被封域名的查询本来就会被污染），最后发出去的还是普通的 TLS 握手。

这只是某个时间点的测量结果，GFW 的策略随时可能变（详细情况之前写过，见 [ECH 那篇](/posts/ech-future/)）。

部署范围也有限。Chrome 和 Firefox 的新版本已经支持 ECH，但服务端的部署率还比较低。ECH 需要 DNS 基础设施（特别是 HTTPS 记录类型）配合，大规模普及还要时间。

DNS 污染也会连带影响。ECH 的公钥是通过 DNS 分发的，而 GFW 有成熟的 DNS 污染能力。DNS 查询拿不到正确的 ECH 公钥，客户端就启用不了 ECH。

所以 ECH 是一个正确的长期方向，但它主要解决的是 SNI 明文的问题，对付 TLS 指纹检测还是得靠 uTLS 和 Reality 这些方案。

## 检查自己的指纹

自己的代理连接有没有指纹泄露，最好亲自验证一下。

### 在线检测工具

可以先直接用浏览器打开 [ja3er.com](https://ja3er.com/)，记下页面显示的 JA3 指纹值，这就是你浏览器的真实指纹。（如果 ja3er.com 打不开，可以换成 [BrowserLeaks 的 TLS 页面](https://browserleaks.com/tls)，JA3 和 JA4 都会显示。）

**注意：开着代理再访问一次，网站看到的仍然是浏览器自己的指纹，测不出代理客户端的指纹。**

原因是浏览器和检测网站之间的那段 TLS，是从代理隧道里原样穿过去的。代理客户端用 uTLS 发出的那个 Client Hello，只出现在你和代理服务器之间，检测网站根本看不到。所以开不开代理，网站测到的都是浏览器的指纹，两次结果再一致，也说明不了 uTLS 模拟成功了。

这一步记下的浏览器指纹可以留着，下面抓包时拿来对照。另外 Chrome 会打乱扩展顺序，它的 JA3 每次都可能变，对照时看 JA4 更靠谱一些。

### Wireshark 抓包

那代理客户端真正发出去的指纹怎么看呢？可以用 [Wireshark](https://www.wireshark.org/) 在本地抓包。

这里我们打开 Wireshark，开始捕获网络流量。然后在过滤器里输入 `tls.handshake.type == 1`，只看 Client Hello 消息。想只看代理连接的话，后面再加上 `&& ip.addr == 你的服务器IP` 即可。

找到对应的那条，展开 Client Hello 的详细信息，逐一检查 Cipher Suites、Extensions、Supported Groups 这些字段（新版 Wireshark 在 Client Hello 的详情里还会直接给出 JA3 和 JA4 值）。

最后把代理连接的 Client Hello 和浏览器直连时的 Client Hello 对比一下，看有没有差异。两者一致或非常接近，说明 uTLS 模拟成功，你的代理连接在 JA3/JA4 这一层和浏览器分不出来。差得很明显，说明代理连接带着非浏览器指纹，有被识别的风险。

### 命令行工具

也有一些开源工具可以直接计算和显示 TLS 指纹，比如用 `curl` 配合支持 JA3 输出的代理服务器，或者用 `ja3` 和 `ja4` 的开源实现这类专门的 TLS 指纹分析工具（Salesforce 官方的 [ja3 仓库](https://github.com/salesforce/ja3) 在 2025 年 5 月 1 日已经归档，README 写明不再积极维护）。

如果检测结果显示指纹不匹配，检查一下代理客户端的配置，确认 `fingerprint` 参数设置正确，选的浏览器指纹模板也合适。

## 常见问题

uTLS 选哪个浏览器指纹最好？推荐 Chrome。Chrome 在全球浏览器市场里份额最高（超过 60%），选 Chrome 指纹，你的 TLS 连接在统计上看起来最“普通”，不会因为用了一个少见的浏览器指纹引起注意。Safari 或 Firefox 也能用，但这些浏览器份额低，如果某个 IP 同时发起大量看起来来自 Safari 的连接，在统计分析里可能就显得异常。另外 uTLS 里 Chrome 指纹的维护也最积极，通常最快跟上新版本。

不过选哪个模板，都改变不了 uTLS 是在“模仿”这一点。前面提到的 CVE-2026-27017 恰恰出在 Chrome 模板上，sing-box 文档也把 uTLS 整体标成了不推荐。对指纹特别敏感的场景，可以考虑直接用基于 Chromium 网络栈的 [NaiveProxy](/posts/naiveproxy/)。

不配置 `fingerprint` 参数会怎样？这要看客户端。sing-box 不启用 uTLS（`utls.enabled`）时，会用 Go 语言原生的 crypto/tls 库发起 TLS 连接。Xray-core 不一样，截至 2026 年 10 月，它的 [TLS 文档](https://xtls.github.io/config/transports/tls.html)写明 `fingerprint` 默认值是 `chrome`，只有显式设成 `unsafe` 才会回到 Go 原生 TLS。

只要用的是 Go 原生 TLS，连接就会带着一个典型的 Go 程序指纹，和任何主流浏览器都不一样。审查设备只要算一下指纹，就能看出对面是个 Go 程序。GFW 会不会因此封锁，公开证据有限，但没必要拿这个去赌。所以建议用 TLS 类协议的都明确设置这个参数，别依赖各个客户端的默认值。

JA3 指纹可以完全伪造吗？技术上可以，uTLS 能逐个字段构造 Client Hello，理论上可以精确复制任何浏览器的参数组合。但能做到多像，取决于几件事：uTLS 库里的浏览器指纹模板更新得及不及时，GREASE 这类随机化机制模拟得够不够真实，还有 TLS 握手后续阶段的行为和浏览器一不一致。

目前 uTLS 对 JA3 的模拟足够应付常见的检测系统，但研究者已经多次发现它和真实浏览器之间能区分开的地方（见上面 uTLS 一节）。以后也不排除出现更精细的检测手段，比如把 JA3 之外的握手行为特征放在一起综合分析。
