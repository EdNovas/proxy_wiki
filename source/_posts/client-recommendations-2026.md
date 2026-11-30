---
title: "2026 各平台代理客户端推荐清单：Windows、macOS、Linux、Android、iOS"
date: 2026-09-24
updated: 2026-11-29
categories:
  - 代理软件
tags:
  - 客户端
  - 软件推荐
  - Clash
  - Sing-box
  - Windows
  - Android
excerpt: "机场给的是 Clash 订阅，Windows、macOS、Linux 先装 Clash Verge Rev，Android 装 Clash Meta for Android，iOS 用 Shadowrocket 或 Stash。v2rayNG 不支持 TUIC 和 AnyTLS，节点用新协议的先核对客户端。"
index_img: /images/posts/client-recommendations-2026.svg
---

## 前言

客户端是每天真正打交道的那个 App。能导入什么格式的订阅、能连哪些协议的节点、出了问题好不好排查，都看它。

这篇写给刚拿到订阅、不知道该下哪个软件的人。按 Windows、macOS、Linux、Android、iOS 五个平台，把还在维护的主流客户端逐个核实了一遍：用什么内核、开不开源、收不收费、最近一次发布在什么时候、适合什么人。

文中“是否还在维护、最近发布时间、版本号、价格、支持的系统”这些信息，都是 2026-09-24 前后从各项目的 GitHub 仓库和 Releases 页、官方文档、App Store 页面核实的。v2rayN / v2rayNG、Clash Nyanpasu、Surge 这几条在 2026 年 11 月又重新核实过，按当时的情况写。Clash Verge Rev 的 macOS 系统要求、FlClash 的仓库地址也是 11 月核实的。代理客户端迭代非常快，版本号和价格随时会变，一切以官方仓库和商店页面为准。这里也不推荐任何机场或服务商。

## 各平台的起步选择

最常见的情况是：机场给了 Clash 格式的订阅，你想少折腾、先用起来。这种情况下可以这样起步。

Windows：先装 Clash Verge Rev，同类备选有 Clash Party、FlClash、v2rayN。前三个都是 mihomo 内核，能直接导入 Clash 订阅。

macOS：也是先装 Clash Verge Rev，备选 Clash Party、FlClash、v2rayN，付费的有 Surge、Stash。免费开源的方案已经能满足日常分流。

Linux：先装 Clash Verge Rev，备选 FlClash、Clash Party、v2rayN、sing-box 官方桌面版。没有图形界面的服务器，直接跑内核即可。

Android：先装 Clash Meta for Android，备选 FlClash、v2rayNG、sing-box 官方客户端（SFA）。看订阅格式选，Clash 订阅就配 Clash 系。

iOS / iPadOS：Shadowrocket 或 Stash，备选 Loon、Quantumult X、Surge，免费的有 Karing、Hiddify。需要非中国大陆区的 App Store 账户，而且多数是付费应用。

路由器：一台设备服务全家，适合设备多的家庭，见[软路由与旁路由](/posts/soft-router-guide/)。

这些只是针对上面那种常见情况给的起点，不代表其他客户端不好。如果你的订阅不是 Clash 格式、节点用的是比较新的协议，或者想在手机和电脑上用同一个 App，就接着往下看吧。

装好之后，导入订阅、选节点、开系统代理的完整步骤见[第一次使用代理](/posts/first-time-setup/)；选了 Clash Verge Rev 的，可以直接看[Clash Verge Rev 使用指南](/posts/clash-verge-guide/)。

## 选客户端要看的 7 项

先分清两个东西：你下载的是“客户端”（界面和配置管理），真正处理流量的是它内置的“内核”（mihomo、sing-box、Xray 等）。

两者的关系、各内核的来龙去脉，之前在[V2Ray、Xray、Clash、Sing-box……我该用哪个？](/posts/software-overview/)和[V2Ray vs Xray vs Sing-box](/posts/core-comparison/)里讲过，这里不再重复。Clash 家族的恩怨见[Clash 系列全解](/posts/clash-family/)；客户端为什么一再停更、删库、改名，见[代理客户端演进史](/posts/proxy-client-history/)。

内核决定了协议支持和分流规则能力的上限。看 README 里写的是 mihomo（Clash Meta）、sing-box 还是 Xray 就知道了。

协议支持很直接：节点的协议客户端不认识，就一定连不上。先对照下面的内核协议表，再确认客户端的界面和订阅解析有没有跟上。

订阅格式要兼容。格式对不上的话，导入后要么是空的，要么只有节点没有规则。判断方法见下文，看一眼订阅内容的开头就行。

TUN 支持也要看。不读系统代理的程序（多数游戏、部分命令行工具）和大部分 UDP 流量，一般要靠 TUN 才能接管；命令行工具也可以用环境变量单独指定代理，见[命令行与开发工具走代理](/posts/terminal-proxy/)。桌面端找“TUN / 虚拟网卡”开关就行（各家叫法不太一样）；手机端基于系统的 VPN 接口，默认就是全局接管，详见[TUN 模式 vs 系统代理](/posts/tun-vs-system-proxy/)。

是否开源：开源项目可以被审计，也能对照 Releases 校验；闭源的只能信任开发者。看仓库的 LICENSE 文件即可，注意有些项目在 GPL-3.0 之上附加了命名、商用等条款。

更新频率：协议、系统、规则都在变，停更的客户端会慢慢连不上、出兼容问题。看 Releases 页最近一次正式版的日期，再看仓库有没有被标成 Archived。

上手难度：新手期最大的成本是时间。能不能一键导入订阅、有没有中文界面、默认规则能不能直接用，这几样看一下就够了。

### 三大内核对新协议的支持

最近两三年出现的协议和传输方式，各内核跟进的程度不一样。下表按各内核官方文档里的出站 / 传输列表核对：

| 协议 / 传输 | mihomo | sing-box | Xray-core |
|------------|--------|----------|-----------|
| VLESS + Reality | 支持 | 支持 | 支持（Reality 的发源地） |
| XHTTP 传输 | 支持（`xhttp-opts`） | 官方传输列表中没有 | 支持 |
| Hysteria2 | 支持 | 支持 | 支持（`hysteria` 出站，`version` 须为 2） |
| TUIC | 支持 | 支持 | 出站列表中没有 |
| AnyTLS | 支持 | 支持 | 出站列表中没有 |

这张表只说明内核层面的能力。客户端能不能用，还要看它内置的内核版本、订阅解析器和设置界面有没有跟上。

举两个例子。Android 上的 v2rayNG，源码里节点类型的枚举中 TUIC 一项是被注释掉的，也没有 AnyTLS；它支持的是 VLESS、VMess、Trojan、Shadowsocks、Hysteria2、WireGuard 等。

桌面上的 v2rayN 就不一样了，节点类型里同时有 Hysteria2、TUIC、AnyTLS、Naive 等，还能在 Xray、sing-box、mihomo 等几个内核之间切换。

各协议本身的原理可以看[AnyTLS 技术原理](/posts/anytls-explained/)、[Hysteria 2 协议详解](/posts/hysteria2-explained/)、[Hysteria2 与 TUIC](/posts/quic-protocols/)和[VLESS + XHTTP + Reality](/posts/xhttp-reality/)。

