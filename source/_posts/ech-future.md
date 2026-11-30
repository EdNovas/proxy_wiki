---
title: ECH（Encrypted Client Hello）：未来能解决问题吗
date: 2026-05-10
updated: 2026-11-29
categories:
  - GFW 与审查
tags:
  - ECH
  - TLS
  - 加密
  - GFW
  - SNI
index_img: /images/posts/ech-future.png
excerpt: "ECH 已成为 RFC 9849，但公钥要靠加密 DNS 获取，2025 年的测量里 GFW 封掉了 Firefox 默认的 Cloudflare DoH，浏览器发出的仍是明文 SNI。外层 SNI 统一是 cloudflare-ech.com，用 ECH 本身就藏不住，翻墙眼下还得靠 Reality。"
mermaid: true
---

## 前言

TLS 握手里的 SNI 是明文的，GFW 就是靠它判断你在访问哪个网站。ECH（Encrypted Client Hello）要解决的正是这个问题，它把 Client Hello 里的敏感部分整个加密掉。

很多人一听“加密 SNI”，就觉得以后能直接翻墙了。实际情况没那么乐观，ECH 现在在国内基本用不起来，离它真正派上用场也还差好几个条件。

## 明文的 SNI

TLS 是用来防窃听、防篡改的。在 TLS 1.3 里，握手完成以后的数据全部是加密的，外面的人读不到任何应用层内容。问题出在握手过程本身。

握手的第一步，客户端先给服务器发一条 Client Hello。里面带着一大堆连接参数，其中有个字段叫 SNI（Server Name Indication），作用是告诉服务器“我要连的是哪个域名”。

同一个 IP 上挂着好几个域名的时候，服务器得靠 SNI 挑出对应的 TLS 证书，所以这个字段少不了。

但 SNI 是明文发送的。

所以路上的任何中间设备（ISP、防火墙、GFW）都能直接读到你要访问的域名，哪怕后面的通信内容全是加密的。

对 GFW 来说，这个审查点十分顺手：不用解密任何东西，读一下握手阶段的明文字段就行；可以精确到域名来过滤和封锁；对性能的影响也极小，适合大规模部署。

SNI 过滤本来就是 GFW 封锁特定网站的主要手段之一。你和一个被封的域名建立 TLS 连接时，GFW 读到 SNI，就会主动发 RST 包把连接掐断。

TLS 保护了通信内容，“你在和谁通信”这件事它是不管的，问题的根子就在这里。

## ECH 是什么

