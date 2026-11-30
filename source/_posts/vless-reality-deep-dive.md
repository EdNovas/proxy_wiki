---
title: VLESS + Reality 深度解析
date: 2026-05-10
updated: 2026-11-29
categories:
  - 协议与原理
tags:
  - VLESS
  - Reality
  - 协议
  - TLS
  - 深度解析
  - Xray
excerpt: Reality 服务端自己完成 TLS 1.3 握手，给客户端出示临时证书，dest 的真证书从不交出去；探测者认证不过，会被透明转发到 dest，看到的是真实网站。能不能解锁 Netflix 和 Reality 无关，只看服务器 IP。
mermaid: true
index_img: /images/posts/vless-reality-deep-dive.png
---

## 前言

VLESS + Reality 是现在最受推荐的代理协议组合。Reality 的思路是“借”一个真实网站的 TLS 身份来伪装，让代理流量在 GFW 看来和正常的 HTTPS 连接完全一样。

配置文件不长，照着填就能跑起来。但 dest 该选什么、客户端收到的到底是谁的证书、探测者连上来会看到什么，这些弄明白了，出问题的时候才知道该改哪里。

## VLESS 协议基础

要理解 VLESS，得先知道它的前身 VMess 出了什么问题。完整的演进过程见 [从 VMess 到 VLESS：协议演进史](/posts/vmess-to-vless-evolution/)，这里只说和加密有关的那部分。

VMess 是 V2Ray 时代的核心协议，协议层自己内置了一整套加密，用的是 AES-128-GCM 或 ChaCha20-Poly1305。这在早期是合理的：那时候传输层不一定有加密保护，协议自己做加密是必要的安全措施。

后来代理社区慢慢意识到流量伪装的重要性，TLS 成了几乎所有代理协议的标准外层。问题也就来了：VMess 在 TLS 隧道里面又加密了一遍，这一层完全是多余的。

TLS 1.3 自己的加密（AES-256-GCM 或 ChaCha20-Poly1305）已经足够强。VMess 的内层加密既不多提供一分安全，又白白消耗 CPU。每个数据包都要加解密两次，并发一高，这部分性能开销就很明显了。

VLESS 的思路很直接：外层已经有 TLS 了，协议自己就没必要再加密嘛。它把 VMess 里所有和加密相关的逻辑都剥掉，只留下最基本的两件事：身份认证和数据传输。

**VLESS 默认不加密，绝对不能裸用。**

没有 TLS 或 Reality 保护的时候，你所有的代理流量（包括访问的目标地址）都是明文传输的，路上任何一台中间设备都能直接看到内容。所以 VLESS 必须搭配安全的传输层来用，现在最好的搭配就是 Reality。

这里说“默认”，是因为 Xray 在 2025 年 8 月合并了 VLESS Encryption（PR #5067），给 VLESS 加了一层可选的加密。两端都要填上 `xray vlessenc` 生成的配置才会启用，服务端填在 `decryption` 里。下面服务端示例里这一项是 `"none"`，也就是没开。

VLESS 还支持一个重要的流控模式：xtls-rprx-vision。它解决的是传统 TLS 代理的一个隐蔽性问题，叫 TLS-in-TLS 特征。在代理里访问 HTTPS 网站时，外层的 TLS 隧道里面还套着一次网站自己的 TLS 握手，这次内层握手的包长度是有规律、能被认出来的。

xtls-rprx-vision 会给内层 TLS 握手包做填充（padding），把这种可识别的长度模式打乱。注意 vision 目前只支持 TCP 传输（新版 Xray 里 TCP 传输改名叫 RAW 了）。开了 VLESS Encryption 的话另说，官方文档写的是那种情况没有底层传输限制。

## Reality 是什么

Reality 出现之前，想让代理流量看起来像正常的 HTTPS 连接，标准做法是用 Trojan 或者 VLESS + TLS：给代理服务器配一个真实的域名，再申请一张真实的 TLS 证书。

这样做确实能让流量在加密层面像 HTTPS，但有三个根本性的弱点：域名和证书会暴露身份；TLS 指纹和真实浏览器不一致（详见 [TLS 指纹与 uTLS](/posts/tls-fingerprinting/)）；主动探测可以把代理暴露出来。

