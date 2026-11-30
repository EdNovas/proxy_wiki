---
title: VLESS + XHTTP + Reality + XMUX：当前技术天花板
date: 2026-05-10
updated: 2026-11-29
categories:
  - 协议与原理
tags:
  - VLESS
  - XHTTP
  - Reality
  - XMUX
  - Xray
index_img: /images/posts/xhttp-reality.jpg
excerpt: 一条长时间不断的 Reality 隧道本身就是流量特征，XHTTP（前身 SplitHTTP）把代理数据装进普通 HTTP 请求，再靠 XMUX 复用、轮换底层连接。flow 必须留空，sing-box 官方内核不支持，客户端可以用 v2rayN 或新版 mihomo。
mermaid: true
---

## 前言

VLESS + Reality 已经是公认的好方案，但它还有一个潜在的弱点：一条长时间保持的 TLS 隧道，本身就是一种流量特征。

XHTTP 就是冲着这一点来的。它把代理流量进一步伪装成标准的 HTTP 请求，再用 XMUX 多路复用把连接开销压下来，和 VLESS、Reality 叠在一起，算是当前代理技术栈的天花板组合。打算从 VLESS + Reality 换过来的，可以重点看后面的配置和注意事项（flow 那一项最容易配错）。

## XHTTP 是什么

