---
title: "Shadowsocks 2022 与 ShadowTLS：老协议的现代化改造"
date: 2026-10-19
updated: 2026-11-29
categories:
  - 协议与原理
tags:
  - Shadowsocks
  - ShadowTLS
  - 协议
  - 加密
  - 抗检测
  - Sing-box
excerpt: "Shadowsocks 2022 补上了旧版缺的重放防护，但密钥必须随机生成，两端时钟差超过 30 秒就连不上。ShadowTLS v3 借真实网站的 TLS 握手再套一层外壳，适合已有 Shadowsocks 面板和订阅的人，缺点是只承载 TCP。"
index_img: /images/posts/ss2022-shadowtls.svg
---

## 前言

Shadowsocks 2022（下文简称 SS-2022，规范编号 SIP022）和 ShadowTLS 经常被搭在一起用。旧版 Shadowsocks 在重放和主动探测上有缺口，SS-2022 把它补上了；ShadowTLS 再给它套一层外壳，看起来像正常的 HTTPS。

如果你手上已经有 Shadowsocks 节点，想升级到 2022 版，或者想给它加一层 TLS 外观，可以从头看下去。几个容易踩的坑也都写了：密钥不能随手写，两端时间差超过 30 秒就连不上，ShadowTLS 的版本号各家默认值还不一样。

内容对照的是 SIP022 等规范，以及 sing-box、mihomo 等实现。

## 旧版 Shadowsocks 留下的问题

Shadowsocks 的思路是“只加密、不伪装”。客户端和服务端共享一个密钥，连接里每个字节都是密文，没有任何明文协议头。

2022 版之前，它经历过两代加密方案。

第一代是流加密（Stream），典型方法是 `aes-256-cfb`、`chacha20-ietf`。密钥可以是任意口令，经 OpenSSL 的 `EVP_BytesToKey` 推导出来。它只有机密性，没有完整性，密文可以被篡改。2020 年公开的一类攻击还表明，服务端可能被当作“解密预言机”来利用。

第二代是 AEAD，典型方法是 `aes-128-gcm`、`chacha20-ietf-poly1305`。密钥来源和流加密一样，再用 HKDF-SHA1 派生会话子密钥。有了完整性校验，但规范没有规定重放防护，各家实现对异常输入的反应也不统一。

2022 版叫 AEAD-2022，方法名是 `2022-blake3-aes-128-gcm` 这种样子，密钥必须是随机生成的定长密钥，细节见下一节。

真正让旧版 Shadowsocks 陷入被动的，是 GFW 的主动探测。

2020 年 IMC 会议论文《How China Detects and Blocks Shadowsocks》记录了一个两阶段的流程：先根据连接首个数据包的长度和熵做被动筛选，再向可疑的服务器发探测。探测包有的是把截获的首包原样重放，有的是改动几个字节再重放，也有随机长度的。

研究者在实验期间记录到 5 万多次探测，来自约 1.2 万个中国境内 IP。重放最快在原始连接后不到 1 秒就出现，最慢的隔了 570 小时（快 24 天了），可见截获的数据能被保存很久。

服务端对这些探测的反应，只要和正常连接有一点差别，就会暴露身份。比如是不是在某个固定长度处断开，回的是 RST 还是 FIN。

论文给出的防御建议归纳起来有三条：只用带认证的 AEAD 加密，淘汰流加密；用时间戳加 nonce 记录做重放过滤，这样服务端不必无限期保存历史；出错时保持一致的反应，不要因为输入的长度或内容不同而表现不同。

Shadowsocks 2022 几乎就是把这三条逐条写进了规范。

节点被封的其他触发条件见 [为什么你的节点会被封](/posts/node-blocking-causes/)，GFW 整体的检测层次见 [GFW 工作原理全解](/posts/gfw-detection-overview/)。

## SS-2022 的设计：把防御建议写进规范

Shadowsocks 2022 版的规范是 SIP022（AEAD-2022 Ciphers），多用户扩展是 SIP023（Extensible Identity Headers），两份都发布在 shadowsocks.org。

### 加密方法与密钥长度

SIP022 里必须实现的是两个 AES 方法。`2022-blake3-aes-128-gcm` 的密钥和盐都是 16 字节，`2022-blake3-aes-256-gcm` 则都是 32 字节，两个都支持 EIH 多用户。

`2022-blake3-chacha20-poly1305` 是可选的，密钥和盐 32 字节，面向没有 AES 硬件指令的 CPU，不支持 EIH。

`2022-blake3-chacha12-poly1305`、`2022-blake3-chacha8-poly1305` 是减轮版本，同样可选，同样是 32 字节，也不支持 EIH。

再看实现。sing-box、Xray、mihomo 都支持两个 AES 方法和 `2022-blake3-chacha20-poly1305`；减轮的 chacha8 只在 shadowsocks-rust 等少数实现里见到；Surge 的文档只列出了两个 AES 方法。EIH 多用户在 shadowsocks-rust 和 sing-box 的源码里，都只对两个 AES 方法开放。

所以从兼容性看，选两个 AES 方法最稳妥。现代 x86 和大多数 ARMv8 处理器都带 AES 硬件加速，性能一般不是问题。

如果跑在没有 AES 指令的设备上（比如部分软路由、树莓派 4），可以考虑 `2022-blake3-chacha20-poly1305`。代价是这时用不了 EIH 多用户。

和旧版最大的区别在“密码”上：配置里填的“密码”，现在就是密钥本身。

旧版允许填任意字符串，再从它推导出密钥。SIP022 明确要求密钥是 base64 编码的随机字节，长度和方法严格对应，并规定实现“不得”再从口令派生密钥，包括 `EVP_BytesToKey`。

会话子密钥改用 BLAKE3 的密钥派生模式计算，上下文字符串是 `shadowsocks 2022 session subkey`，输入是“密钥 + 盐”。这一步取代了旧版的 HKDF-SHA1。

### 生成密钥

