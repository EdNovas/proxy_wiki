---
title: "关掉代理软件后上不了网：系统代理残留的排查与清理"
date: 2026-11-29
updated: 2026-11-29
categories:
  - 排障手册
tags:
  - 系统代理
  - 排障
  - Windows
  - macOS
excerpt: "代理客户端崩溃或被强行结束，系统代理还指着 127.0.0.1 上没人监听的端口，浏览器就报 ERR_PROXY_CONNECTION_FAILED。关掉系统代理还不行，再查 PAC、WinHTTP、环境变量和 Fake-IP 留下的 DNS 缓存。"
index_img: /images/posts/system-proxy-leftover.svg
---

## 前言

代理客户端开系统代理时，会把 `127.0.0.1:端口` 写进系统设置，正常退出时再清掉。可客户端一旦崩溃、被强行结束，或者电脑直接断电，清理这一步就没人做了。客户端已经不在了，系统还指着那个没人监听的端口，浏览器和大部分软件看起来就像断了网。

网上的说法大多是“去设置里把代理关掉”。但会留下东西的地方不止这一处，关了还不行的，可以照着下面一项项清。

## 症状对照

| 症状 | 先查哪里 |
|------|------|
| 所有浏览器都打不开网页，报 `ERR_PROXY_CONNECTION_FAILED` | 系统代理、PAC 地址 |
| 只有某一个浏览器打不开，换个浏览器正常 | 这个浏览器的扩展，或者它自己的代理设置 |
| 浏览器正常，pip、git、npm 这类工具报 ProxyError 或连不上 127.0.0.1 | 环境变量、工具自己的代理配置 |
| 浏览器正常，部分系统组件、后台服务连不上 | WinHTTP 代理 |
| 一部分网站打不开，ping 域名得到 198.18 开头的地址 | Fake-IP 留下的 DNS 缓存 |
| 普通网站正常，公司内网或路由器后台的域名解析不了 | 系统 DNS 被客户端改过（主要是 macOS） |
| 系统设置里关掉代理，过一会儿又自己开回来 | 客户端还在后台，或者开了系统代理守卫 |
| 只有手机在某个 Wi-Fi 下打不开，换网络正常 | 这个 Wi-Fi 里手动填的代理 |

Chrome 和 Edge 的报错页上，中文提示一般是“代理服务器出现问题，或者地址有误”（英文是 There is something wrong with the proxy server, or the address is incorrect）。Edge 也可能写成“无法连接到代理服务器”，Firefox 跟随系统代理时报的是“代理服务器拒绝连接”。这个错误码的含义见 [浏览器怎么走代理](/posts/browser-proxy/) 的排障一节。

有的软件能上、有的不能，一般也是这个原因。读系统代理的程序（浏览器、VS Code 这类 Electron 程序）全挂，不读系统代理的程序（多数游戏、一部分聊天软件）照常能用，看起来就很玄学。

确认是不是残留很简单：看系统代理指向的那个端口，还有没有程序在听。

先看代理指向哪个端口。Chrome 系浏览器打开 `chrome://net-internals/#proxy`，“Effective proxy settings”一栏就是浏览器实际在用的代理，比去系统设置里猜更直接。

这里我们在 Windows 上打开 PowerShell，运行下面这条，端口换成上面看到的那个：

```powershell
Test-NetConnection 127.0.0.1 -Port 7897
```

`TcpTestSucceeded` 显示 False，就是没有程序在听。客户端已经退了，代理却还开着，这就是残留。

macOS 上用 `lsof -nP -iTCP:7897 -sTCP:LISTEN`，Linux 上用 `ss -lntp | grep 7897`，什么都没输出也是一个意思。

反过来，端口有程序在听却还报这个错，可能是浏览器用的根本不是系统代理，比如扩展里填了别的端口，见后面“浏览器自己的设置”一节。

## 让客户端自己清

