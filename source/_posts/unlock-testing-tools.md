---
title: 常见流媒体解锁检测工具与方法
date: 2026-05-10
updated: 2026-11-29
categories:
  - 流媒体与解锁
tags:
  - 解锁
  - 检测
  - Netflix
  - 工具
  - 测试
index_img: /images/posts/unlock-testing-tools.png
excerpt: RegionRestrictionCheck 的 check.unlock.sh 一键命令已经 404，改从 GitHub raw 拉 check.sh，一次能测 Netflix、Disney+、ChatGPT 等 30 多项服务。结果里黄色的 Originals Only 表示只能看 Netflix 自制内容。
---

## 前言

连上节点，打开 Netflix 却提示你在用代理；昨天还能用的 ChatGPT，今天突然 Access denied。节点到底能不能解锁，最靠谱的办法就是自己测。

解锁本身的原理之前写过，这里不再重复，见[流媒体解锁是什么](/posts/streaming-unlock-basics/)。

## 解锁状态会变

IP 可能随时被拉黑，DNS 策略也可能调整。流媒体平台和 AI 服务封代理 IP，是一个持续的攻防过程，所以解锁测试做一次是不够的。

IP 声誉会变。同一个 IP 段今天能解锁 Netflix，下周可能就被标记成代理 IP 了。

服务商也会调整策略，Netflix、Disney+ 这些平台会定期更新自己的 IP 黑名单数据库。

IP 池也会变动。VPS 提供商可能重新分配 IP 地址，换了新 IP，解锁情况可能就不一样了。

还有 DNS 解析。有些解锁靠 DNS 返回特定区域的 IP，DNS 策略一改，解锁也会跟着受影响。

### 各家服务查得有多严

各个服务查代理 IP 的力度差别很大，大致如下：

| 服务 | 检测严格程度 | 说明 |
|------|------------|------|
| Netflix | 高 | 持续更新黑名单，区分原生 IP 和广播 IP |
| Disney+ | 中高 | 检测较严格，但比 Netflix 宽松一些 |
| YouTube Premium | 中 | 主要依赖 IP 地理位置判断 |
| Spotify | 中 | 注册时检测较严，日常使用相对宽松 |
| ChatGPT/OpenAI | 高 | 封锁大量数据中心 IP |
| Claude | 中 | 有 IP 地区限制 |
| Steam 商店 | 低 | 主要看 IP 地理位置 |
| TikTok | 中高 | 结合 IP、SIM 卡、GPS 等多因素判断 |

测的时候可以照着这个排一下优先级。

## 在线检测工具

在线工具最简单，浏览器打开对应的网站，很快就能知道当前 IP 的解锁状态。

### IP 信息查询

测解锁之前，先确认一下代理 IP 的基本信息。