下面三种方式任选其一即可。长度按方法来：AES-128 填 16，AES-256 和 ChaCha20 填 32。

```bash
# OpenSSL：SIP022 规范中给出的方法
openssl rand -base64 16

# sing-box 自带的随机数生成器
sing-box generate rand --base64 16

# shadowsocks-rust：按方法名自动选择长度
ssservice genkey -m "2022-blake3-aes-128-gcm"
```

16 字节的密钥会得到一个 24 个字符、以 `==` 结尾的字符串，32 字节则是 44 个字符。

长度要严格对应。密钥短于要求时，实现会直接报错。个别实现能接受更长的密钥，但为了跨实现兼容，还是按方法生成正确的长度吧。

**密钥就是全部凭证，拿到它就能用你的节点。别贴进公开群聊、别截图，也别提交到代码仓库。**

另外，建议一台服务器配一个密钥。多台服务器共用同一个密钥的话，一处泄露就全部暴露。

### TCP：定长头、时间戳与盐值过滤

一条 SS-2022 TCP 连接的结构如下（每个加密块后面都跟着 16 字节的认证标签）：

```text
客户端 → 服务端
[盐 16 / 32 B]
[定长头：类型 1 B | 时间戳 8 B | 变长头长度 2 B]
[变长头：地址类型 | 目标地址 | 端口 2 B | 填充长度 2 B | 填充 0–900 B | 首段数据]
[长度块][数据块][长度块][数据块] ……

服务端 → 客户端
[盐 16 / 32 B]
[定长头：类型 1 B | 时间戳 8 B | 请求方的盐 16 / 32 B | 长度 2 B]
[数据块][长度块][数据块] ……
```

先看定长头。服务端读一个已知长度的块，就能完成认证。

规范要求盐和定长头一次写出、一次读入，避免通过分包大小泄露结构。认证失败时，服务端不得暴露自己读了多少字节，这一条直接针对按长度逐步试探的探测方式。规范还提醒，不要在还有未读数据时直接关闭套接字（那样会发出 RST），并给出了几种统一的关闭策略。

然后是时间戳。客户端在定长头里写入当前的 Unix 时间，服务端发现它和本机时间相差超过 30 秒，就按重放处理。

再是盐值过滤。服务端必须把收到的盐保存 60 秒，按“先解密、再校验时间戳、最后查盐”的顺序处理，并且禁止用布隆过滤器这类可能误判的结构。

为什么是 60 秒呢？时间戳已经把有效窗口限制在前后各 30 秒之内。窗口之外的重放被时间戳挡住，窗口之内的重放被盐值挡住，服务端不用无限期保存历史。前面论文建议的“时间戳加 nonce”，就是这个组合。

响应也和请求绑在了一起。服务端的响应头里带着客户端这次请求的盐，客户端能确认响应确实属于自己这条连接，录下来的响应没法挪到别的连接里重放。

还有填充。请求如果没有带首段数据，客户端必须加入非零长度的随机填充，避免出现长度固定的“空请求”。服务端则必须拒绝既没有数据、也没有填充的请求。

数据块也变大了。单个数据块的上限从旧版 AEAD 的 0x3FFF（16383 字节）提高到了 65535 字节，分块的开销更小。

### 时钟同步：最常见的“连不上”

容差只有 30 秒，所以客户端和服务端的系统时间都必须基本准确。

电脑和手机一般会自动对时，问题多出在 VPS、软路由和长时间离线的设备上。典型的症状是配置完全正确，连接却直接失败，服务端日志里出现时间戳错误。sing-box 的报错长这样：`bad timestamp: received …, diff …s`。

Linux 服务器上可以这样检查和开启对时：

```bash
# 查看时间与同步状态，关注 System clock synchronized 一行
timedatectl status

# 启用系统对时（需要 systemd-timesyncd 或 chrony 之类的服务）
sudo timedatectl set-ntp true

# 使用 chrony 时，查看与上游时间源的偏差
chronyc tracking
```

如果设备确实没法通过系统对时，可以用 sing-box 内置的 NTP 客户端。在配置顶层加一个 `ntp` 段并启用，它会把校准后的时间提供给 TLS、Shadowsocks 这些对时间敏感的协议，默认每 30 分钟同步一次。

```json
"ntp": {
  "enabled": true,
  "server": "time.apple.com",
  "server_port": 123,
  "interval": "30m"
}
```

### UDP：会话 ID 与包 ID

旧版 Shadowsocks 的 UDP 是“每个包单独加密”，服务端只能按来源地址区分会话。

SS-2022 给 UDP 设计了一个 16 字节的独立头，里面是 8 字节的会话 ID（Session ID）和 8 字节的包 ID（Packet ID）。会话 ID 由客户端随机生成，标识一个 UDP 会话；包 ID 是从 0 开始递增的计数器，用来防重放。

这 16 字节用预共享密钥做一次 AES 分组加密。包体则用“密钥 + 会话 ID”派生出的子密钥，做 AES-GCM 加密。

这样一来，服务端按客户端会话 ID 找到会话，不再看来源地址，同时记下最近一次通过校验的客户端地址。所以手机在 Wi-Fi 和移动网络之间切换时，UDP 会话可以接着用。

防重放靠滑动窗口。每个会话维护一个滑动窗口，重复或者太旧的包 ID 会被丢掉，只有通过头部校验之后才更新窗口。

会话 ID 也是双向的。服务端有自己的会话 ID，规范禁止把客户端会话 ID 拿来复用成服务端会话 ID。中继会话至少保留 60 秒。

ChaCha20 方法的 UDP 走另一套构造：直接用预共享密钥做 XChaCha20-Poly1305 加密，每个包带一个 24 字节的随机 nonce，会话 ID 和包 ID 挪进加密后的主头部。

### 多用户：EIH 可扩展身份头

旧版 Shadowsocks 做多用户，只能“一个端口一个密码”，或者让服务端挨个密钥去试着解密。

SIP023 引入了可扩展身份头（Extensible Identity Headers，EIH）。服务端有一个身份密钥（iPSK），每个用户有自己的用户密钥（uPSK），长度都和方法要求一致。

