---
title: DoH / DoT / DoQ：加密 DNS 协议选择
date: 2026-05-10
updated: 2026-11-29
categories:
  - DNS 专题
tags:
  - DoH
  - DoT
  - DoQ
  - DNS
  - 加密
excerpt: "DoT 的 853 端口已被部分运营商封锁或限速，DoQ 在国内几乎没有公共服务器，走 443 端口的 DoH 最难被单独封。代理客户端里用 Fake-IP 加国内 DoH，nameserver 填腾讯或阿里的地址，被墙域名的查询就不会在本地发生。"
index_img: /images/posts/encrypted-dns.jpg
---

## 前言

代理客户端的 DNS 设置里，经常能看到 DoH、DoT、DoQ 这几种加密 DNS。它们要解决的问题一样，但在国内的可用性差得很远。选的那个一旦连不上，DNS 就断了，整个代理也跟着用不了。

## 明文 DNS 的问题

传统 DNS 走 UDP 的 53 端口，查询和响应全是明文，没有加密，也没有完整性校验。网络路径上的任何一个节点，都能看到你在查什么域名、拿到了什么结果，还能随意改掉返回的结果。

明文 DNS 面临三种威胁。

第一种是窃听。你的运营商（ISP）可以完整记录你所有的 DNS 查询。访问了哪些网站、什么时间访问、访问了多少次，DNS 日志里一清二楚。部分运营商会拿这些数据做广告投放或者用户画像。在公共 Wi-Fi 下，同一个网络里的任何人都可以抓包看到你的 DNS 请求。

第二种是篡改，也就是 DNS 污染。GFW 对明文 DNS 的利用最直接：你查询被封锁域名的 IP 时，它会抢先返回一个伪造的响应，把域名指向错误的 IP。传统 DNS 没有验证机制，你的设备分不清收到的响应是真正的 DNS 服务器发的，还是 GFW 注入的。结果就是代理本身完全正常，DNS 污染也会在更前面的环节把连接搞坏。

第三种是中间人攻击。没有加密的话，路由器、交换机、透明代理这些网络中间的设备，都能拦截 DNS 请求、修改响应内容，或者把请求重定向到另一台 DNS 服务器。用户对此完全感觉不到。

加密 DNS 解决的是两件事。一是隐私（Privacy），靠加密传输，第三方看不到你查询的内容。二是完整性（Integrity），靠加密和认证机制，第三方改不了 DNS 响应。

目前主流的加密 DNS 协议就是 DoH、DoT 和 DoQ 三种。目标相同，实现方式不同，各有优劣。

## DNS over HTTPS (DoH)

### 原理

DoH 把 DNS 查询装进一个标准的 HTTPS 请求里。客户端向 DoH 服务器发一个 HTTPS 请求，一般是 POST 或 GET，请求体里是 DNS 查询的二进制数据（wire format）。服务器返回的 HTTPS 响应体里，带的就是 DNS 应答。

整个过程跑在标准的 HTTPS 协议栈上：先建 TCP 连接，再做 TLS 握手，然后用 HTTP/2 传输（用 HTTP/3 的话，底下换成跑在 UDP 上的 QUIC）。在外部观察者看来，这就是一个普通的 HTTPS 请求，和你打开网页时发出去的请求在形式上没有区别。

DoH 用的是 TCP 端口 443，和所有 HTTPS 网站用的端口一模一样。

### 常见 DoH 地址格式

国内外几家常用的 DoH 地址如下：

```
https://doh.pub/dns-query             # 腾讯 DNSPod
https://dns.alidns.com/dns-query      # 阿里 DNS
https://cloudflare-dns.com/dns-query  # Cloudflare
https://dns.google/dns-query          # Google
https://doh.360.cn/dns-query          # 360 DNS
```

### 优势

DoH 极难封锁。它跑在 443 端口上，全球的 HTTPS 流量都用这个端口，封 443 就等于把整个互联网都封了，没有哪个防火墙会这么干。

而且 DoH 流量在网络层面和普通 HTTPS 请求分不出来：端口一样，TLS 协议一样，HTTP 协议也一样。要精确识别并阻断 DoH，得靠深度包检测（DPI）去分析连接的目标域名，看 SNI 或者 IP 地址，成本比封一个专用端口高得多。