原来的客户端还装着的话，最省事的是让它自己清：重新打开它，把系统代理开关打开再关上，然后从托盘菜单退出。v2rayN 可以直接在托盘的系统代理菜单里选“清除系统代理”。

还有一种反过来的情况：客户端其实还在后台，你在系统设置里关掉代理，过一会儿它自己又开回来了。

用 Clash Verge Rev 的，看看是不是开了“系统代理守卫”。它会定时检查系统代理，被别的软件改了就改回去（检查间隔默认 30 秒，这个开关本身默认是关的）。在“设置 > 系统设置”里点“系统代理”旁边的设置按钮，把“系统代理守卫”关掉即可，或者干脆从托盘退出客户端。没有别的软件总跟你抢系统代理的话，这个开关就别开了吧。

客户端已经卸了，或者这样清完还不行，就到后面自己系统的那一节手动查。

## 残留的来源

系统代理只是一项写进系统里的设置。系统不知道是谁写的，也不会检查那个端口还有没有人在听，客户端不来擦，它就一直留着。原理见 [TUN 模式 vs 系统代理](/posts/tun-vs-system-proxy/)。

正常退出时，主流客户端都会收拾自己改过的东西。

Clash Verge Rev 停内核时会关掉系统代理，在 macOS 上开过 TUN 的，还会把改过的 DNS 改回去。v2rayN 退出时会清除系统代理，除非你选的是“不改变系统代理”。FlClash 退出时会撤销自己这次运行里打开的系统代理（这次没开过，它就不去动）。

除了前面说的崩溃、强杀、断电，关机或注销时清理没做完也会留下（Clash Verge Rev 给关机时的清理设了很短的时限，超时就直接放弃）。

卸载也可能留下东西，卸载程序会不会顺手还原系统代理就不好说了。另外注意，关掉主窗口一般只是缩到托盘，进程还在跑。

## Windows

### 设置里的代理

那么这里我们先打开 Windows 11 的“设置 > 网络和 Internet > 代理”。

下半部分是手动设置。点“使用代理服务器”旁边的按钮（叫“设置”或者“编辑”），在弹出的窗口里把“使用代理服务器”关掉，点“保存”。

上半部分是自动设置。“使用设置脚本”同样点进去关掉，客户端的 PAC 模式写的就是这里。“自动检测设置”保持原样即可，代理客户端一般不动它。

Windows 10 也在“设置 > 网络和 Internet > 代理”，开关直接摆在页面上，关掉“使用代理服务器”和“使用设置脚本”即可（页面上有“保存”按钮的话点一下）。

只留了一个 PAC 地址的话，Chrome 不一定报错。Chromium 的文档写了，PAC 文件下载失败时会悄悄退回直连。

但 Chrome 在 Windows 上读系统设置时，如果“使用代理服务器”也开着，PAC 下载失败后会改用手动填的那个代理，照样打不开。别的程序也不一定这么宽容，所以两项都关掉最稳妥。

电脑上建过 VPN 连接，或者用宽带拨号（PPPoE）直接上网的，每个连接还有自己的一份代理设置，有的客户端会连这些一起改（比如 v2rayN）。VPN 连接在“设置 > 网络和 Internet > VPN”里，点开连接，进“高级选项”，“此 VPN 连接的代理设置”旁边点“编辑”。在弹出的“代理设置”里把代理改成不使用（选“无”，不同版本叫法可能不同），点“应用”。

### Internet 选项

设置页改了不生效，或者想把拨号连接也一起看一遍，可以用老的“Internet 选项”。

然后我们按 Win + R，输入 `inetcpl.cpl` 回车，切到“连接”选项卡。点“局域网设置”，把“为 LAN 使用代理服务器”和“使用自动配置脚本”取消勾选，一路点确定。

上面“拨号和虚拟专用网络设置”的列表里如果有连接，选中以后点旁边的“设置”，同样检查一遍。

### 注册表里的值

这几项设置存在注册表的 `HKCU\Software\Microsoft\Windows\CurrentVersion\Internet Settings` 下，用 PowerShell 一次看完：

