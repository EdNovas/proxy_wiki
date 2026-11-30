---
title: "让手机、电视和游戏机用上电脑的代理：局域网共享设置"
date: 2026-11-29
updated: 2026-11-29
categories:
  - 进阶技巧
tags:
  - 局域网
  - 系统代理
  - 配置
  - 游戏
excerpt: "电脑上的 Clash Verge Rev、v2rayN 打开局域网连接后，Switch、PS5 和电视在 Wi-Fi 设置里填电脑的 IP 和端口，就能借用它的代理。照做还连不上，通常卡在防火墙、端口或 IP 上；游戏联机这类 UDP 流量走不了，电脑一关也就断了。"
index_img: /images/posts/lan-proxy-sharing.svg
---

## 前言

家里的 Switch、PS5、电视装不了代理客户端，网上的教程一般就一句“打开 Allow LAN，手机里填电脑 IP”。真照着做，卡住的往往是防火墙、端口和 IP 这几处。

如果你只是想让游戏机进一下外服商店、让电视临时看个视频，又不想折腾路由器，借电脑的代理就够了。

## 适合的场景

这个办法适合装不了客户端的设备：Switch、PS5 这类游戏机，各品牌的电视和电视盒子，还有公司配的、不让装 App 的手机。公司设备先确认单位的规定。朋友来家里临时用一下也很方便，手机上什么都不用装。

要 UDP 的场景用不了，比如游戏联机、语音通话。电脑一关就断，也不适合长期用。Wi-Fi 里填的代理只对这一个网络生效，设备带出门就不走了。

前两种情况看后面“更彻底的方案”一节。要带出门的手机，能装客户端的话直接装客户端。

## 共享的原理

手机、电视的 Wi-Fi 设置里能填的代理，都是 HTTP 代理。设备上遵守系统代理设置的 App，会把请求先发给你填的地址和端口，HTTPS 网站用 CONNECT 建一条隧道。HTTP 代理和 SOCKS5 的区别见 [HTTP 代理和 SOCKS5 有什么区别](/posts/http-vs-socks5/)。

电脑上的代理客户端默认只监听 `127.0.0.1`，只有本机自己连得上。打开“局域网连接”以后，客户端改成在所有网卡上监听，家里别的设备填电脑的局域网 IP 加端口就能连进来。

连进来以后，这些请求和电脑自己的流量一样，要过一遍分流规则：该走节点的走节点，国内网站由电脑直接连出去。设备把域名原样交给代理，DNS 在电脑这边解析，设备自己不用操心。

按进程分流的 `PROCESS-NAME` 规则对这些设备无效（电脑拿不到别的设备上的进程信息，见 [如何自定义规则](/posts/custom-rules/)）。

电脑这边的“系统代理”和 TUN 开不开都无所谓，局域网共享只用到客户端的那个代理端口。

## 电脑端设置

### Clash Verge Rev

那么这里我们打开 Clash Verge Rev 的“设置”（写这篇时最新版是 v2.5.10），在“Clash 设置”里找到“局域网连接”，把开关打开即可。英文界面叫 Allow LAN。

开关旁边有个网络图标，点开是“网络接口”窗口，能看到这台电脑每块网卡的 IP 地址，后面查 IP 可以直接用它。

端口在同一栏的“端口设置”里看，设备上要填的是“混合代理端口”，默认 7897。

注意，启动时如果这个端口被别的程序占了，Clash Verge Rev 会临时换一个端口跑，设置里的值不变，下次启动再试原来的。这时设备上填的 7897 就连不上了，以端口设置窗口里显示的当前运行端口为准。

`allow-lan` 和各个端口都由应用接管，在订阅或扩展配置的 YAML 里改不会生效，要在设置页改。接管字段的完整列表见 [mihomo 配置文件逐段详解](/posts/mihomo-config-anatomy/)。白名单 `lan-allowed-ips` 不归应用接管，可以写进订阅页的“全局扩展覆写配置”。

写法见后面“FlClash 与 mihomo 内核”一节的配置，只抄 `lan-allowed-ips` 那一段即可。`mixed-port`、`allow-lan` 由应用接管，写了也不生效；`bind-address` 保持默认，不用写。

