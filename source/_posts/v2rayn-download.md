---
title: "v2rayN 电脑版下载：该下哪个 zip、v2rayNG 有没有电脑版、怎么关闭代理"
date: 2026-12-19 12:00:00
updated: 2026-12-19 12:00:00
categories:
  - 代理软件
tags:
  - v2rayN
  - v2rayNG
  - Windows
  - 下载
  - 系统代理
excerpt: "v2rayN 电脑版只从 GitHub Releases 下载，普通 64 位 Windows 下 v2rayN-windows-64.zip，内核和运行时都已打包。v2rayNG 是安卓版，没有电脑版。关闭代理选“清除系统代理”，“不改变系统代理”关不掉。"
index_img: /images/posts/v2rayn-download.svg
---

## 前言

v2rayN 的 Releases 页面上，一个版本就挂着几十个文件，刚拿到订阅的新手很难看出该下哪个。

另外两个常被问到的：v2rayNG 有没有电脑版，用完了怎么把代理关掉。

菜单名称按写作时（2026 年 12 月）的正式版写，用的是 Windows 不带 desktop 的那个包。

## v2rayNG 电脑版

v2rayNG 没有电脑版，它是安卓客户端。

电脑上用同一个作者 2dust 写的 v2rayN，两个项目的 README 都写明了：v2rayN 是电脑版，v2rayNG 是手机版。v2rayN 有 Windows、macOS、Linux 三个系统的包。手机上照旧用 v2rayNG，写作时它的最新正式版是 2.3.15。

网上说的“V2Ray 电脑版”，一般指的也是 v2rayN。V2Ray、Xray 是内核，本身是没有界面的命令行程序，v2rayN 是套在内核外面的图形客户端。

v2rayNG 的 README 提到它能在安卓模拟器里运行。不过装在模拟器里，它只管模拟器里的 App，电脑上的浏览器照样不走代理，没必要绕这个弯。

## 下载地址