```powershell
# 当前用户的系统代理设置
Get-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings' |
  Select-Object ProxyEnable, ProxyServer, ProxyOverride, AutoConfigURL
```

`ProxyEnable` 是 1 表示“使用代理服务器”开着，0 是关着。`ProxyServer` 是代理地址，比如 `127.0.0.1:7897`，留着旧地址没关系，只要 `ProxyEnable` 是 0 就不生效。

`ProxyOverride` 是不走代理的地址列表，里面的 `<local>` 对应设置页里“不要将代理服务器用于本地 (Intranet) 地址”那个勾，Internet 选项里叫“对于本地地址不使用代理服务器”。`AutoConfigURL` 有值，就是填了 PAC 地址。用 `reg query` 查的写法见 [代理客户端安全自查](/posts/client-safety-check/)。

注意，同一位置的 `Connections` 子项下还有一个二进制的 `DefaultConnectionSettings`，存的也是当前的连接设置。界面里改的时候会一起更新，所以能用界面改就用界面改。

实在要用命令，可以这样关。只动当前用户，不用管理员：

```powershell
$key = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings'
Set-ItemProperty -Path $key -Name ProxyEnable -Value 0
Remove-ItemProperty -Path $key -Name AutoConfigURL -ErrorAction SilentlyContinue
```

改完重启浏览器，再回设置页看一眼开关是不是真的关了。没关的话，以设置页为准再关一次。

### WinHTTP 代理

WinHTTP 是另一套代理设置，主要给系统服务和后台程序用，和上面那套是分开的。

代理客户端一般不碰它。但有的教程会教你用 `netsh winhttp import proxy source=ie` 把系统代理复制一份过去，客户端一卸，这一份就留下了。

```powershell
# 查看。微软文档已把 show proxy 标为弃用，建议用 show advproxy（老系统可能没有这个子命令）
netsh winhttp show advproxy
netsh winhttp show proxy

# 恢复成直连，要在管理员终端里运行
netsh winhttp reset proxy
```

`show proxy` 显示“直接访问(没有代理服务器)。”就是直连，正常，英文系统显示的是 `Direct access (no proxy server)`。`show advproxy` 输出的是一段 JSON，里面 `ProxyIsEnabled` 和 `AutoConfigIsEnabled` 都是 false，也是同一个意思。

公司电脑上的 WinHTTP 代理可能是策略下发的，reset 之后重启又会回来，这种先问过 IT 再动。

### 环境变量

浏览器正常、命令行工具报错的，先查环境变量。Windows 上用户级和系统级各有一份，用 PowerShell 一起看：

```powershell
'HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'NO_PROXY' | ForEach-Object {
  [pscustomobject]@{
    Name    = $_
    User    = [Environment]::GetEnvironmentVariable($_, 'User')
    Machine = [Environment]::GetEnvironmentVariable($_, 'Machine')
  }
}
```

Windows 的变量名不分大小写，`http_proxy` 这种小写的也会一起查出来。

删用户级的，运行 `[Environment]::SetEnvironmentVariable('HTTP_PROXY', $null, 'User')`，其他几个同理。系统级的把 `'User'` 换成 `'Machine'`，要在管理员终端里运行。

也可以在开始菜单搜“编辑系统环境变量”，点“环境变量”。上半部分是用户变量，下半部分是系统变量，选中删掉即可。

删完以后，已经开着的终端和程序拿到的还是旧值，要关掉重开才认。

命令行这边还有几处会残留：Git、npm、pip 自己的代理配置，shell 启动文件里的 export。另外 Windows 和 macOS 上的 Python 在没设环境变量时会去读系统代理，所以系统代理残留也会让 pip 报错。这些之前写过，这里不再重复，见 [命令行与开发工具走代理](/posts/terminal-proxy/) 的常见问题一节。

WSL 开了 mirrored 网络模式的，Windows 的代理设置会被同步进 WSL，残留也会跟着进去。Windows 这边清干净以后，在 PowerShell 里运行 `wsl --shutdown`，再重新打开发行版。代理变量是 WSL 启动时写进去的，已经在跑的不会自己更新。

