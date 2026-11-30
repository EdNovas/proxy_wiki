---
title: Windows / macOS / iOS / Android 平台特有问题
date: 2026-05-10
updated: 2026-11-29
categories:
  - 排障手册
tags:
  - Windows
  - macOS
  - iOS
  - Android
  - 排障
  - 平台
index_img: /images/posts/platform-specific.jpg
excerpt: Windows 的 UWP 应用被沙箱挡在 127.0.0.1 之外，系统代理对它无效，用 CheckNetIsolation 放行环路或干脆开 TUN 都行。WSL2 里要开允许局域网、改连宿主机 IP，Android 则要把代理应用移出电池优化。
---

## 前言

代理客户端在各个平台上的功能大同小异，但操作系统本身的差异，会带来一些只在某个平台上才有的问题。

比如 Windows 的 UWP 应用绕过系统代理，macOS 的 Gatekeeper 拦下未签名应用，iOS 要非中国区 Apple ID 才能装客户端，Android 的电池优化把后台代理进程杀掉。这些和代理协议没什么关系，但实实在在影响使用。

遇到哪个系统的问题，直接翻到对应平台的小节就行。

## Windows

### UWP 应用绕过系统代理

设置了系统代理以后，Chrome、Firefox 这类传统桌面应用都能正常走代理。但 Microsoft Store 应用（比如 Windows 自带的邮件、日历，还有微软商店本身）连不上网，或者干脆走了直连。

原因是 UWP（Universal Windows Platform）应用跑在沙箱里，默认不能访问 `localhost`（环路地址）。系统代理一般监听在 `127.0.0.1` 上，UWP 应用连不到这个地址，自然就绕过了代理。

推荐的办法是用 TUN 模式代替系统代理。TUN 模式在网络层接管所有流量，UWP 应用的流量也包括在内。这是最彻底的办法，也是现在主流的推荐方式。

不想开 TUN 的话，可以用 Windows 自带的 `CheckNetIsolation` 工具，给 UWP 应用解除环路地址限制：

```powershell
# 查看所有 UWP 应用的网络隔离状态
CheckNetIsolation.exe LoopbackExempt -s

# 为所有 UWP 应用启用环路访问
FOR /F "tokens=11 delims=\" %p IN ('REG QUERY "HKCU\Software\Classes\Local Settings\Software\Microsoft\Windows\CurrentVersion\AppContainer\Mappings"') DO CheckNetIsolation.exe LoopbackExempt -a -p=%p
```

注意第二条 `FOR /F` 是 CMD 的语法，要在命令提示符里运行（建议用管理员身份打开），直接贴进 PowerShell 会报错。

部分代理客户端（比如 Clash Verge Rev）内置了“UWP Loopback”这类功能，点一下就能解决，不用自己敲命令。

### Windows Defender 误报或拦截代理客户端

下载的代理客户端被 Windows Defender 当成恶意软件自动删掉，或者一运行就被实时保护拦下来。

这是因为代理客户端要监听端口、拦截网络流量、修改系统代理设置，这些行为和某些恶意软件很像，容易触发启发式检测。另外，有些客户端用了代码混淆或者非标准的打包方式，被误报的概率就更高了。

处理方法是到 Windows Security → Virus & threat protection → Exclusions 里，把代理客户端的安装目录加成排除项。如果客户端已经被删了，就先加排除项，再重新下载。

下载一定要从官方 GitHub Release 页面下，别用来源不明的版本。

**只排除你信任的、从官方渠道拿到的客户端，来源不明的程序一律不要加排除项。**

### 系统代理对部分应用不生效

设置了系统代理，但 Git、curl 这类命令行工具，还有某些游戏，还是直接连目标地址，不走代理。

Windows 的“系统代理”其实就是 IE/WinHTTP 那套代理设置，只有用 WinInet 或 WinHTTP 库的应用才会照着走。很多应用有自己的网络实现，根本不读系统代理配置。

最好的办法还是 TUN 模式。它在网络接口层接管流量，不管应用认不认系统代理设置，流量都会经过代理。

Git 这类命令行工具，也可以手动给它配代理：

  ```bash
  # Git 配置代理（HTTPS 远程同样由 http.proxy 控制，Git 没有 https.proxy 这个配置项）
  git config --global http.proxy http://127.0.0.1:7890
  ```