### 判断手里订阅的格式

很多“导入后什么都没有”的问题，根源是订阅格式和客户端不匹配。

机场后台一般会给好几个链接（“Clash 订阅”“通用订阅”“Shadowrocket 订阅”等）。而且部分机场面板会根据请求的 User-Agent 返回不同格式，同一个链接在不同客户端里拿到的内容可能不一样。

用命令行查看时要注意这一点。curl 默认的 User-Agent 是 `curl/版本号`，面板认不出它是哪个客户端。

拿常见的 V2Board / Xboard 面板来说，它先读链接里的 `flag` 参数，没有就读 User-Agent，两个都匹配不上时，返回默认的通用（Base64）格式。所以同一个链接，放进 Clash 系客户端能拿到 YAML，用 curl 直接看却可能是 Base64。要看某个客户端实际会拿到什么，需要用 `-A` 模拟它的 User-Agent。

**订阅链接等同于账号凭证，不要发给别人。**

在 macOS、Linux 或者 Windows 的 Git Bash / WSL 里，可以这样看一眼订阅内容的开头（链接换成你自己的）：

```bash
# 1) 以「未知客户端」身份请求：不少面板此时返回默认的通用（Base64）格式
curl -sSL "https://example.com/api/v1/client/subscribe?token=YOUR_TOKEN" | head -c 300; echo

# 2) 模拟 Clash 系客户端请求（这里以 CMFA 的 UA 为例，可换成你打算用的客户端）
#    如果这次返回 proxies: 等 YAML 键，说明面板按 User-Agent 区分格式
curl -sSL -A "ClashMetaForAndroid/2.11.34" "https://example.com/api/v1/client/subscribe?token=YOUR_TOKEN" | head -c 300; echo

# 3) 如果看到的是一长串字母数字，尝试按 Base64 解码后再看前 3 行
curl -sSL "https://example.com/api/v1/client/subscribe?token=YOUR_TOKEN" | base64 --decode 2>/dev/null | head -n 3
```

Windows 上没装 Git Bash 或 WSL 的话，可以在 PowerShell 里用系统自带的 `curl.exe`（Windows 10 1803 起自带）。注意必须写 `curl.exe`，因为 Windows PowerShell 5.1 里的 `curl` 是 `Invoke-WebRequest` 的别名，不认 `-sSL` 这类参数：

```powershell
# 模拟 Clash 系客户端下载订阅内容到临时文件，查看前 5 行
curl.exe -sSL -A "ClashMetaForAndroid/2.11.34" "https://example.com/api/v1/client/subscribe?token=YOUR_TOKEN" -o sub.txt
Get-Content .\sub.txt -TotalCount 5

# 如果是一长串 Base64，解码后看前 3 行（报错说明不是标准 Base64，直接看上面的开头判断即可）
[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String((Get-Content .\sub.txt -Raw).Trim())) -split "`n" | Select-Object -First 3

# 看完删除，避免订阅内容留在磁盘上
Remove-Item .\sub.txt
```

带不带 User-Agent 拿到的格式不一样，这是正常的。判断某个客户端能不能导入，以模拟这个客户端时拿到的内容为准，也可以直接在客户端里打开导入后的配置文件看。命令没有任何输出的话，先确认当前网络能不能访问订阅域名。

拿到内容之后，按开头的样子判断即可。

开头是 `proxies:`、`mixed-port:`、`proxy-groups:` 这类 YAML 键的，大概率是 Clash / mihomo 配置。Clash 系（Verge Rev、Party、FlClash、CMFA）、Stash、Karing、Hiddify 都能用。

一长串字母数字、末尾可能带 `=` 的，大概率是 Base64 编码的分享链接列表（俗称通用订阅）。解码后是多行 `vless://`、`trojan://`、`hysteria2://` 的，就是分享链接列表本身。这两种适合 v2rayN / v2rayNG、Shadowrocket、NekoBox、Karing、Hiddify。

以左花括号开头、含 `"outbounds"` 的，大概率是 sing-box JSON 配置，用 sing-box 官方客户端、Hiddify、Karing。

格式对不上时，可以换一个对应格式的链接，或者用订阅转换工具处理。转换工具的原理、自建方法和隐私风险见[订阅转换与管理](/posts/subscription-management/)。注意别把订阅链接随手贴进来路不明的在线转换网站。

## Windows

Windows 是能选的客户端最多的平台。下面写的“最近正式版”取自各项目的 Releases 页，只代表核实时的状态。

[Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev) 用 mihomo 内核，GPL-3.0，免费，订阅格式是 Clash（mihomo）YAML，支持 TUN。核实时最近正式版是 v2.5.5（2026-09-22）。

机场给的是 Clash 订阅、又希望中文资料多一些的，选它就行。它基于 Tauri 2，支持 Merge / Script 覆写，订阅更新不会冲掉自定义规则。完整用法见[Clash Verge Rev 使用指南](/posts/clash-verge-guide/)。