客户端用“iPSK 与盐派生出的身份子密钥”，对“uPSK 的 BLAKE3 哈希的前 16 字节”做一次 AES 加密，当作身份头放在盐后面。

服务端解开身份头，在哈希表里查到对应的用户，再用这个用户的密钥处理后续数据。

所以客户端的密码要写成用冒号拼起来的形式：`服务端身份密钥:用户密钥`。规范还允许多级中继，写成 `iPSK0:iPSK1:uPSK` 这样的链，每一层只认识下一层的身份。

sing-box 服务端这样写：

```json
{
  "type": "shadowsocks",
  "tag": "ss-in",
  "listen": "::",
  "listen_port": 8388,
  "method": "2022-blake3-aes-128-gcm",
  "password": "服务端身份密钥（16 字节 base64）",
  "users": [
    {
      "name": "alice",
      "password": "alice 的用户密钥（16 字节 base64）"
    }
  ]
}
```

alice 的客户端密码就写成 `服务端身份密钥:alice 的用户密钥`。Xray 和 Surge 的文档用的也是同样的 `服务端密钥:用户密钥` 格式。

再提醒一次，EIH 只在两个 AES 方法下能用，ChaCha20 方法不支持多用户。

## 它仍然是“全加密协议”

读到这里，SS-2022 看起来已经挺完善了。但它的设计边界也很清楚。

它的改进针对的是重放和主动探测这类“被人拿着数据来试探”的情况。“被人看一眼就起疑”这种被动识别，它没有专门的对策。

所谓全加密协议（fully encrypted protocol），是指连接从第一个字节起就是看起来完全随机的数据，没有任何明文协议头。早期这被当成优点，因为没有特征可抓。

2023 年 USENIX Security 论文《How the Great Firewall of China Detects and Blocks Fully Encrypted Traffic》表明，2021 年 11 月到 2023 年 3 月间，GFW 反过来把“随机”当成了特征。

它只看 TCP 连接里客户端发出的首个数据包。如果每字节平均置位比特数接近 4（像随机数据），可打印 ASCII 字符不够多，开头也不像 TLS 或 HTTP，就判定为可疑，并按约 26% 的概率逐条连接阻断。

具体的豁免规则、封锁范围和时间线之前写过，这里不再重复，见 [GFW 如何识别全加密流量](/posts/fully-encrypted-detection/)。

放到 SS-2022 身上，它的首包由随机盐加 AEAD 密文组成，统计上就是均匀的随机字节，正好落在这类规则覆盖的范围里。

SIP022 开篇就把“代理流量与随机字节流不可区分”写成了对抗 DPI 的设计目标。而 2021 年之后的被动识别，恰好把“看起来随机”本身当成了特征。

规范的改进集中在重放、主动探测和多用户上，没有针对这类被动识别的对策。头部 0–900 字节的填充能改变长度，但改变不了“看起来是随机数据”这一点。

论文测到的封锁只针对部分热门 VPS 网段，而且是概率性的。作者在论文工件附录里记录，2023 年 3 月 15 日的跟进测试显示，GFW 已经停止了对随机流量的动态封锁，之后没有公开测量证实它被重新启用。

所以裸 SS-2022 节点今天能用，并不能说明协议扛得住这类检测。审查方已经证明自己有能力、也愿意按“看起来随机”做被动封锁，而且随时可以重新启用。

把 SS-2022 和 VLESS+Reality 并列为“抗 DPI 最强”也就不准确了。SS-2022 在抗重放、抗主动探测上比旧版有实质改进，但在全加密流量的被动识别这一项上，和旧版 Shadowsocks 没有本质区别。逐项对照见 [GFW 如何识别全加密流量](/posts/fully-encrypted-detection/) 里“SS-2022 仍是全加密协议意味着什么”一节。

SS-2022 因此常常和外层方案搭配使用。要么让它躲进一层看起来像正常 TLS 的外壳里（ShadowTLS 就是干这个的），要么只在流量不经过审查边界的链路上用它，要么干脆换成本身就基于 TLS 的协议。

## ShadowTLS：先握手，再换芯

### 出发点

ShadowTLS 由开发者 ihciah 在 2022 年 8 月发布，项目简介是“把真实的 TLS 握手暴露给防火墙”。它的出发点有两个：一个是全加密协议越来越容易被被动识别，需要一个看起来像正常 HTTPS 的外壳；另一个是 TLS 白名单式的限制。

分析 ShadowTLS 的 FOCI 2023 论文提到，审查者可以只放行 SNI 或证书属于白名单域名的 TLS 连接，并引用了 2022 年一份在福建泉州遇到类似限制的用户报告。传统的 TLS 代理需要自己的域名和证书，域名一旦不在白名单里，就会被挡。

ShadowTLS 的思路是：握手阶段让客户端真的去和一个大网站（握手服务器）握手，握手完成后，再把连接切换成代理数据。审查者看到的 SNI、证书都来自那个真实网站，ShadowTLS 服务器自己不需要任何证书。

它本身不加密代理数据。项目 README 说明，ShadowTLS 不包含数据加密和代理请求封装，一般要搭配加密代理（通常是 Shadowsocks）使用，推荐在服务器上同时运行 Shadowsocks 服务端和 ShadowTLS 服务端，客户端也一样。

**握手之后的数据没有加密，实际部署时内层必须是自带加密的协议。**

### v3 的工作流程

客户端先构造一个 TLS ClientHello，SNI 填握手服务器的域名（比如某个大型网站）。32 字节的 SessionID 设成“28 字节随机数 + 4 字节 HMAC”，HMAC 用双方共享的 ShadowTLS 密码计算。

ShadowTLS 服务端收到后校验这 4 字节。校验不通过，就把整条连接按纯 TCP 方式转发给握手服务器，探测者拿到的是真实网站的完整响应。

