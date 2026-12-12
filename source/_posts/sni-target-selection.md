---
title: 如何选择 SNI 伪装目标
date: 2026-05-10
updated: 2026-11-29
categories:
  - 运营与架构
tags:
  - SNI
  - Reality
  - dest
  - 伪装
  - 配置
index_img: /images/posts/sni-target-selection.jpg
excerpt: VLESS+Reality 的 dest（SNI 伪装目标）要支持 TLS 1.3 和 HTTP/2、在国内能正常打开，最好流量大、离 VPS 近，日均只有几千访问的小站跑出几 TB 流量反而显眼。选定后先从国内服务器用 curl 和 nslookup 验证一遍再上线。
---

## 前言

在 VLESS+Reality 的配置里，`dest`（也叫 SNI 伪装目标）只占一行，看着很简单，却十分重要。

它决定了 GFW 看到的这条 TLS 连接，“看起来是在访问哪个网站”。选错了，伪装效果可能大打折扣，甚至增加被检测的风险。

## dest 和 SNI 伪装目标

### Reality 的伪装方式

要弄明白 dest 是干什么的，得先知道 [Reality](https://github.com/XTLS/REALITY) 是怎么工作的。

传统的 TLS 代理方案（比如 VLESS+TLS+WebSocket）需要你自己有一个域名，再申请一张 TLS 证书。GFW 在 TLS 握手阶段能看到你的 SNI（Server Name Indication，就是你声称要访问的那个域名）。

然后它可以主动探测，看这个域名对应的服务器上是不是真跑着一个网站。探测下来不像正常网站，代理特征就暴露了。

Reality 的做法是不用自己的证书，去“借用”一个真实网站的身份。

服务端会把客户端发来的 Client Hello 转给那个真实网站，参照它返回的握手消息完成自己的 TLS 1.3 握手，连握手消息的长度都照着它来。至于证书，TLS 1.3 里证书本来就是加密传输的，GFW 看不到客户端拿到的是哪一张（代理客户端拿到的，其实是由临时认证密钥签发的临时可信证书）。

所以 GFW 无法把这条连接和正常访问那个网站的连接区分开。握手的细节之前写过，这里不再重复，见 [VLESS+Reality 深度解析](/posts/vless-reality-deep-dive/)。

而 `dest` 参数，就是你指定的那个“真实网站”。

### dest 在配置里的位置

在 [Xray-core](https://xtls.github.io/) 的服务端配置里，dest 写在 Reality 的相关设置中：

```json
{
  "inbounds": [{
    "streamSettings": {
      "security": "reality",
      "realitySettings": {
        "dest": "www.apple.com:443",
        "serverNames": ["www.apple.com"],
        "shortIds": ["abcdef1234567890"]
      }
    }
  }]
}
```

示例里的 `www.apple.com` 只是拿来演示写法的。新版 Xray 碰到 apple 这类目标会打印警告（后面“目标站的取舍”一节有说明），实际部署时换成你自己验证过的目标站即可。

`dest` 指定的是：非代理客户端（包括 GFW 的探测器）连到你的服务器时，Reality 把连接转发过去的那个目标网站。

`serverNames` 是客户端配置里需要匹配的 SNI 值，一般和 dest 的域名保持一致即可。

顺带一提，新版 Xray 文档里这个字段已经改叫 `target`，`dest` 是旧称，当前版本两个字段互为别名。所以照上面这样写 `dest` 也没问题（下文还是统一叫 dest）。

### GFW 眼里的 Reality 连接

从 GFW 的角度看，一条 Reality 连接是这样的（还是拿上面的示例来说）。

客户端向你的服务器 IP 发起 TLS 连接，SNI 是 `www.apple.com`。

服务器回过来的握手消息照着 `www.apple.com` 的来，证书是加密的，GFW 看不到。

GFW 如果主动探测（自己也去连你的服务器），拿到的同样是真实的 Apple 网站响应，证书也是 Apple 的。

这就是 Reality 的伪装力：GFW 看到的一切，都和正常访问 Apple 网站一致。但 dest 选得不好，这层伪装就会被削弱。

## 选择标准

dest 的条件分两种：前三条必须满足，后三条是加分项。

### 必须条件

第一条，支持 TLS 1.3。这是 Reality 技术层面的硬性要求，目标网站只支持 TLS 1.2 或者更低版本的话，Reality 无法正常工作。

第二条，支持 HTTP/2（H2）。REALITY 的 README 把它和 TLS 1.3 一起列为目标网站的最低标准（README 里没解释原因）。

第三条，网站本身没被 GFW 封锁。如果 dest 的域名在中国大陆已经被封了（DNS 污染或者 IP 封锁），GFW 看到你在“访问”一个被封的网站，反而会起疑心。所以 dest 必须是一个在中国大陆能正常访问的网站。

### 加分条件

第四条，高流量站点。dest 尽量选全球流量排名靠前的大网站。

如果你的 SNI 是一个全球流量很大的网站，GFW 每天能看到数百万个同样 SNI 的连接，你的连接就淹没在正常流量里了。反过来，选一个日均访问量只有几千的小网站，你的服务器上却跑出了数 TB 的“访问”流量，这种流量异常本身就是一个检测信号。

注意，这一条说的是目标站本身流量大，别理解成越热门的 dest 越好。apple、microsoft 这两个社区用得多的目标，新版 Xray 已经会直接打印警告了，见下文“目标站的取舍”一节。

第五条，服务器地理位置相近。理想情况下，dest 的服务器和你的代理服务器在同一个或相近的网络里，这样可以减少跨网络访问 dest 带来的延迟。

比如你的服务器在东京，选一个在东京有 CDN 节点的 dest（像大型跨国网站这种），就比只有欧洲服务器的 dest 合适。

第六条，TLS 配置稳定。dest 的 TLS 配置最好别经常变。有些网站会定期轮换证书、更新 TLS 参数，可能让 Reality 连接出现间歇性的问题。选 TLS 配置稳定的大型企业网站，可以降低这种风险。

## 目标站的取舍

### 社区常用的 dest

下面这些是社区教程里常见的 dest。列表只供参考，不代表在任何地区、任何网络下都适用，其中前两个新版 Xray 还会打印警告（见表后的说明）。用之前请按下文“测试 dest 是否可用”那一节自己验证一遍：

| dest 目标 | 说明 |
|-----------|------|
| `www.apple.com:443` | 全球流量巨大，TLS 配置标准，CDN 节点广泛；但新版 Xray 会对 apple、icloud 目标打印警告，不建议再用 |
| `www.microsoft.com:443` | 企业级稳定性，全球 CDN；但新版 Xray 同样会打印警告，不建议再用 |
| `www.samsung.com:443` | 高流量，TLS 1.3 + H2 支持完善；根路径会按访问者 IP 所在地区 301 跳转（2026-12-12 从法国机房实测跳到 `/fr/`），等于把 VPS 所在地区告诉了探测者 |
| `addons.mozilla.org:443` | Mozilla 官方站点，配置规范 |
| `dl.google.com:443` | Google 下载服务器，高流量，低延迟；但根路径 `/` 会 302 跳转到 `www.google.com/chrome`（2026-12-12 实测），和 REALITY README 的“域名非跳转用”不符，也没有 OCSP stapling |
| `www.lovelive-anime.jp:443` | 日本站点，适合日本节点；裸 curl 请求返回 403，带浏览器 User-Agent 才返回 200（2026-12-12 实测） |
| `www.swift.com:443` | 金融基础设施站点，流量稳定；但 2026-12-12 实测它只协商 TLS 1.3，`-alpn h2` 时没有协商出 h2（No ALPN negotiated），不满足上面的必须条件，而且从数据中心 IP 带浏览器 User-Agent 访问也返回 403 |
| `www.tesla.com:443` | 高流量商业站点；从数据中心 IP 访问时，即使带浏览器 User-Agent 也返回 403（2026-12-12 从法国机房实测） |

`www.apple.com` 和 `www.microsoft.com` 以前常被当成通用起点（社区用得多，流量大、全球 CDN 覆盖），现在不建议了。

Xray 从 v26.3.27（2026-03-27）开始，发现 `serverNames` 里有 apple、icloud 这类域名，启动时会打印一条警告。发布说明给的理由是：根据前段时间的经验，“偷苹果”极易导致服务器 IP 被封锁。现在的版本又把 microsoft，以及 .cn、.ru、.ir 结尾的域名也加了进去，警告内容是：选它当目标，会增加服务器 IP 被 GFW 封锁的可能。

这只是警告，Xray 照样能启动。但官方已经点名了，就别再拿这几个当起点。已经在用的，建议换一个目标站，`serverNames` 和客户端的 SNI 跟着改（换法见下文“更换流程”）。

同一版还加了另一条警告：Reality 入站监听的端口只要不是单独一个 443，也会提示可能让 IP 被封。发布说明是把非 443 端口和“偷苹果”放在一起说的，所以端口也老老实实用 443 吧。

[REALITY README](https://github.com/XTLS/REALITY) 只给了“国外网站，支持 TLSv1.3 与 H2，域名非跳转用”这些条件，没有指定具体域名。[Xray 官方文档](https://xtls.github.io/config/transports/reality.html) 也没有推荐具体网站（配置示例里只用 example.com 占位），它建议优先选和 VPS 同一个 ASN 的网站（ASN 怎么查，见 [AS 号与 IP 归属查询](/posts/as-number-lookup/)）。

所以推荐的思路是：找和 VPS 同地区、同网络的站点，再自己验证一遍 TLS 1.3、H2、延迟和当地的可访问性，验证过的才拿来用。

日本节点可以额外考虑 `.jp` 域名的大型网站。美国节点的话，`dl.google.com` 是个很好的选择，Google 在美国有大量服务器，流量也极高。

### 不推荐的 dest

下面这几类网站，要避免拿来当 dest。

小型网站，比如访问量低的个人博客、小企业官网。你的代理流量放在它正常的流量里，会显得特别突出。

已经被封锁的网站。目标域名的 DNS 在中国大陆已经被污染的话，选它当 dest，等于在 SNI 里暴露你在访问一个被封锁的站点。

TLS 配置异常的网站。有些网站用了非标准的 TLS 扩展，或者证书链不太寻常，可能导致 Reality 握手出问题。

用 CDN 共享域名的网站。有些网站用的是共享的 CDN 证书（比如 Cloudflare 的共享证书），好多个网站共用同一张证书。这样证书里的域名列表和你的 SNI 不完全匹配，可能引起检测系统的注意。

经常变更 TLS 配置的网站。目标网站要是经常换证书颁发商、更新 TLS 参数，Reality 连接可能会不稳定。

新版 Xray 会警告的目标。就是前面说的含 apple、icloud、microsoft 的域名，以及 .cn、.ru、.ir 结尾的域名。

## 测试 dest 是否可用

定下 dest 之前，先对目标网站做一下技术验证。

### 验证 TLS 1.3 和 H2 支持

这里我们用 curl 检测目标是否支持 TLS 1.3 和 HTTP/2（命令里的 `www.apple.com` 只是演示，换成你自己挑的目标域名，下同）：

```bash
curl -I --http2 -v --tlsv1.3 https://www.apple.com 2>&1 | grep -E "SSL connection|ALPN|HTTP/2"
```

输出里应该能看到 `SSL connection using TLSv1.3`（说明支持 TLS 1.3）和 `ALPN: server accepted h2`（说明支持 H2）。

没看到 TLS 1.3 或 H2 的字样，说明这个目标不满足 Reality 的基本要求，换一个吧。

### 从中国大陆验证可达性

然后确认 dest 域名没有被 GFW 封锁（注释里也写了，连通性测试要从国内的服务器上跑）：

```bash
# 使用国内 DNS 解析，检查是否被污染
nslookup www.apple.com 114.114.114.114

# 从国内服务器测试连通性
curl -o /dev/null -s -w "%{http_code}" https://www.apple.com
```

DNS 解析返回了异常 IP，或者连接超时，说明这个域名不适合当 dest。

注意，这里拿到的 HTTP 状态码跟 User-Agent 和来源 IP 都有关系。不少大站对裸 curl 或数据中心 IP 直接回 403、429、503，换成浏览器 User-Agent 又正常了。所以返回 403 不等于被 GFW 封锁，建议同一分钟用浏览器 User-Agent 再测一次（加 `-A "Mozilla/5.0 ..."`）。反过来，如果从你的 VPS 上用浏览器 User-Agent 访问也一直是 403，那探测者经你的服务器转发到 dest 时，看到的也是一张错误页，这样的目标站最好换掉。

另外用 `curl -o /dev/null -s -w "%{http_code} %{redirect_url}"` 能顺便看到根路径有没有跳转，跳转的目标站不符合 README 里“域名非跳转用”这一条。

### 检查证书信息

最后看一下目标网站的证书详情，确认证书链完整、不是共享证书：

```bash
openssl s_client -connect www.apple.com:443 -servername www.apple.com < /dev/null 2>/dev/null | openssl x509 -noout -subject -issuer -dates
```

重点看证书的 Common Name 和 Subject Alternative Names 是否和目标域名匹配，还有证书的有效期是否充足。

## 监控 dest 可用性

dest 选好以后，也别就此不管了哦。它虽然是大网站，也可能发生变化，所以需要持续监控。

### 定期检测 TLS 配置

可以写个脚本，定期检测 dest 的 TLS 版本和 ALPN 支持是否正常（`DEST` 换成你的目标域名）：

```bash
#!/bin/bash
# check_dest.sh - 定期检测 dest 可用性

DEST="www.apple.com"

# 检测 TLS 1.3 支持
tls_version=$(curl -I --tlsv1.3 -s -o /dev/null -w "%{ssl_version}" https://$DEST 2>/dev/null)

if [ "$tls_version" != "TLSv1.3" ]; then
    echo "警告：$DEST 的 TLS 版本异常 ($tls_version)"
    # 发送告警
fi
```

注意，curl 的 `--write-out` 里并没有 `ssl_version` 这个变量（curl 8.16 会直接提示 unknown --write-out variable），所以上面示例里的 `tls_version` 拿到的是空值，会一直告警。

实际用的时候，可以改成对前面那条 `curl -v` 命令的输出 grep `SSL connection using TLSv1.3`。这个示例也只查了 TLS 版本，ALPN 检测和“发送告警”那部分需要自行补上。

### 监控 GFW 封锁状态

dest 也可能被 GFW 新加进封锁范围。概率虽然很低，但像 Google 的部分域名就经历过封锁范围的变化。

真遇到了就要及时换 dest，所以建议从国内的监控节点定期检测 dest 域名的可达性。

## dest 被封后的应对

虽然概率极低，但万一你选的 dest 被 GFW 封了，也得知道怎么处理。

### 影响范围

dest 被封以后，你的 Reality 节点不会马上不能用，因为 Reality 并不真的需要客户端能访问 dest。

但 GFW 看到你的连接 SNI 指向一个被封锁的域名，这本身就是一个异常信号，你的节点被重点审查的概率会变高。

### 更换流程

服务端这边，在 Xray 配置里把 `dest` 和 `serverNames` 改成新的目标域名，然后重启 Xray 服务。

客户端这边，所有客户端配置里的 `serverName` 参数都要更新，和新的 dest 对上。

如果你是通过面板分发节点的，面板里的节点配置也要同步改一下。

换 dest 不需要换服务器 IP，整个过程几分钟就能弄完。

### 预防措施

平时就选被封风险极低的 dest（一般是大型企业站点，但前面说的会触发 Xray 警告的那几个除外），再准备一份备用 dest 列表，需要的时候可以快速切换。和政治敏感内容相关的网站，不要拿来当 dest。

## 同一台服务器配多个 dest

一台服务器可以配多个 Reality 入站，每个入站用不同的 dest。

这在几种场景下有用：分散风险，不同用户组用不同的 dest，避免一个 dest 出问题所有用户都受影响；按需选择，不同地区的用户可以用延迟最低的那个；做 A/B 测试，对比不同 dest 的抗封锁效果。

配置方法是在 Xray 的 inbounds 里加几个监听不同端口的入站，每个入站用独立的 Reality 设置和不同的 dest。

注意，端口不同，就意味着只有一个入站能用 443。其他几个入站监听非 443 端口，新版 Xray 会打印前面说的那条警告（可能让 IP 被封），这一点要自己权衡。

## 常见问题

dest 选同一台服务器上的网站会怎样？如果你的服务器上真跑着一个网站，把 dest 指向这个网站的域名，技术上可行。但这样等于把 Reality 的核心优势丢了：GFW 可以通过主动探测，判断出这个“网站”是你自己搭的，跟高流量的真实商业网站对不上。

所有人都用 apple.com 当 dest，会不会被针对？从 Xray 官方给的信息看，用它确实容易被封。Xray v26.3.27 的发布说明写明，根据前段时间的经验，“偷苹果”极易导致服务器 IP 被封锁，所以这一版开始对 apple、icloud 目标打印警告。后来的版本又把 microsoft，以及 .cn、.ru、.ir 结尾的域名加了进去。至于 GFW 具体靠什么识别出来，官方没有说明。一种推测是统计异常：大量不属于苹果 CDN 的 IP 上，TLS 连接都声称在访问 apple.com。但大量节点共用同一个 SNI 会不会形成可检测的统计特征，目前没有公开的测量，这个说法只是推测。稳妥的做法是别盲目跟热门域名，优先选和 VPS 同地区、同网络、自己验证过的站点。

Reality 的 dest 和传统方案的 SNI 有什么区别？传统 TLS 方案里的 SNI 只是一个声明，你声称在访问这个域名，服务器返回的却是自己的证书，GFW 通过探测可以发现 SNI 和实际证书对不上。Reality 的 dest 是真正的转发目标，GFW 探测时拿到的证书确实来自这个网站，伪装得更彻底。

可以用 IP 地址当 dest 吗？不推荐。用 IP 地址的话，SNI 也得设成 IP 地址，而正常的 TLS 连接几乎都用域名做 SNI。拿 IP 地址当 SNI，本身就是一个很明显的异常特征。

dest 换证书会影响我的节点吗？大网站定期轮换证书是正常行为，Reality 对此有容错能力，证书轮换不会让现有的代理连接中断。Reality 每条连接都会去连一次目标网站，参照的始终是它当前的握手；代理客户端拿到的本来就是临时可信证书。但如果目标网站在轮换过程中短暂出现 TLS 配置异常，可能导致新连接建立失败。

怎么判断当前的 dest 效果好不好？最直接的指标是节点能活多久。节点长期稳定运行（几个月都没被封），说明 dest 的选择和整体配置都没问题。节点经常被封的话，先排除其他因素（比如协议指纹、流量模式），再试着换一个 dest。

## 外部参考

- [REALITY 项目](https://github.com/XTLS/REALITY)：Reality 协议的源码和文档
- [Xray-core 官方文档](https://xtls.github.io/)：Xray 的配置参考
- [VLESS+Reality 深度解析](/posts/vless-reality-deep-dive/)：站内的详细技术解读
- [REALITY dest 实测数据](https://ricco020.github.io/xray-reality-dest-measurements/)：12 个常见 dest 从同一台 VPS 测得的握手大小、OCSP stapling、TCP 延迟、根路径跳转，以及裸 curl 和浏览器 User-Agent 下的状态码，测量脚本和 CSV 在 [xray-reality-dest-probe](https://gitlab.com/ler.eric/xray-reality-dest-probe)，可以在自己的 VPS 上重跑