客户端支持也很广。几乎所有主流代理客户端都支持 DoH（Clash、sing-box、V2Ray、Shadowrocket、Surge、Quantumult X 都行）。浏览器里，Chrome、Firefox、Edge 都内置了 DoH（Safari 没有自己的开关，用的是系统的加密 DNS 设置）。Windows、macOS、iOS、Android 在操作系统层面也已经支持 DoH。所以不管你用什么设备、什么软件，DoH 都能用。

DoH 还能穿过 HTTP 代理。有些受限的网络只允许通过 HTTP 代理上网，比如一些公司网络，DoH 在这种环境里照样可以正常工作，因为它本身就是 HTTP 协议嘛。

另外是连接复用。DoH 基于 HTTP/2，一条 TCP 连接上可以多路复用多个 DNS 查询。连接建好以后，后面的查询不用重新握手，延迟会低很多。

### 劣势

首次查询的延迟比较高。第一次连 DoH 服务器，要走完 TCP 三次握手、TLS 握手和 HTTP 协商，加起来可能要 2-3 个 RTT。传统 DNS 只要一次 UDP 往返，所以第一次查询确实更慢。不过连接建立后会一直保持，后面的查询延迟和传统 DNS 基本持平。

HTTP 协议本身也有开销。每个 DNS 查询都要包装成 HTTP 请求，多了 HTTP 头部这些额外数据。单次查询多出来的这点数据量可以忽略，但和 DoT 直接在 TLS 上传 DNS 数据比，DoH 确实多套了一层 HTTP。

还有，DoH 服务器能看到你的真实源 IP。加密保护的是查询内容不被第三方看到，DNS 服务器自己还是知道谁在查什么域名。这是所有直连式加密 DNS 协议共同的局限，DoT、DoQ 也一样。