[ipinfo.io](https://ipinfo.io/) 是最常用的 IP 信息查询服务。能看到 IP 地址和地理位置、ASN（自治系统号）和运营商，还有 IP 类型（ISP、hosting、business 等）。

IP 类型这一项很关键。大多数流媒体服务会封标记为 `hosting`（托管/数据中心）的 IP，`isp`（住宅）类型的 IP 通常可以解锁。原生 IP、住宅 IP 这些叫法的区别，见[什么是原生 IP、广播 IP、住宅 IP](/posts/ip-types/)。

[ip.sb](https://ip.sb/) 是个很简洁的查询工具，IPv4 和 IPv6 都能查，命令行里也能直接用：

```bash
curl ip.sb
```

[bgp.tools](https://bgp.tools/) 给的 BGP 和 ASN 信息更详细，能看到 IP 属于哪家网络运营商、上游提供商是谁。用来判断 IP 质量，很有参考价值。

[whoer.net](https://whoer.net/) 会给一个综合的匿名性评分，里面有 IP 地理位置、DNS 泄漏检测、WebRTC 泄漏检测、浏览器指纹信息和黑名单状态。如果它显示你的 IP 上了某些黑名单，那流媒体解锁的可能性就比较低了。

### 流媒体解锁检测

测 Netflix 最直接的办法就是连上代理，打开 Netflix 官网，随便播一个内容。如果看到“您似乎正在使用解锁工具或代理”的错误提示，说明 IP 已经被识别出来了。

注意 Netflix 的解锁分两种级别。完全解锁（Full Native）能看这个地区的全部内容，通常需要原生住宅 IP；仅自制内容（Self-made Only）只能看 Netflix 自制的内容，部分数据中心 IP 也可以做到。

### 泄漏检测

还有两个工具不直接测解锁，但能帮你找出可能导致解锁失败的泄漏问题。

[browserleaks.com](https://browserleaks.com/) 做的是全面的浏览器隐私和泄漏检测。IP 地址泄漏（IPv4/IPv6）、WebRTC 泄漏、DNS 泄漏、Canvas 指纹、WebGL 指纹都能查。它查出来的问题可能就是解锁失败的原因，比如 DNS 泄漏让服务商检测到了你的真实位置。

[ipleak.net](https://ipleak.net/) 专门查 IP 和 DNS 泄漏，界面很直观。打开就能看到你的公网 IP、DNS 服务器地址（有没有泄漏就看这一栏）、WebRTC 本地 IP 和地理位置。

如果 DNS 查出来的地址和代理 IP 不在同一个地区，说明存在 DNS 泄漏，这会影响解锁。

## 命令行检测脚本

要批量测好几个节点的话，命令行脚本比在线工具快得多。

### media-unlock-test（RegionRestrictionCheck）

这是目前最流行的流媒体解锁检测脚本，社区维护，一次能测 30 多个流媒体和 AI 服务的解锁状态。项目地址在 [GitHub - lmc999/RegionRestrictionCheck](https://github.com/lmc999/RegionRestrictionCheck)。

用法是在已经走代理的 VPS 或本地终端里运行：

```bash
bash <(curl -L -s check.unlock.sh)
```

注意，截至 2026 年 11 月，上面这行已经跑不起来了：`check.unlock.sh` 访问是 404，跑下去什么都不会发生。项目 README 里现在写的是 `bash <(curl -L -s check.unlock.media)`，可是 `check.unlock.media` 这个域名的注册也过期了，打开是 Namecheap 的域名过期页，curl 拿到的是一个 HTML 网页，脚本同样跑不起来（作者续费之后可能会恢复）。

所以现在建议直接从 GitHub 拉脚本，用 `bash <(curl -L -s https://raw.githubusercontent.com/lmc999/RegionRestrictionCheck/main/check.sh)` 即可，拿到的就是仓库里的 `check.sh`。

**`bash <(curl ...)` 会直接执行下载到的内容，短域名过期后可能被别人注册，不放心的话先把脚本下载下来看一眼再跑。**

另外还有几个参数，加在命令最后即可：`-M 4` 只测 IPv4，`-M 6` 只测 IPv6，`-E en` 把输出换成英文。

测的服务很多，节选一部分。流媒体有 Netflix、Disney+、YouTube Premium、Amazon Prime Video、HBO Max、Hulu、Paramount+、Peacock、Discovery+；音乐有 Spotify，测的是能不能注册；AI 服务有 ChatGPT、Claude、Gemini、Meta AI；其他还有 Steam、Reddit、Wikipedia。Steam 只看商店显示的货币，Wikipedia 看的是能不能编辑。

结果用颜色区分：绿色的 Yes 表示能解锁，红色的 No 表示不能，黄色的 Originals Only 表示只能看自制内容（比如 Netflix 那一项）。

这个脚本要在代理节点所在的服务器上跑，或者在本地通过 `proxychains` 等工具让它走代理。proxychains 怎么配，见[命令行与开发工具走代理](/posts/terminal-proxy/)。脚本本身也带了一个 `-P` 参数，可以直接指定 socks5 或 http 代理。

测出来的结果只反映当前这个时间点，不代表永久有效。另外有一部分测试项，需要网络能正常访问对应的服务，才能得出准确结果。

### 针对特定服务的检测

只关心某一个服务的话，一行 curl 就够了。

Netflix：

```bash
curl -sS --max-time 10 'https://www.netflix.com/title/81280792' -o /dev/null -w "%{http_code}" -H 'User-Agent: Mozilla/5.0'
```

返回 200 表示可以访问（可能解锁），返回 403 表示被拦截了。

ChatGPT：

```bash
curl -sS 'https://chat.openai.com/cdn-cgi/trace' | grep -E 'loc=|warp='
```

看返回的地区信息，判断这个地区在不在 ChatGPT 的支持范围里。

YouTube Premium 的区域：

```bash
curl -sS 'https://www.youtube.com/premium' -H 'Accept-Language: en' | grep -o 'countryCode":"[^"]*' | head -1
```

输出里的 countryCode 就是 YouTube 认定的地区。

## 手动测试方法

有时候最靠谱的测试，就是直接用一下这个服务本身。

### Netflix 手动测试

连上代理节点，打开 Netflix 网站或 App。然后搜一部已知只在特定地区有版权的影片，点播放，能正常播就说明解锁成功了。

再翻一翻片库，看是不是能看到这个地区完整的内容列表。

那么要判断是完全解锁还是只解锁了自制内容呢，可以搜一部非 Netflix 自制的影片（比如某个地区独家引进的电影）。能找到也能播，就是完全解锁；如果只能看到带 Netflix Original 标记的内容，那就只是自制内容解锁。

### Disney+ 手动测试

连上代理后打开 Disney+ 网站，试着注册或登录，再随便挑一个内容播放。

注意，Disney+ 查 IP 主要就在注册和播放内容这两个环节。

### ChatGPT/OpenAI 手动测试

连上代理后打开 [chat.openai.com](https://chat.openai.com/)（现在会自动跳到 chatgpt.com），试着登录或注册。

如果出现“Access denied”，或者被要求做验证，验证码却反复失败，说明 IP 被封了。

注意，就算网页能打开，API 调用也可能还受 IP 限制。

## DNS 解锁验证

还有一种解锁方案是 DNS 解锁服务。验证它有没有生效，需要多走几步。

### DNS 解锁的原理

DNS 解锁服务用一台自定义的 DNS 服务器，把流媒体域名解析到特定的中转 IP。

比如你查 `netflix.com`，正常会拿到 Netflix 在你附近的 CDN 节点；DNS 解锁服务器返回的，却是一台位于目标地区的中转服务器。两种解锁方式的区别，见[DNS 解锁 vs 原生 IP 解锁](/posts/dns-vs-native-unlock/)。

### 验证 DNS 解锁

先确认 DNS 服务器有没有生效：

```bash
nslookup netflix.com
```

看返回的 DNS 服务器地址，是不是你配置的那个解锁 DNS。

然后检查解析结果：

```bash
dig netflix.com +short
```

分别走解锁 DNS 和普通 DNS 各查一次，对比两边的解析结果。结果不一样，说明 DNS 解锁在起作用。

最后还是要实际打开流媒体服务确认一下。DNS 解锁生效了，也不一定就能解锁。中转服务器的 IP 要是也被标记了，照样会失败。

### DNS 泄漏与解锁失效

DNS 泄漏是解锁失败的常见原因之一。

就算你配了 DNS 解锁，如果系统的 DNS 查询走了别的路径（比如 IPv6 DNS、浏览器的 DoH、应用内置的 DNS），流媒体服务检测到的 DNS 位置就可能和代理 IP 对不上，从而触发封锁。

用 [ipleak.net](https://ipleak.net/) 或 [dnsleaktest.com](https://dnsleaktest.com/) 可以很快查出有没有 DNS 泄漏。泄漏的成因和怎么防，见[DNS 泄漏是什么、怎么检测、怎么防](/posts/dns-leak/)。

## IP 质量评估

能不能解锁，说到底看的是 IP 质量。这几个工具可以帮你把一个 IP 查得比较全。

### ipinfo.io 的 IP 类型判断

[ipinfo.io](https://ipinfo.io/) 会给 IP 标一个类型：

| IP 类型 | 含义 | 解锁概率 |
|---------|------|----------|
| isp | 住宅/ISP IP | 高 |
| business | 商业 IP | 中高 |
| hosting | 数据中心/托管 IP | 低 |
| education | 教育机构 IP | 中 |

ipinfo 的文档里还有一类 government，就是政府机构的 IP。

一般来说，`isp` 类型的 IP 解锁概率最高，`hosting` 类型的 IP 最容易被封锁。

### Scamalytics IP 评分

[Scamalytics](https://scamalytics.com/ip) 会给 IP 打一个“欺诈风险评分”，分数越低越好。

0-25 是低风险，解锁概率高；25-50 是中等风险；50-75 是高风险，很可能被识别为代理；75-100 是极高风险。

### 黑名单检查

还有一些网站能查 IP 在不在各种公开黑名单里。

[abuseipdb.com](https://www.abuseipdb.com/) 查的是 IP 的滥用历史记录，[multirbl.valli.org](http://multirbl.valli.org/) 可以同时查多个 RBL（实时黑名单）。

如果一个 IP 同时出现在好几个黑名单里，那解锁任何服务的可能性都很低了。

## 测试频率与建议

### 需要重测的情况

这几种情况，应该重新测一遍节点的解锁状态：刚买或刚换了代理服务，第一时间确认解锁能力；IP 地址变了，比如 VPS 换了 IP；原本能解锁的服务突然不行了，可能是 IP 被拉黑；机场更新了节点列表，新节点需要测；流媒体服务出现异常，比如 Netflix 突然只显示自制内容。

### 测试策略

日常使用的话，遇到问题再测即可，不需要频繁检测。

切换节点后，先快速测最重要的几个服务（Netflix、ChatGPT 这些）。要批量测，就用命令行脚本一次把所有服务测完，省时间。

建议把结果记下来，哪些节点能解锁哪些服务，后面切换的时候就方便了。

### 测试的局限

所有测试工具都有一定的局限。测试结果只代表当前时刻的状态；某些服务的 API 和网页端可能有不同的 IP 策略；同一个服务在不同地区的检测策略也可能不同；浏览器缓存或 DNS 缓存还可能影响测试结果。

## 常见问题

脚本显示能解锁，实际播放却失败，是怎么回事呢？可能是脚本测的端点和实际播放用的 CDN 节点不一样；也可能是 DNS 泄漏，实际流量走了别的路径；还可能是流媒体服务在你测完之后更新了黑名单。建议脚本测试和手动测试一起用，交叉验证一下。

IPv6 的解锁情况怎么测？跑解锁测试脚本的时候加上 IPv6 参数即可（RegionRestrictionCheck 是 `-M 6`）。大部分在线检测工具也支持 IPv6。注意，有些流媒体服务会优先用 IPv6，如果你的 IPv6 地址和 IPv4 解锁状态不一样，就可能遇到时好时坏的问题。这种情况的成因见[IPv4 与 IPv6 在解锁中的作用](/posts/ipv4-vs-ipv6-unlock/)。

住宅 IP 一定能解锁吗？不一定。住宅 IP 的解锁概率确实远高于数据中心 IP，但如果这个住宅 IP 以前被大量代理用户用过，照样可能被标记。另外，某些地区的住宅 IP 整段都被封锁过。

测解锁需要登录对应的服务吗？大部分命令行脚本和在线工具不用登录，就能判断基本的解锁状态。但有些情况（比如 Netflix 到底是完全解锁还是只解锁自制内容）可能要登录才能判断准确。

好几个代理节点都测不过怎么办？先确认是不是 DNS 泄漏。再看看这些节点是不是都在同一个 IP 段（是的话，可能整个段都被封了）。都排除了，就考虑换代理服务，或者要求机场提供解锁节点吧。

机场宣传的“Netflix 解锁”可信吗？需要自己验证。部分机场确实有稳定的解锁节点（一般是用住宅 IP 或 DNS 解锁方案），但也有些机场的宣传有夸大的成分。养成自己测一下的习惯，是最可靠的。

## 工具汇总与外部链接

### IP 信息查询

- [ipinfo.io](https://ipinfo.io/)：IP 地理位置和类型查询
- [ip.sb](https://ip.sb/)：简洁的 IP 查询
- [bgp.tools](https://bgp.tools/)：BGP 和 ASN 信息
- [whoer.net](https://whoer.net/)：综合匿名性评分

### 泄漏检测

- [browserleaks.com](https://browserleaks.com/)：浏览器隐私检测
- [ipleak.net](https://ipleak.net/)：IP 和 DNS 泄漏检测
- [dnsleaktest.com](https://dnsleaktest.com/)：DNS 泄漏专项检测

### 解锁检测

- [RegionRestrictionCheck](https://github.com/lmc999/RegionRestrictionCheck)：综合解锁检测脚本

### IP 质量评估

- [Scamalytics](https://scamalytics.com/ip)：IP 欺诈风险评分
- [AbuseIPDB](https://www.abuseipdb.com/)：IP 滥用历史查询