SSH 远程、npm、pip、Docker 这些工具的写法，之前写过，这里不再重复，见[命令行与开发工具走代理](/posts/terminal-proxy/)。

想让整个终端都走代理，可以设置环境变量。PowerShell 里这样写（只对当前这个窗口有效，CMD 里的写法不一样，要用 `set`）：

  ```powershell
  $env:HTTP_PROXY = "http://127.0.0.1:7890"
  $env:HTTPS_PROXY = "http://127.0.0.1:7890"
  ```

### WSL2 里用不了宿主机代理

在 WSL2（Windows Subsystem for Linux 2）里跑的程序，没法通过宿主机的代理上网。直接设置 `export http_proxy=http://127.0.0.1:7890` 也不起作用。

因为 WSL2 跑在一个独立的虚拟网络里，和宿主机不共用 `127.0.0.1`。WSL2 里的 `localhost` 指的是 WSL2 虚拟机自己，不是宿主机。

第一种办法，是让代理客户端监听在 `0.0.0.0`，不要只监听 `127.0.0.1`（客户端里一般叫“允许局域网连接”，怎么开见[局域网共享代理](/posts/lan-proxy-sharing/)）。然后在 WSL2 里用宿主机的内网 IP：

```bash
# 获取宿主机 IP（WSL2 中执行，取默认路由的网关地址）
host_ip=$(ip route show | grep -i default | awk '{ print $3}')

# 设置代理
export http_proxy="http://${host_ip}:7890"
export https_proxy="http://${host_ip}:7890"
```

较早的教程会拿 `/etc/resolv.conf` 里的 nameserver 当宿主机 IP。但 Windows 11 22H2 及以上默认开启了 DNS 隧道（`dnsTunneling`），那里写的是 `10.255.255.254`，并不是宿主机地址。防火墙放行这些细节，见[命令行与开发工具走代理](/posts/terminal-proxy/)的 WSL2 一节。

第二种办法，是在 `.wslconfig` 里启用镜像网络模式（Windows 11 22H2+）：

```ini
# %USERPROFILE%\.wslconfig
[wsl2]
networkingMode=mirrored
```

镜像网络模式下，WSL2 和宿主机共用网络栈，`127.0.0.1` 指向同一个地址，代理直接就能用。

## macOS

### 权限问题导致客户端跑不起来

代理客户端装好以后，一开 TUN 模式就提示要管理员权限，或者反复弹出密码框。有些客户端在系统更新以后还得重新授权。

macOS 的 TUN 模式要创建虚拟网络接口，这是系统级操作，需要 root 权限。macOS 用 Network Extension 框架管理这类权限，每次系统更新后都可能要重新授权。

那么这里我们先到 System Settings → Privacy & Security → Network Extensions 里，确认代理客户端的网络扩展已经被允许（较新的 macOS 把已装的网络扩展列在 General → Login Items & Extensions → Network Extensions 下面）。

第一次用的时候，按提示输入管理员密码完成授权即可。

如果老是要求重新授权，可以把客户端删掉重装，再从头走一遍授权流程试试吧。客户端也尽量用最新版，旧版本可能跟不上新版 macOS 的权限要求。

### Gatekeeper 拦截未签名应用

从 GitHub 下载的代理客户端（比如 Clash Verge Rev、V2rayU）双击以后弹窗，提示“无法打开，因为 Apple 无法验证是否包含恶意软件”，或者“来自身份不明的开发者”。

这是 macOS 的 Gatekeeper 在起作用，它默认拦截没有经过 Apple 签名或公证的应用。大多数开源代理客户端都没有 Apple Developer ID 签名。

macOS 14 及更早的系统上，可以右键点击应用图标，选“打开”，弹窗里会多出一个“仍然打开”的选项，可以一次性绕过 Gatekeeper 检查。但 macOS Sequoia（15）起这一招取消了，Apple 在 2024 年 8 月的开发者公告里专门说明过。新系统上只能用下面两种办法。

一种是在终端里移除应用的隔离属性：

```bash
sudo xattr -rd com.apple.quarantine /Applications/ClashVergeRev.app
```

各家客户端的应用名不太一样，路径换成你实际装在 `/Applications` 下面的 `.app` 名字即可。