![DNS over HTTPS 工作原理](/images/inline/doh-diagram.jpg)
*图片来源：[Heimdal Security](https://heimdalsecurity.com/)*

## DNS over TLS (DoT)

### 原理

DoT 是最早标准化的加密 DNS 协议（RFC 7858，2016 年发布）。它的思路比 DoH 更直接：在 DNS 客户端和服务器之间建一条 TLS 加密隧道，DNS 查询直接在这条隧道里传，不经过 HTTP 层。

DoT 用的是专用的 TCP 端口 853。客户端连上服务器的 853 端口，完成 TLS 握手后，就在加密通道里收发标准格式的 DNS 消息。

### 常见 DoT 地址格式

DoT 地址一般写成 `tls://` 开头：

```
tls://dns.alidns.com:853    # 阿里 DNS
tls://1.1.1.1:853           # Cloudflare
tls://8.8.8.8:853           # Google
tls://dot.pub:853           # 腾讯 DNSPod
```

### 优势

DoT 的协议开销更低。它直接在 TLS 上传 DNS 消息，不需要 HTTP 头部、分帧这些 HTTP 层的封装，每次查询的数据量比 DoH 略小。

纯 DNS 解析的速度也略快。在不考虑封锁的理想环境下，DoT 少了 HTTP 层的处理，单次查询的延迟比 DoH 略低（通常只差几毫秒，实际用起来不太明显）。

协议设计也更简洁。DoT 是专门为 DNS 加密设计的，不依赖复杂的 HTTP 协议栈，实现和调试都相对简单。

### 劣势

DoT 最致命的缺点是极易被封锁。853 是专用端口，除了加密 DNS 没有别的用途。防火墙只要一条规则，阻断所有目标端口为 853 的 TCP 连接，就能把 DoT 彻底封死。不需要深度包检测，也不用分析流量内容，单纯封端口就够了。

GFW 已经在封锁 853 端口。在国内连境外服务器的 853 端口，经常不通或者不稳定。就算连的是国内的 DoT 服务器，也可能因为运营商层面的策略而不可靠。所以在国内实际用起来，DoT 的可用性远不如 DoH。

客户端支持也不如 DoH 广。大部分代理客户端支持 DoT，但主流浏览器对 DoT 的原生支持很少。需要系统级 DNS 加密的时候，DoT 的可选方案也比 DoH 少。

而且一旦被识别，它就是个靶子。853 端口上的流量 100% 是加密 DNS，这个端口本身就是一个信号。网络管理员或者运营商看到你在连某个 IP 的 853 端口，马上就知道你在用加密 DNS，在某些环境下可能会引起额外的注意。

## DNS over QUIC (DoQ)

### 原理

DoQ 是最新的加密 DNS 协议（[RFC 9250](https://datatracker.ietf.org/doc/rfc9250/)，2022 年发布）。它基于 QUIC 传输协议，走 UDP，默认端口是 853（和 DoT 的端口号相同，但 QUIC 跑在 UDP 上，所以不会冲突）。

QUIC 是 Google 开发、IETF 标准化的下一代传输协议，HTTP/3 用的就是它。QUIC 把传输层和加密层合二为一，在 UDP 上实现了类似 TCP + TLS 的可靠传输和加密，另外还有一些独特的优势。QUIC 的特点之前在 [Hysteria2 与 TUIC](/posts/quic-protocols/) 里讲过，这里不再展开。

### 常见 DoQ 地址格式

DoQ 地址写成 `quic://` 开头，能用的公共服务器不多：

```
quic://dns.adguard.com:853     # AdGuard
quic://unfiltered.adguard-dns.com:853
```

### 优势

DoQ 建连可以做到 0-RTT。QUIC 支持 0-RTT（零往返时间）连接恢复：如果客户端之前连过某个 DoQ 服务器，再连的时候可以在第一个数据包里就带上 DNS 查询，握手延迟完全省掉。在三种加密 DNS 协议里，它的理论延迟最低。

DoQ 的多路复用也没有队头阻塞。QUIC 的多路复用是在传输层实现的，不同的 DNS 查询走不同的 QUIC stream，各自独立传输，一个查询丢包或者延迟，不会影响别的查询。DoH 和 DoT 都基于 TCP，一个数据包丢了，后面所有数据包都要等它重传，这就是队头阻塞。

DoQ 还支持连接迁移。QUIC 用连接 ID 来标识连接，不看 IP+端口。比如设备从 Wi-Fi 切到 4G，QUIC 连接可以无缝迁移过去，不需要重新握手。

### 劣势

服务器支持极为有限。截至 2026 年，提供 DoQ 服务的 DNS 服务器屈指可数。国内几乎没有公共 DoQ 服务器，国际上也只有 AdGuard 等少数几家。这一点直接限制了 DoQ 的实用性。

客户端支持也有限。AdGuard、sing-box、mihomo 都已经支持 DoQ（mihomo 在 nameserver 里写 `quic://` 开头的地址即可，sing-box 从 1.12.0 起有单独的 `quic` 类型），但不是所有代理客户端都支持。浏览器和操作系统层面，基本还没有原生的 DoQ 支持。

UDP 在国内可能受限。部分运营商和网络环境会对 UDP 流量限速或封锁，包括 DoQ 在内的 QUIC 流量，在某些网络下可能表现不稳定，甚至完全用不了。原因和 DoT 不一样（DoT 是 853 端口被封），结果却差不多，在国内都不够可靠。

协议也太新，生态还不成熟。DoQ 标准化的时间很短，整个生态还在早期阶段。遇到问题时，能参考的文档、社区讨论、排查经验都比 DoH 和 DoT 少得多。拿到生产环境里用，要承担更高的不确定性。

## 三种协议对比

| 特性 | DoH | DoT | DoQ |
|------|-----|-----|-----|
| 标准 | RFC 8484 (2018) | RFC 7858 (2016) | RFC 9250 (2022) |
| 传输层 | HTTPS (TCP 443) | TLS (TCP 853) | QUIC (UDP 853) |
| 抗封锁能力 | 强 | 弱 | 弱 |
| 首次连接延迟 | 较高（2-3 RTT） | 中等（2 RTT） | 低（1 RTT，恢复连接 0-RTT） |
| 协议开销 | 中等（HTTP 层） | 较低 | 较低 |
| 部署成熟度 | 高 | 中 | 低 |
| 客户端支持 | 广泛 | 较广 | 有限 |
| 可用服务器数量 | 很多 | 较多 | 很少 |
| 在中国的可用性 | 好 | 差（端口常被封） | 差（UDP 限制） |
| 多路复用 | 有（HTTP/2） | 无原生支持 | 有（QUIC stream） |
| 队头阻塞 | 存在（TCP 层） | 存在（TCP 层） | 不存在 |

放到国内的网络环境里看，目前真正有实际可用性的加密 DNS 协议只有 DoH。DoT 因为端口被封，在国内基本不可用。DoQ 生态不成熟，又受 UDP 限制，也不推荐在生产环境用。

## 代理场景中的选择

### 推荐方案：国内 DoH 作为 nameserver

代理客户端里，nameserver 推荐直接填国内的 DoH：

```yaml
dns:
  enable: true
  enhanced-mode: fake-ip
  nameserver:
    - https://doh.pub/dns-query         # 腾讯 DNSPod DoH
    - https://dns.alidns.com/dns-query  # 阿里云 DoH
```

nameserver 填这两行就够了。不需要配 fallback，不需要配 DoT，也不需要配国际 DNS。

### 推荐 DoH 的理由

选加密 DNS 协议，可靠性是最重要的标准，没有之一。代理客户端的 DNS 需要 7x24 可用，DNS 不通，整个代理就废了。DoH 用的 443 端口不会被封，流量和正常的 HTTPS 分不出来，在国内任何网络环境下都能稳定工作。

国内 DoH 服务器的延迟也极低。腾讯和阿里的 DoH 服务器在国内有大量节点，从国内连过去，延迟通常在 10-30ms 以内。连接建好后会复用，后面的查询延迟更低。Fake-IP 模式下本地只需要解析国内的直连域名，国内 DoH 完全够用。

国际 DoH 则不需要。Fake-IP 模式下，走代理的域名根本不在本地解析，由远端的代理节点负责。本地 DNS 只解析直连域名（基本全是国内域名），所以国内 DoH 就够了。再配 Cloudflare 或 Google 的 DoH 就是多余的，还要出境连接，反而增加延迟和不确定性。Fake-IP 的原理见 [Fake-IP vs Redir-Host](/posts/fake-ip-vs-redir-host/)。

配置也最简单。不用纠结 DoT 端口通不通、DoQ 客户端支不支持，两个国内 DoH 地址，配完收工。

### 不推荐 DoT 的原因

在国内的代理场景下，DoT 没有任何比 DoH 强的地方。

853 端口被封锁的风险太高。GFW 和部分运营商已经对 853 端口做了不同程度的限制，你的 DoT 今天能用，不代表明天还能用。端口一旦被封，整个 DNS 解析就断了。

“延迟略低”这个优势可以忽略。DoT 比 DoH 少了 HTTP 层，理论延迟低几毫秒，但实际用起来这几毫秒完全感知不到。而端口问题带来的可用性风险，远远超过这点延迟优势。

在代理场景中它也没有额外的好处。代理客户端只需要一个能用的 DNS 来解析直连域名，DoH 完全能胜任，没必要为了理论上微不足道的性能差异去承担可用性风险。

### 暂不推荐 DoQ 的原因

DoQ 的技术设计确实先进，但截至 2026 年，还不适合在代理场景里当主力 DNS。

可用的服务器太少。国内没有公共 DoQ 服务器，国际上只有 AdGuard 等少数几家。没有国内服务器，延迟就高，连接也不稳定。

客户端支持还不成熟。主流代理客户端对 DoQ 的支持参差不齐：mihomo、sing-box 已经支持，有些客户端根本不支持，有些虽然支持但实现不够稳定。

UDP 在国内受限。部分运营商对 UDP 有 QoS 限制甚至丢包，这会直接影响 QUIC 协议的可靠性。

不过 DoQ 未来可期。随着 QUIC 和 HTTP/3 普及，DoQ 的生态会慢慢成熟。等国内有了稳定的 DoQ 服务器、主流客户端也完善了 DoQ 支持，可以再重新评估，现在还不是换到 DoQ 的时候呢。

### 注意事项

Fake-IP 模式下，nameserver 只解析直连域名。走代理的域名由远端节点解析，本地 DNS 不参与。所以 nameserver 里只配国内 DNS 即可，不需要配国际 DNS。

fallback 也不需要配。Fake-IP 模式下，不存在“国内 DNS 被污染导致走错规则”的问题。路由按域名来决策，DNS 污染影响不了分流的准确性。fallback 是 Redir-Host 时代的产物，在 Fake-IP + DoH 的架构下没有意义。

浏览器内置的 DoH 要看代理模式。Chrome、Firefox 这些浏览器都有自己的 DoH 设置（各家叫法还不一样，Chrome 叫“使用安全 DNS”，Firefox 叫“基于 HTTPS 的 DNS”）。

系统代理模式下，走代理的请求是浏览器把域名交给代理，在代理那一端解析。浏览器自己的 DoH 只影响不走代理、直接连出去的那部分请求。

TUN 模式下就要小心了。浏览器的 DoH 是一条加密的 443 连接，代理客户端劫持不到，查询会绕开 Fake-IP，浏览器拿到真实 IP 后，就用这个 IP 发起连接。客户端只看到一个 IP，按域名写的规则就失效了（mihomo 的 sniffer 能从 TLS 握手里把域名找回来一部分，但不是全部）。

所以开 TUN 的时候，建议关掉浏览器的安全 DNS，DNS 统一交给代理客户端处理。

各浏览器的开关在哪、自动模式下什么时候会升级成 DoH，见[浏览器代理设置](/posts/browser-proxy/)。

## 常用 DoH 服务器

### 国内

[腾讯 DNSPod](https://www.dnspod.cn/) 的 `https://doh.pub/dns-query` 稳定快速，国内节点多。[阿里云 DNS](https://alidns.com/) 的 `https://dns.alidns.com/dns-query` 覆盖广，延迟低。nameserver 推荐填这两个，上面配置里用的就是它们。

360 DNS 的 `https://doh.360.cn/dns-query` 覆盖一般，可以当备选。

### 国际

国际的这几个要通过代理访问，一般不用配置。[Cloudflare](https://developers.cloudflare.com/1.1.1.1/) 的 `https://cloudflare-dns.com/dns-query` 是全球最快的之一；Google 的 `https://dns.google/dns-query` 知名度最高；Quad9 的 `https://dns.quad9.net/dns-query` 安全优先，会过滤恶意域名。

在 Fake-IP 代理架构下，国际 DoH 服务器不用手动配置，代理节点在境外解析时会自动用当地的 DNS。

## 常见问题

普通用户需要手动配置加密 DNS 吗？如果你已经在用代理客户端，配的是 Fake-IP 模式加国内 DoH 作为 nameserver，DNS 的隐私和安全就已经保护得很充分了。直连域名通过加密的 DoH 解析，代理域名在远端解析，本地根本不产生明文 DNS 查询。不需要再在系统层面或者浏览器层面额外配置加密 DNS。

浏览器的 DoH 和代理客户端的 DNS 会冲突吗？要看代理客户端的工作模式。系统代理模式下，走代理的请求由浏览器把域名交给代理、在代理端解析，浏览器的 DoH 只影响直连的那部分。TUN 模式下，浏览器的 DoH 是加密的 443 连接，客户端劫持不到，会绕开 Fake-IP，导致按域名写的分流规则失效（sniffer 能找回一部分）。所以开 TUN 时建议关掉浏览器内置的 DoH，让代理客户端统一管理 DNS。

DoH 会影响网速吗？首次连接 DoH 服务器时要完成 TLS 握手，可能多出几十毫秒的延迟。但连接建立后会保持复用，后面的 DNS 查询延迟和传统明文 DNS 基本相同，对整体上网速度的影响可以忽略不计。在 Fake-IP 模式下，走代理的域名在本地甚至不需要做真正的 DNS 解析（返回假 IP 是瞬间完成的），所以 DoH 的延迟只影响直连域名的解析，影响范围就更小了。

用了 DoH 还需要用 Fake-IP 吗？还是需要的，两者管的是不同层面的事。DoH 保护的是 DNS 查询的过程，让第三方没法窃听或者篡改你的 DNS 请求和响应。Fake-IP 管的是查询本身发不发生，走代理的域名根本不在本地解析，避免 DNS 查询行为暴露你的访问意图。

就算用了 DoH，只要本地对 google.com 做了 DNS 查询，哪怕是加密的，ISP 仍然能通过目标 IP（DoH 服务器的 IP）和流量模式，推断出你在用加密 DNS。Fake-IP 则直接让这个查询不存在。所以建议两者一起用：Fake-IP + 国内 DoH。

自建 DNS 服务器比用公共 DoH 更安全吗？自建 DNS 递归服务器（比如 AdGuard Home、Pi-hole + Unbound）可以不再依赖对第三方 DNS 服务商的信任，但在代理场景下，这一般不是必需的。Fake-IP 模式下，nameserver 只解析国内直连域名（比如 baidu.com、taobao.com），这些域名本身不敏感，交给腾讯或阿里的公共 DoH 解析，隐私风险极低。

自建 DNS 的运维成本（服务器维护、DNS 记录更新、上游 DNS 怎么选）远大于它带来的那点边际安全收益。除非你有特殊的隐私需求或者网络控制需求，否则不建议在代理场景里自建 DNS。