### v2rayN

v2rayN（写这篇时最新版是 7.25.6）在“设置 > 参数设置”，第一个标签页“Core: 基础设置”里，勾上“允许来自局域网的连接”即可。

它下面还有一个“为局域网开启新的端口”，一般不勾即可（少一个端口，填起来省事）。不勾的时候，本地混合监听端口直接对局域网开放，设备上就填它，默认是 10808。

想加密码，而且设备那边能填用户名和密码（比如 iPhone、Switch），再勾上。勾上以后本地端口还是只给本机用，另开一个局域网专用端口，号码是本地端口加 2，默认就是 10810。这个新端口可以配“认证用户名”和“认证密码”，只对它生效，本机的程序不受影响。

到底开在哪个端口，看主界面底部状态栏“局域网”后面显示的那个号最准，没开的话那里显示的是 none。

v2rayN 的界面里没有限制来源 IP 的选项，要限来源一般靠系统防火墙，写法见后面的防火墙一节。

### FlClash 与 mihomo 内核

FlClash 里这个开关叫“局域网代理”，在“常规”设置里（不同版本位置可能不一样），默认混合端口是 7890。

在 Linux 主机、NAS 或 Docker 里直接跑 mihomo 内核的，在配置里这样写：

```yaml
mixed-port: 7890
allow-lan: true
bind-address: "*"
lan-allowed-ips:
  - 127.0.0.1/8      # 本机，必须保留
  - ::1/128
  - 192.168.1.0/24   # 换成自己家的网段
```

`allow-lan` 默认是 false，关着的时候内核只监听 `127.0.0.1`。打开以后按 `bind-address` 监听，默认的 `"*"` 就是所有网卡，保持默认即可（改成某个 IP 的话，本机的 127.0.0.1 就不监听了，电脑自己的系统代理也得跟着改）。

`lan-allowed-ips` 是来源白名单，默认值是 `0.0.0.0/0` 和 `::/0`，谁都能连。

写了白名单就会整个替换默认值，而且本机回环也要过这道检查，所以 `127.0.0.1/8` 和 `::1/128` 一定要留着，不然手机能用了，电脑自己反而被拒。

网段怎么写：电脑 IP 是 192.168.1.10、子网掩码是 255.255.255.0 的话，就写 `192.168.1.0/24`。

### sing-box

sing-box 没有 allow-lan 这个开关。mixed 入站的 `listen` 是必填项，只给本机用时写 `127.0.0.1`，要共享给局域网，改成 `0.0.0.0` 即可：

```json
{
  "inbounds": [
    {
      "type": "mixed",
      "tag": "mixed-in",
      "listen": "0.0.0.0",
      "listen_port": 7890
    }
  ]
}
```

mixed 入站同时认 HTTP、SOCKS4、SOCKS4a 和 SOCKS5。要加密码就在入站里写 `users`，留空就是不认证。

sing-box 的入站本身没有来源白名单，限来源一般交给系统防火墙。

也可以在路由规则里直接拒绝：用 `mode` 为 `and` 的 `logical` 规则，把 `inbound` 和取反的 `source_ip_cidr` 组合起来，`action` 写 `reject`（1.11 起的规则动作写法）。`invert` 要写在 `source_ip_cidr` 那条子规则上，写在外层会把别的入站也一起拒掉；网段里记得带上 `127.0.0.1/32`。

其他配置见 [Sing-box 使用指南](/posts/singbox-guide/)。

### 检查监听地址

改完先在电脑上看一眼，端口是不是真的监听在局域网上了。Windows 在 PowerShell 里运行下面这条，端口换成自己的：

```powershell
netstat -ano | findstr 7897
```

看 `LISTENING` 那一行。本地地址是 `0.0.0.0:7897` 或 `[::]:7897`，就说明在所有网卡上监听；只有 `127.0.0.1:7897` 的话，局域网连接还没生效。

macOS 和 Linux 用下面这两条，看到 `*:7890`、`0.0.0.0:7890` 或 `[::]:7890` 都行：