[FlClash](https://github.com/concord-net/FlClash) 也是 mihomo 内核，GPL-3.0，免费，订阅格式是 Clash（mihomo）YAML。TUN 对应的是“虚拟网卡”选项（需要管理员模式）。核实时最近正式版是 v0.8.98（2026-09-14）。

它的仓库已经从 [chen08209/FlClash](https://github.com/chen08209/FlClash) 迁到 concord-net 名下，旧地址会自动跳转过来。README 里的官网、F-Droid 仓库和 Homebrew tap 还沿用 chen08209 这个名字（下文的 brew 命令照旧能用）。

希望 Windows 和 Android 用同一套界面的，可以用 FlClash。项目自述的定位是“简单易用、开源无广告”，支持 WebDAV 同步。

[Clash Party](https://github.com/mihomo-party-org/clash-party)（原 Mihomo Party）用 mihomo 内核，另带一个 Smart 衍生内核，GPL-3.0，免费，支持 TUN。订阅格式是 Clash YAML，内置的 Sub-Store 可以做订阅管理。核实时最近正式版是 v2.0.3（2026-09-20）。

想在客户端里直接管理多个订阅（内置 Sub-Store），或者需要旧系统安装包的，选 Clash Party。它从 v1.8.6（2025-08-31）起由 Mihomo Party 改名而来，旧仓库地址会自动跳转。它基于 Electron，安装包一般比 Tauri 类应用大。

[v2rayN](https://github.com/2dust/v2rayN) 可以在 Xray、sing-box、mihomo 等内核之间切换，GPL-3.0，免费，支持 TUN，订阅以分享链接、Base64 订阅为主。写作时（2026 年 11 月）最新正式版是 7.25.6（2026-10-11），11 月另有 8.0.x 预发布。

自建节点、要用 XHTTP 这类 Xray 特性，或者需要在多个内核之间切换的，用 v2rayN。它以“节点”为中心来组织（Clash 系以“配置文件”为中心），策略组不如 Clash 系直观，详见[v2rayN / v2rayNG 使用指南](/posts/v2ray-clients-guide/)。

[Hiddify](https://github.com/hiddify/hiddify-app) 是 sing-box 系内核，另外内置了 Xray 内核，许可是 GPL-3.0 加附加条款，免费，支持 TUN。订阅格式支持 sing-box、V2Ray、Clash、Clash Meta。核实时最近正式版是 v4.1.1（2026-03-05），间隔已经比较长了。

[Karing](https://github.com/KaringX/karing) 用的是修改版 sing-box，同样是 GPL-3.0 加附加条款，免费。订阅支持 Clash（Clash.Meta 部分支持）、V2Ray、sing-box 等。TUN 支持，但需要以管理员身份运行。核实时最近正式版是 v1.2.25.2802（2026-09-10）。它几乎每天都有预发布版，日常使用选正式版即可。

Hiddify 和 Karing 适合想在手机和电脑上用同一个 App、订阅格式又比较杂的人。

[sing-box for Desktop](https://sing-box.sagernet.org/clients/desktop/)（SFW）是 sing-box 官方的桌面客户端，GPL-3.0 加附加条款，免费，支持 TUN，只认 sing-box JSON 配置。核实时最近一版随 sing-box v1.14.2 发布（2026-09-24）。

已经在用 sing-box JSON 配置的，可以用它。sing-box 1.14.0 的更新日志说，新版桌面客户端的体验已经和其他官方图形客户端一致（代码仓库的 README 还留着旧的“Experimental”字样）。注意它不能直接导入 Clash 订阅。

### Windows 安装包的架构

Windows 上最容易出错的是架构。先确认自己的系统：

```powershell
# 查看 CPU 架构：AMD64 表示 x64，ARM64 表示骁龙等 ARM 设备
$env:PROCESSOR_ARCHITECTURE

# 查看系统版本：Windows 11 也显示为 10.0，第三段 Build 号 22000 及以上即为 Windows 11
[System.Environment]::OSVersion.Version
```

x64 电脑选文件名带 `x64`、`amd64` 或 `64` 的安装包即可，所有客户端都有。

ARM64 电脑：Clash Verge Rev、Clash Party、FlClash、v2rayN、sing-box for Desktop 的发布页都提供 arm64 包。Karing、Hiddify 的 Windows 包目前只有 x64，没有 ARM64 原生包，在 ARM64 设备上只能靠系统的 x64 模拟运行。

老系统：v2rayN、Karing、sing-box for Desktop 写明需要 Windows 10 及以上；Clash Party 的发布页另有文件名带 `win7` 的安装包。不过 Windows 7 早就停止安全更新了，长期看还是尽快升级系统吧。

Windows Defender 误报、UWP 应用不走代理、WSL2 共享代理这些平台问题，统一见[Windows / macOS / iOS / Android 平台特有问题](/posts/platform-specific/)。

## macOS

macOS 上这几个开源客户端都免费，都能从 GitHub 获取，系统要求以各自官方写明的为准。

Clash Verge Rev 是 mihomo 内核，开源免费，Intel 和 Apple Silicon 都支持，从 GitHub Releases 下载。[官方安装文档](https://www.clashverge.dev/install.html)写的是支持 macOS 12 及以上（README 里还写着 11+）。macOS 11 的话，文档给的办法是自己下载带 go124 标签的 mihomo 内核，替换掉应用里的 `verge-mihomo`，不过官方还是建议先升级系统。

FlClash 是 mihomo 内核，开源免费，提供 Intel 和 Apple Silicon 安装包，可以从 GitHub Releases 下载，也可以用 Homebrew 装。

Clash Party 是 mihomo 内核，开源免费，有 arm64 和 x64 安装包，另有带 `catalina` 标记的包，从 GitHub Releases 下载。

v2rayN 是多内核，开源免费，要求 macOS 13.6+，从 GitHub Releases 下载。

sing-box 官方的 macOS 客户端（SFM）开源免费，要求 macOS 13.0+。1.14 起不再上架 Mac App Store，只能从 GitHub 下载独立版，或者用 Homebrew 装。

Karing 是修改版 sing-box 内核，开源免费，要求 macOS 12+，Intel 和 Apple Silicon 都支持，GitHub Releases、官网、Homebrew 都能装。

付费的有两个，都闭源。[Stash](https://stash.wiki/) 是独立引擎，兼容 Clash 配置，系统要求和获取方式以官网说明为准。[Surge Mac](https://nssurge.com/) 是自研引擎，系统要求以官网为准，在官网购买，有 7 天全功能试用。

Surge Mac 按设备数授权。官方知识库列出的首次购买价是 1 台设备 49.99 美元、3 台 69.99 美元、5 台 99.99 美元，都含 12 个月的维护更新。到期后可以继续用到期前的最后一个版本，续期要另外付费。当前大版本是 Surge Mac 6。它的定位是网络调试工具，适合谁、不适合谁见[Surge 使用指南](/posts/surge-guide/)。

Stash 官方文档说它是“兼容 Clash 配置标准并加以扩展”的独立引擎，覆盖 iOS、tvOS、macOS。已经在 iPhone 上用 Stash 的，Mac 上沿用同一套配置会比较顺手。

sing-box 官方客户端在 Apple 平台分成 iOS 版（SFI）、macOS 版（SFM）和 tvOS 版（SFT）。按 sing-box 1.14.0（2026-08-31）的更新日志，iOS 和 tvOS 版已经以“sing-box MT”为名重新上架 App Store。

macOS 版则因为权限（entitlement）限制，不再通过 Mac App Store 提供，需要从 GitHub 下载独立版或者用 Homebrew 安装。旧商店版的配置和设置不会自动继承，要按官方的[迁移说明](https://sing-box.sagernet.org/migration/#migrate-the-macos-standalone-client-data)手动迁移。

Homebrew 的装法，各项目 README 和文档里是这样写的：

```bash
# 先确认芯片：Apple Silicon 会显示 Apple M 系列，Intel 会显示 Intel
sysctl -n machdep.cpu.brand_string

# FlClash（README 给出的方式，需要先添加作者的 tap）
brew tap chen08209/tap
brew install --cask flclash

# sing-box 官方 macOS 客户端独立版（官方文档给出的方式）
brew install sfm

# Karing（README 给出的方式）
brew install karing
```

从 GitHub 下载的开源客户端大多没有 Apple 公证，第一次打开会被 Gatekeeper 拦下来，处理方法见[平台特有问题](/posts/platform-specific/)的 macOS 部分。

## Linux

Linux 桌面上的选择和 Windows 大体相同，区别在包格式和依赖。包格式以各项目的发布页为准。

Clash Verge Rev（mihomo）提供 deb、rpm，支持 x64 / arm64 / armhf。

FlClash（mihomo）有 AppImage、deb、rpm（amd64 / arm64），装之前要先装托盘依赖，命令见下面。

Clash Party（mihomo）有 deb、rpm、pkg.tar.zst，支持 amd64 / arm64。

v2rayN（多内核）有 zip、deb、rpm，Linux 包有 x64 / arm64 / riscv64 / loong64 几种架构。官方 wiki 写明要求 Debian 12+、Ubuntu 24.04+、Fedora 36+、RHEL 9+（2026 年 11 月中旬以前写的还是 Ubuntu 22.04+）。

sing-box for Desktop（SFL，官方 sing-box 内核）有 deb、rpm、pkg.tar.zst，支持 x64 / arm64 / armv7l。

Karing（修改版 sing-box）有 AppImage、deb、rpm（amd64），只支持 64 位，当前的 deb 包要求 glibc 2.38 及以上。

[Throne](https://github.com/throneproj/Throne) 用 sing-box 内核，另外可以调用 Xray 内核，是 Qt 图形界面，定位是 nekoray 的延续项目。它提供 zip、deb、rpm（都有 amd64 / arm64），另有安装脚本和 RPM 仓库。

安装前先确认架构和 glibc 版本，免得装上了却启动不了：

```bash
# 架构：x86_64 即 x64，aarch64 即 arm64
uname -m

# glibc 版本（Karing 的 deb 包要求 2.38 及以上：Ubuntu 24.04、Debian 13 满足；Ubuntu 22.04、Debian 12 不满足）
ldd --version | head -n 1

# FlClash README 要求的依赖（Debian / Ubuntu）
sudo apt-get install libayatana-appindicator3-dev
```

Linux 上的系统代理要看桌面环境。GNOME、KDE 对“系统代理”设置的支持比较好，其他窗口管理器可能要手动设环境变量，命令行工具也往往不读图形界面的代理设置。终端和开发工具怎么走代理，见[命令行与开发工具走代理](/posts/terminal-proxy/)。

没有图形界面的服务器用不着这些 GUI 客户端，直接运行 mihomo 或 sing-box 内核即可。mihomo 配置文件的每一段是做什么的，见[mihomo 配置文件逐段详解](/posts/mihomo-config-anatomy/)；sing-box 的配置结构见[Sing-box 使用指南](/posts/singbox-guide/)。

## Android

[Clash Meta for Android](https://github.com/MetaCubeX/ClashMetaForAndroid)（CMFA）由 mihomo 的维护团队 MetaCubeX 发布，mihomo 内核，订阅格式是 Clash YAML。官方渠道是 GitHub 和 F-Droid，官方写明最低 Android 5.0（建议 7.0 以上）。核实时最近正式版是 v2.11.34（2026-09-14）。

机场给 Clash 订阅、电脑上也用 Clash 系的，选 CMFA 即可，规则和策略组可以通用。

FlClash 是 mihomo 内核，订阅格式是 Clash YAML，从 GitHub 或作者维护的 F-Droid 仓库获取，最低系统没有单独写明。核实时最近正式版是 v0.8.98（2026-09-14）。它同时提供 Android 和三大桌面系统的安装包，适合希望手机和电脑界面一致的人。

[v2rayNG](https://github.com/2dust/v2rayNG) 是 Xray 内核，订阅格式是分享链接、Base64 订阅，官方渠道是 GitHub，最低 Android 7.0（API 24）。写作时（2026 年 11 月）最新正式版是 2.3.15（2026-11-01），之后另有 2.4.x 预发布。

订阅是通用格式、或者自建 Xray 节点（VLESS + Reality、XHTTP）的，可以用 v2rayNG。它轻量、更新频繁，但不支持 TUIC 和 AnyTLS。

[sing-box（SFA）](https://sing-box.sagernet.org/clients/android/)是 sing-box 官方客户端，只认 sing-box JSON 配置，可以从 Google Play、F-Droid、GitHub 获取。普通包不支持 Android 5.x，5.x 设备要用 legacy-android-5 构建。核实时最近正式版是 1.14.2（2026-09-24）。

手里有 sing-box 格式配置的，用 SFA。它的“远程配置”必须是完整的 sing-box 配置文件，Clash 订阅或者分享链接列表导进去不会生效。官方文档提到它支持分应用代理，还能扫描带中国特征的应用，辅助设置绕过。

Hiddify 是 sing-box 系内核，支持多种订阅格式，从 Google Play、GitHub 获取，最低系统没有单独写明，核实时最近正式版是 v4.1.1（2026-03-05）。

Karing 是修改版 sing-box 内核，同样支持多种订阅格式，从 GitHub、官网获取，最低 Android 8，核实时最近正式版是 v1.2.25.2802（2026-09-10）。

订阅格式杂、想在 iOS 和 Android 之间用同一个 App 的，选 Hiddify 或 Karing。

[NekoBox](https://github.com/MatsuriDayo/NekoBoxForAndroid) 是 sing-box 内核，只解析节点，订阅里的分流规则会被忽略，最低 Android 5.0（API 21）。它还能用，但核实时最近一次正式版是 1.4.2（2026-02-09），更新明显慢下来了。

NekoBox 的项目 README 明确写着，**Google Play 上的版本自 2024 年 5 月起已被第三方控制，是非开源版本，不要下载**。要用的话，只从 GitHub Releases 获取。

### APK 的架构

GitHub 上的 APK 一般按 CPU 架构分包，绝大多数现代手机是 `arm64-v8a`。

CMFA、sing-box（SFA）、Hiddify 的发布页另有 `universal` 包，不确定的时候选它就行（体积大一些，但兼容所有架构）。v2rayNG 一般也有，比如 2.3.15 的发布页就带 `v2rayNG_2.3.15_universal.apk`（近几十个版本里只有 2.2.6 没放）。FlClash、NekoBox 只按架构分包，没有 universal，不确定就先用下面的 adb 命令查一下：

```bash
# 连接手机并开启 USB 调试后执行，常见输出为 arm64-v8a
adb shell getprop ro.product.cpu.abi
```

sing-box 的更新日志说明，普通包已经不再支持 Android 5.0，Android 5.x 设备只能用文件名带 `legacy-android-5` 后缀的单独构建（官方曾预告 1.13.0 是最后一个支持 Android 5.0 的版本，但核实时 1.14.2 的发布页还提供这类构建）。新手机选普通包即可。

另外，华为 HarmonyOS NEXT（纯血鸿蒙，即 HarmonyOS 5 及以后）的设备不能以原生方式安装这些 Android APK，需要改用鸿蒙原生客户端或移植版。现在有哪些能用、侧载签名有什么限制和风险，见[鸿蒙代理客户端现状](/posts/harmonyos-proxy-clients/)。

Android 后台被杀、电池优化、分应用代理这些问题，见[平台特有问题](/posts/platform-specific/)的 Android 部分。

## iOS 与 iPadOS

这里提到的 iOS 代理客户端，在中国大陆区 App Store 里都搜不到也下不了，需要用其他国家或地区的 Apple 账户（sing-box 官方文档也写明需要“中国大陆以外的 Apple 账户”）。这里不提供账户注册教程。

下表价格是美区 App Store 标价，其他地区以当地商店为准，价格随时可能调整：

| App | 价格（美区） | 开源 | 配置体系 | 协议要点（按官方资料） | 最近更新 | 最低系统 |
|-----|------------|-----|---------|---------------------|---------|---------|
| [Shadowrocket](https://apps.apple.com/us/app/shadowrocket/id932747118) | 2.99 美元 | 否 | 自有格式，支持订阅、规则、重写 | 官方简介未给出完整协议表 | 2026-09-07 | iOS 13.0 |
| [Stash](https://apps.apple.com/us/app/stash-rule-based-proxy/id1596063349) | 5.99 美元 | 否 | 兼容 Clash 配置并扩展 | 文档列出 VLESS + Reality、Hysteria2、TUIC、AnyTLS、WireGuard、SSH 等 | 2026-07-16 | iOS 16.0 |
| [Quantumult X](https://apps.apple.com/us/app/quantumult-x/id1443988620) | 9.99 美元 | 否 | 自有格式 | 官方示例配置中有 VLESS（可启用 Reality）、AnyTLS；示例中未见 Hysteria2、TUIC | 2026-09-15 | iOS 15.0 |
| [Loon](https://apps.apple.com/us/app/loon/id1373567447) | 7.99 美元 | 否 | 自有格式，支持重写与 JavaScript 脚本 | 官方简介列出 VLESS、Hysteria2、ShadowTLS、WireGuard 等 | 2026-09-22 | iOS 15.0 |
| [Surge](https://apps.apple.com/us/app/surge-5/id1442620678) | 免费下载，应用内购买 | 否 | 自有格式，模块、脚本 | 手册列出 VLESS（iOS 6.0.0 起，可用 REALITY）、Hysteria 2、AnyTLS、TUIC、Snell、Trojan、WireGuard 等 | 2026-11-19 | iOS 17.0 |
| [Karing](https://apps.apple.com/us/app/karing/id6472431552) | 免费 | 是（GPL-3.0 + 附加条款） | 多格式订阅 | 修改版 sing-box 内核 | 2026-09-11 | iOS 15.0 |
| [Hiddify](https://apps.apple.com/us/app/hiddify-proxy-vpn/id6596777532) | 免费 | 是（GPL-3.0 + 附加条款） | 多格式订阅 | sing-box 系 | 2026-02-19 | iOS 15.0 |
| [sing-box MT](https://apps.apple.com/us/app/sing-box-mt/id6785326793)（SFI） | 免费 | 是（GPL-3.0 + 附加条款） | 仅 sing-box JSON | sing-box 官方 | 2026-09-24 | iOS 15.0 |

### 各 App 适合的人

预算有限、想一次买断的，选 Shadowrocket。美区 2.99 美元，订阅导入和规则模式都很直接，完整用法见[Shadowrocket 使用指南](/posts/shadowrocket-guide/)。

电脑上用 Clash 系、想在 iPhone 上沿用同一份 Clash 配置和规则的，选 Stash，它的文档对新协议也列得比较全。

不想付费的话，Karing 团队出的 Clash Mi（mihomo 内核，美区免费）也以 Clash YAML 配置为基础，开源程度以它的[GitHub 仓库](https://github.com/KaringX/clashmi)为准。

需要重写、脚本这些进阶功能，又不想花 Surge 那么多钱的，可以看 Loon 和 Quantumult X。买之前先对照一下自己的节点协议，比如节点以 Hysteria2 或 TUIC 为主时，先确认 Quantumult X 当前版本支不支持。

Surge 适合开发者、需要 MitM 和网络调试的高级用户。App Store 上显示免费下载，官方知识库说明要一次性付费 49.99 美元解锁（含一年的功能更新订阅，之后续期每年 14.99 美元，不续期也可以永久使用已经解锁的功能），并提供 7 天全功能试用。

Surge 的 VLESS 支持是新加的。App Store 里的条目现在叫 Surge 6（写作时是 6.0.1）。按[手册](https://manual.nssurge.com/policies/vless.html)，iOS 版要 6.0.0、Mac 版要 6.12.0 及以上才有 VLESS，REALITY 和 XTLS Vision 也都支持。节点以 VLESS + Reality 为主的话，先把 Surge 升级到这两个版本以上（旧版没有 VLESS）。

不想付费、或者想用开源 App 的，用 Karing 或 Hiddify，两个在 App Store 上都是免费下载。

手里已经有 sing-box JSON 配置的，用 sing-box MT。它是 sing-box 官方的 iOS 客户端，免费开源，但只接受 sing-box 格式的配置。

### sing-box 官方 iOS 客户端的现状

sing-box 的 Apple 平台客户端曾经因为审核问题，很长时间没法在 App Store 更新，原来的“sing-box VT”条目后来也从商店消失了。

2026-08-31 发布的 sing-box 1.14.0 在更新日志里说明：客户端已经迁移到新的 Apple 开发者账号，iOS 和 tvOS 版以“sing-box MT”为名重新上架 App Store（美区免费，要求 iOS 15.0 以上）。

新旧是两个不同的 App。以前用 sing-box VT 的，要另装 sing-box MT，配置重新导入。

它也只接受 sing-box JSON 配置。和其他官方客户端一样，Clash 订阅或者分享链接列表导进去不会生效。

官方文档的 Apple 页面还没同步。核实时 sing-box 文档的 Apple 客户端页面还留着“暂时无法更新”的旧提示和旧条目链接，以更新日志为准即可。

另有面向越狱设备的 deb 包，和只对赞助者开放的 TestFlight，普通用户用商店版即可。

App Store 里还有名字带 sing-box、Clash 等字样，但不是这些项目官方发布的应用。sing-box 官方文档也明确说了，很多声称用 sing-box 的第三方项目并没有列入它的官方客户端列表。

所以下载前，请从项目 README 或官方更新日志里的链接跳到商店页面，再核对开发者名称（sing-box MT 的开发者是 Metamerism LLC，商店页的开发者网站指向 sing-box.sagernet.org）。

## 路由器、电视盒子与其他项目

路由器上可以在 OpenWrt 等系统里跑 OpenClash 之类的插件，让连同一个 Wi-Fi 的所有设备自动走代理，电视、游戏机这类装不了客户端的设备也能覆盖。选型、主路由和旁路由的区别、性能要求，统一见[软路由与旁路由](/posts/soft-router-guide/)；游戏场景的特殊问题见[代理能打游戏吗](/posts/gaming-and-proxy/)。只是想让这些设备借用电脑上已经开着的代理，可以看[局域网共享代理](/posts/lan-proxy-sharing/)。

Apple TV 上，sing-box 官方的 tvOS 版（随 App Store 里的 sing-box MT 提供，要求 tvOS 17 以上）、Karing（tvOS 17 以上）和 Stash（官方文档称支持 tvOS）都有 tvOS 版本。

Android 电视盒子可以装上文 Android 客户端的 APK。先用上面的 adb 命令确认架构，部分盒子只能装 32 位的 `armeabi-v7a` 包。不过这些 App 主要是为触屏设计的，用遥控器操作的体验因应用而异。设备多的家庭，更适合在路由器层统一处理。

还有几个仍能见到的桌面项目，这里只写核实到的状态，有兴趣可以自行了解。

[Throne](https://github.com/throneproj/Throne) 仍然活跃，是基于 sing-box 的 Qt 桌面客户端（README 列出了 Xray VLESS 和 Xray 自定义出站），目标是延续已经归档的 nekoray。

GUI.for.Clash 和 GUI.for.SingBox 也活跃，是同一个组织（GUI-for-Cores）维护的轻量桌面 GUI，从名字看分别面向 Clash 系和 sing-box 内核。

Clash Nyanpasu 在 v1.6.1（2024-09）之后两年多没有正式版，2026-10-27 发布了 v2.0.0，写作时（2026 年 11 月）最新正式版是 v2.0.1（2026-10-31）。2.0 重写了界面，后端的状态和内核管理也重做了，旧配置会在第一次启动时自动迁移。发布说明里写了 macOS 最低要 12.6，CPU 还要支持硬件 AES（树莓派 4/5 这类设备跑不了）。新版刚出不久，新手想拿它当主力的话，可以先观望一段时间，升级前记得备份配置。

## 按需求选客户端

刚入门、机场给了 Clash 订阅的，电脑上用 Clash Verge Rev、Clash Party、FlClash，Android 上用 CMFA、FlClash。mihomo 内核直接读 Clash YAML，机场写好的规则和策略组原样可用。

手机和电脑想用同一个 App 的，FlClash 覆盖 Android 和桌面，Karing、Hiddify 还覆盖 iOS。界面和概念一致，学一次就够。

机场只给通用（Base64）订阅的，用 v2rayN / v2rayNG、Karing、Hiddify。也可以转换成 Clash 格式再用 Clash 系，注意转换服务的隐私风险。

自建 VLESS + Reality + XHTTP 的，用 v2rayN、v2rayNG，mihomo 系也支持 XHTTP。官方 sing-box 内核的传输列表里没有 XHTTP，官方 sing-box 客户端就用不了；Hiddify、Throne 可以借内置的 Xray 内核处理。

节点用 TUIC 或 AnyTLS 的，用 mihomo 系、sing-box 系客户端，或者 v2rayN。v2rayNG 当前不支持这两种，Xray 的出站列表里也没有。

节点用 Hysteria2 的，三大内核都支持，iOS 上 Stash、Loon、Surge 的资料也列出了支持。它基于 UDP，部分网络环境下可能被限速。

习惯手写 sing-box JSON 的，用官方的 SFA、SFM、SFW / SFL，iOS 上用 sing-box MT。官方客户端只接受 sing-box 配置文件。

iOS 上想低价一次买断，选 Shadowrocket（美区 2.99 美元）。

iOS 上想沿用 Clash 配置和规则，选付费的 Stash，免费的可以试 Clash Mi。Stash 兼容 Clash 配置并做了扩展；Clash Mi 由 Karing 团队出品，用 mihomo 内核，美区免费，开源程度以它的仓库为准。

iOS 上需要 MitM、脚本、网络调试的，看 Surge、Loon、Quantumult X。这几个都付费、学习成本高。Surge iOS 要 6.0 以上才支持 VLESS。

iOS 上不想付费、或者想用开源 App 的，用 Karing、Hiddify，都免费开源；已经有 sing-box 配置的，可以用官方的 sing-box MT（只接受 sing-box JSON 配置）。

家里设备多、电视和游戏机也要走代理的，用路由器 / 旁路由方案，见[软路由与旁路由](/posts/soft-router-guide/)。

选出候选之后，再按节点协议排除一遍，免得装好了才发现连不上：

```text
按协议排除不合适的客户端
├── 有 TUIC / AnyTLS → 排除 v2rayNG；iOS 上逐个核对 App 的协议列表
├── 有 XHTTP        → 排除官方 sing-box 客户端（SFA / SFI / SFM / SFW / SFL）；
│                      Hiddify、Throne 等内置 Xray 内核的客户端，需确认该节点由 Xray 内核处理
└── 有 VLESS        → iOS 上排除 Surge 6.0 以前的版本
```

Mac 上的 Surge 同理，6.12.0 以前的版本没有 VLESS。

装好之后，客户端里看到的“延迟”数字到底测的是什么、为什么和实际速度对不上，见[延迟测试数字的含义](/posts/latency-test-explained/)。

## 下载安全

代理客户端能看到你几乎所有的网络流量，还会修改系统代理、创建虚拟网卡，所以下载渠道一定要认准官方。

这里只写和这篇里的客户端直接相关的要点。怎样辨认仿冒仓库、在各平台查看签名、检查权限和根证书，以及发现可疑之后怎么处置，完整方法见[代理客户端安全自查](/posts/client-safety-check/)。

只认官方渠道，以下面的清单和各项目 README 为准。搜索引擎里的“XX 官网”“XX 中文网”很多都不是项目方的。核实时搜索 Clash、Mihomo Party 这些名字，结果里就有好几个自称官网、实际和项目无关的域名。

不要下载“汉化版”“破解版”“绿色加速版”，也不要从网盘、群文件里找安装包。这里列出的开源客户端本身就有中文界面、完全免费，根本用不着汉化或破解。

项目页面上的推广内容和客户端无关。部分客户端的 README 或官网里有机场推广链接，那是项目方自己的商业合作，不代表客户端质量，也不代表本站立场。

停更的客户端不要再用了（名单见下文）。它们不会再修漏洞、跟进新协议，网上流传的“最新版”更是来源不明。还在用 Clash for Windows 的，迁移到 Clash Verge Rev 或 Clash Party 几乎零成本，原来的 Clash 订阅可以直接导入。

下载后做一次校验。Clash Party 给每个安装包都附了 `.sha256` 文件，v2rayN / v2rayNG 还提供 GPG 签名，命令见下文的“校验下载的文件”。

安装时留意两个信号。一个是 Android 提示“签名不一致”、要求先卸载才能更新，这时先停下来核对来源。

例外是同一个应用的 F-Droid 版和 GitHub 版可能用不同的密钥签名（除非项目像 sing-box 那样，通过可复现构建统一了签名）。两边都是官方渠道的话，先导出配置，再卸载重装即可。

另一个是客户端要求安装并信任根证书。那是 MitM（HTTPS 解密）功能才需要的，普通的翻墙和分流用不到，没有明确用途就别装。

### 各客户端的官方渠道

下面以各项目 README 为准。

Clash Verge Rev、v2rayN / v2rayNG：GitHub Releases。

FlClash：GitHub Releases、作者维护的 F-Droid 仓库、Homebrew tap。

Clash Party：GitHub Releases、官网 clashparty.org。

Clash Meta for Android：GitHub Releases、F-Droid。

sing-box 官方客户端：GitHub Releases；Android 另有 Google Play 和 F-Droid；iOS / tvOS 是 App Store 里的 sing-box MT（开发者 Metamerism LLC）；macOS 另有 Homebrew。

Hiddify：GitHub Releases、Google Play、App Store、Microsoft Store。

Karing：GitHub Releases、karing.app、App Store。

NekoBox：只有 GitHub Releases（Google Play 版不是官方的）。

Shadowrocket、Stash、Loon、Quantumult X、Surge：认准 App Store 里对应开发者的页面，Surge Mac 另外可以从 nssurge.com 购买。

### 这些已经停止维护，不要再用

Clash for Windows 的作者在 2023-11-02 宣布停更，并删除了仓库。原仓库地址已经打不开，同期也有新闻报道。

Clash Verge 原版在 2023 年 11 月归档，最后一次发布是 v1.3.8（2023-10-30），GitHub 上显示 Archived，继任者是 Clash Verge Rev。

Clash for Android 原版的仓库也已经打不开了。Clash 系的 Android 客户端可以改用 CMFA 或 FlClash。

Clash Premium 内核在 2023 年 11 月停更，不支持 VLESS、Reality、Hysteria2 等协议，详见[Clash 系列全解](/posts/clash-family/)。

nekoray（桌面）在 2024 年 12 月归档，仓库描述写明“不再维护，自寻替代品”。

NekoBox 的 Google Play 版是非官方、非开源的版本，这一点 NekoBox 的 README 里有明确声明。

### 校验下载的文件

哈希和签名各自能证明什么、Windows / macOS / Android 上怎么查看签名，见[代理客户端安全自查](/posts/client-safety-check/)。这里只给这篇涉及的两个具体例子。

Clash Party 的每个安装包旁边都有同名的 `.sha256` 文件（内容只有一行小写的哈希值，不带文件名）。64 位的哈希靠肉眼比对很容易看错，而且 PowerShell 输出的是大写，所以用下面的写法让系统自动比对：

```powershell
# Windows PowerShell：计算 SHA256 并与同目录下的 .sha256 文件比对，输出 True 即一致（-eq 比较字符串时不区分大小写）
$f = '.\clash-party-windows-2.0.3-x64-setup.exe'
(Get-FileHash $f -Algorithm SHA256).Hash -eq (Get-Content "$f.sha256" -Raw).Trim()
```

```bash
# Linux：输出 OK 即一致
echo "$(cat clash-party-linux-2.0.3-amd64.deb.sha256)  clash-party-linux-2.0.3-amd64.deb" | sha256sum -c

# macOS：输出 OK 即一致
echo "$(cat clash-party-macos-2.0.3-arm64.pkg.sha256)  clash-party-macos-2.0.3-arm64.pkg" | shasum -a 256 -c
```

v2rayN 和 v2rayNG 更进一步，给发布文件做了 GPG 签名（每个文件旁边有 `.sig`，两者共用发布页附带的公钥文件 `v2rayN-public-key.asc`），可以这样验证：

```bash
# 1. 导入前先查看公钥的完整指纹（64 位十六进制），
#    去掉空格后与 v2rayN README「公钥指纹」一节逐字比对，一致再继续
gpg --show-keys v2rayN-public-key.asc

# 2. 指纹一致后导入
gpg --import v2rayN-public-key.asc

# 3. 用签名文件验证安装包，看到 Good signature 才算通过
gpg --verify v2rayN-windows-64.zip.sig v2rayN-windows-64.zip

# v2rayNG 的 APK 同理
gpg --verify v2rayNG_2.2.6_arm64-v8a.apk.sig v2rayNG_2.2.6_arm64-v8a.apk
```

GnuPG 的版本要够新。这把公钥是 v5 格式的 Ed448 密钥，需要 GnuPG 2.3 及以上（2.4 系列可以用）。Debian 12 自带的 2.2.40、Ubuntu 22.04 自带的 2.2.27 都导入不了。

Windows 没有自带 gpg。可以直接在 Git Bash 里运行上面的命令（核实时 Git for Windows 自带的是 GnuPG 2.4.8），也可以装 Gpg4win；macOS 可以用 `brew install gnupg`。

指纹的显示方式也容易让人卡住。导入之后如果改用 `gpg --fingerprint` 查看，GnuPG 2.4 对这类 v5 密钥只显示前 50 位，还按 5 个字符一组分隔，和 README 里按 4 个字符分组的 64 位指纹对不上。别拿它直接比，以第 1 步 `--show-keys` 的输出为准。

验证通过时，gpg 还会提示“This key is not certified with a trusted signature”。这只表示你没在本机给这把公钥签名、标记信任。只要第 1 步核对过指纹一致，又看到了 Good signature，直接忽略就好。

## 常见问题

Mihomo Party 和 Clash Party 是同一个软件吗？是的。Mihomo Party 在 v1.8.6（2025-08-31）改名为 Clash Party，同时换了 Logo，GitHub 仓库迁到了 `mihomo-party-org/clash-party`，访问旧地址会自动跳转。内核还是 mihomo，Clash 订阅照常导入。网上以“Mihomo Party 官网”为名的站点，同样要核对是不是项目方的。

v2rayN 不是只有 Windows 版吗？已经不是了。v2rayN 现在的 README 写明支持 Windows、Linux 和 macOS，还列出了各平台支持的架构。最低系统要求放在官方 wiki 的[发布文件介绍](https://github.com/2dust/v2rayN/wiki/Release-files-introduction)页里：Windows 要 10 及以上，macOS 要 13.6 及以上。它也支持在 Xray、sing-box、mihomo 等多个内核之间切换。手机版还是独立的 v2rayNG。

为什么 sing-box 官方客户端导入订阅后什么都没有？因为官方客户端的“远程配置”要求链接返回一份完整的 sing-box JSON 配置，Clash YAML 和分享链接列表都不行。解决办法有三种：找机场要 sing-box 格式的订阅；用订阅转换工具生成 sing-box 配置（见[订阅转换与管理](/posts/subscription-management/)）；或者改用能解析多种格式的 Karing、Hiddify。

另外，官方客户端还定义了 `sing-box://import-remote-profile?url=编码后的配置链接#编码后的名称` 这种格式的链接，用来一键导入远程配置。配置链接和名称都必须先做 URL 编码，不然配置链接里的 `?`、`&` 会被当成导入链接自己的一部分，导入的地址就不完整了。

同一个节点，为什么 A 客户端能连、B 客户端连不上？最常见的原因是 B 不支持这个协议或传输方式。比如 v2rayNG 不支持 TUIC 和 AnyTLS，官方 sing-box 内核不支持 XHTTP（Hiddify、Throne 可以借内置的 Xray 内核处理），Surge 要 iOS 6.0.0、Mac 6.12.0 以上才有 VLESS。再就是订阅解析时丢了参数（比如 Reality 的公钥、短 ID），或者 B 的内核版本太旧。排查时先看 B 的日志里有没有“不支持的类型”之类的报错，再按[节点连不上的系统排查流程](/posts/connectivity-checklist/)逐项检查。

Clash Verge Rev、Clash Party、FlClash 三个怎么选？三个都是 mihomo 内核，导入同一份 Clash 订阅后，节点、规则和策略组完全一样，区别只在界面和附加功能。想找中文教程多一些的，用 Clash Verge Rev（本站有[使用指南](/posts/clash-verge-guide/)）；要在客户端里合并、管理多个订阅，或者还在用 Windows 7，用内置 Sub-Store、另提供 win7 安装包的 Clash Party；手机和电脑想用同一套界面，用 FlClash。先装一个用起来吧，不满意再换，订阅链接可以直接复用。注意别同时运行多个代理客户端，它们会互相抢端口和 TUN，更多说明见[我该用哪个？](/posts/software-overview/)的常见问题。

开源客户端就一定安全吗？不一定，但更可控。开源的话，代码谁都可以审计，你也可以对照官方 Releases 核对自己下载的文件；闭源的付费客户端就只能信任开发者的信誉。实际的风险往往出在下载渠道上，一个被人二次打包过的开源客户端，比正规商店里的闭源应用危险得多。

iOS 上有没有既免费又开源的客户端？有的。Karing 和 Hiddify 在 App Store 上都是免费下载，源代码也在 GitHub 公开（许可证是 GPL-3.0 加额外条款）。sing-box 官方客户端也在 2026 年 8 月底以“sing-box MT”为名重新上架了，同样免费开源，但只能导入 sing-box 格式的配置。愿意付费的话，Shadowrocket 美区售价 2.99 美元，在付费客户端里算便宜的。

## 外部参考

以下链接都在写作时实际访问核对过：

- [Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev)：GitHub 仓库与 Releases
- [FlClash](https://github.com/concord-net/FlClash)：GitHub 仓库与 Releases（原 [chen08209/FlClash](https://github.com/chen08209/FlClash)，旧地址会自动跳转）
- [Clash Party](https://github.com/mihomo-party-org/clash-party)：GitHub 仓库（原 Mihomo Party）；[官网文档](https://clashparty.org)
- [v2rayN](https://github.com/2dust/v2rayN)：GitHub 仓库；[支持的内核列表](https://github.com/2dust/v2rayN/wiki/List-of-supported-cores)；[发布文件与系统要求](https://github.com/2dust/v2rayN/wiki/Release-files-introduction)
- [v2rayNG](https://github.com/2dust/v2rayNG)：GitHub 仓库与 Releases
- [Clash Meta for Android](https://github.com/MetaCubeX/ClashMetaForAndroid)：GitHub 仓库
- [Hiddify](https://github.com/hiddify/hiddify-app)：GitHub 仓库
- [Karing](https://github.com/KaringX/karing)：GitHub 仓库；[Karing 设置说明（含 TUN 需管理员运行）](https://karing.app/en/app-manual/settings)
- [NekoBox for Android](https://github.com/MatsuriDayo/NekoBoxForAndroid)：GitHub 仓库（含 Google Play 版声明）
- [mihomo](https://github.com/MetaCubeX/mihomo)：内核仓库；[mihomo 文档：代理类型](https://wiki.metacubex.one/config/proxies/)
- [sing-box](https://github.com/SagerNet/sing-box)：内核仓库与各平台官方客户端下载；[官方图形客户端列表](https://sing-box.sagernet.org/clients/)；[Apple 平台说明](https://sing-box.sagernet.org/clients/apple/)（核实时部分文字尚未随 1.14.0 更新）；[Android 说明](https://sing-box.sagernet.org/clients/android/)；[通用客户端说明（含 import-remote-profile 链接格式）](https://sing-box.sagernet.org/clients/general/)；[出站类型](https://sing-box.sagernet.org/configuration/outbound/)
- [sing-box 更新日志](https://sing-box.sagernet.org/changelog/) 与 [v1.14.0 发布说明](https://github.com/SagerNet/sing-box/releases/tag/v1.14.0)：Apple 平台客户端迁移、重新上架与桌面客户端说明；Android 5.x 的 legacy 构建说明；[sing-box MT（App Store）](https://apps.apple.com/us/app/sing-box-mt/id6785326793)；[macOS 独立版数据迁移](https://sing-box.sagernet.org/migration/#migrate-the-macos-standalone-client-data)
- [Xray-core](https://github.com/XTLS/Xray-core)：内核仓库；[Xray 文档：Hysteria 出站](https://xtls.github.io/en/config/outbounds/hysteria.html)
- [Stash 文档：代理协议类型](https://stash.wiki/en/proxy-protocols/proxy-types)
- [Surge 手册：支持的代理协议](https://manual.nssurge.com/policies/overview.html)；[Surge 手册：VLESS](https://manual.nssurge.com/policies/vless.html)（iOS 6.0.0、Mac 6.12.0 起支持）；[Surge iOS 6 更新说明](https://nssurge.com/surge-ios-6/release-notes)；[Surge iOS 功能更新订阅说明](https://kb.nssurge.com/surge-knowledge-base/license/ios-fus)；[Surge Mac 维护订阅说明](https://kb.nssurge.com/surge-knowledge-base/license/mac-fus)
- [Quantumult X 官方示例配置](https://github.com/crossutility/Quantumult-X)
- App Store 页面（价格、版本、最低系统均取自美区商店）：[Shadowrocket](https://apps.apple.com/us/app/shadowrocket/id932747118)、[Stash](https://apps.apple.com/us/app/stash-rule-based-proxy/id1596063349)、[Quantumult X](https://apps.apple.com/us/app/quantumult-x/id1443988620)、[Loon](https://apps.apple.com/us/app/loon/id1373567447)、[Surge 6](https://apps.apple.com/us/app/surge-5/id1442620678)（条目已改名为 Surge 6，旧链接会跳转；简介里的协议列表不全，以手册为准）、[Karing](https://apps.apple.com/us/app/karing/id6472431552)、[Hiddify](https://apps.apple.com/us/app/hiddify-proxy-vpn/id6596777532)、[Clash Mi](https://apps.apple.com/us/app/clash-mi/id6744321968)
- [Clash Mi](https://github.com/KaringX/clashmi)：GitHub 仓库
- [Hiddify v2.0.5 发布说明](https://github.com/hiddify/hiddify-app/releases/tag/v2.0.5)：内置 Xray 内核的说明
- [Xboard 订阅接口源码](https://github.com/cedar2025/Xboard/blob/master/app/Http/Controllers/V1/Client/ClientController.php)：按 flag 参数与 User-Agent 返回不同订阅格式的逻辑
- [GnuPG 2.3.0 发布公告](https://lists.gnupg.org/pipermail/gnupg-announce/2021q2/000458.html)：v5 密钥与 Ed448 支持自 2.3 起
- [Throne](https://github.com/throneproj/Throne)、[nekoray（已归档）](https://github.com/MatsuriDayo/nekoray)、[Clash Verge 原版（已归档）](https://github.com/zzzgydi/clash-verge)
- [中国数字时代：Clash for Windows 删库停更](https://chinadigitaltimes.net/chinese/701751.html)：停更时间的新闻来源

站内相关文章：

- [V2Ray、Xray、Clash、Sing-box……我该用哪个？](/posts/software-overview/)：内核与客户端的基本概念
- [Clash 系列全解：Clash Premium / Clash Meta / mihomo 的关系](/posts/clash-family/)：Clash 生态的来龙去脉
- [订阅转换与管理：SubConverter、Sub-Store 完全指南](/posts/subscription-management/)：订阅格式不匹配时怎么办
- [Windows / macOS / iOS / Android 平台特有问题](/posts/platform-specific/)：安装之后的平台排障
- [代理客户端安全自查](/posts/client-safety-check/)：下载来源、哈希与签名校验、权限与出事后的处置
- [代理客户端演进史](/posts/proxy-client-history/)：停更、删库、下架与改名的来龙去脉
- [鸿蒙代理客户端现状](/posts/harmonyos-proxy-clients/)：HarmonyOS NEXT 上的原生客户端与侧载须知