ECH 是一项 TLS 扩展，由 IETF 推进，标准草案叫 `draft-ietf-tls-esni`，2026 年 3 月已经正式发布为 [RFC 9849](https://www.rfc-editor.org/rfc/rfc9849)。

它的前身叫 ESNI（Encrypted SNI），只加密 SNI 这一个字段，设计上有局限。ECH 把加密范围扩大到整个 Client Hello 的敏感部分，算是 ESNI 的全面升级版。

ECH 想做的就一件事：让网络中间设备没法从 TLS 握手里看出你要连哪儿。

具体做法是把原来的一条 Client Hello 拆成两层。外层叫 Outer Client Hello，明文发送，里面放一个打掩护用的 SNI，一般指向 CDN 的域名。内层叫 Inner Client Hello，是加密的，真实的 SNI 和其他敏感的握手参数都放在这里。

这样一来，中间设备只能看到外层那个掩护域名，看不出你实际要访问的是哪个网站。

## 工作原理：双层 Client Hello

ECH 要靠一个提前分发好的公钥才能运转。

### 密钥获取

客户端发起 TLS 连接之前，要先查目标域名的 DNS HTTPS 记录（也叫 SVCB 记录），拿到它的 ECH 配置。配置里有服务器的 ECH 公钥，加密内层 Client Hello 用的就是它。ECH 配置怎么放进 DNS，单独出了一份标准，是 [RFC 9848](https://www.rfc-editor.org/rfc/rfc9848)。

比如查 `example.com` 的 DNS HTTPS 记录，可能会返回类似这样的结果：

```
example.com.  IN HTTPS 1 . alpn="h2" ech="AEX+..."
```

里面的 `ech=` 字段就是 ECH 的公钥配置。

### 握手流程

整个握手过程大概是这样：

```mermaid
sequenceDiagram
    participant C as 客户端
    participant DNS as DNS 服务器
    participant CDN as CDN / 前端服务器
    participant S as 目标服务器

    C->>DNS: 查询 example.com 的 HTTPS 记录
    DNS-->>C: 返回 ECH 公钥配置

    Note over C: 用 ECH 公钥加密<br/>Inner Client Hello

    C->>CDN: Outer Client Hello<br/>SNI = cdn.example.net（掩护）<br/>+ 加密的 Inner Client Hello<br/>（真实 SNI = example.com）

    Note over CDN: 解密 Inner Client Hello<br/>获取真实 SNI

    CDN->>S: 转发连接到目标服务器
    S-->>C: Server Hello + 完成握手

    Note over C,S: 后续通信完全加密
```

外层 SNI 只是个掩护。中间设备看到的是 CDN 的域名（图里的 `cdn.example.net`），真实的目标域名它看不到。

内层是加密的。真实的 SNI 和其他敏感参数都用 ECH 公钥加密过，只有前端服务器能解开。

这套东西还依赖 DNS。ECH 公钥是靠 DNS HTTPS 记录分发的，所以 DNS 这一步也得加密，比如用 DoH、DoT，不然 DNS 查询本身就把域名暴露了，公钥也可能在半路被篡改。

## 浏览器支持

截至目前，Firefox 从 118 开始支持 ECH，119 起默认启用。早期版本必须开 DoH 才会用 ECH，129 起也能通过系统 DNS 拿到 ECH 配置（macOS 上仍然要开 DoH）。Chrome 从 117 开始支持（需要打开安全 DNS），Edge 跟着 Chromium 内核走，支持情况和 Chrome 基本一致。

Safari 目前还没有默认启用 ECH，2025 年 FOCI 上的一篇论文写的是 Safari 打算以后支持。

注意 ECH 要配合加密 DNS（DoH 或 DoT）才有意义。这个很好理解，DNS 查询要是明文的，路上的人直接从 DNS 查询里就能看到你要访问的域名，还能篡改返回结果，把 ECH 公钥删掉。加密 DNS 之前写过，这里不再展开，见 [加密 DNS](/posts/encrypted-dns/)。

服务端也得支持 ECH。目前推得最积极的是 Cloudflare：按它的官方文档，免费套餐的域名默认开启 ECH，付费套餐可以在后台自行开关。Cloudflare 上所有网站共用同一个外层 SNI，`cloudflare-ech.com`。

## GFW 的应对

ECH 就是为了藏 SNI，审查方自然要想办法让它用不起来。

ECH 的前身 ESNI，GFW 用的是最直接的办法。根据 [GFW Report 的报告](https://gfw.report/blog/gfw_esni_blocking/en/)，从 2020 年 7 月底开始，GFW 看到 Client Hello 里带 ESNI 扩展（`0xffce`）就丢包，之后同样的连接还会被继续封 120 或 180 秒。当时 ECH 用的扩展编号并没有被封。

ECH 现在的扩展类型编号是 `0xfe0d`（十进制 65037）。它出现在 Client Hello 的扩展列表里，而扩展列表本身是明文的。按理说 GFW 可以照搬对付 ESNI 那一套：不用解密，只看扩展列表里有没有 `0xfe0d`，有就丢包或者发 RST。

但这一招现在不好用了。Chrome 和 Firefox 就算没有拿到 ECH 配置，也会在 Client Hello 里带上一个 GREASE ECH 扩展（内容是随机填的，RFC 9849 专门设计了这个机制，用来给真正的 ECH 打掩护）。按 `0xfe0d` 一刀切，等于把这两个浏览器的 HTTPS 流量全封了。

前面提到的那篇 FOCI 2025 论文，[Encrypted Client Hello (ECH) in Censorship Circumvention](https://petsymposium.org/foci/2025/foci-2025-0016.php)，专门测了中国、伊朗、俄罗斯怎么对付 ECH。

2025 年 3 月在国内的测量里，GFW 并没有直接封带 ECH 扩展的 Client Hello。它卡的是 DNS 这一步：Firefox 默认的 Cloudflare DoH 服务器被 GFW 按 SNI 封掉，TLS 和 QUIC 都封了；另一个默认的 NextDNS 有一个解析 IP 被黑洞。

浏览器连不上加密 DNS，就拿不到 ECH 配置（改走明文 DNS 也不行，被封域名的查询本来就会被污染），最后发出去的只是普通的 TLS 握手，SNI 照样是明文的。论文作者倾向于认为，这是 GFW 有意选择靠封加密 DNS 来挡住 ECH。

俄罗斯的做法更直接：TSPU 设备看到 ECH 扩展，再加上外层 SNI 是 `cloudflare-ech.com`，就把这个 Client Hello 丢掉，而且只对 Cloudflare 的 IP 段生效。

论文的结论是，ECH 在这三个国家默认都用不了。注意这是 2025 年 3 月、单个测量点的结果，GFW 的策略随时可能变。

另外，ECH 握手被拦下来以后，浏览器能不能退回普通 TLS 呢？RFC 9849 的要求是不能退回未加密的 Client Hello（退回去 SNI 就又露出来了），所以这种情况下结果一般就是连不上。

## ECH 藏不住的东西

有人可能会问：ECH 不是把内层加密了吗，审查方凭什么还能认出来？

因为 ECH 有两个特征是藏不住的。

一个是扩展标识本身。TLS Client Hello 的格式是固定的：先是协议版本、随机数、加密套件列表，然后是扩展列表。每个扩展的类型编号和长度这些元数据都是明文。

ECH 加密的只是扩展的内容（即内层 Client Hello），这个扩展在不在，谁都看得见。只不过有 GREASE ECH 在，单看有没有 `0xfe0d`，分不出是真 ECH 还是浏览器随手填的掩护，还得配合第二个特征。

另一个是外层 SNI。就算不看扩展标识，外层 Client Hello 的 SNI 指向 CDN 域名，这本身就是一个可以检测的特征，审查方可以拿它做关联分析。

外层 SNI 用的 CDN 域名一般就那么几个固定值（Cloudflare 上就是 `cloudflare-ech.com` 这一个）。大量不同用户、不同 IP 的连接都用同一个外层 SNI，这种流量模式和正常的 CDN 访问有可以分辨的差异。俄罗斯就是靠这个外层 SNI，把真 ECH 和 GREASE 区分开的。

所以 ECH 加密了 SNI 的内容，但藏不住“我在用 ECH”这件事。在现阶段，用 ECH 本身就是一个可以被识别、被封锁的特征。

## ECH 与 Reality 的路线差异

ECH 和 VLESS + Reality 都想解决 SNI 暴露的问题，但思路完全不同。

| 对比维度 | ECH | Reality |
|---------|-----|---------|
| 方法论 | 正面解决：加密 SNI | 侧面绕过：借用合法网站的证书和 SNI |
| 标准化 | IETF 标准（RFC 9849），主流浏览器支持 | 非标准，代理社区自研 |
| 是否依赖 CDN | 是，需要 CDN 支持 ECH（目前大规模部署的基本只有 Cloudflare） | 否，独立运行 |
| GFW 可检测性 | 高：外层 SNI 固定，还依赖可以被封的加密 DNS | 低：流量与正常 HTTPS 几乎无法区分 |
| 适用场景 | 通用的隐私保护 | 专门的审查规避 |
| 部署方式 | 浏览器 + 服务端 + 加密 DNS | 代理客户端 + 代理服务端 |

ECH 走的是正面突破。它想靠加密从根上消除 SNI 暴露，是一个协议层面的方案。它要保护的是所有用户的连接隐私，绕过审查只是其中一部分。

Reality 走的是侧面迂回。它不依赖 ECH，让代理服务器伪装成一个完全合法的 HTTPS 网站。代理连接的 SNI 填的就是那个网站的域名，TLS 握手用的也是那个网站的真实证书。GFW 看到的是一个完全正常的 HTTPS 连接，没有什么异常特征。Reality 的细节之前写过，这里不再重复，见 [VLESS + Reality 详解](/posts/vless-reality-deep-dive/)。

在 ECH 现在国内用不起来的情况下，Reality 显然更实用，所以现阶段要翻墙，博主还是建议用 Reality 这类方案。但长远来看，ECH 要是能普及，整个格局会被彻底改变。

## 当 ECH 变成默认行为

ECH 现在卡在一个典型的先有鸡还是先有蛋的问题上。

用 ECH 的人太少，审查方直接封 ECH 也不影响正常流量；一封，能用 ECH 的人就更少；用的人更少，ECH 就更难推广。

这个僵局理论上有一个破解点：ECH 成为 TLS 的默认行为。

设想一下这样的场景：所有主流浏览器默认开 ECH，所有主流 CDN 和网站服务器默认支持 ECH，所有 TLS 连接都带 ECH 扩展。

那时候封锁 ECH 就等于封锁所有 HTTPS 连接，整个互联网的 HTTPS 通信都会中断。GFW 总不能把所有 HTTPS 都断掉吧，这个代价它承受不起。

GREASE ECH 其实已经在往这个方向走了，现在按扩展一刀切，代价就已经很高。

这和 HTTPS 自己的普及过程很像。早年只有银行和电商网站用 HTTPS，那时候封 HTTPS，影响范围有限。等 HTTPS 成了所有网站的默认选项，封 HTTPS 就等于封整个互联网，任何审查系统都接受不了。

ECH 也得走同样的路，从少数网站支持的可选功能，变成所有网站默认开启的标准行为。

### 普及还要很久

标准这一关算是过了。原来一直是草案的 `draft-ietf-tls-esni`，2026 年 3 月已经发布为 RFC 9849，配套的 DNS 分发方式也发布为 RFC 9848。

服务端部署很慢。除了 Cloudflare，其他 CDN 和服务商对 ECH 的支持进度参差不齐。

加密 DNS 是前提。ECH 得配合 DoH/DoT 才有意义，而加密 DNS 本身在很多地区也受限制（国内就是这么把 ECH 挡住的）。

企业网络有阻力。很多企业靠 SNI 做流量审查和安全监控，它们不一定愿意放弃这个能力。

还有兼容性问题。一些老旧的中间设备（防火墙、负载均衡器）可能处理不好 ECH 扩展，导致连接失败。

乐观估计，ECH 变成 TLS 生态的默认行为可能还要数年时间。在这段过渡期里，ECH 对翻墙的实际作用有限。

## 常见问题

ECH 和 ESNI 有什么区别？ESNI 是 ECH 的前身，只加密 Client Hello 里的 SNI 字段。ECH 是全面升级，加密的是整个内层 Client Hello，SNI、ALPN 这些敏感参数都在里面。ESNI 已经被废弃，由 ECH 取代了。

为什么 ECH 需要加密 DNS？ECH 的公钥是通过 DNS HTTPS 记录分发的。DNS 查询要是明文的，GFW 一来可以读 DNS 查询和响应，知道你要访问哪个域名；二来可以篡改 DNS 响应，把 ECH 公钥删掉，让客户端用不了 ECH。所以必须配合 DoH 或 DoT 用。反过来，加密 DNS 本身被封的话，ECH 也一样用不起来。

现在用 ECH 能绕过 GFW 吗？基本不能。按上面那篇论文 2025 年 3 月的测量，Firefox 默认的加密 DNS 在国内被封了，拿不到 ECH 配置，连接最后还是普通 TLS，SNI 照样暴露。论文作者也测到，换一个没被封的加密 DNS 能让 ECH 跑起来，但能用 ECH 的基本只有 Cloudflare 上的网站，而且这只是某个时间点的测量结果，别把它当成长期可用的办法。

ECH 对日常隐私有帮助吗？有的。在没有主动审查封锁的网络里，ECH 确实能有效防止 ISP 和其他中间设备通过 SNI 看你在访问什么。关注隐私的话，ECH 加上加密 DNS 是一个有意义的组合。

Reality 协议未来会被 ECH 取代吗？短期内不会。两者要解决的问题有交集，但不完全一样：ECH 是通用的隐私保护标准，Reality 是专门为审查规避设计的方案。就算 ECH 完全普及了，代理协议也还有存在的价值，只是在对付 SNI 暴露这件事上，Reality 的这个优势可能就没那么关键了。

## 延伸阅读

- [ECH 标准（draft-ietf-tls-esni，现已发布为 RFC 9849）](https://datatracker.ietf.org/doc/draft-ietf-tls-esni/)
- [Cloudflare ECH 介绍博客](https://blog.cloudflare.com/encrypted-client-hello/)
- [REALITY 项目](https://github.com/XTLS/REALITY)
- [Encrypted Client Hello (ECH) in Censorship Circumvention](https://petsymposium.org/foci/2025/foci-2025-0016.php)：FOCI 2025 论文，测量了中国、伊朗、俄罗斯对 ECH 的封锁
- [Exposing and Circumventing China's Censorship of ESNI](https://gfw.report/blog/gfw_esni_blocking/en/)：GFW Report 2020 年关于 ESNI 封锁的报告