另一种是先双击打开一次，让它被拦下来，然后去 System Settings → Privacy & Security，往下翻到“安全性”一栏，找到被阻止的应用，点“仍要打开”（Open Anyway），再输入登录密码确认。这个按钮在尝试打开后一小时内可用，过了就再双击一次。

### 网络扩展冲突

代理客户端、VPN、企业安全软件这些用 Network Extension 的应用同时装了好几个，结果网络出问题：上不了网、DNS 解析失败，或者代理不生效。

macOS 的 Network Extension 框架对同时激活的扩展数量和类型有限制，几个应用抢同一个网络接口的控制权，就可能冲突。

所以同一时间，只留一个代理或 VPN 客户端的 Network Extension 处于激活状态。较新的 macOS 上，网络扩展列表在 System Settings → General → Login Items & Extensions → Network Extensions 里，不需要的直接禁用掉。

如果确实要同时用企业 VPN 和代理客户端，可以考虑分应用代理：企业流量交给企业 VPN，其他流量交给代理客户端。

### macOS Ventura 以后的后台限制

macOS Ventura（13.0）及更高版本里，代理客户端在后台跑着，偶尔会被系统终止，或者被限制网络访问。

Ventura 引入了更严格的后台应用管理。内存紧张时，系统可能终止后台应用，或者限制它的网络权限。

这里我们到 System Settings → General → Login Items & Extensions 里，确认代理客户端在“Allow in the Background”列表里（不同版本的系统叫法可能不一样）。然后在客户端设置里打开“开机自启动”和“保持后台运行”。另外别同时开太多吃内存的应用，减轻系统的内存压力。

## iOS

### 要非中国区 Apple ID 才能下载客户端

在中国区 App Store 里搜不到 Shadowrocket、Quantumult X、Surge 这些代理客户端。

它们已经按中国法律要求从中国区 App Store 下架了。现在主流的 iOS 代理客户端，只能在非中国区（比如美国、香港、日本）的 App Store 下载。

所以需要注册一个非中国区的 Apple ID（推荐美区或日区），然后在 App Store 里切换到这个账号下载。

有些是付费应用（比如 Shadowrocket 约 $2.99），要用该地区的支付方式，可以买当地的 App Store 礼品卡充值。

下载完可以切回中国区 Apple ID 日常使用，已经下载的应用不会被删掉。

注意：不建议用别人共享的 Apple ID 下载应用，有隐私和安全风险。

### 后台连接经常断开

代理以 VPN 模式运行，但一锁屏或者切到别的应用，VPN 连接就经常断开，回到应用还得手动重连。

iOS 的后台管理很激进，为了省电，系统会暂停甚至终止后台应用的网络活动。VPN 类应用虽然有一定的后台特权，但开了低电量模式，或者系统资源紧张时，还是可能被限制。

可以这样处理：先关掉低电量模式（Settings → Battery → Low Power Mode）；再到 Settings → General → Background App Refresh 里，确认代理客户端的后台刷新是开着的；然后在客户端设置里打开“Always On”或“持久连接”这类选项（各家客户端叫法都不一样）。

部分客户端支持配置 VPN On Demand 规则，连接断开时会自动重连，可以用起来。

另外别频繁切换代理客户端，每切一次都要重新建立 VPN 隧道。

### 电池用量显示很高

在 Settings → Battery 里看到 Shadowrocket 这类代理客户端的电池使用比例很高，有时甚至超过 50%。

这是 iOS 电池统计的显示方式造成的，不代表客户端真的用了这么多电。所有网络流量都走 VPN 隧道，iOS 就把这些流量产生的耗电都记在 VPN 应用头上，实际上这些电是其他应用的网络活动用掉的。

所以这是正常现象，不用特别处理，代理客户端本身的耗电一般很低。

如果确实觉得掉电太快，可以看看是不是有应用通过代理跑了异常大的流量（比如后台自动更新、视频缓存），再在代理规则里优化一下分流。流量怎么查，见[流量用得快怎么查](/posts/traffic-usage/)。

### VPN 配置文件管理

装了好几个代理客户端以后，iOS 的 VPN 配置列表里会出现好几个 VPN 条目，容易搞混，切换时偶尔还会出现配置文件冲突。