```bash
# macOS
lsof -nP -iTCP:7890 -sTCP:LISTEN
# Linux
ss -ltn | grep 7890
```

## 电脑的局域网 IP

设备上要填的是电脑在家里局域网里的地址，一般是 192.168 开头，也可能是 10 开头，或者 172.16 到 172.31 开头。

Windows 11 在“设置 > 网络和 Internet > WLAN”（有的版本显示为 Wi-Fi），点当前网络的“属性”，往下找“IPv4 地址”；插网线的话点“以太网”。

命令行也行，运行 `ipconfig`，看“无线局域网适配器 WLAN”或者“以太网适配器”下面的“IPv4 地址”。

macOS 在“系统设置 > 网络”，选中 Wi-Fi，点“详细信息”，再点“TCP/IP”就能看到。终端里也可以运行 `ipconfig getifaddr en0`（笔记本上 en0 一般是 Wi-Fi，台式 Mac 的 en0 可能是有线网卡）。

Linux 运行 `ip -4 addr`，看连着路由器的那块网卡。

注意别抄错网卡。开着 TUN 的话会多出一块虚拟网卡，mihomo 默认给它的地址是 198.18.0.1；装了虚拟机、WSL 或 Docker 的，还会有几块虚拟网卡（地址也是私有网段，很容易看混）。认准有“默认网关”、而且网关是路由器地址的那一块。

电脑的 IP 是路由器用 DHCP 分的，重启路由器或者过一段时间可能就变了，设备上填的旧地址也就失效了。

建议到路由器后台给电脑做 DHCP 静态分配，固定一个地址（各家路由器叫法不一样，有的叫地址保留，有的叫 IP 与 MAC 绑定）。

## 防火墙放行

局域网连接只管客户端监听哪些地址，入站连接还要过系统防火墙这一关。开了局域网连接、设备还是连不上的话，先查这一步。

### Windows

先看网络类型。Windows 11 第一次连一个网络时，默认把它设成公用网络。公用网络下，电脑对网络里的其他设备是隐藏的，没放行的入站连接都会被挡。

家里的网络可以改成专用：在“设置 > 网络和 Internet > WLAN”点当前网络的“属性”，“网络配置文件类型”选“专用网络”。插网线的在“设置 > 网络和 Internet > 以太网”里，同样改“网络配置文件类型”。

网络类型也能用命令改。先运行 `Get-NetConnectionProfile` 看接口名，再运行 `Set-NetConnectionProfile -InterfaceAlias "WLAN" -NetworkCategory Private` 即可，`WLAN` 换成你看到的名字。

代价是电脑在这个网络里能被别的设备发现，也能用来共享文件和打印机，所以只在自己信得过的家庭网络里这么改。

然后是给程序放行。客户端第一次打开局域网连接时，Windows 一般会弹出“Windows 安全中心警报”，问要不要允许这个程序在网络上通信。这里只勾“专用网络”，点“允许访问”即可（公用网络别勾）。

弹窗里写的一般是内核程序的名字：Clash Verge Rev 的内核叫 verge-mihomo（切到 Alpha 内核的是 verge-mihomo-alpha），v2rayN 用的是 xray、sing-box 这些内核，认准它们放行即可。

当时没弹窗的话，可以手动加：打开“Windows 安全中心 > 防火墙和网络保护 > 允许应用通过防火墙”，点“更改设置”，在列表里找到内核程序，勾上“专用”那一列。列表里没有的，点“允许其他应用”，选它的路径。

要是当时手快点了“取消”，Windows 会给这个程序建阻止规则（一般是 TCP、UDP 各一条），之后也不会再弹。当前账户不是管理员的话，弹窗里点什么都会建成阻止规则。

阻止规则的优先级高于允许规则，这时再加放行规则也没用。

我们按 Win + R 运行 `wf.msc`，打开高级安全防火墙，在“入站规则”里找到这个内核名字的阻止规则（图标是红色的禁止符号），删掉以后再重新放行即可。

不想按程序放行，也可以直接按端口放。以管理员身份打开 PowerShell：

