---
title: "浏览器怎么走代理：系统代理、ZeroOmega、PAC 与 Firefox 单独设置"
date: 2026-11-29
updated: 2026-11-29
categories:
  - 代理软件
tags:
  - 浏览器
  - 系统代理
  - PAC
  - 配置
  - 排障
excerpt: "SwitchyOmega 是 MV2 扩展，Chrome 139 起已无法运行，Chrome 系浏览器改装 ZeroOmega 并核对扩展 ID，Firefox 用 FoxyProxy Standard。只开 TUN 时，浏览器的安全 DNS 会让按域名分流失效，QUIC 还可能绕开节点直连。"
index_img: /images/posts/browser-proxy.svg
---

## 前言

网上讲浏览器代理的教程，大多还在教装 Proxy SwitchyOmega。可它是 Manifest V2 扩展，Chrome 139 起已经完全不能运行，Chrome 应用商店也在 2026 年 8 月底把剩下的 MV2 扩展全部下架了。照着老教程做，第一步就会卡住。

如果你只想让浏览器走代理，或者开了客户端浏览器却死活不走，可以照着下面一项项对。

## 五种走法的区别

| 方式 | 管到哪些流量 | 适合谁 |
|------|------|------|
| 系统代理 | 读系统代理的程序，主要是浏览器和多数图形软件 | 大多数人 |
| TUN 模式 | 所有程序、所有协议，包括 UDP | 命令行、游戏也要走，或者需要 UDP |
| 浏览器扩展 | 装了扩展的那个浏览器配置文件 | 只想让浏览器走，或者不同配置文件走不同出口 |
| 启动参数 | 带参数启动的那个浏览器实例 | 临时用一下，或者多开一个独立实例 |
| Firefox 手动设置 | 这个 Firefox 配置文件 | 只用 Firefox 翻墙 |

一般开客户端的系统代理即可（一键开关，浏览器自动跟上）。只想让浏览器走、别的软件保持直连，再考虑扩展或者 Firefox 的手动设置。

端口去客户端里看：Clash Verge Rev 默认的混合端口是 7897，v2rayN 7.3.0 起是 10808，订阅配置里常见的是 7890，一律以客户端界面显示为准。下文示例统一写 7890，记得换成自己的。各客户端端口的细节之前写过，见 [命令行与开发工具走代理](/posts/terminal-proxy/)。

## 代理设置的来源

Chrome 这类 Chromium 浏览器拿代理设置有四个来源，优先级从高到低是：企业策略、扩展、启动参数、系统代理（Chrome 扩展文档里写明了这个顺序）。上面一层设了，下面的就不看了。

大部分“明明开了却不走”的问题，都能用这个顺序解释，排障时先想它。

### Chrome、Edge、Brave 与系统代理设置

Chromium 系浏览器没有自己的代理设置界面，默认跟着系统走。

平时我们不用手动去填，客户端的“系统代理”开关做的就是这件事：打开时把 `127.0.0.1:端口` 写进系统设置，关掉时再清掉。系统设置的位置记一下，排障时要用。

Chrome 的“设置 > 系统 > 打开您计算机的代理设置”，点进去打开的就是系统设置。Edge 的入口在“设置 > 系统和性能”（不同版本位置可能不一样）。

Windows 11 在“设置 > 网络和 Internet > 代理”。上半部分是自动设置，“使用设置脚本”就是填 PAC 地址。下半部分是“手动设置代理”，打开“使用代理服务器”，填地址和端口即可。

macOS 在“系统设置 > 网络”，选中正在用的网络，比如 Wi-Fi，点“详细信息”，再点“代理”。这里能分别填 HTTP、HTTPS 和 SOCKS 三种代理，“自动代理配置”填的是 PAC 地址。

Linux 上，Chromium 在 GNOME 或 KDE 桌面下会读桌面环境自己的代理设置。别的桌面环境只认启动参数和环境变量，写法见 `man google-chrome`。

### Safari

Safari 没有单独的代理设置，跟随 macOS 的系统设置。iPhone 和 iPad 上也一样，见后面手机一节。

### Firefox