这是因为 iOS 同一时间只允许一个 VPN 连接处于激活状态，而每个代理客户端都会各自创建一个独立的 VPN 配置文件。

建议只留一个常用的客户端，不用的直接卸掉（卸载时会一并删除它的 VPN 配置）。也可以去 Settings → VPN & Device Management 里手动管理、删除不需要的 VPN 配置。

确实要在两个客户端之间切换的话，先断开当前的 VPN，再连另一个。

## Android

### 电池优化杀掉代理应用

代理应用在后台跑一段时间，就被系统自动终止了。锁屏以后几分钟到几小时，代理连接就断开，得手动打开应用重新连接。

Android 的电池优化（Battery Optimization）会自动终止后台应用来省电。华为 EMUI、小米 MIUI、OPPO ColorOS 这些厂商定制系统，在这个基础上还加了更激进的后台管理策略。

那么这里我们先在系统设置里给代理应用关掉电池优化：Settings → Battery → Battery Optimization，找到代理应用，选“Don't optimize”。

然后在厂商的后台管理设置里，把代理应用加进白名单。小米 MIUI 是 Settings → Apps → 代理应用 → Battery saver → No restrictions；华为 EMUI 是 Settings → Battery → App launch，关掉代理应用的“Manage automatically”；OPPO ColorOS 是 Settings → Battery → 代理应用 → 允许后台运行。

再把代理应用锁在后台：在最近任务列表里长按它的卡片，点“锁定”（不同系统界面不一样），这样清理后台的时候就不会把它关掉。

最后打开代理应用的“前台常驻通知”选项。显示一个常驻通知可以提高应用的进程优先级，被系统终止的概率会低一些。

### 分应用代理（Per-App Proxy）

有时候我们只想让特定应用走代理（比如浏览器），其他应用（比如银行、游戏）不走。或者反过来，想让某些应用绕过代理。

Android 上的代理客户端普遍支持 Per-App（分应用）代理，只是配置方式各家不一样。大多数客户端都有这个功能，比如 Clash for Android、v2rayNG、NekoBox。

在客户端设置里找到“Per-App Proxy”或者“分应用代理”，然后选模式。推荐白名单模式：只有列表里的应用走代理，其他应用直连，适合只要浏览器走代理的情况。黑名单模式反过来，所有应用都走代理，列表里的除外，适合大部分应用要代理、只有少数例外的情况。

模式选好以后，勾选要走代理的应用（白名单）或者要排除的应用（黑名单）即可。

银行类、政务类应用建议排除在代理之外。**这些应用一般有 IP 检测机制，走代理访问可能触发安全验证，甚至冻结账号。**

### Android 12 及以上的 VPN 限制

在 Android 12 或更高版本上，代理客户端的 VPN 权限弹窗变得更频繁，或者 VPN 连接在某些情况下会被系统中断。

Android 12 加强了对 VPN 应用的权限管理，对 VPN 连接的监控也更严格。比如 VPN 应用在后台持续运行时，要显示常驻通知（不然可能被终止）；有些情况下，系统还会提示用户确认 VPN 连接。

所以代理客户端的通知要允许显示，它除了展示信息，也是维持后台运行必需的。

然后到 Settings → Network & Internet → VPN 里，确认代理客户端的 VPN 配置还在，状态正常。可以打开“Always-on VPN”，这样 VPN 断开后系统会自动重连，代理就一直在跑。

如果系统老是弹 VPN 确认窗口，可以在开发者选项里关掉“Always ask for VPN confirmation”（有这个选项的话）。

### 从 GitHub 安装 APK 出错

从 GitHub Release 页面下载的代理客户端 APK 装不上，提示“未知来源”被阻止，或者装完提示“解析包出错”。

可能的原因有三个：Android 默认会阻止安装 Google Play 以外来源的应用；部分 APK 是针对特定 CPU 架构（比如 arm64-v8a）编译的，设备不兼容就装不上；下载不完整或者文件损坏，也会导致安装失败。

先允许安装未知来源应用。在 Settings → Security → Install unknown apps 里，给下载 APK 用的浏览器（比如 Chrome）打开“Allow from this source”权限。

然后选对 APK 架构。大多数现代 Android 手机是 `arm64-v8a` 架构，老旧设备可能是 `armeabi-v7a`。不确定的话就选 `universal` 版本（体积大一些，但兼容所有架构）。