```powershell
# 只在专用网络下、只对本网段放行 7897 端口的 TCP 入站，端口换成自己的
New-NetFirewallRule -DisplayName "Proxy LAN 7897" -Direction Inbound -Protocol TCP -LocalPort 7897 -Action Allow -Profile Private -RemoteAddress LocalSubnet
```

`-RemoteAddress LocalSubnet` 只放同一网段的设备进来。v2rayN、sing-box 这种自己没有来源白名单的，可以靠它限来源。

注意，想靠它限来源的话，就别再按程序放行了。弹窗建的放行规则不限来源，两条同时在，等于没限。已经点过“允许访问”的，到 `wf.msc` 的入站规则里把这个程序的放行规则删掉，或者在它的“作用域”里把远程地址改成本地子网。

### macOS

macOS 的防火墙在“系统设置 > 网络 > 防火墙”。防火墙没开的话这一步可以跳过。

开着的话，点“选项”，把客户端（或者它的内核）加进列表，设成允许传入连接。上面的“阻止所有传入连接”要关掉，不然列表里加了也会被挡哦。

### Linux

Linux 用 ufw 的话，只对家里的网段放行端口即可：

```bash
sudo ufw allow from 192.168.1.0/24 to any port 7890 proto tcp
```

firewalld 之类的其他防火墙按同样的思路放行 TCP 端口，命令各不一样。

## 设备端设置

所有设备要填的都是这两样：代理地址填电脑的局域网 IP，比如 `192.168.1.10`；端口填电脑客户端的混合端口，比如 7897。v2rayN 勾了“为局域网开启新的端口”的，填那个新端口。各设备的入口差别在这里：

| 设备 | 代理设置的入口 | 能不能填用户名密码 |
|------|------|------|
| iPhone、iPad | 无线局域网 > 当前网络详情 > 配置代理 | 能（鉴定） |
| Android 手机 | Wi-Fi 网络详情 > 修改 > 高级选项 > 代理 | 原生系统不能 |
| Android TV | Wi-Fi 网络的代理设置 | 原生系统不能 |
| Switch、Switch 2 | 互联网设置 > 已登录的网络 > 更改设置 | 能（自动认证） |
| PS5 | 设置互联网连接 > 高级设置 > 代理服务器 | 官方帮助没提 |
| Xbox Series X/S | 官方帮助里没有代理这一项 | 不适用 |

家里共享一般不加密码即可（Android 系的设备填不了，用来源白名单限制就够了）。

### iPhone 和 iPad

这里我们打开“设置 > 无线局域网”，点已连接网络右边的“i”图标，拉到最下面的“HTTP 代理”，点“配置代理”，选“手动”。

“服务器”填电脑 IP，“端口”填混合端口。电脑这边没开认证的话，“鉴定”保持关闭，然后点右上角的“存储”即可（不同 iOS 版本的叫法可能略有出入）。

这个设置只对这一个 Wi-Fi 生效，出门用流量或者换了网络就不走了。

### Android 手机

以原生 Android 为例，打开“设置 > 网络和互联网 > 互联网”，点当前的 Wi-Fi，点修改图标，展开“高级选项”，把“代理”改成“手动”。

“代理主机名”填电脑 IP，“代理端口”填混合端口，保存即可。下面的“对以下网址不使用代理”可以留空。

国产系统的入口各不一样，在 Wi-Fi 详情里找“代理”两个字就对了。鸿蒙手机的入口在连接 Wi-Fi 时的密码页上，见 [鸿蒙 HarmonyOS NEXT 能科学上网吗](/posts/harmonyos-proxy-clients/)。

原生 Android 的代理设置里只有主机名、端口和排除列表，没有填用户名密码的地方。系统在这里还会提示一句“浏览器会使用 HTTP 代理，但其他应用可能不会使用”，说得很实在。

Android 的开发文档写的是，系统代理已经集成在 `java.net`（URLConnection）和 Apache HTTP 这套网络栈里，会被自动使用；其他网络栈要自己去读这个设置，有的 App 就不读。