v2rayN 只从 GitHub Releases 下载：[github.com/2dust/v2rayN/releases](https://github.com/2dust/v2rayN/releases)。

页面最上面几个带“Pre-release”标签的是预发布版，普通用户别下。往下找带“Latest”标签的正式版，或者直接打开 [github.com/2dust/v2rayN/releases/latest](https://github.com/2dust/v2rayN/releases/latest)，会自动跳到最新的正式版。

写作时最新正式版是 7.25.6（2026-10-11 发布），预发布已经出到 8.0.6（2026-12-17），文中用到的菜单名在 8.0.6 里都没变。

文件都在版本说明下面的 Assets 里。每个文件旁边有一个同名加 `.sig` 后缀的 GPG 签名，公钥是同一页的 `v2rayN-public-key.asc`，公钥指纹贴在 README 里。想确认文件没被镜像站、运营商动过，可以校验一下，命令见[客户端推荐清单的“校验下载的文件”](/posts/client-recommendations-2026/#校验下载的文件)。

网盘、群文件和各种“v2rayN 中文版”“汉化版”网站都别碰。v2rayN 本身免费开源，中文系统上默认就是中文界面。

## Windows 各个包的区别

普通的 64 位 Windows 电脑，下 `v2rayN-windows-64.zip` 就行。

不确定的话，打开 设置 > 系统 > 系统信息（Windows 10 叫“关于”），看“系统类型”这一行：写着 64 位操作系统、基于 x64 的处理器，就下 64 的包；写着基于 ARM 的处理器，下 arm64 的包；写着 32 位操作系统，下 86 的包。

| 文件 | 界面 | 给谁用 |
|------|------|------|
| `v2rayN-windows-64.zip` | WPF | 普通 64 位 Windows，选这个 |
| `v2rayN-windows-64-desktop.zip` | Avalonia | 想要和 macOS、Linux 版一样的界面 |
| `v2rayN-windows-86.zip`、`v2rayN-windows-86-desktop.zip` | WPF、Avalonia | 32 位 Windows |
| `v2rayN-windows-arm64.zip`、`v2rayN-windows-arm64-desktop.zip` | WPF、Avalonia | 高通骁龙这类 ARM 处理器的 Windows 电脑 |

WPF 是 Windows 专用的界面框架，2023 年的 6.0 起 Windows 版用的就是它。带 desktop 的是 Avalonia 界面，和 macOS、Linux 版是同一套，2025 年 2 月的 7.9.0 才加进 Windows 的发布里，当时的发布说明写的是“想尝试的可以下载”。两种界面的菜单文字是同一份翻译。

不用另外装 .NET。从 2026 年 1 月的 7.17.0 起，Windows 的包全部改成了自带运行时的独立模式，老教程里“先装 .NET Desktop Runtime”那一步可以跳过。

系统要求 Windows 10 及以上。arm64 的包，官方 FAQ 的说法是理论上能用、不保证（Windows 对 arm64 的支持一直不好）。

8.0 的预发布里还多了几种文件，普通用户都用不上：

1. `-desktop-aot.zip`：Avalonia 界面的 AOT 编译版
2. `-WebAPI.zip`：没有桌面窗口的后端版，配合网页界面管理，给服务器、NAS 这类没有桌面的机器用；`-WebAPI-update.zip` 是它的增量更新包，不能用来首次安装
3. `.exe`：8.0.1 到 8.0.4 放过安装程序，8.0.5、8.0.6 又没有了

## v2rayN-Core 的来历

以前 v2rayN 的 Windows 包分带内核和不带内核两种。

2019 到 2022 年的版本叫 `v2rayN-Core.zip`（带内核）和 `v2rayN.zip`（只有界面）。2023 年的 6.x 改叫 `v2rayN-With-Core.zip`，2024 年的 7.0 又变成 `v2rayN-windows-64-With-Core.zip`。

2025 年 1 月的 7.7.0 起，Windows 包取消了这个区分，所有包都带内核。现在解压出来的 bin 文件夹里就有 Xray、sing-box、mihomo 三个内核（32 位的包只有前两个），搜“v2rayN-Core”的，下普通的 zip 就行。

wiki 还列了 hysteria2、naiveproxy、tuic 等其他内核，要自己下载后放进 bin 文件夹，用机场订阅一般用不上。

## 首次运行

1. 把 zip 整个解压到一个固定的文件夹，比如 `D:\v2rayN`（官方 wiki 建议路径只用英文、不带空格，也尽量别放进 C 盘这类有权限限制的目录）
2. 打开解压出来的文件夹，双击 `v2rayN.exe`（不用安装，配置也都存在这个文件夹里）
3. 如果弹出蓝色的“Windows 已保护你的电脑”，先确认 zip 是从上面的 Releases 下载的，再点“更多信息”，然后点“仍要运行”

这个窗口是 Windows 的 SmartScreen 弹的，下载量少、它不认识的程序都会被拦一下，所以先确认来源再放行。

打开以后，任务栏右下角的托盘区会多一个 v2rayN 图标（可能收在 ^ 箭头里）。点主界面的关闭按钮只是把窗口藏进托盘，v2rayN 还在后台跑，单击托盘图标就能把主界面叫回来。

## 导入订阅

那么这里我们把机场给的订阅链接导进去：

1. 主界面顶部点 订阅分组 > 订阅分组设置，在弹出的窗口里点“添加”
2. “别名”随便填，订阅链接粘贴到“可选地址 (Url)”，点“确定”，然后关掉订阅分组设置窗口
3. 回到主界面，点 订阅分组 > 更新全部订阅 (不通过代理)，这时还没有能用的代理，所以选不通过代理
4. 节点出来以后，按 Ctrl+A 全选，再按 Ctrl+R 测真连接延迟
5. 选一个测出了延迟数字的节点，按回车设为活动，右键菜单里的“设为活动”也一样

手上只有 `vless://`、`vmess://` 这类单个节点链接的，复制以后点 配置项 > 从剪贴板导入分享链接，在主界面直接按 Ctrl+V 也行。

### EdNovas云 的订阅

用 EdNovas云（本站站长运营的机场，官网 [ednovas.me](https://ednovas.me)）的，按套餐分两种：

1. 海外套餐（人在海外用）：订阅链接直接按上面的步骤添加
2. 国内套餐：不能直接用订阅链接导入。登录官网，在仪表盘的“下载配置”里下载配置文件，再在 v2rayN 里手动导入

导入遇到问题，可以看帮助中心的[客户端使用说明](https://help.ednovas.me/ke-hu-duan-shi-yong-shuo-ming-1)，或者到 Telegram 用户群 [ednovas.me/group](https://ednovas.me/group) 问。

## 开启代理

节点设为活动以后，我们还要让电脑的流量走 v2rayN：

1. 主界面最下面的“系统代理”下拉框，选“自动配置系统代理”，右键托盘图标也能选
2. 旁边的“路由”下拉框，确认是“V4-绕过大陆(Whitelist)”，默认就是它（国内网站直连，其他走代理）
3. 打开浏览器访问 Google，能打开就成功了

刚装好的 v2rayN，系统代理默认是“清除系统代理”。只导入节点、不改这一项的话，浏览器是不会走代理的。

浏览器这类认系统代理的软件，这样就够了。游戏、部分命令行工具不认系统代理，要打开最下面的“启用 Tun”。TUN 要管理员权限，v2rayN 会先以管理员身份重启自己（Windows 会弹用户账户控制的确认框），重启后开关如果还是关着，再打开一次。

两种方式的区别见[TUN 模式 vs 系统代理](/posts/tun-vs-system-proxy/)，路由规则、内核切换这些更细的设置见[v2rayN / v2rayNG 使用指南](/posts/v2ray-clients-guide/)。

## 关闭代理

按想关到什么程度，分三种情况：

1. 暂时不走代理，v2rayN 先留着：把最下面的“系统代理”改成“清除系统代理”，右键托盘图标点也一样，浏览器马上恢复直连
2. 开了 TUN 的：再把最下面的“启用 Tun”关掉（TUN 接管的是整台电脑的流量，只清系统代理关不掉它）
3. 彻底退出：先选“清除系统代理”，再右键托盘图标点“退出”

正常退出时，v2rayN 自己也会清掉系统代理（选的是“不改变系统代理”时除外）。先手动清一遍再退，是防它来不及清：官方 FAQ 提到，开着系统代理直接关机，系统代理不一定会被关掉。

### 系统代理的四个选项

| 选项 | 选上以后（每次启动服务都会重做一遍） | 退出 v2rayN 时 |
|------|------|------|
| 清除系统代理 | 把系统代理清掉，别的软件设的也一样 | 保持清除 |
| 自动配置系统代理 | 把系统代理指向 v2rayN（默认 127.0.0.1:10808） | 清掉 |
| 不改变系统代理 | 什么都不动，原来的代理设置原样留着 | 也不动 |
| Pac 模式（只有 Windows 版有） | 给系统设一个 PAC 脚本，按脚本里的规则分直连和代理 | 清掉 |

**“不改变系统代理”关不掉代理。** 从“自动配置系统代理”切过去，系统代理还指着 v2rayN，退出以后也没人清，浏览器就打不开网页了。它是给同时开着别的代理软件、想让那个软件管系统代理的人用的。

Pac 模式一般用不上，日常选“自动配置系统代理”即可。

### 关掉以后上不了网

v2rayN 退出以后浏览器打不开网页、报 ERR_PROXY_CONNECTION_FAILED，一般是系统代理还指着 127.0.0.1:10808，v2rayN 却已经不在了（比如它崩了、被强行结束，或者退出前选的是“不改变系统代理”）。

重新打开 v2rayN，选一次“清除系统代理”再退出即可。v2rayN 已经删了的，按[系统代理残留的排查与清理](/posts/system-proxy-leftover/)一项项查。

## 常见问题

在压缩包里直接双击 v2rayN.exe 能用吗？不行，要先把整个 zip 解压到一个文件夹里。内核在 bin 文件夹里，配置也存在程序旁边，在压缩包里直接运行，内核找不到，配置也存不住。

GitHub 打不开怎么办？国内访问 GitHub 时好时坏，可以换个时间、换个网络再试。实在要从朋友那、镜像站这些别的地方下载，下完一定用 `.sig` 校验签名，README 写明签名就是用来防镜像站、运营商和 CDN 劫持的。

v2rayN 怎么升级？点 帮助 > 检查更新 就能在程序里升级。还在用 6.10 到 7.23.2 之间老版本的，官方 wiki 写了这些版本的检查更新可能被中间人攻击，建议手动升级：先退出 v2rayN，把新版解压到新文件夹，再把旧文件夹里的 guiConfigs 文件夹复制过去。

所有节点都超时怎么办？先看订阅有没有更新成功：列表里有没有节点，信息栏有没有报错。再看电脑时间准不准，VMess 要求系统时间误差在 120 秒以内，和时区无关，在 设置 > 时间和语言 > 日期和时间 里点“立即同步”即可。还不行就按[节点连不上的排查流程](/posts/connectivity-checklist/)查。

电脑上还装着 Clash Verge Rev，能和 v2rayN 一起开吗？能，但系统代理只能交给一个软件管。让 Clash Verge Rev 管的话，v2rayN 这边选“不改变系统代理”（选“清除系统代理”的话，v2rayN 每次启动服务都会把它设的代理清掉）。

Mac 和 Linux 下哪个包？Mac 下 dmg：M 系列芯片选 `v2rayN-macos-arm64.dmg`，Intel 芯片选 `v2rayN-macos-64.dmg`，系统要 macOS 13.6 以上。dmg 没有签名，打开会提示应用已损坏，wiki 给的办法是装完在终端运行 `xattr -cr /Applications/v2rayN.app`。Linux 有 deb、rpm 和 zip，要求 Debian 12、Ubuntu 24.04、Fedora 36、RHEL 9 及以上。

> 参考：[v2rayN 仓库与 README](https://github.com/2dust/v2rayN)、[v2rayN Releases](https://github.com/2dust/v2rayN/releases)、[发布文件介绍](https://github.com/2dust/v2rayN/wiki/Release-files-introduction)、[v2rayN 常见问题](https://github.com/2dust/v2rayN/wiki/Faq)、[系统代理和路由说明](https://github.com/2dust/v2rayN/wiki/Description-of-system-proxy-routing)、[重要界面功能介绍](https://github.com/2dust/v2rayN/wiki/Description-of-some-ui)、[支持的核心列表](https://github.com/2dust/v2rayN/wiki/List-of-supported-cores)、[WebAPI / WebUI 配置指南](https://github.com/2dust/v2rayN/discussions/10438)、[v2rayN 7.25.6 源码](https://github.com/2dust/v2rayN/tree/7.25.6)（系统代理、退出和 TUN 的处理）、[v2rayNG 仓库与 README](https://github.com/2dust/v2rayNG)、[Xray VMess 出站文档](https://xtls.github.io/config/outbounds/vmess.html)、[Microsoft Defender SmartScreen](https://learn.microsoft.com/zh-cn/windows/security/operating-system-security/virus-and-threat-protection/microsoft-defender-smartscreen/)