[Reality](https://github.com/XTLS/REALITY) 的设计目标就是一次性解决这几个问题。它不需要你有任何域名，不需要申请任何证书，也不靠回落机制来应付探测。思路就一句话：借用目标网站的真实身份来伪装自己。

## Reality 工作原理

![VLESS+Reality 工作流程详细图](/images/inline/reality-flow.png)
*图片来源：[Habr](https://habr.com/)*

### 正常客户端连接

客户端连 Reality 服务器时，先用 [uTLS](https://github.com/refraction-networking/utls) 库生成一个和真实浏览器完全一致的 TLS Client Hello，SNI 填 dest 目标站的域名，比如 `apple.com`（下文的图和配置示例都拿它举例，实际部署不建议用它，原因见后面 dest 那一节）。

同时，客户端在 Client Hello 里嵌入一段基于 x25519 的认证数据。服务端用预先配好的私钥验证这段数据，确认客户端的身份。

其实服务端在连接建立时就已经拨号 dest，把 Client Hello 转发过去了（不管认证能不能通过，每条连接都这样）。认证通过后，服务端参照目标站返回的握手消息长度做填充，自己完成 TLS 1.3 握手。

注意这一步是服务端自己在握手。它出示给客户端的，是一张由“临时认证密钥”签发的“临时可信证书”，目标站的真证书不会交给客户端。

然后客户端校验这张临时可信证书，完成握手。如果收到的反而是目标站的真证书，说明服务端拒绝了它的 Client Hello，或者连接被中间设备导向了目标站、遭到了中间人攻击。这时客户端会进入“爬虫模式”，不会把这条连接当作代理连接。

TLS 握手完成后，切换到代理模式，VLESS 协议开始传数据。

所以从 GFW 的角度看，整个过程就是一个用最新版 Chrome 浏览器访问 `apple.com` 的标准 HTTPS 连接。客户端指纹是真的，SNI 是真的，握手消息的长度也照着目标站来。至于证书，TLS 1.3 的证书本来就是加密传输的，GFW 根本看不到客户端收到的是哪一张。

画成时序图是这样的：

```mermaid
sequenceDiagram
    participant C as 客户端
    participant S as Reality 服务器
    participant T as 目标站(apple.com)
    participant G as GFW
    
    C->>S: TLS Client Hello (SNI: apple.com)<br/>+ x25519 认证
    Note over G: 看到: 正常的到 apple.com 的连接
    S->>T: 转发 Client Hello（每条连接都会拨号 dest）
    S->>S: 验证认证 ✓
    T->>S: Server Hello 等握手消息（只用来参照长度）
    S->>C: 自己完成 TLS 1.3 握手<br/>出示临时可信证书，并按目标站长度填充
    Note over G: 看到: 与 apple.com 一致的握手<br/>证书在 TLS 1.3 中加密，不可见
    C->>S: 加密代理数据
    S->>C: 加密代理数据
    Note over G: 看到: 正常 HTTPS 流量
```

### 探测者连接

GFW 的主动探测系统连你的代理服务器时，探测者不知道私钥，认证过不了，服务端就把这条连接完全透明地代理到真实的目标站。探测者收到的所有响应，都是目标站直接发回来的真实数据。

不管探测者怎么测，都只能得出一个结论：这个 IP 上跑着一个正常的反向代理，后面就是目标站。主动探测具体是怎么回事，之前写过，见 [GFW 工作原理全解](/posts/gfw-detection-overview/)。

```mermaid
sequenceDiagram
    participant P as GFW 探测器
    participant S as Reality 服务器
    participant T as 目标站(apple.com)
    
    P->>S: TLS Client Hello (SNI: apple.com)<br/>无有效认证
    S->>S: 认证失败 ✗
    S->>T: 透明转发整个连接
    T->>S: apple.com 网页内容
    S->>P: apple.com 网页内容
    Note over P: 看到的就是真实的 apple.com<br/>无法判断这是代理服务器
```

## 关键配置参数

### dest（目标站点）

dest 有三条硬性要求：必须支持 TLS 1.3，必须支持 HTTP/2（H2），目标站不能被墙。

挑的时候建议选大流量的站点，选不太可能被封锁的站点，避开 CDN 分散的站点，也不要用已经被广泛公开推荐的 dest。[Xray 官方文档](https://xtls.github.io/config/transports/reality.html) 还建议优先选和 VPS 同一个 ASN 的网站。

以前教程里常拿 `apple.com`、`www.microsoft.com` 当例子，现在不建议了。Xray 从 v26.3.27（2026-03-27）开始，发现 `serverNames` 里有 apple、icloud 这类域名，启动时会打印警告。发布说明给的理由是，根据前段时间的经验，“偷苹果”极易导致服务器 IP 被封锁。现在的版本又把 microsoft，以及 .cn、.ru、.ir 结尾的域名也加了进去。

这只是警告，Xray 照样能启动。下面配置示例里照旧写的是 `apple.com`，只是演示写法。实际部署换成和 VPS 同地区、同网络、自己验证过的目标站，服务端的 `serverNames` 和客户端的 `servername` 也要跟着改。

新版 Xray 文档里这个字段已经改名叫 `target`，`dest` 是旧称，当前版本两个字段互为别名，所以下面示例里照写 `dest` 也能用。dest 怎么挑、怎么验证能不能用，单独写过一篇，见 [如何选择 SNI 伪装目标](/posts/sni-target-selection/)。

### 其他几个参数

`privateKey` 和 `publicKey` 是用 `xray x25519` 生成的一对密钥。`privateKey` 填在服务端，`publicKey` 填在客户端（新版 Xray 的客户端配置里这个字段改名叫 `password` 了，mihomo 里还是写 `public-key`）。

**`privateKey` 必须严格保密。**

shortId 是额外的一层认证，可以给不同用户分配不同的 shortId，多用户管理起来方便。它最多 16 个十六进制字符，可以少于 16 个，但位数必须是偶数。下面示例里的两个就分别是 16 位和 8 位。

fingerprint 推荐填 `chrome`，模拟最新版 Chrome 浏览器的 TLS 指纹。官方文档里可用性有保证的只有 `chrome`、`firefox`、`safari` 这三个。

flow 填 `xtls-rprx-vision`，对内层 TLS 握手包做智能填充，对抗流量分析，同样只支持 TCP 传输。

## 服务端配置示例

下面是 [Xray-core](https://github.com/XTLS/Xray-core) 的 JSON 配置，字段可以对照 [Xray 官方文档](https://xtls.github.io/) 看。`id` 换成自己的 UUID，私钥和 shortId 也换成自己生成的即可。

```json
{
  "inbounds": [
    {
      "listen": "0.0.0.0",
      "port": 443,
      "protocol": "vless",
      "settings": {
        "clients": [
          {
            "id": "your-uuid-here",
            "flow": "xtls-rprx-vision"
          }
        ],
        "decryption": "none"
      },
      "streamSettings": {
        "network": "tcp",
        "security": "reality",
        "realitySettings": {
          "dest": "apple.com:443",
          "serverNames": [
            "apple.com",
            "www.apple.com"
          ],
          "privateKey": "your-private-key-here",
          "shortIds": [
            "6ba85179e30d4fc2",
            "a1b2c3d4"
          ]
        }
      }
    }
  ],
  "outbounds": [
    {
      "protocol": "freedom",
      "tag": "direct"
    }
  ]
}
```

## 客户端配置（Clash/mihomo YAML）

mihomo 这边这样写。`servername` 要是服务端 `serverNames` 里的一个，`short-id` 填服务端 `shortIds` 里的一个，`public-key` 填和服务端私钥配对的那个公钥。

```yaml
proxies:
  - name: "vless-reality"
    type: vless
    server: your-server-ip
    port: 443
    uuid: your-uuid-here
    network: tcp
    udp: true
    tls: true
    flow: xtls-rprx-vision
    servername: apple.com
    reality-opts:
      public-key: your-public-key-here
      short-id: 6ba85179e30d4fc2
    client-fingerprint: chrome
```

## 最佳实践

端口用标准的 443，和正常的 HTTPS 流量保持一致（新版 Xray 发现 Reality 入站监听非 443 端口，也会打印警告，说这样会增加 IP 被封的可能）。

dest 选高流量的目标站，自己挑，不要从网上教程里直接复制 dest 配置（上面示例里的 `apple.com` 也一样）。

flow 建议开 xtls-rprx-vision，几乎没有性能开销，却能有效缓解 TLS-in-TLS 特征。

客户端指纹用 chrome 就好（Chrome 是全球使用量最大的浏览器）。

定期检查一下 dest 站点还能不能访问，手里至少准备 3 个以上的备选 dest。

给不同用户分配独立的 shortId，管权限、排查问题都方便。

代理服务器上也不要跑其他公开服务，保持“干净”。

## 常见问题

用 Reality 需要买域名吗？不需要哦。这是 Reality 相比 Trojan 和传统 TLS 方案最大的优势之一。

dest 目标站被封了怎么办？换一个 dest 就行。服务端改 `dest` 和 `serverNames` 配置，客户端同步改 `servername`。建议提前准备 3 到 5 个测试过的备选 dest 站点。

dest 目标站能看到我的代理流量吗？不能。Reality 在 TLS 握手阶段会把 Client Hello 转发给 dest 站点，参照它的握手消息长度（并不会把它的证书交给客户端）。握手完成以后，代理数据只在客户端和你的代理服务器之间传，和 dest 站点没有任何数据往来。

能用 Reality 解锁 Netflix 这些流媒体吗？Reality 是传输层的协议，它本身不影响流媒体解锁。能不能解锁，看的是你代理服务器的 IP 地址。

Reality 和 Trojan 比哪个更好？在 2026 年的环境下，VLESS + Reality 几乎在所有方面都比 Trojan 强：抗检测能力更强，不需要域名和证书，运维成本也更低。更多协议的横向对比可以看 [主流代理协议横向对比](/posts/protocol-comparison/)。