所以手机能装客户端的话，还是直接装客户端更好吧（VPN 模式能接管所有 App，UDP 也能走），客户端怎么选见 [2026 各平台代理客户端推荐清单](/posts/client-recommendations-2026/)。

### Android TV 与电视盒子

原生 Android TV 的 Wi-Fi 设置里有“代理设置”，选“手动”，填“代理主机名”和“代理端口”即可。添加新网络时，系统也会问一句要不要配置代理和 IP 设置。

这里同样有“浏览器会使用 HTTP 代理，但其他应用不一定使用”的提示，电视上的视频 App 走不走代理，只能打开试试。

Google TV 和厂商定制过的电视系统，入口可能不一样。各品牌自家系统的电视有没有代理这一项，去网络设置里找一找，找不到就用不了这个办法。

电视盒子能装 APK 的话，直接装一个 Android 客户端更彻底。

### Nintendo Switch

在主页菜单打开“设置 > 互联网 > 互联网设置”，在“已登录的网络”里选中家里的 Wi-Fi，点“更改设置”。

然后找到代理服务器设置，改成启用，填服务器和端口即可（中文界面的叫法可能略有不同）。

需要认证的话，下面还有自动认证的选项。Switch 2 也是同样的步骤。

Switch 上走代理的一般只有 eShop、下载这类 HTTP 流量，联机对战用的 UDP 不走，NAT 类型也不会变。打游戏的需求见 [代理能打游戏吗](/posts/gaming-and-proxy/)。

### PS5

PS5 在“设置 > 网络 > 设置 > 设置互联网连接”（英文界面是 Settings > Network > Settings > Set Up Internet Connection），选家里的网络，进“高级设置”，把“代理服务器”改成使用，填地址和端口即可。

PlayStation 的官方帮助只列了高级设置里能改代理，没写更多细节。和 Switch 一样，联机的 UDP 不会走这个代理。

### Xbox

Xbox 的“网络设置 > 高级设置”，微软帮助文档里只讲了 IP、DNS 这些，没提代理。想让 Xbox 走代理只能用网关方案，见后面“更彻底的方案”。

### 连接验证

设备填好以后，先打开一个国外网站试试。

然后我们回到电脑上，打开客户端的“连接”页（Clash Verge Rev 里有“源地址”一列），能看到来自设备 IP 的连接，就说明设备已经连上了电脑。

设备上打不开、连接页里也什么都没有，说明请求根本没到电脑，回头查 IP、端口和防火墙。可以先拿局域网里另一台电脑测一下：

```bash
curl -x http://192.168.1.10:7897 -I https://www.google.com
```

Windows PowerShell 里要写 `curl.exe`。能看到 Google 返回的响应头，说明电脑这边没问题，问题在设备上。

连接页里有记录、设备上却打不开，问题出在电脑往外的那一段，按 [节点连不上？系统排查流程](/posts/connectivity-checklist/) 去查节点和规则。

## 限制和代价

Wi-Fi 里的 HTTP 代理只转 TCP，游戏联机、语音通话这类 UDP 一律不走。Chrome 这类浏览器走 HTTP 代理时也不用 QUIC，直接走 TCP，见 [浏览器怎么走代理](/posts/browser-proxy/)。

只有遵守系统代理的 App 会走。前面 Android 的提示已经说得很明白了，iOS、电视、游戏机上也一样。

电脑关机、睡眠、退出客户端以后，填了代理的设备连着这个 Wi-Fi，走代理的那部分就上不了网。电脑要长期当代理用的话，到电源设置里把自动睡眠关掉或者调长（各版本系统的位置不太一样）。

电脑的 IP 或者客户端端口一变，设备上都要重填，前面的 DHCP 静态分配和端口检查就是为了少遇到这种事。

家里每台设备走代理的流量都从电脑出去，都算在你的订阅上，游戏机下游戏、电视看高清视频都会算进去。规则里国内的 CDN 要能直连，流量用得快的排查方法见 [代理流量用得太快](/posts/traffic-usage/)。