Firefox 有自己的一套。打开“设置 > 隐私与安全”，拉到最下面的“连接与软件安全”，点“高级设置”，在“代理设置”一栏点“配置代理”，弹出来的就是“连接设置”窗口。

旧版 Firefox 的入口在“设置 > 常规”最下面的“网络设置 > 设置…”。找不到的话，直接在设置页的搜索框里搜“代理”即可。

窗口里能选不使用代理服务器、自动检测此网络的代理设置、使用系统代理设置、手动配置代理，以及自动代理配置的 URL（PAC）。默认是“使用系统代理设置”，对应 `network.proxy.type` 的默认值 5。所以不改的话，Firefox 和 Chrome 一样跟着系统走。

想让 Firefox 单独走代理，这里我们选“手动配置代理”，填 HTTP 代理即可（HTTP 代理天然把域名交给代理端解析，不用操心 DNS 那个勾）。

HTTP 代理填 `127.0.0.1`，端口填客户端的混合端口，然后勾上“也将此代理用于 HTTPS”。

想用 SOCKS 的话（和 HTTP 填一个就行），SOCKS 主机填 `127.0.0.1` 和同一个端口，选 SOCKS v5，再确认下面的“使用 SOCKS v5 时代理 DNS 查询”是勾上的。不勾的话域名会在本地解析，被污染的域名直接拿到错误的 IP。

新版 Firefox 这一项默认就是开的（对应 `network.proxy.socks5_remote_dns`，默认 true），老版本默认不开，建议进去看一眼。mihomo 的 mixed-port 两种协议都认，填哪种都连得上。

“不使用代理”一栏填不想走代理的地址。`localhost`、`127.0.0.1/8` 和 `::1` Firefox 已经默认排除，不用再写。

Firefox 的这些设置跟着配置文件存。新建一个配置文件，就是一套独立的代理设置。

### TUN 模式下的浏览器

开了 TUN 模式，浏览器什么都不用设。TUN 在网络层接管所有程序的流量，浏览器以为自己在直连，其实已经被客户端接走了。同时开着系统代理一般也没问题：浏览器会直接连本地的混合端口，这是本机回环连接，不经过 TUN，进的还是同一个内核。前提是系统代理里填的就是这个客户端的端口（别的客户端留下的设置会把浏览器带到别处去，排查见 [TUN 模式不生效的常见原因](/posts/tun-not-working/)）。

两种模式的原理之前写过，这里不再重复，见 [TUN 模式 vs 系统代理](/posts/tun-vs-system-proxy/)。

注意，只开 TUN 时，浏览器的安全 DNS 和 QUIC 各有一个坑（一个会让按域名的分流失效，一个可能让请求绕开节点直连），见后面“浏览器自带的坑”一节。

## 代理扩展

### SwitchyOmega 的现状

SwitchyOmega 原作者的仓库 FelisCatus/SwitchyOmega，简介里已经写明不再维护。它在 Chrome 上是 MV2 扩展。

2024 年 10 月起，Chrome 稳定版开始逐步停用 MV2 扩展。2025 年 7 月的 Chrome 138 起，用户不能再手动重新启用。Chrome 138 是最后一个配合企业策略还能跑 MV2 的版本，Chrome 139 起全部停止运行。2026 年 8 月 31 日，商店里剩下的 MV2 扩展全部下架。

Edge 慢一点。微软的时间表是 2026 年 11 月起，普通用户不能再重新启用 MV2 扩展，企业用户预计从 2027 年初开始。

Firefox 不受影响，Mozilla 明确说过没有淘汰 MV2 的计划。Firefox 扩展商店里的 Proxy SwitchyOmega 也还能装，但版本停在 2.5.10，最后一次更新是 2018 年 1 月。作者的说明里写着 Firefox 版是实验性移植，PAC 情景模式在 Firefox 上用不了。所以 Firefox 上也建议换成下面两个吧。

### ZeroOmega