校验通过的话，服务端把 ClientHello 转发给握手服务器，并接管返回方向：记下 ServerHello 里的 ServerRandom，给握手服务器发来的每个 ApplicationData 记录的内容做掩码，并在前面加上 4 字节 HMAC 标签。

客户端从这些标签确认对面确实是自己的 ShadowTLS 服务端，握手完成后开始发送代理数据。

切换之后，每个记录都是“5 字节 TLS 记录头 + 4 字节 HMAC + 数据”。两个方向分别用由 ServerRandom 加上 `C` 或 `S` 初始化的 HMAC，每个记录的标签还会参与下一个记录的计算。

任何一个记录校验失败（被篡改、乱序、截断拼接），接收方会立即发送 TLS 告警 `bad_record_mac`，然后正常关闭连接。这和真实 TLS 服务器收到坏记录时的反应一样。

### v1、v2、v3 的差异

| 版本 | 发布时间 | 客户端认证 | TLS 版本 | 主要缺陷 |
|------|---------|-----------|---------|---------|
| v1 | 2022 年 8 月（v0.1.x） | 无 | 仅 TLS 1.2 及以下 | 只假设审查者看握手；可被后续流量观察、主动探测和流量劫持识别 |
| v2 | 2022 年 10 月（v0.2.0） | 挑战-应答：客户端在首个应用数据记录前附 8 字节 HMAC | 开始支持 TLS 1.3 | 不防劫持；中间人可篡改握手后的数据，或把一个记录拆成两个来暴露协议；服务端无法隐蔽地证明自己 |
| v3 | 2023 年 2 月（v0.2.14 引入） | SessionID 内嵌 HMAC | 严格模式要求 TLS 1.3，非严格模式兼容 1.2 | 见下文“已知研究与维护状态” |

v1 只支持 TLS 1.2，原因很朴素：服务端得知道握手什么时候结束，才能切换去转发代理数据。

它靠 ChangeCipherSpec 和随后的 Finished 消息来判断。而 TLS 1.3 把这些握手消息都加密成了 ApplicationData 记录，服务端看不出来。

从 v2 起，改成用客户端附带的 HMAC 判断什么时候切换，所以能工作在 TLS 1.3 上。v3 又把 HMAC 扩展到了握手和之后的每一个记录。

FOCI 2023 论文《Chasing Shadows》分析的是 v0.1.4（v1），提出了几种识别方法。

被动方面，ShadowTLS 官方 Rust 客户端（v0.1.4）的 TLS 指纹，在 TLSFingerprint.io 收集的校园网数据里从没出现过，很可能是它独有的。论文当时建议改用 uTLS 一类的库，来模仿主流指纹。

主动方面只需要少量 TCP 连接。给服务器发明文 HTTP 请求时，它的反应和多数 TLS 服务器不一样。握手后发送非 TLS 记录或者认证失败的 ApplicationData 时，正常的 TLS 服务器多会回告警或者断开，ShadowTLS 却一声不吭。

研究者在全网扫描中找到约 1.5 万个行为类似 ShadowTLS 的主机。他们建议服务端只转发能通过共享密钥认证的记录，其余一律交给握手服务器，并和开发者合作修复。论文写明，从 v0.2.3 起这些主动探测已经不再有效。

v3 的逐记录 HMAC，正是这一思路的延续。

### v3 的防劫持设计

这里的“劫持”，指审查者不去探测服务器，直接在路径上把客户端的连接偷偷转给真实的握手服务器，看客户端接下来会做什么。

v2 的客户端没法确认对面是谁，被劫持之后照样发出代理数据，等于自曝身份。

v3 的对策是让服务端隐蔽地证明自己。只有真正的 ShadowTLS 服务端知道共享密码，才能给握手服务器的回包加上正确的 HMAC 标签并做掩码。

如果连接被劫持，客户端收到的就是真实网站的原始数据，没有正确的标签。客户端据此判定被劫持，不发送任何代理数据，改为发一个随机长度的普通 HTTP 请求，读完响应后正常关闭，把自己伪装成一次平常的网页访问。

审查者重放 ClientHello 也没用。没有密码，就算不出能让客户端接受的标签。

### 已知研究与维护状态

2025 年 5 月底，一个叫 Aparecium 的开源工具公开了，目标正是 ShadowTLS v3 和 REALITY。

按它 README 的描述，它利用的是 TLS 1.3 握手后的 NewSessionTicket 消息。基于 OpenSSL 的网站，通常在客户端 Finished 之后发两条 NewSessionTicket，两条长度相同。这两种协议当时在切换后都没有如实模仿这一点。

对 ShadowTLS，还可以看握手阶段的服务端 Finished 记录，有没有因为 HMAC 标签从 53 或 69 字节变成 57 或 73 字节。

README 提到，不发送 NewSessionTicket 的网站（文中举了 Google 为例）可以避开基于 NewSessionTicket 的那部分检测。但对 ShadowTLS，README 另外把 4 字节标签本身列为明显特征，认为这是 v3 的固有设计缺陷，并宣称它已经“死亡”。

注意，这是研究者发布的概念验证，不能据此认为 GFW 已经部署了同样的检测。

两边的后续并不对称。2025 年 6 月 8 日，Xray-core 发布 v25.6.8，点名致谢了 Aparecium。这个版本让 REALITY 服务端在启动时，用 Chrome 指纹去探测目标网站握手后记录的长度，之后的连接照此模仿。发布说明称这是对该问题的初步修复。

ShadowTLS 这边，4 字节标签是 v3 协议本身的设计，上游没有发布对应的修改。sing-box 依赖的 sing-shadowtls 库，最后一次提交在 2025 年 2 月，比 Aparecium 公开还早。sing-box、mihomo 之后有没有跟进，以各自的发布说明为准。

上游维护方面，截至 2026 年 10 月，ihciah/shadow-tls 最新的 Release 仍是 2023 年 12 月的 v0.2.25（仓库最后一次推送在 2025 年 4 月）。sing-box 和 mihomo 用的是各自的实现，跟着各自的版本更新。