### DNS 缓存和虚拟网卡

开过 TUN 的话，先清 Fake-IP 的 DNS 缓存。开着 TUN 时访问过的域名，系统和浏览器缓存的是 198.18 开头的假地址，客户端一退，这些地址就连不上了。

运行 `ipconfig /flushdns` 清掉系统缓存，Chrome 再打开 `chrome://net-internals/#dns`，点“Clear host cache”。原理和别的情况见 [Fake-IP 模式下的 DNS 问题排查](/posts/fake-ip-dns-issues/)。

TUN 的虚拟网卡也可能留下。正常退出时，这块网卡会被删掉。它的接口名，mihomo 内核默认是 Meta，在 Clash Verge Rev 的 TUN 设置里保存过的是 Mihomo，`Get-NetAdapter` 的 Name 列里能看到；设备管理器里显示为“Meta Tunnel”（sing-box 内核的客户端显示为“sing-tun Tunnel”）。

客户端崩溃后，设备管理器的隐藏设备里偶尔会留下一个灰色的 Meta Tunnel（或 sing-tun Tunnel）。它已经不接管流量了，可以不管。想让它消失的话，重新打开客户端、把 TUN 开关一次即可，Wintun 每次建网卡时会顺手清掉这类孤儿网卡。

确实想手动删的话，打开设备管理器，点“查看 > 显示隐藏的设备”，展开“网络适配器”，找到“Meta Tunnel”或“sing-tun Tunnel”，右键选“卸载设备”。认不出是哪个软件的网卡就别删（别的 VPN 软件也会装虚拟网卡）。

### 最后手段

上面都查过还是不行，再用这两招，代价从小到大。

第一招是重置 Winsock 和 TCP/IP。打开管理员身份的命令提示符或 PowerShell，依次运行：

```powershell
netsh winsock reset
netsh int ip reset
```

`netsh winsock reset` 会重置 Winsock 目录，装过分层服务提供程序（LSP）的老式加速器、安全软件可能要重装。`netsh int ip reset` 会重置 TCP/IP 设置，手动设过固定 IP 和 DNS 的，可能要重新填。两条都要重启电脑才生效。

第二招是“网络重置”。Windows 11 在“设置 > 网络和 Internet > 高级网络设置 > 网络重置”，Windows 10 在“设置 > 网络和 Internet > 状态 > 网络重置”，点“立即重置”。

它会删掉所有网卡和它们的设置，重启后按默认设置装回来。VPN 客户端、Hyper-V 虚拟交换机这类网络软件可能要重装和重新设置，已知的网络也可能被改成公用网络。

官方说明里没提网络重置会不会清系统代理，所以前面那几项别跳过。

**Winsock 重置和网络重置都会影响 VPN 和虚拟机网络，公司电脑上请先问过 IT 再动。**

## macOS

### 系统设置里的代理

macOS 13 Ventura 及以后（Sonoma、Sequoia、Tahoe、Golden Gate 都一样），打开“系统设置 > 网络”，点正在用的网络服务，比如 Wi-Fi，点“详细信息”，再点“代理”。

把“网页代理 (HTTP)”“安全网页代理 (HTTPS)”“SOCKS 代理”和“自动代理配置”都关掉，点“好”。“自动发现代理”保持原样即可。

macOS 12 及更早是“系统偏好设置 > 网络”，选中网络服务以后点“高级”，再切到“代理”选项卡，不同版本位置可能略有不同。

注意代理是按网络服务分开存的。有的客户端会给所有网络服务都设上，v2rayN 的 macOS 版就是这样。只关了 Wi-Fi 的话，插上网线又不行了，所以有线网卡、USB 网卡这些服务也要看一遍哦。

### 命令行检查与清理

打开“终端”，先看当前生效的代理，再看各个网络服务的设置：

