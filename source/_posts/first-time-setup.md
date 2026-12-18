---
title: 第一次使用代理：从零开始的配置指南
date: 2026-05-10
updated: 2026-11-29
categories:
  - 入门指南
tags:
  - 教程
  - 配置
  - Clash Verge
  - Shadowrocket
  - v2rayNG
  - 新手入门
index_img: /images/posts/first-time-setup.jpg
excerpt: "装好客户端、导入机场的订阅链接、打开系统代理，几分钟就能连上 Google，电脑用 Clash Verge Rev，Android 用 v2rayNG。iPhone 下 Shadowrocket 要海外 Apple ID，借来的共享账号只在 App Store 登录，别登进 iCloud。"
---

## 前言

这篇写给从来没用过代理工具的人：机场套餐已经买好了，手里有一个订阅链接，但不知道下一步该干什么。

我们从下载客户端开始，一直走到能打开 Google 为止。Windows、macOS、iOS、Android 四个平台都有，已经知道订阅链接、客户端是什么的，可以直接跳到自己的平台那一节。

如果订阅链接、客户端这些词对你来说还很陌生，建议先看一下[术语科普](/posts/terminology/)，再回来跟着操作。

这篇不讲自建服务器，也不讨论协议怎么选，目标只有一个：用最短的时间连上 Google。

## 准备工作

整个过程只需要两样东西：一个机场的订阅链接（在机场服务商那里注册账号、买好套餐就能拿到），再加几分钟时间。

就这些。客户端软件都是免费的（iOS 上的 Shadowrocket 除外），代理协议什么的暂时也不用懂，每一步在做什么，下面都会顺手解释，跟着做就行。

## 获取订阅链接

订阅链接是机场给你的一串网址，里面包含了你能用的所有代理服务器（也叫“节点”）的配置信息。客户端拿到这个链接，就知道该连哪台服务器、用什么方式连。

### 找到订阅链接

1. 登录机场服务商的官网（就是你注册时的那个网站）。
2. 在用户中心或者仪表盘（Dashboard）里，找“订阅”或者“Subscription”相关的入口。
3. 这里会看到一个或几个链接，一般长这样：
   ```
   https://example.com/api/v1/client/subscribe?token=xxxxxxxxxxxx
   ```
4. 把这个链接复制下来，后面每个平台的配置都要用到它。

有些机场会给好几种格式的订阅链接（Clash 格式、V2Ray 格式、SIP008 格式等）。能选的话，用 Clash Verge Rev（Windows/macOS）的选 Clash 格式；用 Shadowrocket（iOS）的选通用格式或者 V2Ray 格式都行；用 v2rayNG（Android）的选 V2Ray/base64 格式。

只有一个链接没得选也没关系，大部分客户端都能自动识别。

### 保管好订阅链接

**订阅链接是你的私人凭证，效果等同于账号密码。**

不要发到群里，不要截图分享，也不要贴到任何公开的地方。别人拿到你的订阅链接，就能直接用掉你的流量配额。

## Windows 配置（Clash Verge Rev）

Windows 上推荐用 Clash Verge Rev，它是目前最推荐的几个客户端之一，界面清晰，功能完善，对新手也友好。更完整的用法见[Clash Verge Rev 使用指南](/posts/clash-verge-guide/)。

### 下载安装

那么这里我们先去 GitHub 把安装包下载下来：