## ShadowTLS 与 REALITY：同一个想法的两种实现

REALITY 和 ShadowTLS 都“借用”大网站的身份，经常被放在一起比。REALITY 的原理见 [VLESS + Reality 深度解析](/posts/vless-reality-deep-dive/)，这里只对比关键差异：

| 维度 | ShadowTLS v3 | REALITY |
|------|-------------|---------|
| 握手由谁完成 | 客户端与真实握手服务器完成真实握手，ShadowTLS 服务端只转发，并给转发的记录加 4 字节标签 | REALITY 服务端为每条连接拨号目标网站，参照其握手消息长度，自己以 TLS 1.3 服务端身份完成握手，向通过认证的客户端出示由“临时认证密钥”签发的“临时可信证书” |
| 是否需要自有证书或域名 | 不需要，客户端校验的就是握手服务器的真实证书 | 不需要，客户端用服务端公钥校验临时证书 |
| 客户端认证 | ClientHello 的 32 字节 SessionID 里嵌入 4 字节 HMAC | 客户端把版本号、时间戳和 shortId 写进 ClientHello 的 32 字节 SessionID，再用临时 x25519 密钥与服务端公钥协商、经 HKDF 派生出的密钥做 AES-GCM 加密（同样利用 SessionID 字段） |
| 握手后的数据 | 不再加密，只有 HMAC 完整性保护，必须内层再套 SS-2022 等加密协议 | 仍是标准 TLS 1.3 加密会话，内层 VLESS 不必再加密 |
| 未认证连接 | 以纯 TCP 方式转发给握手服务器 | 转发给目标网站，对外表现为端口转发 |
| 防劫持 | 回包 HMAC 证明服务端身份，客户端发现异常就转入伪装的普通访问 | 客户端能区分临时证书、真证书与无效证书，收到真证书时进入“爬虫模式” |
| TLS 版本 | 严格模式要求 TLS 1.3，非严格模式兼容 1.2 | 要求目标网站支持 TLS 1.3（及 H2） |
| 承载 UDP | 只承载 TCP | VLESS 可在 TCP 连接内承载 UDP |
| 主要实现 | ihciah/shadow-tls（Rust）、sing-box、mihomo（均含服务端）；Surge 等提供客户端 | Xray-core、sing-box、mihomo（均含服务端）；更多客户端支持 |
| 公开安全研究 | FOCI 2023 分析 v1（已修复）；2025 年 Aparecium 概念验证（上游未见对应修复） | 2025 年 Aparecium 概念验证；Xray-core v25.6.8（2025 年 6 月）起，服务端探测并模仿目标网站的握手后记录（官方称初步修复） |

有一点容易被忽略：两者都受“SNI 与 IP 不匹配”这个理论风险的影响。连接声称访问某个大型网站，目的 IP 却是一台普通 VPS。

FOCI 2023 论文评估过“按 SNI 重新解析并重定向连接”这种做法。在研究者的校园网数据里，约 1.1% 的连接会被它打断，作者认为对全部流量部署的代价太高。但这不代表这个维度永远安全。

TLS-in-TLS 特征也是两者都需要额外处理的。通过代理访问 HTTPS 网站时，内层还有一次 TLS 握手，它的长度和时序可能透过外层显现出来。

REALITY 自己的 README 就提醒，搭配 XTLS 之外的协议，会带来明显且已经被针对的 TLS-in-TLS 特征。ShadowTLS 和 SS-2022 都没有专门整形内层握手长度的机制，理论上同样面临这个问题。