```bash
# 当前生效的代理，HTTPEnable、HTTPSEnable、SOCKSEnable、ProxyAutoConfigEnable 为 1 表示开着
scutil --proxy

# 列出所有网络服务，第一行是说明，名字前面带 * 的是停用的服务
networksetup -listallnetworkservices

# 看某个服务的代理，把 Wi-Fi 换成上面列出的名字
networksetup -getwebproxy "Wi-Fi"
networksetup -getsecurewebproxy "Wi-Fi"
networksetup -getsocksfirewallproxy "Wi-Fi"
networksetup -getautoproxyurl "Wi-Fi"
```

服务多的话，我们直接把所有服务挨个关一遍：

```bash
# 逐个网络服务关掉 HTTP、HTTPS、SOCKS 代理和自动代理配置
networksetup -listallnetworkservices | sed -e '1d' -e 's/^\*//' | while IFS= read -r svc; do
  echo "== $svc"
  networksetup -setwebproxystate "$svc" off
  networksetup -setsecurewebproxystate "$svc" off
  networksetup -setsocksfirewallproxystate "$svc" off
  networksetup -setautoproxystate "$svc" off
done
```

改网络设置要管理员权限，提示没有权限的话，在每条 `networksetup -set...` 前面加上 `sudo`。`-setautoproxystate` 是关“自动代理配置”的（man 手册里没列，但命令本身是有的）。

改完再运行一遍 `scutil --proxy`，几个 Enable 都是 0，或者干脆不出现，就说明当前网络已经清干净了。它只显示正在用的那个网络服务，别的服务用上面的 `networksetup -get...` 看。

### 环境变量

命令行工具报错的，看看 `~/.zshrc`、`~/.bash_profile` 里有没有 `export http_proxy`、`export https_proxy` 这类行，删掉以后重开终端。Python 在没设环境变量时还会读系统代理，所以上面的系统代理没清干净，pip 也会报错。查法见 [命令行与开发工具走代理](/posts/terminal-proxy/)。

### 被改过的 DNS

Clash Verge Rev 在 macOS 上开 TUN、DNS 又是 Fake-IP 模式时，会把当前主网络服务的 DNS 改成 114.114.114.114，退出时再按备份改回去。

这么做是为了让 DNS 查询进 TUN。系统 DNS 填的是路由器地址的话，查询走局域网，绕开了 TUN，Fake-IP 就不起作用了。

客户端崩溃的话，DNS 就停在 114.114.114.114。普通网站一般照常能打开，但需要靠路由器或公司 DNS 解析的内网域名就解析不了了（以后的版本填的地址可能会变，看到陌生的公共 DNS 也按这个思路处理）。

```bash
# 看 DNS，显示 There aren't any DNS Servers set on Wi-Fi. 表示用的是自动获取
networksetup -getdnsservers "Wi-Fi"

# 改回自动获取。原来手动填过 DNS 的，把 empty 换成原来的地址
networksetup -setdnsservers "Wi-Fi" empty

# 清 DNS 缓存
sudo dscacheutil -flushcache; sudo killall -HUP mDNSResponder
```

Chrome 自己的缓存同样到 `chrome://net-internals/#dns` 点“Clear host cache”。

也可以重新打开 Clash Verge Rev 再正常退出一次，它会按自己存的备份把 DNS 改回去（前提是你中间没有手动改过 DNS）。

DNS 里如果看到 198.18 开头的地址，那是 Fake-IP 用的网段，一般是某个代理客户端设的。不是你自己有意设的（比如 Surge 开着增强模式，它会把本机 DNS 设成 198.18.0.2），就改回去。

## Linux

### GNOME

GNOME 的系统代理存在 gsettings 里，一条命令看，一条命令关：

```bash
# none 是不用代理，manual 是手动，auto 是自动配置（PAC）
gsettings get org.gnome.system.proxy mode
gsettings set org.gnome.system.proxy mode 'none'
```

图形界面在“设置 > 网络”里的“网络代理”，关掉或者把方式改成“无”即可（各版本的界面不太一样）。

