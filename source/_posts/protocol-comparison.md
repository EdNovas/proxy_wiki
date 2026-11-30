---
title: 主流代理协议横向对比（2026）
date: 2026-05-10
updated: 2026-11-29
categories:
  - 协议与原理
tags:
  - 协议
  - VLESS
  - Reality
  - VMess
  - Shadowsocks
  - Trojan
  - Hysteria2
  - 对比
excerpt: 裸 VMess 早就不推荐，QUIC 在不少运营商那里也常被限速，SS 2022 和 Trojan 在审查不严的地区通常足够。入门选 VLESS + Reality（不需要域名和证书），追求带宽再备一个 Hysteria2，隐蔽性要求极高再上 XHTTP。
mermaid: true
index_img: /images/posts/protocol-comparison.webp
---

## 前言

网上的协议对比，大多只给一句“推荐用 XX”，很少讲为什么。可不同协议在不同网络环境下差别很大，所以每个协议的设计思路也得搞懂。

这里把 Shadowsocks、VMess、VLESS + Reality、Trojan、Hysteria2、NaiveProxy、VLESS + XHTTP 放在一起，从加密方式、抗检测能力、性能、部署难度四个方面比一比，刚入门的和自己搭节点的都可以看看。

GFW 的检测能力一直在变（详见 [GFW 工作原理全解](/posts/gfw-detection-overview/)）。裸 VMess 早就不推荐了（2021 到 2023 年全加密流量被大面积封过），QUIC 在不少运营商那里也常被限速，指望靠某一个“最强协议”一劳永逸，已经行不通了。

比较稳的做法是搞清楚每个协议强在哪、弱在哪，再按自己的网络环境搭配着用。这样环境变了，你也能自己判断该换哪个。

## 协议概览

| 协议 | 传输层伪装 | 抗主动探测 | 抗流量分析 | 性能开销 | 部署复杂度 |
|------|-----------|-----------|-----------|---------|-----------|
| Shadowsocks (2022) | 无 | 较强 | 中等 | 低 | 简单 |
| VMess | 无 | 弱 | 中等 | 中等 | 简单 |
| VLESS + Reality | TLS 伪装 | 强 | 较强 | 低 | 中等 |
| Trojan | 真实 TLS | 中等 | 中等 | 中等 | 中等 |
| Hysteria2 | QUIC 伪装 | 中等 | 中等 | 低 | 简单 |
| NaiveProxy | 浏览器栈 | 强 | 较强 | 中等 | 复杂 |
| VLESS+XHTTP+Reality | TLS 伪装（内层 HTTP） | 强 | 强 | 中等 | 复杂 |

表里的评估是按 2026 年中的 GFW 状态来的。检测策略一直在变，这些结论也可能跟着变。