AnyTLS 则是专门针对它设计的。它用可配置的分包与填充策略打乱内层握手的长度特征，并复用连接来降低延迟（见 [AnyTLS 项目说明](https://github.com/anytls/anytls-go)）。

握手服务器和目标网站的选择标准也差不多：支持 TLS 1.3、在当地能正常访问、离服务器近、流量大，见 [如何选择 SNI 伪装目标](/posts/sni-target-selection/)。

## 配置示例：SS-2022 + ShadowTLS v3

下面是 sing-box 服务端、sing-box 客户端和 mihomo 客户端的最小示例，字段名对照的是 sing-box 与 mihomo 的官方文档。

示例里的 `203.0.113.10` 是文档专用的保留地址，`www.example.com` 要换成你选定的握手服务器，所有密码都是占位文字。

### 准备工作

```bash
# 1. 生成 SS-2022 密钥（2022-blake3-aes-128-gcm 需要 16 字节）
sing-box generate rand --base64 16

# 2. 生成 ShadowTLS 密码（任意字符串即可，用随机值更稳妥）
sing-box generate rand --base64 16

# 3. 确认握手服务器支持 TLS 1.3（严格模式需要），输出中出现 TLSv1.3 即可
openssl s_client -connect www.example.com:443 -servername www.example.com -tls1_3 < /dev/null 2>/dev/null | grep -i "TLSv1.3"
```

两端的时间也要提前确认已经同步，原因见前面的时钟同步一节。

### 服务端（sing-box）

公网只开放 ShadowTLS 的 443 端口。Shadowsocks 入站只监听本机回环地址，由 ShadowTLS 入站通过 `detour`，把解开外壳后的连接直接交给它。

```json
{
  "log": {
    "level": "info"
  },
  "inbounds": [
    {
      "type": "shadowtls",
      "tag": "st-in",
      "listen": "::",
      "listen_port": 443,
      "version": 3,
      "users": [
        {
          "name": "user1",
          "password": "替换为 ShadowTLS 密码"
        }
      ],
      "handshake": {
        "server": "www.example.com",
        "server_port": 443
      },
      "strict_mode": true,
      "detour": "ss-in"
    },
    {
      "type": "shadowsocks",
      "tag": "ss-in",
      "listen": "127.0.0.1",
      "listen_port": 8388,
      "network": "tcp",
      "method": "2022-blake3-aes-128-gcm",
      "password": "替换为 16 字节 base64 密钥"
    }
  ],
  "outbounds": [
    {
      "type": "direct",
      "tag": "direct"
    }
  ]
}
```

`version` 是 ShadowTLS 的协议版本。它的默认值是 1，所以这里必须显式写 3。

`users` 是 v3 的用户列表（顶层的 `password` 字段只用于 v2）。

`handshake` 填握手服务器的地址和端口，服务器会为每条连接向它发起真实连接。

`strict_mode` 只对 v3 有效。开启后，握手服务器如果没有协商到 TLS 1.3，sing-box 会记录 `TLS 1.3 is not supported, will copy bidirectional`，然后退化成单纯转发，代理就用不了了。

`detour` 是监听字段之一，作用是把连接转交给指定的入站。Shadowsocks 和 ShadowTLS 入站都支持被这样注入 TCP 连接。

sing-box 的 Shadowsocks 入站会自动识别 UDP over TCP 请求，服务端不用额外配置。启动前可以先执行 `sing-box check -c config.json` 检查一下格式。

### 客户端（sing-box）

客户端反过来：Shadowsocks 出站负责加密，通过拨号字段 `detour` 交给 ShadowTLS 出站去建立连接。

```json
{
  "inbounds": [
    {
      "type": "mixed",
      "tag": "mixed-in",
      "listen": "127.0.0.1",
      "listen_port": 2080
    }
  ],
  "outbounds": [
    {
      "type": "shadowsocks",
      "tag": "ss-out",
      "server": "203.0.113.10",
      "server_port": 443,
      "method": "2022-blake3-aes-128-gcm",
      "password": "与服务端相同的 SS-2022 密钥",
      "udp_over_tcp": true,
      "detour": "st-out"
    },
    {
      "type": "shadowtls",
      "tag": "st-out",
      "server": "203.0.113.10",
      "server_port": 443,
      "version": 3,
      "password": "与服务端相同的 ShadowTLS 密码",
      "tls": {
        "enabled": true,
        "server_name": "www.example.com",
        "utls": {
          "enabled": true,
          "fingerprint": "chrome"
        }
      }
    },
    {
      "type": "direct",
      "tag": "direct"
    }
  ],
  "route": {
    "final": "ss-out"
  }
}
```

ShadowTLS 出站只承载 TCP（它的 UDP 接口直接返回错误）。需要 UDP 的话，在 Shadowsocks 出站开启 `udp_over_tcp`，把 UDP 封装进 TCP 即可。注意这个选项和 `multiplex` 冲突，两个只能选一个。

UDP over TCP 是 SagerNet 自定义的协议，不属于 Shadowsocks 标准，服务端必须同样支持。上面的 sing-box 服务端会自动识别，不用管。

`tls` 是必填项。`server_name` 必须和服务端 `handshake` 的域名一致，不然握手服务器返回的证书对不上，校验会失败。

uTLS 开不开是一个取舍。

不开的话，sing-box 用 Go 标准库完成握手，ClientHello 是 Go 程序常见的指纹，和主流浏览器不一样。（FOCI 2023 指出“指纹独特”的是早期 ihciah 官方 Rust 客户端 v0.1.4，论文当时建议改用 uTLS。）

开启后会模拟浏览器指纹。但截至 2026 年 10 月，sing-box 文档把 uTLS 标成了不推荐。理由是研究者多次发现它的指纹缺陷，浏览器各自的 TLS 栈很难靠复制 ClientHello 结构完全模仿，库本身缺乏积极维护。文档建议，真正需要抗指纹时改用 NaiveProxy。

指纹问题的来龙去脉见 [TLS 指纹识别](/posts/tls-fingerprinting/) 和 [NaiveProxy：用 Chromium 网络栈做代理](/posts/naiveproxy/)。

### 客户端（mihomo）

mihomo 在 Shadowsocks 代理上把 ShadowTLS 做成了插件（新版本还为 VMess、VLESS、Trojan、AnyTLS 提供了 `shadow-tls-opts`，并在 Shadowsocks 等入站监听器上支持 ShadowTLS 服务端）：

```yaml
proxies:
  - name: "ss2022-shadowtls"
    type: ss
    server: 203.0.113.10
    port: 443
    cipher: 2022-blake3-aes-128-gcm
    password: "与服务端相同的 SS-2022 密钥"
    udp: true
    udp-over-tcp: true
    udp-over-tcp-version: 2
    client-fingerprint: chrome
    plugin: shadow-tls
    plugin-opts:
      host: "www.example.com"
      password: "与服务端相同的 ShadowTLS 密码"
      version: 3
```

mihomo 源码中 `plugin-opts` 的 `version` 默认是 2，同样必须显式写 3。

`client-fingerprint` 写在代理顶层，是 TLS 客户端指纹。`plugin-opts` 里另有一个 `fingerprint` 字段，那是证书指纹校验，两个别搞混了哦。

`udp-over-tcp-version` 不写时默认是 1。sing-box 服务端两个版本都能识别，这里显式写 2，是为了和 sing-box 客户端保持一致。

Surge 也支持在 TCP 类代理上追加 `shadow-tls-password`、`shadow-tls-sni`、`shadow-tls-version` 参数。v3 从 iOS 5.5.0 和 Mac 5.0.3 起支持，而且 v3 必须填写 `shadow-tls-sni`。

`shadow-tls-version` 不写时默认是 2，用 v3 必须显式写 `shadow-tls-version=3`（sing-box 默认 1，mihomo 和 Surge 默认 2，三家并不统一）。

Surge 不支持 sing-box 的 UDP over TCP。需要 UDP 时，可以用 Shadowsocks 策略的 `udp-port` 参数（iOS 5.14.0 / Mac 5.9.0 起），让 UDP 直接发到服务端另一个 Shadowsocks UDP 端口，这个端口要对公网开放。

这时服务端的 Shadowsocks 入站需要另外监听公网 UDP，不能再像上面的示例那样只在回环地址上监听 TCP。细节以 Surge 官方手册为准。

### 验证与排障

客户端启动后，先确认能通过本地端口访问外网：

```bash
curl -x http://127.0.0.1:2080 -I https://www.google.com
```

Windows 上请在 PowerShell 里改用 `curl.exe -x http://127.0.0.1:2080 -I https://www.google.com`。Windows PowerShell 5.1 里的 `curl` 是 `Invoke-WebRequest` 的别名，不认这些参数（名字一样，东西完全不同）。而 Windows 10（1803 版）起，系统已经自带了真正的 `curl.exe`。

连不上的时候，可以按现象对一下。

服务端日志出现 `bad timestamp`：一般是两端时间差超过了 30 秒。开启系统对时，或者用 sing-box 的 `ntp` 即可。

启动时报密钥错误：一般是密钥长度和方法对不上，或者把普通口令当成了密钥。按方法重新生成一个就行。

客户端连不上，看起来像是在和真实网站通信：一般是两端 ShadowTLS 版本不一致（sing-box 默认 1，mihomo 插件和 Surge 默认 2），或者密码不同。服务端认证失败后，就把连接转给了握手服务器。两端都显式写 `3`，再核对一遍密码。

服务端日志提示 `TLS 1.3 is not supported`：开了严格模式，但握手服务器只协商到 TLS 1.2。换一个支持 TLS 1.3 的握手服务器即可。

证书校验失败：客户端的 `server_name` / `host` 和服务端 `handshake` 的域名不一致，改成一样的。

TCP 正常、UDP 不通：ShadowTLS 只承载 TCP。客户端开启 UDP over TCP 即可，前提是服务端实现了 SagerNet UoT（比如上面的 sing-box 服务端）。shadowsocks-rust 等服务端不支持，开启后 UDP 反而完全不通。Surge 改用 `udp-port`。

能用但明显变慢：每条连接都多了一次 TLS 握手，服务端还要去连握手服务器。选一个离 VPS 近的握手服务器。

更通用的排查步骤见 [节点连不上？系统排查流程](/posts/connectivity-checklist/)。

## 什么时候选它，什么时候选别的

SS-2022 + ShadowTLS 是一个能用的组合，但不是唯一的选择。各种方案的完整横向对比见 [主流代理协议横向对比](/posts/protocol-comparison/)。

新建自用节点，希望客户端兼容面广、资料多，更适合 VLESS + REALITY。它只有一层协议，握手后是真 TLS 加密，Xray、sing-box、mihomo 等都支持得很广。

已经有一套 Shadowsocks 体系（面板、订阅、客户端习惯），只想给它加一层 TLS 外观，那 SS-2022 + ShadowTLS 改动最小，内层还是熟悉的 Shadowsocks。代价在 UDP 上：要么依赖服务端支持 UDP over TCP，要么另开公网 UDP 端口。

主力客户端是 Surge，又想要 TLS 外观的，可以用 SS-2022 或 Snell 搭配 ShadowTLS。Surge 手册直接支持在 TCP 类代理上叠加 ShadowTLS v3。

在意 TLS-in-TLS 特征的，选 VLESS + REALITY + Vision，或者 AnyTLS，两者都有针对内层握手的处理机制。

网络对 UDP 友好、追求带宽的，选 Hysteria2 这类 QUIC 协议，见 [Hysteria2 与 TUIC](/posts/quic-protocols/)。ShadowTLS 只承载 TCP，UDP 得绕一层。

流量不经过审查边界的链路，用裸 SS-2022 就行。简单、开销小，全加密特征在这类链路上不构成问题。

不过中转线路里哪一段会经过审查边界，要看线路类型，见 [直连 vs 中转 vs CDN](/posts/line-types-explained/)。别想当然地认为“走了中转就安全”。

另外，别把协议当成唯一的防线。IP 信誉、端口、流量行为同样会触发封锁，准备备用节点比反复更换协议更重要。

还有，用哪个实现，就跟踪哪个实现的更新。ShadowTLS 上游自 2023 年底以来没有发布新版本，相关研究还在出现，使用时多留意 sing-box、mihomo 等实现的发布说明。

## 常见问题

SS-2022 的密钥能像以前一样写成好记的密码吗？不能。SIP022 要求密钥是长度固定的随机字节，以 base64 形式填写，实现不得再从口令派生密钥。随手写的字符串，要么长度不对直接报错，要么在个别实现里被处理成另一个值，和别的客户端不兼容。按方法生成对应长度的密钥即可，比如 `openssl rand -base64 16`、`sing-box generate rand --base64 16`（AES-256 与 ChaCha20 方法改成 32），或者 `ssservice genkey -m "2022-blake3-aes-128-gcm"`（按方法名自动选长度）。

服务器时间差多少会连不上？规范规定时间戳和本机时间相差超过 30 秒就按重放处理，sing-box 等实现也是按 30 秒判断。注意客户端和服务端两边的时间都要准：VPS 时钟漂移、手机手动改过时间、软路由开机后没有对时，都会导致连接失败。用 `timedatectl status` 检查服务器，再用 NTP 保持同步即可。

ShadowTLS 能单独用，不套 Shadowsocks 吗？不应该。ShadowTLS 握手后的数据只有 HMAC 完整性保护，没有加密，项目 README 也说明它一般需要搭配加密代理。内层不一定非得是 Shadowsocks（Surge 用户常搭配 Snell），但必须是自带加密的协议。另外内层选 SS-2022（别用旧版 AEAD），还能继续拿到它的重放防护。

握手服务器怎么选，能直接用 REALITY 的 dest 吗？多数情况下可以。适合做 REALITY dest 的网站（支持 TLS 1.3、在当地可正常访问），通常也满足 ShadowTLS 严格模式的要求。选择标准基本相同：支持 TLS 1.3、在当地可正常访问、离 VPS 近、本身流量大，可以参考 [如何选择 SNI 伪装目标](/posts/sni-target-selection/)。

注意，ShadowTLS 服务端会为每条连接向握手服务器发起真实连接（REALITY 服务端同样会为每条连接拨号 dest），所以握手服务器离 VPS 越远，握手延迟越高。

另外，Aparecium README 提到，不发送 NewSessionTicket 的网站（如 Google）可以避开它基于 NewSessionTicket 的那部分检测。但对 ShadowTLS v3 来说，握手阶段转发的记录会因为 HMAC 标签多出 4 字节，这一点和握手服务器发不发 NewSessionTicket 无关。README 正是据此宣称 v3“死亡”，所以换握手服务器消除不了这个特征。

网上教程（包括本站 SNI 选择一文里的例子）给出的域名只能当作起点，最好从中挑和 VPS 同地区、同网络、自己验证过的站点。大量节点共用同一个 SNI 会不会形成可检测的统计特征，目前没有公开测量，属于推测。

用了 ShadowTLS，节点就不会被封了吗？不会。ShadowTLS 让流量在握手层面看起来像在访问大网站，但 IP 信誉、SNI 与 IP 不匹配、流量规模与行为、TLS-in-TLS 特征这些维度依然存在，学术界和社区也已经公开过针对它的检测思路。它只能降低被识别的概率，没法消除。封锁的常见触发条件见 [为什么你的节点会被封](/posts/node-blocking-causes/)。

已经在用旧版 AEAD 的 Shadowsocks，需要马上迁移吗？如果节点直接暴露在审查边界上，建议尽早迁移。旧版 AEAD 缺少规范级的重放防护，而 IMC 2020 论文记录的重放类探测，正是利用这个缺口来确认服务器身份的。迁移时要同时升级服务端和所有客户端，重新生成定长密钥，并确认客户端支持 `2022-blake3-*` 方法（较老的客户端可能不支持）。如果只是把 SS-2022 换上去，仍然裸奔在热门 VPS 网段上，那全加密流量被动识别的风险依旧存在，这一点心里要有数。

自建这套方案有哪些法律与安全风险？在中国大陆，未经许可经营 VPN 或代理服务属于违法行为，已有经营者被追究刑事责任、判处有期徒刑的公开报道。个人使用同样存在法律风险，被查处时常被援引《计算机信息网络国际联网管理暂行规定》第六条、第十四条，给予警告或罚款。请自行了解并评估所在地的法律法规。VPS 服务商的服务条款也可能限制代理用途，违规可能导致停机或封号。

安全方面，SS-2022 密钥和 ShadowTLS 密码等同于节点的全部凭证，分享配置时一定要隐去真实 IP 和密钥。服务器只开放必要的端口，Shadowsocks 入站只监听回环地址，软件及时更新。

## 外部参考

- Shadowsocks 规范：[SIP022 AEAD-2022 Ciphers](https://shadowsocks.org/doc/sip022.html)、[SIP023 Extensible Identity Headers](https://shadowsocks.org/doc/sip023.html)、[旧版 AEAD 规范](https://shadowsocks.org/doc/aead.html)
- Shadowsocks 实现：[shadowsocks-rust](https://github.com/shadowsocks/shadowsocks-rust)、[Xray Shadowsocks 入站文档](https://xtls.github.io/en/config/inbounds/shadowsocks.html)
- ShadowTLS：[ihciah/shadow-tls 仓库](https://github.com/ihciah/shadow-tls)、[ShadowTLS v3 协议设计](https://github.com/ihciah/shadow-tls/blob/master/docs/protocol-v3-en.md)、[ShadowTLS Releases](https://github.com/ihciah/shadow-tls/releases)
- sing-box 文档：[Shadowsocks 入站](https://sing-box.sagernet.org/configuration/inbound/shadowsocks/)、[Shadowsocks 出站](https://sing-box.sagernet.org/configuration/outbound/shadowsocks/)、[ShadowTLS 入站](https://sing-box.sagernet.org/configuration/inbound/shadowtls/)、[ShadowTLS 出站](https://sing-box.sagernet.org/configuration/outbound/shadowtls/)、[监听字段](https://sing-box.sagernet.org/configuration/shared/listen/)、[TLS](https://sing-box.sagernet.org/configuration/shared/tls/)、[UDP over TCP](https://sing-box.sagernet.org/configuration/shared/udp-over-tcp/)、[NTP](https://sing-box.sagernet.org/configuration/ntp/)
- mihomo 与 Surge：[mihomo Shadowsocks 配置](https://wiki.metacubex.one/config/proxies/ss/)、[mihomo Shadowsocks 入站监听器（含 shadow-tls）](https://wiki.metacubex.one/config/inbound/listeners/ss/)、[Surge TLS 参数（含 Shadow TLS）](https://manual.nssurge.com/policies/tls.html)、[Surge Shadowsocks 策略（含 udp-port）](https://manual.nssurge.com/policies/shadowsocks.html)
- REALITY：[XTLS/REALITY](https://github.com/XTLS/REALITY)、[Xray-core v25.6.8 发布说明](https://github.com/XTLS/Xray-core/releases/tag/v25.6.8)
- AnyTLS：[anytls-go 项目说明](https://github.com/anytls/anytls-go)
- 研究论文与工具：[How China Detects and Blocks Shadowsocks（IMC 2020）](https://gfw.report/publications/imc20/en/)、[How the Great Firewall of China Detects and Blocks Fully Encrypted Traffic（USENIX Security 2023）](https://gfw.report/publications/usenixsecurity23/en/)、[该论文的工件附录（含 2023 年 3 月跟进测试）](https://www.usenix.org/system/files/usenixsecurity23-appendix-wu-mingshi.pdf)、[Chasing Shadows: A security analysis of the ShadowTLS proxy（FOCI 2023）](https://petsymposium.org/foci/2023/foci-2023-0002.php)、[Aparecium](https://github.com/ban6cat6/aparecium)

站内相关文章：

- [GFW 如何识别全加密流量](/posts/fully-encrypted-detection/)
- [VLESS + Reality 深度解析](/posts/vless-reality-deep-dive/)
- [如何选择 SNI 伪装目标](/posts/sni-target-selection/)
- [主流代理协议横向对比（2026）](/posts/protocol-comparison/)