电脑也连着 Wi-Fi 的话，速度可能打折：同一份数据要在无线上来回走两趟（设备到电脑，电脑再到路由器），电脑插网线会好一些。

## 安全设置

只在家里共享时，用来源白名单限制网段就够了。mihomo 系的用前面的 `lan-allowed-ips`，v2rayN 和 sing-box 用防火墙规则里的 `LocalSubnet`。用它的话，弹窗建的程序放行规则要删掉，见前面的防火墙一节。

要加密码的话，mihomo 用 `authentication` 设用户名和密码。但加了以后，本机程序也要认证，除非用 `skip-auth-prefixes` 把 127.0.0.1 这些豁免掉。

填不了密码的手机、电视，要把它们的 IP 放进豁免列表，否则连不上。建议只豁免这几台设备的固定 IP，比如 `192.168.1.50/32`，别把整个网段放进去，不然局域网里就等于没加密码。完整写法见 [mihomo 配置文件逐段详解](/posts/mihomo-config-anatomy/)。

用 mihomo 的 `listeners` 单独开端口的，没写 `users` 的端口会沿用全局的白名单和认证；写了 `users`（包括写成 `users: []` 跳过认证），全局的 `lan-allowed-ips` 就不管这个端口了。这种端口要对局域网开放，一般靠防火墙限来源。

**在公共 Wi-Fi、公司和宿舍网络里不要开局域网连接，同一网络里的任何人都能借你的代理上网，流量也算在你头上。**

前面防火墙只给“专用网络”放行，带着电脑出门连新网络时，Windows 默认把它当公用网络，入站连接会被自动挡住，这也是只勾专用的原因。macOS 没有这种区分，出门前把客户端的局域网连接关掉最稳妥。

电脑有公网 IP 的情况（VPS、拨号直接拿到公网地址的机器），开了局域网连接就等于在公网上开了一个代理，白名单和认证两层都要加，见 [mihomo 配置文件逐段详解](/posts/mihomo-config-anatomy/)。

局域网连接只开代理端口，`external-controller` 不用跟着改成 `0.0.0.0`。控制接口暴露出去的风险更大，见 [代理客户端安全自查](/posts/client-safety-check/)，需要在别的设备上看面板的，见 [mihomo 的 Web 控制面板](/posts/clash-dashboard/)。

## 更彻底的方案

要 UDP、要所有 App 都走、不想每台设备单独填，就得让设备的网关指向一台能做透明代理的机器。

省心的做法是软路由或者旁路由，全家设备连上就走，部署见 [软路由与旁路由](/posts/soft-router-guide/)。

只有一台电脑的话，也可以开 Windows 的“移动热点”或 macOS 的“互联网共享”，让游戏机连到电脑上，电脑开 TUN。热点转发的流量能不能被 TUN 接管，取决于系统、客户端和 TUN 的实现，先拿一台设备试，具体做法见 [软路由与旁路由](/posts/soft-router-guide/) 的替代方案一节。

家里有常开的 Linux 主机或 NAS，可以跑 mihomo 或 sing-box 的 TUN，再打开 IP 转发，让个别设备把网关指过去，做法同样在 [软路由与旁路由](/posts/soft-router-guide/) 里。

游戏机想让对战流量走代理、改善 NAT 类型的，必须用网关方案，透明代理里的 UDP 转发要打开，见 [代理能打游戏吗](/posts/gaming-and-proxy/)。

## 常见问题

手机填了代理，显示已连接但所有网页都打不开？先确认电脑上的客户端开着、端口没变，再看防火墙有没有放行。用前面的 `curl` 在另一台电脑上试一下，能很快分清是电脑的问题还是手机的问题。

开了局域网连接以后，电脑自己反而上不了网了呢？先看 `lan-allowed-ips` 是不是漏了 `127.0.0.1/8` 和 `::1/128`，补上即可。再看 `bind-address` 有没有改成局域网 IP，改回 `"*"` 就行。

Wi-Fi 设置里能填 SOCKS5 吗？手机、电视的 Wi-Fi 设置里只能填 HTTP 代理。个别 App 自己支持 SOCKS5，比如 Telegram，可以直接在 App 里填电脑 IP 和端口，mixed 端口两种协议都认，填法见 [Telegram 代理设置](/posts/telegram-proxy-guide/)。