不过不是每个客户端都提供 universal 包，比如 NekoBox 的发布页（截至 1.4.2）就只按架构分包。怎么查自己手机的架构，见[各平台代理客户端推荐清单](/posts/client-recommendations-2026/)。

下载完再对比一下 GitHub Release 页面上给的 SHA256 校验值，和本地文件的校验值一致才说明文件完整。

如果 GitHub 直接访问困难，可以通过镜像站或者代理下载。用镜像站下的，更要对一下校验值。

## 跨平台通用建议

客户端要保持更新。各平台的代理客户端都在持续更新，适配操作系统的新版本，旧版客户端可能在系统更新后出现兼容问题。建议定期检查一下，更新到最新稳定版。

不管哪个平台，TUN 模式都比系统代理模式更可靠。TUN 模式在网络层接管流量，不依赖应用遵不遵循系统代理设置，覆盖范围更广，问题也更少。详细对比见[连通性排障清单](/posts/connectivity-checklist/)。

配置调好、确认能正常用以后，记得导出一份配置文件备份。以后出了问题，可以很快恢复到这个已知可用的状态。

## 常见问题

Windows 的 TUN 模式需要管理员权限吗？需要。TUN 模式要创建虚拟网络适配器，这是系统级操作，第一次启动时会弹出 UAC 授权窗口。部分客户端支持安装辅助服务（Service Mode），装好以后就不用每次都点 UAC 了。

macOS 上用代理会影响 AirDrop 吗？一般不会。AirDrop 用的是蓝牙和点对点 Wi-Fi 直连，不经过系统的网络路由，所以不受代理影响。如果真碰到代理客户端的 Network Extension 和 AirDrop 冲突（极少见），可以先临时关掉代理，再用 AirDrop。

iOS 的 Shadowrocket 和 Quantumult X 有什么区别？两个都是功能完善的代理客户端。Shadowrocket 便宜一些（约 $2.99），界面简洁，上手容易，适合大多数用户。Quantumult X 贵一些（约 $9.99），功能更丰富，规则系统更灵活，适合想精细配置的高级用户。以上都是美区价格，实际以 App Store 为准。其他 iOS 客户端的对比，见 [2026 各平台代理客户端推荐清单](/posts/client-recommendations-2026/)。

Android 上哪个代理客户端最稳定？v2rayNG 是用得最广的客户端之一，兼容性好，更新也活跃。需求更进阶的话，NekoBox 的协议支持和配置选项更丰富。两个都可以从 GitHub 的 Release 页面下载最新版。NekoBox 的项目 README 里写着，Google Play 上的版本自 2024 年 5 月起已经被第三方控制，不是开源版本，别从那里下哦。

为什么同一个节点，手机上比电脑上慢？可能的原因有这些：手机的 Wi-Fi 带宽受限（尤其是 2.4GHz 频段）；手机处理器不够快，加解密跟不上；手机代理客户端的路由表加载不完整；还有移动网络本身的延迟和抖动，就比有线网络大。加解密这一条，主要出在没有 AES 硬件加速的老手机上：用 AES 加密时影响更明显，ChaCha20 在这类设备上效率更高（较新的 64 位 ARM 芯片大多已经带 AES 硬件加速）。

用代理会被运营商检测到吗？用 VLESS + Reality 这类现代协议时，运营商能看到你有连到境外服务器的加密连接，但没法确定这是代理流量，还是正常的 HTTPS 访问。用 TLS 1.3 加上配置正确的 SNI 伪装，连接看起来就和正常访问网站没什么区别。

## 外部参考

- [连通性排障清单](/posts/connectivity-checklist/)：系统化的连接问题排查流程
- [v2rayNG 官方发布](https://github.com/2dust/v2rayNG/releases)：Android 客户端
- [Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev)：跨平台桌面客户端
- [Apple 技术支持 - VPN](https://support.apple.com/guide/security/vpn-overview-secc7dbb1614/web)：iOS VPN 机制说明
- [Apple 开发者公告：macOS Sequoia 运行时保护的更新](https://developer.apple.com/news/?id=saqachfa)：Sequoia 起不能再按住 Control 点按绕过 Gatekeeper