1. 打开 [Clash Verge Rev 的 GitHub 发布页面](https://github.com/clash-verge-rev/clash-verge-rev/releases)：
   ```
   https://github.com/clash-verge-rev/clash-verge-rev/releases
   ```
2. 在最新版本（Latest）的 Assets 列表里，找文件名里带 `x64-setup.exe` 的安装包，大多数 Windows 电脑选 `x64` 版本即可。
3. 下载完成后双击运行安装程序，一路点“下一步”就行。

少数用 ARM 处理器的电脑（比如部分骁龙笔记本），选文件名带 `arm64` 的那个。

以前这里还有 `x64.msi` 格式的安装包，现在的发布页已经不提供了（v2.5.10 的 Assets 里，Windows 只有 exe 安装包），所以找不到 msi 也不用奇怪哦。

安装过程中如果提示要装 WebView2 Runtime，点同意即可。这是微软的一个运行时组件，很多软件都在用，安全无害（Clash Verge Rev 的界面就是靠它显示的）。万一 WebView2 怎么都装不上，官方文档建议换成文件名带 `fixed_webview2` 的安装包，它自带了 WebView2。

装好之后，桌面或者开始菜单里会出现 Clash Verge Rev 的图标。

### 导入订阅

打开 Clash Verge Rev，点左侧菜单栏的 Profiles 标签（中文界面里叫“订阅”）。

页面顶部有一个输入框，旁边是导入按钮。把订阅链接粘贴进输入框，然后点导入（或者直接按回车）。

等几秒钟，程序会从机场拉取所有节点配置。成功的话，下方会多出一个配置项，显示配置名称和节点数量。

注意要确保这个配置项是选中的（高亮状态）。

如果提示出错，检查一下订阅链接是不是复制完整了（最常见的问题就是链接末尾被截断），机场账号状态是不是正常、套餐有没有生效。

也可以在浏览器里直接打开订阅链接，看看有没有内容返回。浏览器也打不开的话，就是链接本身或者机场服务的问题了。

### 开启系统代理

然后点左侧的 Settings 标签（设置），找到 System Proxy（系统代理）开关，打开它即可。

打开系统代理后，Clash Verge Rev 会告诉操作系统：“所有网络请求先经过我”。这样浏览器里的流量就被代理接管了。

另一个选项是 TUN 模式（中文界面叫“虚拟网卡模式”）。它比系统代理更彻底，会接管系统层面的所有网络流量，包括那些不走系统代理设置的应用。

代价是需要管理员权限：要先装好 Clash Verge Rev 的系统服务，或者用管理员身份运行它，才能开 TUN。所以第一次开启时会弹出授权窗口。

新手建议先用系统代理，够用了，TUN 模式以后需要时再开。两种模式的详细区别见[TUN 模式 vs 系统代理](/posts/tun-vs-system-proxy/)。

![Clash Verge Rev 设置界面](/images/inline/clash-verge-settings.webp)
*图片来源：[Clash Verge](https://clashverge.net/)*

### 验证

打开浏览器（Chrome、Edge 等都行），在地址栏输入 `google.com`，按回车。Google 搜索页面能正常加载出来，配置就完成了。

打不开的话，按下面的顺序排查。

先确认订阅已经导入并且被选中：回到 Profiles 页面，看你的配置是不是激活状态。

然后确认代理已经开启：Settings 页面的 System Proxy 开关是不是打开的。

再换一个节点试试，当前选中的节点可能刚好不可用（选法见下一节“选择节点”）。

最后检查浏览器的代理设置。有些浏览器扩展可能会覆盖系统代理设置，比如 Proxy SwitchyOmega，或者从它分出来的 ZeroOmega，暂时禁用这类扩展再试（浏览器到底从哪拿代理设置，见[浏览器怎么走代理](/posts/browser-proxy/)）。

### 选择节点

导入订阅后，可能会看到几十甚至上百个节点，怎么选呢？

这里我们点左侧的 Proxies 标签（代理），会看到一个或几个策略组，比如“节点选择”“Overseas”“Streaming”等，这些是机场按用途分好的节点分组。

点策略组旁边的闪电图标（延迟测试按钮），给所有节点测一遍。测完后每个节点后面会显示延迟数值，单位是毫秒（ms）。

绿色、数值较低（< 200ms）的，连接质量好；黄色、数值中等（200-500ms）的，可以用，但可能偶尔卡顿；红色或者超时的，就是不可用，别选（具体按什么数字变色，各家客户端可能不一样）。

然后点一个绿色、延迟低的节点，选中它即可。延迟这个数字具体测的是什么，可以看[延迟测试的数字到底代表什么](/posts/latency-test-explained/)。

从中国大陆出发，一般来说香港（HK）节点延迟最低，适合日常浏览；日本（JP）和新加坡（SG）节点延迟也不错，速度稳定；美国（US）节点延迟高一些，但访问美区服务（ChatGPT、Netflix 美区等）时可能需要它。

不确定选哪个，就先选延迟最低的那个吧。

## macOS 配置（Clash Verge Rev）

macOS 上同样推荐 Clash Verge Rev，界面和功能跟 Windows 版几乎一模一样。

### 下载安装

1. 同样是去 GitHub 发布页面：
   ```
   https://github.com/clash-verge-rev/clash-verge-rev/releases
   ```
2. 这里下载 `.dmg` 文件。M 系列芯片（M1/M2/M3/M4）的 Mac 选 `aarch64.dmg`，Intel 芯片的选 `x64.dmg`。
3. 打开下载好的 `.dmg` 文件，把 Clash Verge Rev 拖进 Applications（应用程序）文件夹。

不确定自己是哪种芯片的话，点左上角苹果菜单里的“关于本机”看一眼即可。

第一次打开时，macOS 可能会提示“无法验证开发者”。这时去系统设置 → 隐私与安全性，找到 Clash Verge Rev 的提示，点“仍要打开”。

### 导入订阅和开启代理

打开以后会发现界面跟 Windows 版一模一样，步骤也完全相同：Profiles 标签里粘贴订阅链接并导入，Settings 标签里打开 System Proxy，再用浏览器打开 google.com 验证。

TUN 模式在 macOS 上同样需要管理员密码授权，操作方式和效果都一样。如果 macOS 以权限不足为由不让改系统代理，Clash Verge Rev 也会提示安装系统服务，照提示装好即可。

节点的选法也完全相同。

## iOS 配置（Shadowrocket）

iOS 上最主流的代理客户端是 Shadowrocket（俗称“小火箭”）。它体积小、速度快、配置简单，适合绝大部分用户。进阶用法见[Shadowrocket 使用指南](/posts/shadowrocket-guide/)。

### 非中国大陆的 Apple ID

Shadowrocket 没有上架中国区 App Store，所以需要一个美区、港区或者其他海外地区的 Apple ID 才能下载（Apple ID 现在官方改叫“Apple 账户”了，账号和用法都没变）。

海外 Apple ID 可以自己注册：用一个没注册过 Apple ID 的邮箱，在 Apple 官网（account.apple.com，以前的地址是 appleid.apple.com）注册，地区选美国或者香港。地址填当地任意一个即可（网上搜一个就行），付款方式选“无”。

也可以问机场服务商，有些机场会提供共享的海外 Apple ID，或者代购渠道。

**共享的 Apple ID 只在 App Store 里登录，千万别登进系统设置的 iCloud。**

登进 iCloud 的话，账号的主人可以通过“查找”功能把你的设备锁住。

拿到海外 Apple ID 后，在 App Store 里退出你当前的 Apple ID，登录海外的那个，然后搜索 Shadowrocket 购买下载。Shadowrocket 售价 $2.99，一次性买断。

下载完记得切回你自己的 Apple ID。Shadowrocket 已经装在手机里了，不会消失。

### 添加订阅

打开 Shadowrocket，点右上角的 + 按钮。

在弹出的页面里，类型（Type）选 Subscribe，URL 栏粘贴你的订阅链接，备注（Remark）随意，填机场的名字方便认就行。

然后点右上角的完成（Done）。回到主界面下拉刷新一下订阅，节点列表就加载出来了。

### 选择节点并连接

在节点列表里点选一个节点（同样建议选香港、日本或新加坡），再打开页面顶部的总开关。

第一次连接时，系统会弹出“Shadowrocket 想要添加 VPN 配置”的提示。点允许，然后输入 iPhone 密码或者用 Face ID 确认即可。

这里的“VPN 配置”不代表你在用 VPN。iOS 和 Android 上的代理客户端都是通过系统的 VPN 接口来接管网络流量的，所以系统会显示 VPN 图标。这只是技术上的实现方式，你实际用的还是代理协议。

### 验证

打开 Safari 浏览器，访问 `google.com`，能正常加载就说明配置成功了。

![Shadowrocket 节点列表界面](/images/inline/shadowrocket-ui.webp)
*图片来源：[anyIP](https://anyip.io/)*

### 几个实用设置

Shadowrocket 也能测延迟：在节点列表页面点“连通性测试”，就能看到每个节点的延迟。

建议打开按需求连接（Settings → On Demand），满足设定的条件时会自动连上代理，不用每次手动开关。

Shadowrocket 还支持规则模式（Settings → Global Routing → Config）。这个模式下，访问国内网站不走代理，只有国外网站才走代理，省流量，速度也更快。

## Android 配置

Android 上主流的选择有两个：v2rayNG 和 [Clash Meta for Android](https://github.com/MetaCubeX/ClashMetaForAndroid)。两个都好用，选一个就行，新手推荐 v2rayNG。v2rayNG 更详细的用法见[v2rayN / v2rayNG 使用指南](/posts/v2ray-clients-guide/)，两个客户端怎么选，可以看[2026 各平台代理客户端推荐清单](/posts/client-recommendations-2026/)。

### v2rayNG

v2rayNG 是 Android 上历史最悠久、用户最多的代理客户端之一，基于 xray-core 内核，支持 VMess、VLESS、Trojan、Shadowsocks、Hysteria2 等主流协议（TUIC 和 AnyTLS 目前不支持）。

#### 下载安装

1. 打开 [v2rayNG 的 GitHub 发布页面](https://github.com/2dust/v2rayNG/releases)：
   ```
   https://github.com/2dust/v2rayNG/releases
   ```
2. 下载最新版本的 `.apk` 文件，大多数手机选 `universal` 版本即可（体积大一点，但不挑手机的处理器架构）。
3. 下载完打开安装。如果系统提示“不允许安装未知来源应用”，按提示去设置里允许即可。

#### 导入订阅

打开 v2rayNG，点左上角的菜单按钮（三条横线），选择“订阅分组设置”（Subscription group setting）。

然后点右上角的 + 按钮添加订阅。备注填一个名字（比如机场的名字），订阅链接（URL）粘贴你的订阅链接，填好后点右上角的 √ 保存。

回到主界面，点右上角的菜单（三个点）→ 更新订阅，等几秒，节点列表就加载出来了。

![v2rayNG 界面](/images/inline/v2rayng-ui.jpg)
*图片来源：[Celo VPN](https://celovpn.com/)*

#### 连接和验证

在节点列表里点选一个节点，再点右下角的 V 形按钮（连接按钮）。

第一次连接时，系统会提示建立 VPN 连接，点确定。状态栏出现一个钥匙图标（或者 VPN 图标），就说明已经连上了。

最后打开浏览器访问 `google.com`，能加载就成功了。

### Clash Meta for Android

如果你在 Windows/macOS 上已经在用 Clash Verge Rev，手机上用 Clash Meta for Android 体验会更统一，配置格式兼容，逻辑也类似。

从 GitHub 下载安装 Clash Meta for Android 即可（不确定手机架构的话，选文件名带 `universal` 的包）。

打开后找到 Profile（配置文件）页面，点 + 号，选择从 URL 导入，粘贴你的订阅链接。

下载完成后回到主页，点击开启代理，然后选节点、验证连接即可。

整体操作逻辑和桌面版 Clash Verge Rev 很像，电脑上已经用过的话，手机上应该很快就能上手。

## 配置完成后的建议

### 多记几个常用节点

不要只靠一个节点。节点可能因为维护、过载或者别的原因暂时用不了。

建议做一次延迟测试，记住 2-3 个延迟低、连接稳定的节点，一个不行就切另一个。

### 定期更新订阅

机场服务商会不时增减节点、更换服务器。如果发现很多节点突然都连不上了，先更新一下订阅，新的节点信息可能已经推送过来了。

更新频率建议每周一次，或者遇到连接问题时手动更新。

### 用规则模式

这一条比较重要。大多数客户端都支持规则模式（Rule Mode），这个模式下，客户端会根据你访问的网址自动判断：国外网站走代理，国内网站直连。

这比全局代理好得多：国内网站不消耗代理的流量配额，省流量；访问国内网站不用绕道代理服务器，更快；不必要的代理负载少了，也更稳定。

Clash Verge Rev 里打开 Proxies 页面，顶部就能切换模式，选 Rule（规则）即可。Shadowrocket 里对应的设置是 Settings → Global Routing → Config。

### 不用的时候可以关掉

代理不需要 24 小时开着。只是刷国内的 App（微信、淘宝、抖音）的话，关掉代理完全没问题，要访问 Google、YouTube 时再打开就行。

关代理的时候，建议在客户端里正常退出。客户端如果是被强行结束的，系统里的代理设置可能还留着，结果关了代理反而上不了网，排查办法见[关掉代理软件后上不了网](/posts/system-proxy-leftover/)。

### 备份订阅链接

把订阅链接存到一个安全的地方（备忘录、密码管理器等）。换手机或者重装系统后，需要用这个链接重新导入配置。

## 常见问题

导入订阅后没有节点怎么办？最常见的原因是订阅链接没复制完整，回去重新复制一遍，确保整个链接都选中了，末尾没被截断，也没多出空格。另外几种可能：刚买的套餐还没生效（可能要几分钟才能激活，去机场官网看一下账号状态）；机场服务器暂时故障（在浏览器里直接打开订阅链接，浏览器也报错的话，就是机场那边的问题，等一会儿再试）；订阅格式不匹配（机场给了多种格式的订阅链接的话，确认选的是当前客户端对应的那种）。

连上代理了但打不开 Google 怎么办？按这个顺序逐一排查：先换一个节点，当前节点可能不可用，做一次延迟测试，挑个延迟低的试试；然后更新订阅，节点可能已经换过了，更新后能拿到最新的节点列表；再检查代理模式，如果是直连模式（Direct），所有流量都不走代理，要改成规则（Rule）或者全局（Global）；所有节点都不行的话，可能是机场整体出了问题，登录机场官网看看有没有维护通知或公告。更系统的排查流程见[节点连不上？系统排查流程](/posts/connectivity-checklist/)。

需要一直开着代理吗？不需要。代理只在你要访问被屏蔽的网站时才需要开，平时不用 Google、YouTube 这些的话，关掉完全没问题。更省事的做法是用规则模式，客户端会自动判断哪些网站走代理、哪些直连，这样不用频繁手动开关，代理一直开着也不会影响国内网站的访问速度。

代理会让网速变慢吗？分情况。访问国外网站，通常反而会更快，因为从中国直连国外网站会受到 GFW 的干扰和限速，走代理正好绕开了这些干扰。访问国内网站的话，如果流量也走了代理，确实可能变慢（数据要绕到代理服务器再回来），所以建议用规则模式，让国内流量直连，省掉不必要的绕路。

手机上的 VPN 图标是什么意思？iOS 和 Android 上，代理客户端要通过系统的 VPN 接口来接管网络流量，所以状态栏会显示一个 VPN 图标。这只是操作系统的一种显示方式，不代表你在用传统意义上的 VPN 服务，你实际用的仍然是代理协议（VMess、VLESS、Trojan 等）。

多个设备可以用同一个订阅链接吗？可以。大多数机场允许多台设备用同一个订阅链接（一般有同时在线设备数的限制，比如 3-5 台），在每台设备上分别导入同一个链接即可。电视、游戏机这类不方便装客户端的设备，也可以共享电脑上的代理，见[局域网共享代理](/posts/lan-proxy-sharing/)。

订阅链接过期了怎么办？订阅链接本身一般不会过期。但如果机场套餐到期了，链接虽然还能导入，里面的节点会全部连不上。续费套餐之后，更新一下订阅就能恢复正常。

## 下一步

到这里，代理的基础配置就做完了。如果一切顺利，现在已经能正常访问 Google、YouTube 这些网站了。

想继续往下了解的，可以看这几篇：

- [各平台客户端详细介绍](/posts/software-overview/)：你正在用的客户端还有哪些高级功能
- [主流代理协议横向对比](/posts/protocol-comparison/)：协议和传输方式，VLESS、Reality 这些名词背后的技术原理
- [什么是分流规则](/posts/what-are-rules/)：自定义哪些网站走代理、哪些直连，甚至精确到某个 App
- [各客户端 DNS 配置最佳实践](/posts/dns-best-practices/)：DNS 配置优化，解决 DNS 泄漏、DNS 污染这类进阶问题

不着急，先用起来吧，等遇到具体问题再深入研究也不迟。