![代理协议技术栈对比](/images/inline/protocol-stack.png)
*图片来源：[TorGuard](https://torguard.net/)*

## 各协议解析

### Shadowsocks (2022 Edition / AEAD-2022)

Shadowsocks 的思路是做一个轻量的加密代理：不做伪装，只加密转发。它不打算让流量看起来像 HTTPS 或者别的什么协议，只靠加密让审查者解析不了内容。

早期版本（stream cipher、AEAD）有两个严重的安全缺陷。一个是重放攻击：审查者录下一段加密流量，再原样发给服务器，看服务器怎么响应，就能判断它是不是 Shadowsocks 服务。另一个是主动探测：审查者直接往疑似 SS 的端口发特意构造的数据包，根据服务器的错误响应确认协议类型。

AEAD-2022，即 Shadowsocks 2022 Edition，把这两个问题都补上了。重放攻击这边，靠的是基于时间戳的重放过滤。

TCP 只在每条流开头的定长头里带时间戳，服务端按 ±30 秒校验，并把收到的盐保存 60 秒用来去重。UDP 则是每个包都带时间戳，另外还有会话 ID 和递增的包 ID，配合滑动窗口过滤重放。

主动探测这边，认证失败的请求，服务器不再返回任何有辨识度的错误响应。[SIP022 规范](https://shadowsocks.org/doc/sip022.html)还要求不能暴露服务端读取了多少字节。

这里规范特别提醒了一点：带着没读完的数据直接关闭连接，会发出 RST。探测者一个字节一个字节地试，就能据此推算出服务端读了多少字节，所以不能简单地“静默关闭”。

规范给的做法是让关闭行为保持一致。要么把 `SO_LINGER` 设为零超时后关闭（不管读了多少都发 RST），要么调用 `shutdown(SHUT_WR)`，一直读到 EOF 再关闭（统一发 FIN）。这样主动探测就没有依据了。

SS 2022 适合对延迟敏感的用法（比如游戏加速、实时通信），以及网络环境相对宽松、审查力度不大的地区。如果你的线路质量好，ISP 也不对加密流量做针对性干扰，SS 2022 仍然是性价比最高的选择。它和 ShadowTLS 搭配的用法之前写过，见[Shadowsocks 2022 与 ShadowTLS](/posts/ss2022-shadowtls/)。

### VMess

VMess 是 V2Ray 项目的原生协议，自带加密和身份认证。它用 UUID 当用户标识，数据用一套自定义的加密方案传输。

VMess 是 2015 年前后随 V2Ray 一起出来的，在当时是个合理的选择。但按 2026 年的标准看，它的安全性和抗检测能力都已经落后了。GFW 识别 VMess 的准确率很高，就算是审查不严的时候，也可能被标记。

更要紧的是，VLESS + Reality 在各方面都是 VMess 的上位替代：更安全、更难检测，性能也更好。所以现在不再推荐 VMess，如果你还在用，强烈建议尽快迁移。这段演进的来龙去脉见[从 VMess 到 VLESS：协议演进史](/posts/vmess-to-vless-evolution/)。

### VLESS + Reality

VLESS + Reality 是当前最受推荐的协议组合，工作原理之前写过，这里不再重复，见[VLESS + Reality 深度解析](/posts/vless-reality-deep-dive/)。

VLESS 本身是一个极简的代理协议。它去掉了 VMess 里多余的那层加密（TLS 已经加过密了），只留下最基本的认证和数据传输。Reality 则是 TLS 伪装这一层的一次大创新。

Trojan 这类传统的 TLS 伪装，需要你有一个真实的域名，再配上对应的 TLS 证书。Reality 的思路是借用目标网站的身份来伪装，你不用自己申请任何证书，也不用有任何域名。

具体来说，探测者连过来，会被转给目标网站，拿到的是目标站的真证书；通过认证的客户端拿到的，则是 Reality 用临时密钥签发的临时证书（TLS 1.3 里证书是加密传输的，GFW 看不到是哪一张）。

对当前大多数用户来说，它就是最佳选择。不管是自己用还是给别人提供服务，VLESS + Reality 在安全性和易用性之间平衡得最好。除非你有特殊的带宽需求（考虑 Hysteria2），或者对隐蔽性有极端的要求（考虑 VLESS + XHTTP + Reality），否则默认选它即可。

### Trojan

Trojan 的设计目标是让代理流量完全模仿正常的 HTTPS 流量。它直接跑在 TLS 层上面，用的是 Let's Encrypt 这类 CA 签发的真实 TLS 证书，代理数据走标准的 TLS 加密通道。

缺点也出在这里。你得有域名，还要申请、维护 TLS 证书。Let's Encrypt 的证书每 90 天就要续期，官方还宣布了要再缩短：2027 年 2 月起默认 64 天，2028 年 2 月起 45 天。

TLS 指纹也仍然可以被分析，见[TLS 指纹与 uTLS](/posts/tls-fingerprinting/)。域名本身还可能被 DNS 污染或者 SNI 封锁，域名一旦暴露，整个节点就失效了。

### Hysteria2

[Hysteria2](https://hysteria.network/) 是一个基于 QUIC（HTTP/3 底下那层传输协议）的高性能代理协议。前面几个都跑在 TCP 上，Hysteria2 走的是 UDP 路线，算是新一代的协议。更多 QUIC 协议的分析见[基于 QUIC 的代理协议](/posts/quic-protocols/)。

它利用 QUIC 的多路复用和 0-RTT 握手来实现低延迟连接，还内置了一套自定义的拥塞控制算法 Brutal，在丢包率比较高的线路上也能维持比较高的传输速率。

它适合网络允许 UDP、又对带宽要求高的场景，比如流媒体、下大文件、视频通话。如果你的运营商对 UDP 友好，线路质量又一般（丢包较高），Hysteria2 的 Brutal 拥塞控制能带来明显好于 TCP 协议的体验。

**但一定要准备一个 TCP 协议当后备方案。**

### NaiveProxy

[NaiveProxy](https://github.com/klzgrad/naiveproxy) 的方案十分大胆：直接嵌入 Chromium 的网络栈来处理代理流量。从 TLS 握手到 HTTP/2 连接管理，NaiveProxy 发出的每一个包都和真正的 Chrome 浏览器完全一致（毕竟它用的就是 Chrome 的代码嘛）。

缺点是编译和维护成本极高，客户端的选择也极其有限。对大部分用户来说，它相对 VLESS + Reality 的抗检测优势并不明显，维护成本却高出很多。编译和客户端支持的细节见[NaiveProxy：用 Chromium 网络栈做代理](/posts/naiveproxy/)。

### VLESS + XHTTP + Reality + XMUX

这是目前代理协议技术栈的“天花板”组合。它在 VLESS + Reality 的基础上又往前走了一步：用 XHTTP 传输层把代理数据装进普通的 HTTP 请求里传，再用 XMUX 实现连接的多路复用。

注意这些 HTTP 请求都在 Reality 的 TLS 里面。线路上的审查者看到的仍然是 TLS 连接，看不到里面的请求。XHTTP 在线路上起作用的是流量形态：请求和响应默认带随机长度的填充，上下行还可以拆开走，能让包长和时序没那么规律。

缺点是部署复杂度在所有方案里最高，客户端支持有限，对维护的人技术水平要求也比较高。配置和常见的坑见[VLESS + XHTTP + Reality + XMUX](/posts/xhttp-reality/)。

## 选择建议

选协议的时候，可以按下面这几个问题一路排除：

```
你的网络环境是否封锁 UDP？
├── 是 → 排除 Hysteria2
├── 否 → Hysteria2 可作为备选
│
你是否在高审查地区（中国大陆/伊朗/俄罗斯）？
├── 是 → 推荐 VLESS+Reality 或 VLESS+XHTTP+Reality
├── 否 → Shadowsocks 2022 / Trojan 通常足够
│
你是否需要极简部署？
├── 是 → VLESS+Reality（无需域名证书）
├── 否 → 根据抗检测需求选择
```

画成流程图大致是这样（图里做了简化，XHTTP 那一支没画进去）：

```mermaid
graph TD
    A[选择代理协议] --> B{网络环境是否封锁 UDP?}
    B -->|是| C[排除 Hysteria2]
    B -->|否| D[Hysteria2 可作为备选]
    C --> E{是否在高审查地区?}
    D --> E
    E -->|是| F[推荐 VLESS+Reality]
    E -->|否| G{是否需要极简部署?}
    G -->|是| H[VLESS+Reality<br/>无需域名证书]
    G -->|否| I[SS-2022 / Trojan<br/>通常足够]
    
    style F fill:#4a9,color:#fff
    style H fill:#4a9,color:#fff
```

入门的话，直接选 VLESS + Reality 即可。教程多，部署不需要域名和证书，抗检测能力也足够应对绝大多数场景。

追求带宽的，主力节点用 VLESS + Reality，同时准备一个 Hysteria2，在 UDP 友好的网络下拿来加速。

对隐蔽性有极端需求的，可以上 VLESS + XHTTP + Reality + XMUX，但请先确认自己有足够的技术能力去维护它。

不管选哪个，都要准备备用方案，别只靠一种协议。敏感时期多协议切换，是最基本的运维策略。

## 常见问题

VMess 还能用吗？可以用，但不推荐了。VLESS + Reality 在几乎所有维度上都是 VMess 的上位替代，迁移成本也不高。如果你在用 [Xray-core](https://github.com/XTLS/Xray-core)，只需要改一下配置文件即可。

Reality 的 dest 目标站被封了怎么办？提前准备多个 dest，至少 3-5 个备选目标站，确保能快速切换。选 dest 时要确认目标站支持 TLS 1.3 和 H2，别用冷门站点。新版 Xray 文档里这一项叫 `target`，dest 是旧称，现在两种写法互为别名。

协议选择和节点质量哪个更重要？节点质量和运营敏捷性更重要。优先级应该是：运营敏捷性 > 线路质量 > 协议选择。先保证节点被封时自己能快速应对，再去考虑协议层面的优化。

Hysteria2 和 VLESS + Reality 哪个快呢？要看具体场景。UDP 友好、丢包又高的线路上，Hysteria2 明显更快；UDP 受限或者线路正常的时候，VLESS + Reality 更稳定。两者并不互斥，可以在同一台服务器上同时部署。