[ZeroOmega](https://github.com/zero-peak/ZeroOmega) 是从 SwitchyOmega 分出来的，适配了 MV3，界面和用法基本照搬原版，老用户几乎不用重新学。

Chrome 应用商店里它叫“Proxy SwitchyOmega 3 (ZeroOmega)”，扩展 ID 是 `pfnededegaaopdmhkdmcofjmoldfiped`；Edge 商店里的 ID 是 `dmaldhchmoafliphkijbfhaomcgglmgd`。写这篇时的最新版本是 3.5.2。

Firefox 上认准 `addons.mozilla.org/firefox/addon/zeroomega/` 这个地址，开发者是 zero-peak。Firefox 商店里还有一个叫“Proxy SwitchyOmega 3 (ZeroOmega Lite)”的扩展，名字很像，但不是 zero-peak 发的。

商店里名字带 SwitchyOmega 的扩展有好几个，2024 年底被投毒的“Proxy SwitchyOmega (V3)”是另一个开发者发的，和 ZeroOmega 无关（那次事件的经过见 [代理客户端安全自查](/posts/client-safety-check/)）。代理扩展能看到你访问的每一个网址，所以来源一定要对。

**安装时请从 ZeroOmega 的 GitHub 页面点商店链接进去，装之前核对一下扩展 ID 和开发者。**

### FoxyProxy

[FoxyProxy](https://github.com/foxyproxy/browser-extension) 是老牌的代理扩展，Chrome、Edge、Firefox 都有，Chrome 版已经是 MV3。Firefox 扩展商店里的 FoxyProxy Standard 挂着 Mozilla 的“推荐”标（FoxyProxy Basic 没有）。

选哪个呢？Chrome 系浏览器用 ZeroOmega 即可（和 SwitchyOmega 一脉相承，网上的老教程大多还能对上）。Firefox 上两个都行，想省心就选 FoxyProxy Standard（进推荐名单前要过 Mozilla 的安全审查，之后还有自动检查和定期复审）。

### 情景模式的配置

那么这里我们以 ZeroOmega 为例（FoxyProxy 的概念差不多）。

ZeroOmega 自带两个情景模式：[直接连接] 和 [系统代理]。[系统代理] 的意思是扩展把代理控制权交还给浏览器（等于扩展把自己设的代理清掉），浏览器原来怎么走还怎么走。

然后我们点“新建情景模式…”。类型有代理服务器、PAC 情景模式、自动切换模式和虚情景模式，常用的是前三个。

代理服务器就是固定代理，最简单。“代理协议”选 HTTP 即可（Chrome 的 SOCKS5 不支持用户名密码，客户端开了代理认证就只能用 HTTP）。“代理服务器”填 `127.0.0.1`，“代理端口”填客户端的混合端口，然后点左边的“应用选项”保存。

下面的“不经过代理连接的主机列表”保持默认即可（默认已经有 `127.0.0.1`、`[::1]` 和 `localhost`）。

客户端没开认证的话，选 SOCKS5 也一样。HTTP 和 SOCKS5 在 Chrome 里都会把域名原样交给代理，由代理端解析。Chromium 的文档写明了，SOCKS5 一律在代理端解析，没有选项能改成本地。所以选哪个，网页请求的域名都不会在本地解析（DNS 预取是个例外，见启动参数一节）。

自动切换模式是按规则挑情景模式的。如果客户端本身已经在按规则分流，这一步可以跳过，建一个代理服务器情景模式就够了。博主不建议在扩展里再分一遍（两套规则叠在一起，出了问题都不知道是哪一层的锅）。

扩展只管“这个浏览器要不要交给客户端”，分流留给客户端的规则即可，写法见 [如何自定义规则](/posts/custom-rules/)。

确实要在扩展里分流的话，条件类型选“域名通配符”，填 `*.google.com`（这个写法同时匹配 google.com 本身和所有子域名），结果选刚才建的代理情景模式。最下面的“默认情景模式”选 [直接连接]。它还能导入 AutoProxy 格式的在线规则列表。

PAC 情景模式可以填一个 PAC 网址，也可以直接贴脚本，写法见后面 PAC 一节。

配好以后，点工具栏上的扩展图标，就能在几个情景模式之间切换。

### 扩展适合的场景

用扩展的好处是只动浏览器，不动系统，别的软件照常直连。比如电脑上有些软件一开系统代理就出问题，又不想开 TUN，这时只给浏览器装个扩展最省事。

另一个场景是不同配置文件走不同出口。Chrome 每个配置文件的扩展是分开装的，各装一个 ZeroOmega，各填一个端口即可。客户端那边用 mihomo 的 `listeners` 给每个端口绑一个节点：

```yaml
listeners:
  - name: profile-hk
    type: mixed
    port: 7891
    listen: 127.0.0.1
    proxy: 香港节点
  - name: profile-us
    type: mixed
    port: 7892
    listen: 127.0.0.1
    proxy: 美国节点
```

`proxy` 填节点名或策略组名，要和配置里的名字一字不差（填错了配置照样能加载，但从这个端口进来的连接都会失败，日志里报 `proxy xxx not found`）。`listen` 写 `127.0.0.1` 只给本机用，别改成 `0.0.0.0`。

从这个端口进来的流量直接走 `proxy` 指定的出口，不再看 `rules`，代价是国内网站也会绕一圈。想保留分流，可以改用 `rule` 字段指定一组子规则。或者不写 `proxy`，在 `rules` 里加一条 `IN-NAME,profile-us,美国节点`，放在国内直连规则之后、其他代理规则之前。

Clash Verge Rev 用户可以把这段写进“全局扩展覆写配置”。写完用 `netstat -ano | findstr 7891` 看一眼端口有没有起来。

注意，出口 IP 分开了，浏览器指纹照样能把这几个配置文件关联起来，见 [浏览器指纹与隐私防护](/posts/browser-fingerprint/)。

## 启动参数

不想装扩展，也可以在启动浏览器时带参数。

`--proxy-server` 指定代理，写成 `socks5://127.0.0.1:7890` 或 `http://127.0.0.1:7890` 都行，不写协议头默认当 HTTP。末尾加上 `,direct://`，代理连不上时会退回直连。

`--proxy-bypass-list` 指定不走代理的主机，分号分隔，只在同时用了 `--proxy-server` 时生效。`localhost` 和 `127.0.0.1` 这些本机地址 Chrome 已经默认绕过，不用再写。

`--proxy-pac-url` 指定 PAC 地址，`--no-proxy-server` 表示完全不用代理。Edge 认同样的参数，微软的文档里也列了这几个。VS Code 这类 Electron 程序同理，见 [AI 编程工具走代理](/posts/ai-dev-tools-proxy/)。

用 SOCKS5 时，域名在代理端解析，这一点和扩展一样。Chromium 的文档另外提到，DNS 预取这类组件可能绕开代理在本地查域名。介意的话可以再加 `--host-resolver-rules="MAP * ~NOTFOUND , EXCLUDE 127.0.0.1"`，代价是所有直连的网站都解析不了，只适合全部走代理的独立实例。

这里最大的坑：Chrome 已经开着的时候，带参数再启动一次，只会在原来的进程里开个新窗口，参数不生效。

要么先彻底退出，在地址栏打开 `chrome://quit` 即可；要么另给一个 `--user-data-dir`。后者会起一个独立的 Chrome，书签、扩展、登录状态都是单独的一套，和平时用的互不影响。

注意，启动参数的优先级低于扩展。装了 ZeroOmega 而且选的不是 [系统代理]，参数会被扩展盖掉（用 `--user-data-dir` 新起的实例没装扩展，不受影响）。

Windows 上在 PowerShell 里这样启动（Edge 把路径换成 `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`）：

```powershell
& "C:\Program Files\Google\Chrome\Application\chrome.exe" --user-data-dir="D:\ChromeProxy" --proxy-server="socks5://127.0.0.1:7890"
```

想做成快捷方式，就右键快捷方式 > 属性，在“目标”一栏的引号后面空一格，加上参数即可。

macOS 上用 `open`，`-n` 表示新开一个实例：

```bash
open -na "Google Chrome" --args --user-data-dir="$HOME/chrome-proxy" --proxy-server="socks5://127.0.0.1:7890"
```

Linux 上直接运行 `google-chrome --proxy-server="socks5://127.0.0.1:7890"`。

启动以后，我们打开 `chrome://version`，看“命令行”那一栏有没有刚才的参数即可。

## PAC 文件

PAC 是一段 JavaScript。浏览器每次发请求前调用里面的 `FindProxyForURL(url, host)`，按它返回的字符串决定怎么走。一个最小的例子：

```javascript
function FindProxyForURL(url, host) {
  // 本机和局域网直连（只比较字符串，不会触发 DNS 查询）
  if (isPlainHostName(host) ||
      shExpMatch(host, "*.local") ||
      shExpMatch(host, "192.168.*")) {
    return "DIRECT";
  }

  // 这几个域名交给本地客户端
  var list = ["google.com", "youtube.com", "github.com"];
  for (var i = 0; i < list.length; i++) {
    if (host === list[i] || dnsDomainIs(host, "." + list[i])) {
      return "PROXY 127.0.0.1:7890";
    }
  }

  // 其余直连
  return "DIRECT";
}
```

返回值常用三种：`PROXY 主机:端口` 是 HTTP 代理，`SOCKS5 主机:端口` 是 SOCKS5，`DIRECT` 是直连。几个可以用分号串起来，比如 `PROXY 127.0.0.1:7890; DIRECT`，前一个连不上就用后一个。`SOCKS5` 这个写法 Chrome 和新版 Firefox 都认，别的浏览器稳妥起见用 `PROXY`。

例子里多写了一个 `host === list[i]`，因为 `dnsDomainIs(host, ".google.com")` 只匹配子域名，不匹配 `google.com` 本身。

PAC 只能按网址和主机名判断。HTTPS 网址传进来时，路径和参数已经被浏览器去掉了，只剩 `https://主机:端口/` 这一截（Chrome 52 开始这么做，Chrome 75 起没法关掉）。想按路径分流是做不到的。

`isInNet()`、`dnsResolve()` 这类函数会在本地发 DNS 查询。又慢，被污染的域名还会拿到错误的 IP，判断就跟着错。“国内 IP 直连”这种分流，交给客户端的规则更靠谱。

Chrome 下载 PAC 只认 `http://`、`https://` 和 `data:` 三种地址，填 `file://` 本地路径是不行的。本地文件要用一个 HTTP 服务来提供。

Chrome 还会缓存 PAC。改了脚本以后，到 `chrome://net-internals/#proxy` 点一下“Re-apply settings”，让它重新拉取。

ZeroOmega 的自动切换模式页面上方有个“导出PAC”按钮，能把规则导出成 PAC 文件。导出的文件要放到一个 HTTP 服务上，再把网址填进系统设置或别的浏览器（直接填本地路径的话，Chrome 不认）。

### 客户端的 PAC 模式

有些图形客户端提供 PAC 形式的系统代理。

Clash Verge Rev 的“系统代理设置”里有“使用 PAC 模式”和“编辑 PAC”（从设置页“系统代理”那一项旁边的设置按钮进去，不同版本入口可能不一样）。

默认脚本返回的是 `PROXY 主机:混合端口; SOCKS5 主机:混合端口; DIRECT;`，所有请求还是先交给 mihomo 按规则分流。

末尾的 DIRECT 只在连不上客户端时兜底：客户端崩了，浏览器会退回直连，不会直接报错。PAC 地址由客户端自己用 HTTP 提供。

v2rayN 的系统代理菜单里有“Pac 模式”。选它以后 v2rayN 会在本地起一个 PAC 服务，按内置的域名列表决定哪些交给 `PROXY 127.0.0.1:端口`，其余直连。也可以在设置里指定“自定义 PAC 文件路径”。

这个模式只有 Windows 版有。注意，列表里没有的域名会直接直连，不经过 v2rayN 自己的路由规则，新网站打不开时要想到这一层。

一般用普通的系统代理即可（分流本来就在客户端里做，PAC 再分一遍意义不大）。PAC 模式适合经常开关客户端、不想浏览器跟着报错的情况。

## 浏览器自带的坑

### 安全 DNS

系统代理模式下，浏览器把域名交给代理，本地不查 DNS，扩展和启动参数也一样。所以浏览器开没开安全 DNS，对走代理的请求没有影响。

TUN 模式下就不一样了。浏览器要自己解析域名，客户端靠劫持 DNS、发 Fake-IP 来认出域名。

浏览器开了安全 DNS 的话，查询走的是加密的 HTTPS，客户端劫持不到，浏览器拿到真实 IP 直接去连。客户端只看到一个 IP，按域名写的规则就可能失效（mihomo 的 sniffer 能从 TLS 握手里把域名找回来一部分）。原理见 [Fake-IP vs Redir-Host](/posts/fake-ip-vs-redir-host/)，sniffer 的配置见 [mihomo 配置文件逐段详解](/posts/mihomo-config-anatomy/)。

Chrome 的开关在“设置 > 隐私和安全 > 安全 > 使用安全 DNS”。

默认是自动模式（英文界面叫“OS default (when available)”），只有系统 DNS 正好是 Chrome 名单里的公共 DNS，比如 8.8.8.8、1.1.1.1，才会自动升级成 DoH。名单里可没有国内的公共 DNS 哦。

手动选了某个服务商，就一定走 DoH。

Firefox 在“设置 > 隐私与安全 > 基于 HTTPS 的 DNS”，点“高级设置”可以选默认、自定义和关。自定义里能指定提供方，还能勾“安全 DNS 不可用时发出警告”（相当于旧版的最大保护）。旧版 Firefox 分默认保护、增强保护、最大保护和关闭四档。

所以开 TUN 时，建议把浏览器的安全 DNS 关掉，或者保持自动模式、系统 DNS 别填 8.8.8.8 这类，DNS 统一交给客户端。加密 DNS 本身怎么选，见 [DoH / DoT / DoQ](/posts/encrypted-dns/)。

### QUIC 与 HTTP/3

系统代理模式下，Chrome 不会对走代理的请求用 QUIC。在 Chrome 里，HTTP 代理和 SOCKS5 都只转 TCP，QUIC 发不过去，Chrome 会直接走 TCP 那条路，用户感觉不到。

TUN 模式下，Chrome 访问 YouTube、Google 这些支持 HTTP/3 的网站，会发 UDP 443 的包。节点支持 UDP，就照常走代理。

节点不支持 UDP 就麻烦了。比如 mihomo 里节点没写 `udp: true`，规则会跳过它继续往下匹配，一直匹配不到就走 DIRECT。

结果有两种。一种是 UDP 直连被墙，Chrome 要等 QUIC 失败才退回 TCP，可能表现为网页打开慢、时好时坏。另一种是 QUIC 真的直连出去了，这部分请求用的是你的真实 IP。

解决办法二选一。节点本身支持 UDP 的，在节点配置里加上 `udp: true` 即可（默认值见 [mihomo 配置文件逐段详解](/posts/mihomo-config-anatomy/)）；节点不支持，就干脆不让浏览器用 QUIC，在客户端规则的最前面加一条：

```yaml
rules:
  - AND,((NETWORK,UDP),(DST-PORT,443)),REJECT
  # 下面接原来的规则
```

代价是国内网站的 QUIC 也一起没了，会退回 TCP，影响不大。

也可以只在浏览器里关。Chrome 打开 `chrome://flags/#enable-quic`，把“Experimental QUIC protocol”改成 Disabled；Firefox 在 `about:config` 里把 `network.http.http3.enable` 改成 false。

### WebRTC

WebRTC 走 UDP 直接通信，代理设置管不到它（不管是系统代理还是扩展里设的代理），网页可以借它拿到你的真实 IP。开了 TUN、节点也支持 UDP 时，一般就没这个问题。

FoxyProxy 带有限制 WebRTC 的可选功能，别的检测和关闭方法见 [DNS 泄漏是什么、怎么检测、怎么防](/posts/dns-leak/)。

## 手机浏览器

Android 版 Chrome 没有代理设置，也不能装扩展。正常做法是用客户端的 VPN 模式。安卓上的代理客户端基本都是借系统的 VpnService 接管流量，开了以后 Chrome 什么都不用设。

Android 版 Chrome 的“设置 > 隐私和安全 > 使用安全 DNS”也有同样的开关，VPN 模式下它的影响和电脑上开 TUN 一样。

Android 的 Wi-Fi 设置里也能手动填代理（点开 Wi-Fi > 修改 > 高级选项 > 代理，各厂商叫法不一样）。但它只对这一个 Wi-Fi 生效，很多 App 也不认，一般不推荐。

Firefox Android 从 2023 年 12 月起开放了扩展。扩展商店里 FoxyProxy 和 ZeroOmega 都标了兼容 Android，可以装来单独给 Firefox 配代理。

iOS 上 Safari 跟随系统。客户端用的是系统的 VPN 接口，开了以后浏览器就走代理了。Wi-Fi 详情页里的“配置代理”也能填 HTTP 代理，同样只对这一个 Wi-Fi 生效。iOS 客户端的用法见 [Shadowrocket 使用指南](/posts/shadowrocket-guide/)。

## 排障

### 查看实际生效的设置

Chrome 地址栏打开 `chrome://net-internals/#proxy`，Edge 是 `edge://net-internals/#proxy`。

“Effective proxy settings”是浏览器实际在用的设置，“Original proxy settings”是来源给的原始设置。显示 `Use DIRECT connections.` 就是直连，`Proxy server:` 后面是固定代理，`PAC script:` 后面是 PAC 地址。

“Re-apply settings”会重新读取一遍代理设置，前面 PAC 一节用的就是它。

“Clear bad proxies”清掉被标记为坏掉的代理。用了 `PROXY ...; DIRECT` 这种带兜底的写法时，代理连不上一次就会被标记，之后一段时间 Chrome 都直接走 DIRECT。客户端重新打开以后点一下就好了。

Chrome 的“设置 > 系统”里，代理那一行如果变成“Chrome 使用的是一款扩展程序的代理设置”（英文界面是“Chrome is using proxy settings from an extension”），说明扩展接管了代理。Firefox 的连接设置窗口顶部出现“禁用扩展”按钮，也是同一个意思。

### 三个常见报错

`ERR_PROXY_CONNECTION_FAILED`：浏览器连不上代理本身，要么代理地址解析失败，要么那个端口 TCP 连不上。最常见的是客户端已经退出或者崩了，系统代理却没清掉；其次是端口填错。

处理办法是打开客户端，或者到系统设置里把“使用代理服务器”关掉。如果是扩展设的，切回 [系统代理] 或 [直接连接]。退出客户端前先关掉系统代理开关，可以少遇到这种情况。Firefox 遇到同样的情况会提示“代理服务器拒绝连接”。

`ERR_TUNNEL_CONNECTION_FAILED`：端口连上了，但通过 HTTP 代理发 CONNECT 建隧道失败了。一般是代理拒绝了这次请求，比如要求认证、被规则拦下，或者那个端口其实不是 HTTP 代理。

用 mihomo 系客户端时这个错比较少见。它收到 CONNECT 会先回 200，再去连节点，节点不通时浏览器看到的一般是 `ERR_CONNECTION_CLOSED` 这类连接被关闭的错误，这时该查的是节点。

`ERR_SOCKS_CONNECTION_FAILED`：和 SOCKS 代理握手失败。常见原因是端口不是 SOCKS，比如老版本 v2rayN 的 SOCKS 是 10808、HTTP 是 10809，填混了；或者代理要求用户名密码，而 Chrome 的 SOCKS5 不支持认证。填 mihomo 的 mixed-port，基本不会遇到协议对不上的问题。

### 开了客户端不走、关了打不开的原因

开了客户端，浏览器却不走代理，先确认客户端里的“系统代理”开关真的打开了（只把客户端开着的话，系统设置里的代理是空的）。

开关开了还不走，多半是扩展把系统代理盖住了。比如 ZeroOmega 停在 [直接连接]，或者固定代理里填的还是旧端口。

按前面说的优先级，扩展高于系统代理，客户端写进系统的设置浏览器根本没看。把扩展切到 [系统代理]，或者把端口改对即可。

关了客户端，浏览器打不开网页，就是反过来：代理设置还指着一个没人监听的端口，报的就是前面那个 `ERR_PROXY_CONNECTION_FAILED`，按那里的办法处理即可。

开过 TUN 和 Fake-IP 的，还可能是浏览器缓存了假 IP，见 [Fake-IP 模式下的 DNS 问题排查](/posts/fake-ip-dns-issues/)。

公司电脑上，如果 Chrome 设置里代理那一行写着“Chrome 使用的是由您的管理员指定的代理设置”，或者 `chrome://net-internals/#proxy` 显示的设置和你配的都对不上，看看 `chrome://policy` 里有没有代理相关的策略。企业策略优先级最高，扩展和参数都盖不过它（公司设备上动代理之前，也请先确认单位的规定）。

如果浏览器的代理设置都没问题，用 `curl -x http://127.0.0.1:7890 -I https://www.google.com`（Windows PowerShell 里要写 `curl.exe`）直接指定代理也连不通，那就不是浏览器的事了，按 [节点连不上？系统排查流程](/posts/connectivity-checklist/) 去查节点和客户端。

> 参考自：[Chrome Manifest V2 支持时间表](https://developer.chrome.com/docs/extensions/develop/migrate/mv2-deprecation-timeline)、[Microsoft Edge Manifest V3 迁移时间表](https://learn.microsoft.com/en-us/microsoft-edge/extensions/developer-guide/manifest-v3)、[Mozilla：Manifest V3 & Manifest V2 March 2024 update](https://blog.mozilla.org/addons/2024/03/13/manifest-v3-manifest-v2-march-2024-update/)、[Chromium 代理文档 proxy.md](https://chromium.googlesource.com/chromium/src/+/HEAD/net/docs/proxy.md)、[Chromium 网络设置与启动参数](https://www.chromium.org/developers/design-documents/network-settings/)、[Chromium SOCKS 代理说明](https://www.chromium.org/developers/design-documents/network-stack/socks-proxy/)、[Chromium Linux 代理配置](https://chromium.googlesource.com/chromium/src/+/HEAD/docs/linux/proxy_config.md)、[Run Chromium with flags](https://www.chromium.org/developers/how-tos/run-chromium-with-flags/)、[Chromium 网络错误码 net_error_list.h](https://chromium.googlesource.com/chromium/src/+/HEAD/net/base/net_error_list.h)、[chrome.proxy API](https://developer.chrome.com/docs/extensions/reference/api/proxy)、[chrome.types 设置优先级](https://developer.chrome.com/docs/extensions/reference/api/types)、[Microsoft Edge 代理启动参数](https://learn.microsoft.com/en-us/deployedge/edge-learnmore-cmdline-options-proxy-settings)、[在 Windows 中使用代理服务器](https://support.microsoft.com/en-us/windows/use-a-proxy-server-in-windows-03096c53-0554-4ffe-b6ab-8b1deee8dae1)、[在 Mac 上更改代理设置](https://support.apple.com/guide/mac-help/change-proxy-settings-on-mac-mchlp2591/mac)、[MDN：PAC 文件](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Proxy_servers_and_tunneling/Proxy_Auto-Configuration_PAC_file)、[Firefox 连接设置](https://support.mozilla.org/zh-CN/kb/connection-settings-firefox)、[Firefox 设置页改版](https://blog.mozilla.org/en/firefox/firefox-settings/)、[Firefox for Android 开放扩展](https://blog.mozilla.org/addons/2023/11/28/open-extensions-on-firefox-for-android-debut-december-14-but-you-can-get-a-sneak-peek-today/)、[Chrome 安全设置与安全 DNS](https://support.google.com/chrome/answer/10468685)、[Pixel 网络设置](https://support.google.com/pixelphone/answer/9655181)、[SwitchyOmega](https://github.com/FelisCatus/SwitchyOmega)、[ZeroOmega](https://github.com/zero-peak/ZeroOmega)、[FoxyProxy](https://github.com/foxyproxy/browser-extension)、[Firefox 推荐扩展计划](https://extensionworkshop.com/documentation/publish/recommended-extensions/)、[mihomo listeners](https://wiki.metacubex.one/config/inbound/listeners/)、[mihomo 规则](https://wiki.metacubex.one/config/rules/)、[Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev)、[v2rayN](https://github.com/2dust/v2rayN)