电脑开了 TUN，局域网里的设备会不会自动走代理？不会。家里的设备是直接通过路由器上网的，流量根本不经过电脑，TUN 管不到它们。设备上还是要填代理，或者用前面“更彻底的方案”里的热点、网关做法。

不同设备能不能走不同节点？可以。给设备固定 IP，然后在规则里按来源分流，比如 `SRC-IP-CIDR,192.168.1.50/32,DIRECT`，`DIRECT` 换成策略组名就能让它走指定节点，写法见 [如何自定义规则](/posts/custom-rules/)。

共享完了要不要关？建议关。设备上的代理用完改回关闭，电脑上的局域网连接也关掉，下次要用再打开，一两分钟的事。

> 参考自：[mihomo 通用配置](https://wiki.metacubex.one/config/general/)、[mihomo 代理端口](https://wiki.metacubex.one/config/inbound/port/)、[mihomo mixed 入站（listeners）](https://wiki.metacubex.one/config/inbound/listeners/mixed/)、[mihomo 源码 ipfilter.go](https://github.com/MetaCubeX/mihomo/blob/Meta/adapter/inbound/ipfilter.go)、[mihomo 源码 mixed.go](https://github.com/MetaCubeX/mihomo/blob/Meta/listener/mixed/mixed.go)、[Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev)、[v2rayN](https://github.com/2dust/v2rayN)、[FlClash](https://github.com/concord-net/FlClash)、[sing-box mixed 入站](https://sing-box.sagernet.org/configuration/inbound/mixed/)、[sing-box 监听字段](https://sing-box.sagernet.org/configuration/shared/listen/)、[Windows 中的基本网络设置和任务](https://support.microsoft.com/zh-cn/windows/experience/connectivity-networking/essential-network-settings-and-tasks-in-windows)、[允许应用通过 Windows 防火墙的风险](https://support.microsoft.com/zh-cn/windows/%E5%85%81%E8%AE%B8%E5%BA%94%E7%94%A8%E9%80%9A%E8%BF%87-windows-%E9%98%B2%E7%81%AB%E5%A2%99%E7%9A%84%E9%A3%8E%E9%99%A9-654559af-3f54-3dcf-349f-71ccd90bcc5c)、[Windows Firewall rules](https://learn.microsoft.com/en-us/windows/security/operating-system-security/network-security/windows-firewall/rules)、[New-NetFirewallRule](https://learn.microsoft.com/en-us/powershell/module/netsecurity/new-netfirewallrule)、[Set-NetConnectionProfile](https://learn.microsoft.com/en-us/powershell/module/netconnection/set-netconnectionprofile)、[在 Mac 上更改防火墙设置](https://support.apple.com/zh-cn/guide/mac-help/mh11783/mac)、[在 Mac 上更改 TCP/IP 设置](https://support.apple.com/zh-cn/guide/mac-help-cn/mh14129/mac)、[iOS 设置助理中的高级网络设置](https://support.apple.com/zh-cn/102108)、[Pixel 网络设置](https://support.google.com/pixelphone/answer/9655181)、[Android ProxyInfo](https://developer.android.com/reference/android/net/ProxyInfo)、[AOSP 设置的中文字符串](https://android.googlesource.com/platform/packages/apps/Settings/+/refs/heads/main/res/values-zh-rCN/strings.xml)、[AOSP TvSettings 的中文字符串](https://android.googlesource.com/platform/packages/apps/TvSettings/+/refs/heads/main/Settings/res/values-zh-rCN/strings.xml)、[任天堂：修改已登录网络的设置](https://nintendo.com/au/support/articles/how-to-change-view-the-settings-of-an-existing-internet-connection)、[PlayStation 主机联网设置](https://www.playstation.com/en-us/support/connectivity/internet-connect-playstation/)、[Xbox 高级网络设置](https://support.xbox.com/en-US/help/hardware-network/connect-network/advanced-network-settings)