### KDE

KDE Plasma 的代理设置写在 `~/.config/kioslaverc` 里：

```bash
# ProxyType 为 0 表示不使用代理，1 表示手动指定
kreadconfig6 --file kioslaverc --group "Proxy Settings" --key ProxyType
kwriteconfig6 --file kioslaverc --group "Proxy Settings" --key ProxyType 0
```

ProxyType 还可能查到别的值：2 是自动配置脚本（PAC），3 是自动检测，4 是用环境变量。不是 0、又不是你自己有意设的，改成 0 即可。

Plasma 5 把命令里的 6 换成 5。图形界面在“系统设置”里，各版本分类位置不一样，直接搜“代理”即可。改完把浏览器重开一下。

### 其他桌面

只用窗口管理器、没有系统代理设置的，Chromium 只认启动参数和环境变量，残留就在 shell 启动文件和 `/etc/environment` 里。查法见 [命令行与开发工具走代理](/posts/terminal-proxy/)。

### TUN 留下的规则和缓存

开过 TUN 的内核如果是被 `kill -9` 或者直接崩掉的，`ip rule` 里可能还留着几条 9000 开头的规则（mihomo 默认从 9000 开始编号，路由表用 2022 号）。开了 `auto-redirect` 的，`sudo nft list tables` 里可能还有一张 mihomo 的表。系统不支持 nftables 的话，规则会写进 iptables，可以用 `sudo iptables-save | grep -i mihomo` 看一眼。

这些规则都只在内存里，不会写进磁盘，最省事的办法是重启一下系统。

DNS 缓存里也可能还留着 198.18 开头的地址。用了 systemd-resolved 的，运行 `resolvectl flush-caches` 清系统缓存，Chrome 自己的缓存同样到 `chrome://net-internals/#dns` 清。

## 浏览器自己的设置

只有一个浏览器打不开、别的都正常，系统那边一般没问题，要查的是这个浏览器自己。

Firefox 有自己的一套代理设置。在“设置”页的搜索框里搜“代理”，就能找到打开“连接设置”窗口的按钮（新旧版本的按钮名字不一样）。如果选的是“手动配置代理”，填的又是客户端的旧端口，改回“使用系统代理设置”即可。

代理扩展也会留下东西。比如 ZeroOmega 停在一个指向旧端口的情景模式上，客户端一卸，这个浏览器就全挂了。点工具栏上的扩展图标，切回 [系统代理] 或 [直接连接] 吧。

Chrome 的“设置 > 系统”里，代理那一行如果写着“Chrome 使用的是一款扩展程序的代理设置”，就说明是扩展接管了代理，去扩展那边改。

还有一处容易忘：快捷方式。照着教程给 Chrome 的快捷方式加过 `--proxy-server` 参数的，右键快捷方式 > 属性，看“目标”一栏的末尾，把这个参数删掉。

这几项的位置和优先级见 [浏览器怎么走代理](/posts/browser-proxy/)。

## 手机

手机上的客户端走的是系统的 VPN 接口，VPN 一断开（在 App 里关掉，或者在系统设置的 VPN 页面断开），系统就恢复原样，一般不会留下什么。注意从多任务里把 App 划掉，VPN 通常还连着。

Android 上开过“始终开启的 VPN”和“屏蔽未使用 VPN 的连接”的，客户端被强行停止后整台手机都会断网。到系统设置的 VPN 页面，点客户端旁边的设置图标，把这两项关掉即可（各厂商的位置不一样）。

会留下东西的是 Wi-Fi 里手动填的代理。把手机指向电脑的局域网代理用过一阵，电脑一关，手机在这个 Wi-Fi 下就打不开网页了，换个 Wi-Fi 或者用流量又正常。局域网共享的做法见 [局域网共享代理](/posts/lan-proxy-sharing/)。

iOS 在“设置 > 无线局域网”，点当前网络右边的 i 图标，最下面“配置代理”改成“关闭”。Android 在 Wi-Fi 网络的详情里找“代理”，改成“无”（各厂商叫法和位置不一样）。

