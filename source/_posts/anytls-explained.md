---
title: AnyTLS 技术原理与适用场景
date: 2026-05-10
updated: 2026-11-29
categories:
  - 协议与原理
tags:
  - AnyTLS
  - 协议
  - TLS
  - 抗检测
index_img: /images/posts/anytls-explained.png
excerpt: "AnyTLS 用服务端自己的证书完成普通 TLS 握手，再靠可随时更换的分包和填充策略打乱内层握手长度，不借任何网站的身份。客户端支持和实战经验都远不如 Reality，目前适合用 mihomo、sing-box 又在意 TLS-in-TLS 特征的人做备选。"
mermaid: true
---

## 前言

AnyTLS 是一个比较新的代理协议，sing-box 和 mihomo 都已经支持。

如果你在节点列表里看到它，又不清楚它和 Reality 差在哪、该选哪个，可以看看这篇。

## TLS-in-TLS 问题

我们通过 TLS 隧道代理去访问一个 HTTPS 网站时，其实有两层 TLS。

外层是客户端和代理服务器之间的 TLS 连接，内层是客户端经过代理、和目标网站建立的 TLS 连接。加密隧道里又套了一层加密隧道，这就是所谓的 TLS-in-TLS。

麻烦出在内层 TLS 握手上。它的数据包有很明显的长度和时序特征。

GFW 的深度包检测（DPI）系统虽然解不开外层 TLS，但可以分析加密数据包的长度序列，推断里面是不是还套着一个 TLS 会话。一条“普通的 HTTPS 连接”里如果老是出现符合 TLS 握手模式的包长分布，审查者就有理由怀疑它是代理。

已有的应对方案里，Xray 的 `xtls-rprx-vision` 会对内层握手包做 padding，把长度特征打破；Reality 则由服务端自己完成 TLS 握手，让外层连接看起来属于一个真实网站。