XHTTP 是 [Xray-core](https://github.com/XTLS/Xray-core) 在 2024 年推出的一种新传输方式（transport）。它的前身叫 SplitHTTP，2024 年中出现，后来做了真正的上下行分离，改名 XHTTP。

思路很直接：把代理流量装进普通 HTTP 请求的请求体里传，不走 WebSocket 升级，也不用 gRPC 流。

经典的 VLESS + Reality 配置里，代理流量走的是一条持久的 TLS 隧道。Reality 让这条隧道在 TLS 层面完美伪装成访问真实网站，但隧道本身的行为（连接一直不断、双向持续传数据）和普通人浏览网页不太一样。GFW 的流量分析系统可以统计连接持续时间、数据包大小分布、传输时序这些特征，把可疑连接标记出来。

XHTTP 的办法是改变流量的形态：把每一段代理数据各自包装成一个独立的 HTTP 请求。

拆开 TLS 看，这就是一连串标准的 HTTP POST 请求，和用户上传文件、提交表单、调用 API 是一样的行为。packet-up 模式下，上行的每个请求都有明确的开始和结束。下行和底层连接还是会持续一段时间，见下面的三种模式和后面的 XMUX。

XHTTP 有三种工作模式，对应不同的网络环境。

packet-up 是最基本的模式，兼容性最好：上行数据拆成多个短的 HTTP 请求发出去，下行通过一个长连接流式返回。

stream-up 的上行也改成了流式传输，双向都是长连接。性能更好，但要求中间的网络设备支持流式上传。

stream-one 把上下行合并到同一个 HTTP 流里双向传输。性能最好，对网络环境的要求也最高，需要完整的 HTTP/2 双向流支持。

上行默认用 POST（新版可以用 `uplinkHTTPMethod` 改成 PUT 之类的其他方法），packet-up 和 stream-up 的下行用 GET，stream-one 则是一个 POST 包办上下行。

## 和 WebSocket、gRPC 的区别

每种传输方式都有自己的协议层特征，代理流量看起来像什么、容易被怎么识别，都和这些特征有关。

注意，这些 HTTP 头部和帧结构都在 TLS 加密层里面。套了 TLS 或者 Reality 以后，GFW 直接读不到这些明文，它能利用的是这些协议带来的流量行为：连接时长、包大小、传输时序。头部特征真正暴露出来，是在 TLS 被解开的地方，比如走 CDN 时，CDN 能看到全部明文。

### WebSocket 的弱点

WebSocket 要先从 HTTP 升级成 WebSocket 协议。升级请求的头里会带上 `Upgrade: websocket` 和 `Connection: Upgrade` 这两个特殊字段。

WebSocket 本身是合法的 Web 技术，但在实际的互联网流量里，用 WebSocket 的站点占比并不高。大量连到同一个 IP 的 WebSocket 连接，本身就是一个可疑的信号。

更麻烦的是升级完成以后的那条持久双向通道。大量小包、双向交替传输，这种流量模式和代理的行为高度吻合。套了 TLS 以后升级头虽然看不到，这个行为模式还在，照样可以拿来做统计分析。

### gRPC 的弱点

gRPC 跑在 HTTP/2 上，但它固定带一个 `content-type: application/grpc` 头部。

这是很明确的协议指纹。gRPC 主要用在微服务之间的通信和 API 调用上，普通用户的浏览器几乎不会产生 gRPC 流量。谁能看到这个头部（比如中转的 CDN），基本就能确定这不是正常的网页浏览。

另外，gRPC 的流式传输有自己的帧结构（每条消息前面有 5 字节的长度前缀），在流量分析里也可以拿来当额外的识别依据。

### XHTTP 的优势

XHTTP 发出的就是标准的 HTTP 请求，没有协议升级头，也没有特殊的帧结构。packet-up 模式的上行请求不带特殊的 content-type，看起来就像用户在上传文件或者调用 RESTful API，这是互联网上最常见、最普通的 HTTP 行为。

stream-up 和 stream-one 是例外。这两种模式的上行默认会带 `Content-Type: application/grpc`，故意伪装成 gRPC（这样流式上行才能穿过 Cloudflare，CF 面板里还要打开 gRPC 支持），不需要的话可以在客户端设 `noGRPCHeader` 关掉。

下行这边，服务端的流式响应默认带 `Content-Type: text/event-stream`，让中间的反代和 CDN 当成 SSE 处理，不做缓冲（服务端设 `noSSEHeader` 可以关掉）。

XHTTP 默认还会给每个请求和响应加一段随机长度的填充，让包长没那么规律。对应的参数是 `xPaddingBytes`，默认 100-1000 字节。

| 特征维度 | WebSocket | gRPC | XHTTP |
|---------|-----------|------|-------|
| 协议升级头 | 有（Upgrade: websocket） | 无 | 无 |
| 特殊 content-type | 无 | 有（application/grpc） | packet-up 无；stream-up/one 默认带 application/grpc |
| 长连接特征 | 明显 | 明显 | 可选（packet-up 上行拆成短请求，下行仍是流式响应） |
| 帧结构特征 | WebSocket 帧 | gRPC 帧 | 标准 HTTP body |
| 在真实流量中的占比 | 低 | 极低 | 高 |
| GFW 识别难度 | 中等 | 较易 | 困难 |

## XMUX：多路复用

XHTTP 把代理流量拆成很多个独立的 HTTP 请求，每一段数据都要建连接、发请求、等响应。

不做优化的话，开销会很大：每个 HTTP 请求都要走一遍 TCP 握手和 TLS 握手，延迟会明显上去。

XMUX 就是来解决这个问题的。它的主要功能是在一条底层 HTTP/2 连接里同时传多条代理流，用 H3 时底层是 QUIC 连接。

HTTP/2 原生支持多路复用，多个请求和响应可以在同一条 TCP 连接上并行传输，互不干扰。XMUX 利用了这一点，让多个 XHTTP 请求共用一条已经建好的连接，省掉了重复握手的开销。

`maxConcurrency` 是单条底层连接上最多同时传多少条代理流，到了这个数就开新连接。设得太高可能导致连接拥塞，太低又发挥不出连接复用的好处。

`maxConnections` 是最多建多少条底层连接，多几条可以分担负载，避免单点瓶颈。它和 `maxConcurrency` 冲突，两个只能填一个。

`cMaxReuseTimes` 是每条底层连接最多复用多少次。到了上限，这条连接就不再分配新的代理请求，等里面最后一个请求结束后断开，新的请求走新连接。这样可以防止一条连接用太久，特征越积越多。

`cMaxLifetimeMs` 是每条底层连接的最长存活时间，超时后自动轮换，进一步降低被识别的风险。新版 Xray 里这一项已经换成了 `hMaxReusableSecs`，单位改成了秒：连接持续这么久以后，就不再分配新的 HTTP 请求。

新版还多了两项。`hMaxRequestTimes` 是一条连接最多累计发多少个 HTTP 请求；`hKeepAlivePeriod` 是连接空闲时多久发一次保活包，官方建议保持 0。

一项都不填的时候，Xray 会自己给一组默认值（这组默认值在不同版本里改过几次，以你所用版本的说明为准）。但只要填了其中任意一项，其他项就都没有默认值了，得自己一项项填上。

传统代理一般维持一条长连接传所有数据，XMUX 的连接轮换则会定期建新连接、关旧连接，让代理流量的连接模式更接近真实用户：真实用户也是不停地打开新页面、建立新连接的。

## 完整协议栈：四层架构

VLESS + XHTTP + Reality + XMUX 这个组合里，每一层解决一个特定的问题，叠在一起是这样的：

```mermaid
graph TB
    subgraph 协议栈
        A["VLESS 协议层<br/>身份认证 + 数据传输"] --> B["XHTTP 传输层<br/>HTTP 请求封装"]
        B --> C["XMUX 多路复用层<br/>连接复用 + 轮换"]
        C --> D["Reality / TLS 层<br/>加密 + 证书伪装"]
        D --> E["TCP 网络层<br/>底层连接"]
    end

    style A fill:#5b8def,color:#fff
    style B fill:#f5a623,color:#fff
    style C fill:#7b61ff,color:#fff
    style D fill:#4a9,color:#fff
    style E fill:#888,color:#fff
```

VLESS 是协议层，负责用户身份认证（靠 UUID）和代理数据的基本传输。它本身不做加密，加密交给下层的 Reality，这样就避免了 VMess 时代双重加密的性能浪费。新版 VLESS 加了一个可选的 Encryption，这里的配置里 `decryption` 填的是 `none`，也就是没开。

XHTTP 是传输层，把 VLESS 的代理数据封装成标准的 HTTP 请求。每一段数据变成一个 POST 请求的 body，从外面看就是普通的 HTTP 流量。

XMUX 是多路复用层，管理底层 HTTP/2 连接的复用。多条代理流共用一条底层连接，并且定期轮换连接，降低特征暴露的风险。

Reality 是 TLS 伪装层，提供 TLS 加密，并借用真实网站的身份做伪装。GFW 看到的是一个带真实浏览器 TLS 指纹、指向真实网站的标准 HTTPS 连接。

没通过认证的连接（比如主动探测）会被转到目标网站，拿到的是目标站的真证书；通过认证的客户端收到的，则是 Reality 用临时密钥签发的临时证书。Reality 的原理之前写过，这里不再重复，见[VLESS + Reality 深度解析](/posts/vless-reality-deep-dive/)。

最后的效果：在 GFW 看来，这就是 Chrome 浏览器通过 HTTPS 向某个知名网站发了一串普通的 HTTP 请求。TLS 握手是标准的，浏览器指纹是真的，里面的 HTTP 请求它看不到明文，就算看到也是标准格式，协议层面挑不出明显的代理特征。

一次完整连接的时序大概是这样：

```mermaid
sequenceDiagram
    participant C as 客户端
    participant S as Xray 服务器
    participant T as 目标站(microsoft.com)
    participant G as GFW

    C->>S: TLS Client Hello (SNI: microsoft.com)<br/>+ Reality 认证
    Note over G: 看到: 正常访问 microsoft.com
    S->>T: 转发 Client Hello
    T->>S: 真实证书 + Server Hello
    S->>C: 转发真实证书
    Note over G: TLS 证书验证通过 ✓

    C->>S: HTTP PUT /upload (XHTTP 封装的代理数据)
    Note over G: 看到: 普通文件上传请求
    S->>C: HTTP 200 (返回数据)

    C->>S: HTTP POST /api (更多代理数据)
    Note over G: 看到: 普通 API 调用
    S->>C: HTTP 200 (返回数据)

    Note over C,S: XMUX: 所有请求复用同一条 H2 连接
```

图是简化过的示意，目标站写的 microsoft.com 也只是举例（实际部署不建议用它，见下面服务端配置后的说明）。证书那一步，通过认证的客户端实际收到的是 Reality 的临时证书。图里的 PUT、`/upload`、`/api` 也只是举例，实际上行默认用 POST，请求都发往配置里的 `path` 下面。

## 服务端配置示例（[Xray-core](https://github.com/XTLS/Xray-core) JSON，参考 [Xray 官方文档](https://xtls.github.io/)）

服务端这里我们用 Xray-core，入站配置如下，UUID、私钥、shortId 和 path 换成自己的即可：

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
            "flow": ""
          }
        ],
        "decryption": "none"
      },
      "streamSettings": {
        "network": "xhttp",
        "xhttpSettings": {
          "mode": "auto",
          "path": "/your-custom-path"
        },
        "security": "reality",
        "realitySettings": {
          "dest": "www.microsoft.com:443",
          "serverNames": [
            "www.microsoft.com"
          ],
          "privateKey": "your-private-key-here",
          "shortIds": [
            "6ba85179e30d4fc2"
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

`network` 设成 `xhttp`，启用 XHTTP 传输。

`mode` 设成 `auto` 即可，Xray 会按配置自动选工作模式（packet-up / stream-up / stream-one）。服务端在 auto 下三种模式都接受；客户端用 REALITY 时，auto 会选 stream-one（配了 `downloadSettings` 的话选 stream-up）。也可以手动指定。

`path` 是 HTTP 请求的路径前缀，客户端和服务端必须一致。建议用一个不容易被猜到的随机路径。

`flow` 留空。XHTTP 传输不支持 xtls-rprx-vision，vision 只支持 TCP 传输（新版 Xray 里 TCP 传输改名叫 RAW 了）。开了 VLESS Encryption 的话另说，官方文档写的是 VLESS Encryption 没有底层传输限制。这里的配置没开 Encryption，flow 照样留空。

从 VLESS + Reality（TCP）迁到 VLESS + XHTTP + Reality 时，最容易犯的就是 flow 没删这个错。

Reality 相关的参数（`dest`、`privateKey`、`shortIds`）配置原则和 VLESS + Reality 完全一样（`dest` 在新版文档里叫 `target`，两个写法都认）。

示例里的 `www.microsoft.com` 只是演示。新版 Xray 发现 `serverNames` 里有 microsoft（还有 apple、icloud，以及 .cn、.ru、.ir 结尾的域名），启动时会打印警告，说选它当目标会增加服务器 IP 被 GFW 封锁的可能。实际部署时换一个自己验证过的目标站，`dest`、`serverNames` 和客户端的 `servername` 一起改。目标站怎么挑，见[如何选择 SNI 伪装目标](/posts/sni-target-selection/)。

## 客户端配置示例（Clash/mihomo YAML）

客户端以 mihomo 为例，`server` 填服务器 IP，`public-key` 填和服务端私钥配对的公钥，其余参数和服务端对上即可：

```yaml
proxies:
  - name: "vless-xhttp-reality"
    type: vless
    server: your-server-ip
    port: 443
    uuid: your-uuid-here
    network: xhttp
    udp: true
    tls: true
    servername: www.microsoft.com
    xhttp-opts:
      mode: auto
      path: /your-custom-path
    reality-opts:
      public-key: your-public-key-here
      short-id: 6ba85179e30d4fc2
    client-fingerprint: chrome
```

客户端同样不要配 `flow: xtls-rprx-vision`，XHTTP 传输下这个选项用不了。`path` 必须和服务端完全一致。`servername` 要是服务端 `serverNames` 里的一个，服务端换了目标站，这里也得跟着换。`client-fingerprint` 推荐 `chrome`，和 Reality 的最佳实践一致。

Clash 的各个分支不一定都支持 XHTTP 传输，先确认你用的客户端版本支持这段配置。另外 mihomo 的 XMUX 写在 `xhttp-opts` 的 `reuse-settings` 里，而且和 Xray 不一样，它没有默认值，不填就不开连接复用。

## 与其他传输方式的对比

| 对比维度 | TCP（裸） | WebSocket | gRPC | H2 (HTTP/2) | XHTTP |
|---------|----------|-----------|------|-------------|-------|
| 协议特征 | 无伪装 | 升级头暴露 | content-type 暴露 | 较少特征 | 基本无（stream-up/one 默认带 gRPC 头） |
| 多路复用 | 不支持 | 不支持 | 支持 | 支持 | 支持（XMUX） |
| CDN 兼容性 | 不兼容 | 兼容 | 部分兼容 | 部分兼容 | 兼容 |
| 抗流量分析 | 弱 | 中等 | 中等 | 较强 | 强 |
| 连接轮换 | 不支持 | 不支持 | 不支持 | 不支持 | 支持（XMUX） |
| 性能开销 | 最低 | 低 | 低 | 低 | 中等 |
| 配置复杂度 | 简单 | 简单 | 中等 | 中等 | 较复杂 |
| flow(vision) 支持 | 支持 | 不支持 | 不支持 | 不支持 | 不支持 |
| 推荐搭配 | Reality | CDN 中转 | CDN 中转 | Reality | Reality |

表里的 H2 是拿来对比的。新版 Xray 已经没有单独的 HTTP（H2）传输了，它作为 stream-one 模式并进了 XHTTP，配置里再写 `h2` 会直接报错（mihomo 这边还保留着 h2）。

怎么选：最看重隐蔽性，用 XHTTP + Reality + XMUX；想平衡性能和安全，用 TCP + Reality + vision（经典方案，仍然非常可靠）；需要 CDN 中转，用 WebSocket（兼容性最好）或者 XHTTP（隐蔽性更好）；只想部署简单，TCP + Reality 就够了。

## 性能考量

XHTTP 的 HTTP 封装免不了带来额外开销。这些开销值不值得在意呢，要看你拿它干什么。

开销主要来自三个地方。

一是 HTTP 请求头和响应头的字节。每个 XHTTP 请求都要带上标准的 HTTP 头部，这些数据不装代理流量，但占带宽。

二是请求-响应模型带来的延迟。packet-up 模式下，每段数据都要等服务端的 HTTP 响应，多出一个 RTT。

三是 XMUX 的连接管理。连接轮换、流调度这些逻辑要额外消耗一些 CPU 和内存。

放到实际场景里看，日常浏览网页、看视频，XHTTP 的额外开销基本感觉不到。现代网页本身就有大量 HTTP 请求，多几个字节的头部可以忽略不计。

大文件下载、跑大带宽的场景，换成 stream-up 或 stream-one 模式可以把开销压下来不少，性能接近传统的 TCP 传输。

对延迟敏感的应用（比如网游），packet-up 多出来的那个 RTT 可能会有一定影响。对延迟极度敏感的场景，建议还是用 TCP + Reality + vision。

所以 XHTTP 是拿一点可以接受的性能，换来高得多的隐蔽性。GFW 的检测能力还在持续提升，这个交换对大多数用户来说是值得的。

## 客户端支持情况

XHTTP 是 Xray-core 推出的传输方式，客户端支持还在慢慢铺开。

完整支持的是 [Xray-core](https://github.com/XTLS/Xray-core) 本身，它是 XHTTP 的参考实现。基于 Xray-core 的图形客户端（比如 v2rayN、v2rayA）一般也能通过自定义配置用上。

mihomo（Clash.Meta）新版本已经支持 XHTTP，XMUX 也有；旧版本不一定支持，用之前看一眼项目的更新日志吧。

还要留意 Reality 这一侧。[mihomo 文档](https://wiki.metacubex.one/config/proxies/tls/)写明，因为 Xray 刻意做了不兼容的改动，它不再考虑 Xray v26.7.11 及以后版本服务端的 Reality 兼容性。服务端跑的是新版 Xray、mihomo 客户端又连不上的话，先换 v2rayN 这类 Xray 内核的客户端试试（自建时的处理办法见[自建代理完整指南](/posts/self-hosting-guide/)）。

sing-box 官方内核目前不支持 XHTTP，官方文档列出的 [V2Ray 传输层](https://sing-box.sagernet.org/configuration/shared/v2ray-transport/)只有 HTTP、WebSocket、QUIC、gRPC、HTTPUpgrade 五种。带 XHTTP 的是一些第三方分支，XMUX 的实现进度可能落后于 Xray-core。

暂时用不了的有原版 Clash（已经停止维护）和部分较旧的移动端客户端。各平台具体用哪个客户端，可以看[2026 各平台代理客户端推荐清单](/posts/client-recommendations-2026/)。

用 XHTTP 之前，一定先确认你的客户端和内核版本支不支持。想要最完整的功能，建议直接用最新版 Xray-core。

## 部署注意事项

flow 必须留空，这是最常见的配置错误。

XHTTP 传输不兼容 `xtls-rprx-vision`，从 TCP + Reality 迁过来的，一定要把 flow 配置删掉。

`path` 两端必须完全一致，包括大小写和开头的斜杠。

端口用 443，和标准 HTTPS 保持一致，别用非常规端口引人注意（新版 Xray 发现 Reality 入站监听非 443 端口，也会打印警告）。

XMUX 参数一开始用默认值即可，之后再根据实际使用情况调 `maxConcurrency` 和 `cMaxLifetimeMs`（新版是 `hMaxReusableSecs`）。`maxConcurrency` 不建议设得太高。

mode 建议用 `auto`，让 Xray 自己选。确定网络环境支持的话，可以手动指定 `stream-one` 拿最好的性能（用 REALITY 时，客户端的 auto 本来就会选它）。

留意连接质量。XHTTP 的 HTTP 封装对网络质量有一定要求，如果频繁断连，可以试试切到 `packet-up` 模式，或者把 XMUX 的并发参数调低。

## 常见问题

XHTTP 需要额外装一个 Web 服务器（比如 Nginx）吗？不需要。Xray-core 内置了完整的 XHTTP 处理能力，不用在前面放 Nginx 或 Caddy。Reality 本身就充当了 TLS 终端，Xray 直接处理解密后的 HTTP 请求。

XHTTP 和 H2（HTTP/2）传输有什么区别？H2 传输是借 HTTP/2 的流机制传代理数据，但它还是一条持久连接。XHTTP 是把数据封装成独立的 HTTP 请求，packet-up 模式下上行可以拆成很多个短请求。XHTTP 还支持 XMUX 连接轮换，H2 没有这个能力。另外前面说了，新版 Xray 已经把 H2 传输作为 stream-one 模式并进了 XHTTP。

从 VLESS + Reality 迁到 VLESS + XHTTP + Reality 麻烦吗？迁移本身不麻烦，主要改三个地方：`network` 从 `tcp` 改成 `xhttp`，加上 `xhttpSettings` 配置，删掉 `flow` 配置。注意客户端也要同步改配置，并确认支持 XHTTP。

所有人都应该换成 XHTTP 吗？不一定。如果你现在用 VLESS + Reality + vision 跑得稳定，也没受到干扰，不用急着迁移。XHTTP 更适合这几种情况：所在地区对长连接有针对性的检测、需要走 CDN 中转、想把流量伪装做到极致。对大多数人来说，经典的 TCP + Reality + vision 在 2026 年仍然是足够可靠的选择。

XHTTP 能配合 CDN 用吗？可以。XHTTP 封装的就是标准 HTTP 请求，理论上可以通过支持 HTTP/2 的 CDN 中转。遇到穿不过去的 CDN 或反代，官方建议 mode 选 packet-up，兼容性最强。但走 CDN 就用不了 Reality 了（CDN 需要用自己的 TLS 证书），安全性会降低一些。CDN 中转主要是 IP 被封以后的应急方案，不建议日常用。

XMUX 的连接轮换会不会影响稳定性？正常情况下不会。XMUX 轮换连接时会保证正在传输的数据流不受影响，新的数据流分到新建的连接上。如果轮换过程中出现短暂断连，可以把 `cMaxLifetimeMs`（新版是 `hMaxReusableSecs`）适当调大，降低轮换频率。

## 参考链接

- [Xray-core GitHub 仓库](https://github.com/XTLS/Xray-core)：XHTTP 和 XMUX 的参考实现
- [Xray 官方文档](https://xtls.github.io/)：完整的配置文档和参数说明
- [XHTTP: Beyond REALITY](https://github.com/XTLS/Xray-core/discussions/4113)：XHTTP 的官方说明，三种模式和 XMUX 各参数的含义都在这里
- [REALITY 项目](https://github.com/XTLS/REALITY)：Reality 协议的设计文档和技术细节