## 预防残留

卸载前先在客户端里关掉系统代理，再从托盘菜单退出（正常退出时客户端自己会清，卸载程序就不一定了）。一般做到这一条就够了，剩下要防的只有崩溃、断电这类意外。

电脑经常强制关机、断电的话，可以打开客户端的开机自启。Clash Verge Rev 的“开机自启”在“设置 > 系统设置”里，它会记住系统代理开关的状态，开机后客户端先起来，端口有人听，就不会报错了。代价是关机前开着系统代理的话，开机就自动走代理。

也可以考虑 PAC 模式。Clash Verge Rev 默认的 PAC 脚本末尾带着 DIRECT，客户端崩了浏览器会退回直连，不会直接报错。代价是客户端短暂断开时，浏览器会悄悄走一阵直连（Chrome 会把连不上的代理标记一段时间），别的程序也不一定认这个兜底，细节见 [浏览器怎么走代理](/posts/browser-proxy/)。

TUN 模式对残留反而宽容一些：客户端一退，虚拟网卡和路由一般就跟着没了，系统自己就恢复了，剩下的一般只有 DNS 缓存（macOS 上还有改过的 DNS，Linux 上内核被强杀时还可能留下路由规则）。TUN 有它自己的毛病，见 [TUN 模式 vs 系统代理](/posts/tun-vs-system-proxy/) 和 [TUN 模式不生效的常见原因](/posts/tun-not-working/)。

清完这些还是上不了网，先确认不开任何代理时网络本身是通的，再按 [节点连不上？系统排查流程](/posts/connectivity-checklist/) 往下查。

> 参考自：[在 Windows 中使用代理服务器](https://support.microsoft.com/zh-cn/windows/use-a-proxy-server-in-windows-03096c53-0554-4ffe-b6ab-8b1deee8dae1)、[What is DefaultConnectionSettings key?](https://learn.microsoft.com/en-us/archive/blogs/askie/what-is-defaultconnectionsettings-key)、[How to configure Proxy Settings for IE10 and IE11](https://learn.microsoft.com/en-us/archive/blogs/askie/how-to-configure-proxy-settings-for-ie10-and-ie11-as-iem-is-not-available)、[Netsh.exe commands（WinHTTP）](https://learn.microsoft.com/en-us/windows/win32/winhttp/netsh-exe-commands)、[Fix Wi-Fi connection issues in Windows（网络重置与 netsh 重置）](https://support.microsoft.com/en-us/windows/fix-wi-fi-connection-issues-in-windows-9424a1f7-6a3b-65a6-4d78-7f07eee84d2c)、[Chromium 代理文档 proxy.md](https://chromium.googlesource.com/chromium/src/+/HEAD/net/docs/proxy.md)、[Chromium 错误页文案 error_page_strings.grdp](https://chromium.googlesource.com/chromium/src/+/HEAD/components/error_page_strings.grdp)、[在 Mac 上更改代理设置](https://support.apple.com/zh-cn/guide/mac-help/mchlp2591/mac)、[networksetup 命令参考](https://ss64.com/mac/networksetup.html)、[GNOME 帮助：设置代理](https://help.gnome.org/users/gnome-help/stable/net-proxy.html.en)、[mihomo TUN 配置](https://wiki.metacubex.one/config/inbound/tun/)、[mihomo sing_tun 源码](https://github.com/MetaCubeX/mihomo/blob/Meta/listener/sing_tun/server.go)、[Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev)（v2.5.10 的系统代理与 macOS DNS 脚本）、[sysproxy-rs](https://github.com/clash-verge-rev/sysproxy-rs)、[v2rayN](https://github.com/2dust/v2rayN)（7.25.6 的系统代理处理与 Linux、macOS 脚本）、[FlClash](https://github.com/concord-net/FlClash)、[Wintun API 说明](https://git.zx2c4.com/wintun/about/)