[AnyTLS](https://github.com/anytls/anytls-go) 给了第三种思路。它本身就是一个跑在 TLS 上的独立代理协议，在会话层用可配置的分包和填充策略打乱内层握手的长度特征，而且这套策略服务端可以随时换。

## AnyTLS 是什么

AnyTLS 是 [anytls 项目](https://github.com/anytls/anytls-go)提出的一种代理协议，官方的 anytls-go 是它的参考实现。

项目 README 里说，它试图缓解嵌套的 TLS 握手指纹（TLS in TLS）问题，特点是灵活的分包和填充策略、连接复用（降低代理延迟），以及简洁的配置。

它和 Reality 都想让代理流量更难被识别，但用的方法差得很远。

Reality 在 TLS 握手阶段下功夫。客户端用目标站的 SNI 发起握手，REALITY 服务端自己以 TLS 1.3 服务端的身份把握手做完。

通过认证的客户端，拿到的是由“临时认证密钥”签发的“临时可信证书”。没通过认证的连接（包括主动探测）会被转发到目标网站，看到的是目标站的真证书。握手成功以后，代理数据只在客户端和你的服务器之间传。

AnyTLS 在 TLS 里面的流量形态上下功夫。它不借用任何网站的身份，也不和任何“目标网站”建立连接。

客户端和 AnyTLS 服务端完成一次普通的 TLS 握手，服务端出示的是它自己的证书。然后客户端用密码认证，再在 TLS 上面跑一个带帧格式的会话层，按填充策略对前若干个数据包做分包和填充。

所以两者管的地方不一样：Reality 管的是“这条 TLS 连接看起来属于谁”，AnyTLS 管的是“TLS 里面跑的流量长什么样”。

## 工作原理

### TLS 握手与认证

客户端先和 AnyTLS 服务端建立一条标准的 TLS 连接，服务端出示的是它自己的证书（参考实现默认用自签证书）。

AnyTLS 的协议参数本身不包括 TLS 参数。证书、SNI、客户端指纹这些，都在各个实现的 TLS 配置里单独设定（所以具体怎么填，要看你用的那个实现的文档）。

握手完成后，客户端马上发认证请求：密码的 SHA-256 哈希（32 字节），后面跟一段长度可变的填充 padding0。

服务端校验失败的话，会关闭连接，或者回落（fallback）到 HTTP 服务。

### 会话复用

认证通过后，双方进入会话层。

会话里的每一帧由四部分组成：命令（1 字节）、streamId（4 字节）、数据长度（2 字节）和数据。

客户端开启新会话时，先发一个 `cmdSettings`，上报版本、客户端名称和填充策略的 MD5。

然后每条代理连接用 `cmdSYN` 打开一个 stream，第一个 `cmdPSH` 带上 SOCKS 地址格式的目标地址。之后用 `cmdPSH` 传数据，用 `cmdFIN` 关闭。UDP 则借助 sing-box 的 udp-over-tcp v2 来传。

客户端必须复用会话。新建会话之前，先看看有没有空闲的会话，按照“优先复用最新的会话，优先清理最老的会话”的原则来管理。

这样后面的代理连接就不用再走一次 TLS 握手，延迟更低。

### 分包、填充与转发

填充策略（padding scheme）是按客户端写入的包序号来定义的。

拿默认策略来说，`stop=8` 表示只处理第 0 到第 7 个包。第 0 个包是认证包，之后每个包按策略规定的长度范围来切分。用户数据不够长，就用 `cmdWaste` 帧补足，接收方读完直接丢掉。

客户端一开始用默认策略。服务端发现客户端上报的 MD5 和自己的不一样，就会通过 `cmdUpdatePaddingScheme` 下发新策略。

服务端读出目标地址以后，向实际目标发起连接，然后转发数据。整个过程画出来是这样的：

```mermaid
sequenceDiagram
    participant C as 代理客户端
    participant S as AnyTLS 服务端
    participant D as 实际访问目标
    participant G as GFW

    C->>S: TLS 握手(服务端出示自己的证书)
    Note over G: 看到: 一条普通的 TLS 连接
    C->>S: sha256(密码) + padding0
    C->>S: cmdSettings + cmdSYN + cmdPSH(目标地址)
    Note over C,S: 前若干个包按填充策略分包, 数据不足时补 cmdWaste

    S->>D: 连接目标地址并转发
    D->>S: 返回响应
    S->>C: cmdPSH(响应数据)
    Note over C,S: 新的代理连接优先复用空闲会话, 不必重新握手
```

### 和传统 TLS 代理的区别

Trojan、VLESS + TLS 这类传统的 TLS 代理，握手完成后直接在 TLS 里传原始的代理数据。

外层 TLS 加密以后，内容确实看不到。但通过代理访问 HTTPS 网站时，内层 TLS 握手的长度和时序，会透过外层的记录长度显露出来。

AnyTLS 多出来的就是会话层的分包和填充。前若干个包被切成策略规定的长度，还插进了填充帧，内层 ClientHello 等握手消息的长度就不再和外层记录的长度直接对应。而且策略可以由服务端随时更换。

它不改变外层是一条普通 TLS 连接这件事，也不伪装成某个特定网站。

## 和 Reality 的对比

两者都是为了不让 GFW 认出代理流量，但技术思路差别很大。

### 伪装层次

| 维度 | Reality | AnyTLS |
|------|---------|--------|
| 处理重点 | 外层 TLS 握手（借用真实网站的身份、抵抗主动探测） | TLS 内部的流量形态（内层握手长度） |
| 证书使用 | 服务端自行完成握手，向通过认证的客户端出示“临时可信证书”；未通过认证的连接被转发到目标站，看到的是真证书 | 服务端自己的证书（由 TLS 配置决定，参考实现默认自签） |
| 与目标站的关系 | 为每条连接拨号目标站作参考，认证通过后不再与其交换数据 | 不连接任何目标站 |
| 数据传输阶段 | VLESS 等代理数据（加密），可配合 Vision 处理内层握手 | 带帧格式的会话层，按填充策略分包、填充，并复用连接 |
| 认证失败时 | 连接被转发到目标站 | 关闭连接或回落到 HTTP 服务 |

### 抗检测能力

Reality 在 TLS 握手阶段伪装得非常完整。SNI 指向真实网站，客户端指纹由 uTLS 模拟浏览器，主动探测的人会被转到目标站，拿到的是真证书。

但握手完成、进入数据传输阶段以后，流量内容就完全是代理数据了。如果 GFW 在握手后对流量做深度统计分析（比如和同一目标站的正常流量比差异），理论上存在被识别的可能。

另外，连接长时间挂着，却几乎不和 dest 站点交换 HTTP 数据，这种行为模式本身也可能引起注意。

AnyTLS 这边，内层握手的长度特征被分包和填充打乱了，填充策略还能随时换。

它也有自己的风险。外层就是一条普通的 TLS 连接，服务端证书、SNI 和服务器 IP 经不经得起审视，完全取决于你自己怎么部署。

官方 [FAQ](https://github.com/anytls/anytls-go/blob/main/docs/faq.md) 自己列出的已知弱点还有不少：TLS over TLS 比普通 h2 请求需要更多握手往返；下行流量没有处理；TLS 握手后的第一个 RTT 内，常有三个以上的包几乎同时发出；额外开销让包长整体偏大，而且缺少小包。

还有一条：服务端不是 HTTP 服务器，仍然可能存在主动探测问题。

### 一个比喻

Reality 像是在一栋知名大楼门口，安排了一位只认暗号的接待员。

门卫（GFW）看到的，是有人在拜访这栋知名大楼。说对暗号的人被领进你自己的房间；说不出暗号的人，被直接引到大楼真正的前台，看到的一切都是真的。

但进了房间以后，你干什么就和大楼本身没关系了。要是有人跟着你看你在楼里的活动，可能会发现不对劲。

AnyTLS 像是开了一家普通的店，门面就是你自己的，不冒充任何人。

它的功夫花在进出货的打包方式上：把货按不同尺寸重新分装，再塞点填充物，让门外的人没法从箱子大小判断里面装的是什么。但门面本身可不可疑，就得你自己打理了。

两边的流程放在一起，大概是这样：

```mermaid
flowchart TB
    subgraph Reality["Reality 的伪装策略"]
        R1[客户端以目标站 SNI 发起握手] --> R2[服务端自行完成握手<br/>出示临时可信证书]
        R2 --> R3[认证通过, 切换到代理模式]
        R3 --> R4[纯代理数据传输]
        style R4 fill:#fff3cd
    end

    subgraph AnyTLS["AnyTLS 的伪装策略"]
        A1[与 AnyTLS 服务端完成普通 TLS 握手] --> A2[发送密码哈希完成认证]
        A2 --> A3[会话层多路复用]
        A3 --> A4[按填充策略分包与填充]
        style A4 fill:#d4edda
    end
```

## 优势

### 加密和外观交给成熟的 TLS 实现

AnyTLS 不自己设计加密，加密全交给外层 TLS，这也是它名字的由来。

证书、SNI、ClientHello 指纹这些，都交给 sing-box、mihomo 等实现的 TLS 配置来处理。所以它可以直接用上这些实现已有的 uTLS 指纹、ECH 等能力。

### 流量特征可以更换

填充策略没有写死在协议里。默认策略只是一个示例，服务端可以通过 `cmdUpdatePaddingScheme` 把新策略推给客户端。

官方 FAQ 的看法是，实现成本低、又容易改变的流量特征，更有可能达到阻碍审查研究的目的。

### 缓解 TLS-in-TLS 握手指纹

传统的 TLS 代理在加密隧道里传的数据，可能带着内层 TLS 握手那种很有特征的包长序列。

AnyTLS 用分包和填充策略打乱前若干个包的长度，内层 TLS 握手的长度特征就不再直接暴露。

注意项目自己的用词是“缓解”。前面说的 TLS over TLS 额外开销还在，包长整体偏大、缺少小包的问题照样存在。

### 连接复用

多条代理连接共用同一个会话，新连接优先复用空闲会话。这样不用每次都重新做 TLS 握手和认证，代理延迟就低一些。

## 劣势与局限

### 外层身份得自己处理

AnyTLS 不借用任何网站的身份，服务端证书和客户端的 SNI 都要你自己配。

anytls-go 的示例服务端和客户端默认采用不安全的配置（自签证书，并且假设你不会遭遇 TLS 中间人攻击）。

**日常使用应该换成 sing-box、mihomo 等实现，并且把证书配好。**

想隐藏 SNI 的话，mihomo 文档建议搭配 ECH、ShadowTLS 等方案（两者站内都写过，见 [ECH](/posts/ech-future/) 和 [ShadowTLS](/posts/ss2022-shadowtls/)）。同时它明确表示，不支持 AnyTLS + Reality 的组合。

Reality 会把没通过认证的连接转发给真实网站。AnyTLS 认证失败时只会关闭连接，或者回落到 HTTP 服务，所以抵抗主动探测的能力，要看这部分怎么配。

### 性能开销

填充帧本身就是额外的流量，会话层的帧头也有少量开销。

不过填充只作用于开头的若干个包，连接复用又能少建几次 TLS 连接，日常使用中流量和延迟上的开销会被摊薄。

相比之下，Reality 握手完成后就不再和 dest 站点交换数据，数据传输阶段的开销和普通 TLS 代理几乎一样。

### 部署复杂度

AnyTLS 的基本配置其实很简单。

服务端只需要监听地址、密码和 TLS 证书，客户端填服务器地址、密码和 SNI 即可。不用像 Reality 那样挑选目标站、生成密钥对。

真正的门槛在填充策略上。默认策略只是示例，官方也没法保证默认参数不被墙；想自己定制策略，就得搞懂它的语法，以及它对流量形态有什么影响。

### 成熟度与生态

AnyTLS 还是一个比较新的项目，生态远不如 Reality 成熟。

Reality 已经集成在 [Xray-core](https://github.com/XTLS/Xray-core) 里，大量面板和管理工具都支持，社区经验丰富，排障资料也相对充足。AnyTLS 在这些方面还处在早期，遇到问题能参考的资料有限。

官方的 anytls-go 也明确把自己定位成参考实现，目标是演示协议细节，不打算做生产级客户端。日常使用推荐 sing-box、mihomo 等第三方实现。

## 客户端支持

sing-box 和 mihomo 都同时带了 AnyTLS 的服务端和客户端，iOS 上的几款客户端也已经跟进：

| 客户端 | 支持状态 | 备注 |
|--------|---------|------|
| [sing-box](https://github.com/SagerNet/sing-box) | 已支持 | 1.12.0 起提供 AnyTLS 入站与出站，包含服务端和客户端 |
| [Clash.Meta / mihomo](https://github.com/MetaCubeX/mihomo) | 已支持 | 包含服务端和客户端，配置见 [mihomo 文档](https://wiki.metacubex.one/config/proxies/anytls/)；不支持与 Reality 组合 |
| Shadowrocket / Stash / Loon | 已支持 | Shadowrocket 2.2.65 起；anytls-go 未验证这些客户端对规范细节的处理 |
| Xray-core | 不支持 | Xray 使用自己的 Reality 方案 |
| V2Ray | 不支持 | 无集成计划 |

总的支持范围比 Reality 小得多。你用的客户端如果不支持 AnyTLS，那 Reality 仍然是更务实的选择。各平台具体哪些客户端能用，可以看 [2026 各平台代理客户端推荐清单](/posts/client-recommendations-2026/)。

## 选 Reality 还是 AnyTLS

两者适合的场景不一样。

大多数人默认选 Reality 即可（没有特殊的抗检测需求的话，它已经足够安全）。它的客户端兼容面和社区资料都比 AnyTLS 多得多，几乎所有主流客户端都支持，不用操心兼容性。

看重稳定性的，也建议选 Reality。它已经经过多年大规模部署和多轮 GFW 升级的考验，长期表现有更多实际经验可以参考。

运维精力有限的话，Reality 也更省心：不需要自己买域名、配证书，社区经验丰富，遇到问题容易找到解决办法。

在意 TLS-in-TLS 特征、平时又主要用 mihomo、sing-box 系客户端的，可以考虑 AnyTLS。它的分包和填充策略专门针对内层握手长度，策略还能由服务端随时更换。

想做技术探索和研究的，也可以拿 AnyTLS 试试，它代表了一种值得关注的新方向。

另外，愿意自己处理外层身份的，也可以考虑 AnyTLS。它不提供 Reality 那种“借用真实网站身份”和对主动探测的转发，证书、SNI，以及要不要搭配 ECH 等，都得自己决定，所以要确认自己有足够的技术能力和时间。

### 决策参考

拿不准的话，就按这张图走一遍吧：

```mermaid
flowchart TD
    Start([选择传输方案]) --> Q1{是否在意<br/>TLS-in-TLS 握手特征?}
    Q1 -->|否| Q2{客户端是否支持 AnyTLS?}
    Q1 -->|是| Q3{是否有足够的<br/>技术能力和运维资源?}
    Q2 -->|否| Reality[推荐 Reality]
    Q2 -->|是| Q4{是否愿意承担<br/>额外的性能开销?}
    Q3 -->|否| Reality
    Q3 -->|是| Q4
    Q4 -->|否| Reality
    Q4 -->|是| AnyTLS[可以尝试 AnyTLS]

    style Reality fill:#d4edda,stroke:#28a745
    style AnyTLS fill:#cce5ff,stroke:#007bff
```

## 常见问题

AnyTLS 经过实战验证了吗？它还是一个比较新的项目，实战经验远不如 Reality 丰富。Reality 发布以来已经经历了多轮 GFW 升级的考验，社区攒下了大量部署和调优经验。AnyTLS 的长期抗检测表现，还需要时间和更多用户的实际使用来验证。所以在生产环境里，建议把 AnyTLS 当备选方案，别当唯一方案。

AnyTLS 能和 VLESS 搭配着用吗？一般不会这么用。AnyTLS 本身就是一个完整的代理协议，自带密码认证、目标地址格式和多路复用，在 [sing-box](https://github.com/SagerNet/sing-box) 和 [mihomo](https://github.com/MetaCubeX/mihomo) 里都是独立的入站、出站类型，没法当成传输层套在 VLESS 外面。它能调整的是外层 TLS，比如证书、SNI、客户端指纹，或者按 mihomo 文档的建议搭配 ECH、ShadowTLS 来隐藏 SNI。协议细节建议直接看 [anytls-go 的协议文档](https://github.com/anytls/anytls-go/blob/main/docs/protocol.md)。

AnyTLS 需要像 Reality 那样选目标站吗？不需要哦。AnyTLS 不连接任何目标站，服务端出示的是自己的证书，所以也不存在“目标站被封，代理跟着受影响”的问题。要关心的是服务器 IP 本身有没有被封，以及主动探测者连上来时会看到什么样的证书和响应。如果你想要的是借用大网站 TLS 身份的效果，那是 Reality 的思路，可以看 [VLESS + Reality 深度解析](/posts/vless-reality-deep-dive/) 和 [如何选择 SNI 伪装目标](/posts/sni-target-selection/)。

AnyTLS 和 NaiveProxy 有什么区别？两者都想让代理流量更难被识别，但走的路不一样。NaiveProxy 用 Chromium 的网络栈来生成流量，从协议栈层面保证流量特征和真实浏览器一致。AnyTLS 不模拟浏览器，它在自己的会话层用分包和填充策略处理内层握手的长度特征（官方 FAQ 把 naiveproxy 列为流量形态与分类研究方面的参考项目）。NaiveProxy 的方案更“彻底”，但部署更复杂：客户端带着一整套 Chromium 网络栈（官方提供预编译版本，自己从源码构建就要编译 Chromium 的部分代码），服务端一般要用带 forwardproxy 插件的 Caddy（它的 README 里也提到可以用 HAProxy 做前端）。AnyTLS 相对轻量，不过前面也说了，它在下行流量、发包时序这些方面还有没处理的弱点。NaiveProxy 的原理之前单独写过，见 [NaiveProxy：用 Chromium 网络栈做代理](/posts/naiveproxy/)。

## 相关链接

- [anytls-go](https://github.com/anytls/anytls-go)：AnyTLS 协议的参考实现
- [AnyTLS 协议文档](https://github.com/anytls/anytls-go/blob/main/docs/protocol.md)：认证、帧格式与填充策略的规范
- [sing-box](https://github.com/SagerNet/sing-box)：包含 AnyTLS 服务端与客户端
- [mihomo](https://github.com/MetaCubeX/mihomo)：包含 AnyTLS 服务端与客户端
- [Xray-core](https://github.com/XTLS/Xray-core)：VLESS + Reality 的主要实现
- [REALITY](https://github.com/XTLS/REALITY)：Reality 协议项目
