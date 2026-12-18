---
title: "Shadowrocket 怎么开 TUN 模式：代理类型选 None，按需求连接和隧道怎么设"
date: 2026-12-19 12:00:00
updated: 2026-12-19 12:00:00
categories:
  - 代理软件
tags:
  - Shadowrocket
  - iOS
  - TUN
  - 配置
excerpt: "Shadowrocket（小火箭）连上就是系统级 VPN，电脑上的 TUN 模式对应 设置 > 代理 > 代理类型 选 None，App 提示关闭代理时大多能缓解。按需求连接可以按 Wi-Fi 自动连上或断开，隧道选项一般保持默认。"
index_img: /images/posts/shadowrocket-tun.svg
---

## 前言

在 Shadowrocket（小火箭）里找不到“TUN 模式”开关很正常。iOS 上的小火箭一连上就是一个系统级 VPN，本来就在网络层接管流量。

电脑上 Clash 系客户端的那个 TUN 开关，在小火箭里对应的是 设置 > 代理 > 代理类型 选 None。某个 App 提示“请关闭代理”的，改的也是这一项。

文中的菜单路径按 GitHub 上的 [Shadowrocket 使用手册](https://github.com/LOWERTOP/Shadowrocket) 核对。它是社区维护的非官方项目，按小火箭官方 Telegram 群维护的关键词列表编写。写作时（2026 年 12 月）App Store 上的正式版是 2.2.93，界面文字以你手上的版本为准。

购买、添加订阅、全局路由这些基础用法之前写过，见 [Shadowrocket 使用指南](/posts/shadowrocket-guide/)。

## 代理类型 HTTP 和 None

我们打开 设置 > 代理 > 代理类型，手册写的是两个选项（官方频道 2026 年 5 月的公告里写作“设置 - 代理 - 类型”）：

1. HTTP：系统代理模式。会读系统代理设置的 App 把请求交给小火箭的 HTTP 代理，不支持的程序再交给 TUN 接管。
2. None：TUN 模式。全部网络请求都交给 TUN 接口处理。

放到电脑上，HTTP 大致相当于系统代理和 TUN 一起开，None 相当于只开 TUN。两者的原理见 [TUN 模式 vs 系统代理](/posts/tun-vs-system-proxy/)。

这几种情况建议切成 None：

1. 某个 App 提示“请关闭代理”，或者检测到代理就不让用。手册说切成 None 能很大程度上缓解（HTTP 模式会设系统代理，这类 App 查的多半就是它）。
2. 某个 App 在 HTTP 下连不上、表现奇怪。2.2.84 的 HTTP 模式出过问题，官方频道当时就是让用户先改成 None。
3. 习惯了电脑上全部走 TUN，想让手机也一样。

切完把小火箭断开再连一次，确认新设置生效。经常要来回切的，2.2.78 起可以用快捷指令切换 TUN 模式。

None 也有代价：

1. 配置文件里的 USER-AGENT 规则可能失效（官方频道 2022 年说明过），比如手册举的让微信直连的 `USER-AGENT,MicroMessenger*,DIRECT`。
2. 对直接检测系统 VPN 状态的 App 没用，状态栏的 VPN 图标也还在。
3. 当前配置文件里写了 `compatibility-mode` 的，以配置文件为准，设置里怎么切都不管用。

## 配置文件里的写法

想让某个配置文件固定用 TUN，可以写进配置。我们在“配置”页点正在使用的那个配置文件（带勾的），选“编辑纯文本”，在 `[General]` 下面加一行：

```
[General]
compatibility-mode = 3
```

`compatibility-mode` 是隐式参数，界面上没有对应的开关，只能在纯文本里写。它的优先级高于设置里的代理类型，写成 3 就等于选了 None。

手册列了 0 到 5 六个值，普通用户只会碰到两个：3 是只用 TUN；5 大致对应 设置 > 代理 > 兼容模式，只在开着代理、家庭 App 看不了 HomeKit 摄像头时才用。其他值手册说要自行测试，别乱填。

远程配置要注意，点“更新配置”或者自动更新时，本地改动会被覆盖。

配置文件里还有三个和 TUN 有关的参数（点配置文件的 (i) 图标 > 通用）。普通用户一般不用动，保持机场或默认配置给的值就行：

1. `skip-proxy`（跳过代理）：列表里的域名和 IP 不走 HTTP 代理，改由 TUN 处理，并不等于直连。选了 None 以后所有连接都走 TUN，这一项就没用了。手册的懒人配置在这里放了几家银行的域名；只有个别 App 嫌弃代理的，也可以试试只把它的域名加进来，不用整个切 None。
2. `tun-excluded-routes`（TUN 旁路路由）：发往这些 IP 段的流量不进 TUN，直接走系统网络，规则也管不到。常见配置里放的是局域网、组播、广播这类网段。
3. `tun-included-routes`（TUN 包含路由）：把指定网段明确划进 TUN，补上个别没经过 TUN 的流量。

真要改这两个路由参数，先用“导出配置”备份一份。改错了可能出现局域网设备连不上，或者部分流量绕开小火箭。

## 按需求连接

位置在 设置 > 按需求连接，里面有四项：

1. 始终开启：VPN 一直保持连接，意外断开或者重启手机后自动重连（手册说少数情况下重启后不会自动打开）。
2. 按需求连接：按你添加的按需求规则自动连上或断开。没加规则时默认是任何网络下都保持连接，效果和始终开启一样。
3. 睡眠时断开：设备进入睡眠时断开 VPN。熄屏不一定等于睡眠，锁屏后没断也正常。
4. 显示断开信息：VPN 断开时发一条通知，需要给小火箭通知权限。

按需求规则也在 设置 > 按需求连接 里添加，能用的条件有网络类型（Wi-Fi、蜂窝）、Wi-Fi 名称（SSIDS 一栏）、网络里的 DNS 服务器地址和域名。规矩有这么几条：

1. 规则从上往下匹配，最先满足全部条件的那条说了算，例外情况要排在上面。
2. 连接可以由网络类型、域名、DNS 触发；断开只能由网络类型和 DNS 触发，域名触发不了断开。
3. 加完规则要打开“按需求连接”开关才生效；它和始终开启同时打开时，只有始终开启生效。
4. 这是 iOS 系统管理的行为，小火箭只负责把规则交给系统，生不生效看系统。

家里 Wi-Fi 下断开、其他网络自动连上，是很常见的用法，Apple 文档举的例子也是这种：

1. 关掉“始终开启”。
2. 加一条断开规则，网络类型选 Wi-Fi，SSIDS 填家里 Wi-Fi 的名字。
3. 在它下面加一条连接规则，网络类型不限。
4. 打开“按需求连接”。

VPN 老是自己断开的，打开“始终开启”。手册的解释是：系统低于 iOS 15、处理复杂请求、加解密数据、运行脚本，都可能让小火箭的 VPN 进程（Network Extension）内存占用过高，被系统断掉。始终开启能让它自动连回来。

只想在访问某些网站时连上，可以加一条按域名触发的连接规则，把域名填进去。它靠系统 DNS 触发，域名解析过、有缓存时不一定触发，想稳定还是用前两种。

## 隧道设置

位置在 设置 > 隧道。这几项对应 iOS 给 VPN 准备的路由选项。手册写明强制路由默认关闭；其余几项对应的系统选项，Apple 文档里的默认值也都是不放进隧道。

强制路由：打开后，这条隧道的路由优先于本机其他路由。Apple 文档的说法是，它会盖过系统路由表，也会盖过 App 自己指定网卡的做法。2.2.93 的更新日志写了“支持在强制路由模式下排除局域网”。

包括所有网络：打开后，除了维持设备正常工作所需的系统流量，其余都进隧道。按 Apple 文档，系统始终放在隧道外的有 DHCP 这类维持本地网络连接的流量、连公共 Wi-Fi 时的认证页面、只走蜂窝网的 VoLTE，以及和 Apple Watch 这类配对设备的通信。

它下面三个子选项，要和包括所有网络一起开才起作用：

1. 包括本地网络：发往局域网的流量也进隧道，AirPlay、AirDrop、CarPlay 的连接都在里面（开着强制路由时这一项也起作用）。
2. 包括 APNs：苹果推送通知服务的流量也进隧道。
3. 包括蜂窝服务：Wi-Fi 通话、短信彩信、可视语音信箱这类运营商服务里走互联网的部分也进隧道。

一般全部保持关闭。只有确认某个 App 的流量绕开了小火箭，再试着打开“包括所有网络”，三个子选项继续关着。

局域网流量进隧道没什么好处，还可能让 AirDrop、投屏、CarPlay 出问题。推送通知进隧道以后要跟着节点走，节点不稳时通知可能延迟。Wi-Fi 通话和短信彩信也没必要绕节点。

用“场景”按网络切换配置的还要注意，手册提醒包括所有网络可能影响场景生效。

## EdNovas云 订阅导入

EdNovas云 是本站站长运营的机场，从 2021 年稳定运营至今，官网 [ednovas.me](https://ednovas.me)。两种套餐导入小火箭的方式不一样：

1. 海外套餐（人在海外用）：复制订阅链接，在小火箭首页点右上角的 +，类型选 Subscribe，URL 一栏粘贴订阅链接，保存。
2. 国内套餐（人在中国大陆用）：不能直接用订阅链接。登录官网，在仪表盘的“下载配置”里点小火箭，按弹出的步骤下载配置文件再导入。

套餐和节点的情况见 [EdNovas云机场介绍](/posts/ednovas-cloud/)。

## 常见问题

切成 None 以后，App 还是提示关闭代理怎么办？它多半在检测 VPN 本身，代理类型管不到这一层，只能用它的时候先在小火箭首页断开，用完再连。设置里那个能隐藏 VPN 图标的“排除路由 0.0.0.0/31”，手册说是利用系统漏洞实现的，可能导致网络异常，不推荐开。

TUN 模式下，游戏、语音通话这些 UDP 流量能走代理吗？能，前提是节点支持 UDP，并且打开了 UDP 转发（设置 > UDP > 启用转发，也可以在单个订阅或节点的详情里开）。节点不支持 UDP 时，按配置文件里 `udp-policy-not-supported-behaviour` 的设定直连（DIRECT）或拒绝（REJECT）。

在家里点了连接，马上又断开了？多半是按需求连接里有家里 Wi-Fi 的断开规则，系统匹配到就会把 VPN 断掉。临时要用代理，先关掉“按需求连接”再连。

开着小火箭，AirDrop、CarPlay 或投屏用不了？先看 设置 > 隧道 里的“包括本地网络”是不是开着，关掉再试。还不行就更新到新版（2.2.92 修过 VPN 下本地设备连通的问题），或者用的时候先断开小火箭。

> 参考：[Shadowrocket 使用手册（LOWERTOP，社区维护，非官方）](https://github.com/LOWERTOP/Shadowrocket)、[手册发布页](https://lowertop.github.io/Shadowrocket/)、[Shadowrocket App Store 页面与版本记录](https://apps.apple.com/us/app/shadowrocket/id932747118)、[官方频道：App 提示关闭代理时选 None](https://t.me/ShadowrocketNews/368)、[官方频道：2.2.78 更新](https://t.me/ShadowrocketNews/1321)、[官方频道：2.2.84 已知问题](https://t.me/ShadowrocketNews/1490)、[官方频道：2.2.92 更新](https://t.me/ShadowrocketNews/1630)、[官方频道：2.2.93 更新](https://t.me/ShadowrocketNews/1666)、[Apple：NEOnDemandRule](https://developer.apple.com/documentation/networkextension/neondemandrule)、[Apple：NEOnDemandRuleDisconnect](https://developer.apple.com/documentation/networkextension/neondemandruledisconnect)、[Apple：enforceRoutes](https://developer.apple.com/documentation/networkextension/nevpnprotocol/enforceroutes)、[Apple：includeAllNetworks](https://developer.apple.com/documentation/networkextension/nevpnprotocol/includeallnetworks)、[Apple：excludeLocalNetworks](https://developer.apple.com/documentation/networkextension/nevpnprotocol/excludelocalnetworks)、[Apple：excludeAPNs](https://developer.apple.com/documentation/networkextension/nevpnprotocol/excludeapns)、[Apple：excludeCellularServices](https://developer.apple.com/documentation/networkextension/nevpnprotocol/excludecellularservices)、[Surge 手册：General 参数](https://manual.nssurge.com/profile/general.html)
