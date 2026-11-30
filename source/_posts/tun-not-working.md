---
title: TUN 模式不生效的常见原因
date: 2026-05-10
updated: 2026-11-29
categories:
  - 排障手册
tags:
  - TUN
  - 排障
  - 权限
  - 冲突
  - VPN
index_img: /images/posts/tun-not-working.webp
excerpt: TUN 开关亮着却没接管流量，最常见的原因是权限不够，Windows 上给 Clash Verge Rev 装好服务模式即可。一开就断网的，多半是和别的 VPN 抢路由、被安全软件拦截，或者 DNS、协议栈没配对。
---

## 前言

TUN 模式能接管系统的全部流量，连不读系统代理的程序也能管到。代价是它比系统代理娇气得多：要管理员权限，要建虚拟网卡、改路由表，还容易和别的软件抢路由。

所以“开关开了，流量却没走代理”“一开 TUN 就全面断网”这两种情况特别常见。想省事的话，可以直接跳到后面的“排查顺序”一节，从上往下一项项试。

## 权限不足

TUN 的工作方式是创建一个虚拟网卡，再修改系统的路由表。这两件事都需要操作系统的最高权限。

权限不够是 TUN 不生效最常见、也最容易被忽略的原因。典型的表现是：TUN 开关显示已开启，流量却还是没走代理；客户端日志里出现 `permission denied`、`operation not permitted` 这类报错；虚拟网卡根本没建出来（Windows 的设备管理器或者 `ipconfig` 里看不到 TUN 适配器）。

### Windows

Windows 上，代理客户端必须以管理员身份运行。右键客户端，选“以管理员身份运行”即可。嫌每次右键麻烦的话，可以在客户端的属性里勾选“以管理员身份运行此程序”，以后每次启动都会自动拿到权限。

[Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev) 还提供了服务模式（Service Mode）。装好之后客户端以系统服务的方式运行，不用每次手动提权，Windows 用户建议直接装上，一劳永逸。

新版的界面是中文的：设置 → 系统设置 → “虚拟网卡模式”就是 TUN 开关。没装服务时，开关旁边会出现一个警告图标，提示“TUN 模式需要安装服务模式或管理员模式”，按提示安装服务即可（旧版本的入口是设置 → Service Mode → Install）。

如果 Clash Verge Rev 弹出“由于服务不可用，TUN 模式已自动关闭”，说明服务没装好或者没在运行，它启动时会自己把 TUN 关掉。重新安装或修复一下服务，再开 TUN。

### macOS

第一次开 TUN 时，系统会弹出一个要密码的授权框，必须输入管理员密码才能创建虚拟网卡。

如果点了取消，或者授权没成功，TUN 开关可能显示已开启，实际却没有生效（这种“假开启”最容易让人误会）。

### Linux

Linux 需要 root 权限或者 `CAP_NET_ADMIN` 能力。用 `sudo` 启动客户端即可，也可以用 `setcap` 给二进制文件设置这个能力，路径换成自己客户端的：

```bash
sudo setcap cap_net_admin=ep /path/to/proxy-client
```

不管哪个平台，改完权限之后都重启一下客户端，再重新打开 TUN。还不确定的话，翻一下客户端日志，搜一搜有没有权限相关的报错。

## 和其他 VPN、代理软件冲突

同一时间，系统里只能有一个 TUN/VPN 适配器正常控制路由表。几个程序同时去改默认路由，结果谁也说不准：可能一个把另一个顶掉，也可能两个都不正常。

容易冲突的有公司发的企业 VPN，比如 Cisco AnyConnect、GlobalProtect、FortiClient。WireGuard 自己也会建 TUN 设备、改路由表；Tailscale 是基于 WireGuard 的组网工具，运行时会接管一部分路由；OpenVPN 会建 TAP/TUN 虚拟网卡。还有一种是同时开着另一个代理客户端，比如 Clash Verge 和 v2rayN 同时开了 TUN。

冲突时的表现五花八门。可能 TUN 开不起来，日志报设备创建失败或者路由设置错误；可能 TUN 开起来了，但连接全断了，代理和直连一起断；也可能原来的 VPN 突然不工作了，或者网络时好时坏，很不稳定。

解决办法是开 TUN 之前，先把其他 VPN 和代理软件全部关掉。然后去系统托盘和任务管理器里看一眼，有没有残留的 VPN 进程还在跑（关掉窗口不等于退出了哦）。

如果工作上必须同时用公司 VPN，那就把代理客户端切回系统代理模式。系统代理不建虚拟网卡，不会和 VPN 冲突。

某些场景下也能让代理客户端和 VPN 共存，但要手动调整路由优先级，操作复杂又容易出错，不推荐普通用户尝试。

## 虚拟化和 WSL 环境冲突

Windows 上的 Hyper-V、WSL2 和 Docker Desktop 都靠虚拟网卡联网。这些虚拟网络和 TUN 设备之间可能出现路由冲突，结果就是一开 TUN，虚拟机或者 WSL 就断网了。

WSL2 用的是一个叫 `vEthernet (WSL)` 的虚拟网卡，通过 NAT 让 WSL 实例访问宿主机的网络。TUN 改了系统默认路由之后，WSL 流量的路径也跟着变了：本来应该从宿主机直接出去的流量，被 TUN 设备拦了下来，而 TUN 设备不一定能正确处理来自 WSL 虚拟网段的流量。

Docker Desktop（Windows 版）用 WSL2 后端时也是同样的问题。Hyper-V 虚拟机的虚拟交换机，也可能因为路由变了而受影响。

表现一般是：开了 TUN 之后，WSL2 里没网了（`apt update` 失败、`curl` 超时）；Docker 容器拉不了镜像、访问不了外网；Hyper-V 虚拟机断网。一关 TUN，这些又都恢复正常。

解决办法有四个，按自己的情况选。

第一个是把 WSL 的虚拟网段排除掉。WSL2 一般用的是 `172.16.0.0/12` 范围内的地址，确保分流规则里这些网段走 DIRECT。

第二个是调整 TUN 的路由配置，在 mihomo 配置里用 `exclude-interface` 把 WSL 的虚拟网卡排除在外。

第三个是在 WSL 里单独配代理。在 WSL 的 shell 里设置 `http_proxy` 和 `https_proxy` 环境变量，指向宿主机的代理端口（一般是 `http://宿主机IP:7890`）。宿主机 IP 怎么取，文末常见问题里有写。

第四个最省事：如果你经常要在 WSL 里干活，直接换成系统代理模式就好，系统代理不会影响虚拟网络。

## TUN 协议栈选得不合适

TUN 设备收到的是原始的 IP 数据包，需要一个协议栈来处理这些包。mihomo（Clash Verge Rev 用的内核）现在有四种协议栈可选，选得不合适，TUN 也可能工作不正常。

gVisor 是 Google 开发的用户态网络栈，在用户空间完整实现了 TCP/UDP 的处理。它稳定性高、跨平台表现一致，还和系统内核的网络栈隔离开；缺点是 CPU 占用比 system 栈稍高。在 mips 出来之前，它一直是默认值，也是日常使用的首选。

system 直接用操作系统内核的 TCP/UDP 协议栈。性能最好，CPU 开销最低，适合高带宽、对性能敏感的场景；缺点是在某些系统或网络环境下可能有兼容性问题。另外开着防火墙时，system 和 mixed 栈要先放行内核才能用，见下一节。

mixed 是混合模式：TCP 走 system 栈，UDP 走 gVisor 栈。网页、下载这些 TCP 大头流量能用上内核栈的性能，DNS、游戏这些 UDP 流量又有 gVisor 的稳定性。system 栈 UDP 出问题、TCP 表现又不错的时候，就适合换它。

mips 是 mihomo 自己写的 IP 协议栈，从 v1.19.31 开始支持，v1.19.32 起成了默认值。[mihomo 文档](https://wiki.metacubex.one/config/inbound/tun/)现在写的是“如无使用问题，建议使用 mips 栈”。Clash Verge Rev 新版也加上了这个选项，并把默认值改成了 mips（要配 mihomo v1.19.31 及以上的内核）。它推出的时间还不长，遇到问题时换成别的栈对比一下吧。

协议栈不对付时，常见的表现是：用 gVisor 栈时某些应用连不上；用 system 栈时不定期断连，或者系统网络出现异常；游戏、DNS 这类 UDP 流量工作不正常。

TUN 不生效或者行为奇怪时，换协议栈是最简单的排查手段之一。Clash Verge Rev 里，点设置 → 系统设置 → “虚拟网卡模式”旁边的设置图标，就能看到“TUN 模式堆栈”，在几个选项之间切换即可（旧版本的入口是设置 → TUN → Stack）。

直接改配置文件的话，改 `tun.stack` 字段（注释里只写了三个值，新版内核还可以填 mips）：

```yaml
tun:
  enable: true
  stack: mixed    # 可选 gvisor / system / mixed
```

切换后重启客户端，看 TUN 是否恢复正常。一般先用客户端默认的栈（新版是 mips，老版本是 gVisor），不行再按 gVisor、mixed、system 的顺序往下试，已经试过的跳过即可。

## 防火墙和杀毒软件拦截

建虚拟网卡、改路由表、拦截所有网络流量，这几件事在安全软件看来都挺可疑的，所以 TUN 有可能被直接拦下来。这在 Windows 上尤其常见。

会出手的一般是这些：360、火绒这些国内安全软件，可能直接拦截虚拟设备驱动的安装或加载；Windows 防火墙的规则可能挡住代理客户端在 TUN 虚拟网卡上的通信；公司电脑上的终端安全软件可能强制禁止创建 VPN/TUN 设备；Windows Defender SmartScreen 在第一次运行客户端时，可能弹出警告并阻止运行。

被拦的时候，一般是 TUN 开关开了，虚拟网卡却没出现；或者虚拟网卡建好了，但所有流量都过不去，表现为全面断网。客户端日志里也可能出现驱动加载失败、网络接口创建失败之类的报错。

先把代理客户端加进杀毒软件的排除列表。Windows Defender 的路径是：设置 → 隐私和安全性 → Windows 安全中心 → 病毒和威胁防护 → 管理设置，然后在“排除项”下面点“添加或删除排除项”，把代理客户端的安装目录加进去（类型选文件夹）。火绒、360 就在各自的白名单或信任列表里添加客户端。

然后检查 Windows 防火墙规则：控制面板 → Windows Defender 防火墙 → 允许应用通过防火墙，确认代理客户端在列表里，并且已经勾选。用 system 或 mixed 栈的话，这一步尤其要注意，mihomo 文档写明了开着防火墙时这两个栈用不了，要在这里把内核勾上（Clash Verge Rev 新版在 Windows 服务模式下会自动添加这条放行规则）。

还拿不准的话，可以暂时关掉防火墙和杀毒软件测一下。关掉之后 TUN 正常了，就说明是安全软件的问题，加好排除规则以后再把它们打开。

**测完一定记得把防火墙和杀毒软件重新打开，别让电脑一直裸奔。**

公司电脑的话，如果安全策略本身就禁止 TUN，可能绕不过去，只能用系统代理模式。

## DNS 配置问题

TUN 模式下，代理客户端一般会接管系统的 DNS 解析。DNS 配置不对的话，TUN 可能已经成功捕获了所有流量，网站却还是打不开，因为域名根本解析不出来。

TUN 通过 `dns-hijack` 参数劫持系统发出的 DNS 请求（通常是发往 UDP 53 端口的查询），交给代理客户端统一解析。这样既能防止 DNS 泄漏，又能让 Fake-IP 这类 DNS 策略生效。TUN 和 DNS 的更多配置细节可以看 [mihomo 文档](https://wiki.metacubex.one/)。

如果 DNS 模块没启用或者配置有误，劫持下来的 DNS 请求拿不到正确的响应，所有域名访问都会失败。

这类问题有个很好认的特征：开了 TUN 之后，直接 ping IP 地址是通的，比如 `ping 1.1.1.1` 正常，网站却打不开。浏览器会显示“DNS_PROBE_FINISHED_NXDOMAIN”或者类似的 DNS 错误。也可能部分网站能打开、大部分不行（命中了 DNS 缓存的域名还能用，没缓存的就不行）。

所以能 ping 通 IP 却打不开网页的时候，先别急着怀疑节点，先查 DNS 吧。

第一项是确认 DNS 模块开着，mihomo 配置里要有 `dns.enable: true`：

```yaml
dns:
  enable: true
  enhanced-mode: fake-ip    # 推荐使用 fake-ip 模式
  fake-ip-range: 198.18.0.1/16
  nameserver:
    - https://dns.alidns.com/dns-query
    - https://doh.pub/dns-query
```

然后确认 dns-hijack 配置正确，TUN 配置里必须有 DNS 劫持的设置：

```yaml
tun:
  enable: true
  dns-hijack:
    - any:53    # 劫持所有发往 53 端口的 DNS 请求
```

注意 mihomo 文档里提了一句：macOS 和 Windows 上，发往局域网的 DNS 请求没法自动劫持。比如系统 DNS 填的是路由器的地址，这部分请求就不会被接管，可以把系统 DNS 换成一个公网地址再试（各客户端的处理方式可能不一样）。

再检查 nameserver 能不能用。上游 DNS 服务器连不上的话，所有 DNS 请求都会超时。国内环境推荐用国内的 DoH，比如阿里 DNS 的 `https://dns.alidns.com/dns-query`，或者腾讯 DNS 的 `https://doh.pub/dns-query`。

最后，改完 DNS 配置记得清一下系统的 DNS 缓存，让新配置马上生效：

```bash
# Windows
ipconfig /flushdns

# macOS
sudo dscacheutil -flushcache; sudo killall -HUP mDNSResponder

# Linux
sudo systemd-resolve --flush-caches
```

Linux 上如果提示找不到 systemd-resolve，换成 `sudo resolvectl flush-caches` 即可（这是 systemd 239 以后的写法，前提是系统用的是 systemd-resolved）。

## 局域网设备访问不了

TUN 会捕获系统的所有出站流量，发往局域网内部的也包括在内。分流规则里如果没把私有地址段设成直连，局域网里的打印机、NAS、本地开发服务器这些设备就都访问不了了。

常见的表现有：网络打印机打印不了；群晖这类 NAS 的管理界面打不开；局域网文件共享（SMB）失败；`localhost:3000`、`192.168.1.x:8080` 这样的本地开发服务器访问不了；HomeAssistant 这类智能家居设备失联。

解决办法是确保配置里有下面这些直连规则，把 RFC 1918 私有地址段和其他特殊地址段都覆盖到：

```yaml
tun:
  enable: true
  stack: mixed
  dns-hijack:
    - any:53
  auto-route: true
  auto-detect-interface: true

rules:
  # 局域网直连 - 必须包含
  - IP-CIDR,192.168.0.0/16,DIRECT
  - IP-CIDR,10.0.0.0/8,DIRECT
  - IP-CIDR,172.16.0.0/12,DIRECT
  - IP-CIDR,127.0.0.0/8,DIRECT
  # 其他特殊地址段
  - IP-CIDR,100.64.0.0/10,DIRECT    # CGNAT
  - IP-CIDR,169.254.0.0/16,DIRECT   # 链路本地
  - IP-CIDR,224.0.0.0/4,DIRECT      # 多播
  - IP-CIDR,255.255.255.255/32,DIRECT  # 广播
```

大多数机场的订阅配置已经带了这些规则。如果你用的是自己写的配置，或者精简过规则文件，就检查一下有没有漏掉吧。

## 出站绕回 TUN 与系统代理指错

系统代理和 TUN 同时开着，一般不会出问题。读系统代理的程序（主要是浏览器）直接连 `127.0.0.1` 上的混合端口，这是本机回环连接，不走 TUN 网卡；其他程序的流量由 TUN 接管。两条路进的是同一个内核，按同一套规则分流。

内核自己的出站（连节点、连直连目标）靠 `auto-detect-interface`，或者手动写的 `interface-name`，绑在物理网卡上，所以不会再被 TUN 抓回去。[sing-box 的路由文档](https://sing-box.sagernet.org/configuration/route/)讲它自己的 `auto_detect_interface` 时也是这么写的：开启后把出站连接绑到默认网卡，防止 TUN 下的路由回环。

容易出问题的一种情况是出站网卡选错了。比如从 Wi-Fi 换到网线以后，配置还绑着原来的 Wi-Fi，出站连接就可能绕回 TUN。[Clash Verge Rev 的 FAQ](https://www.clashverge.dev/faq/windows.html) 里写了这种情况：开 TUN 后网页打不开，日志里反复出现 `reject loopback address connection`。手动指定过出口网卡的，把配置顶层的 `interface-name` 改成现在用的网卡即可；Wi-Fi 和网线同时在线、自动选择选错的，可以关掉 `tun.auto-detect-interface`，再用 `interface-name` 指定网卡。

另一种是系统代理指向的不是这个客户端。比如另一个代理客户端也设了系统代理，或者它退出时没清掉，浏览器就会去连那个客户端的端口（已经没人监听的话直接报 `ERR_PROXY_CONNECTION_FAILED`）。那个客户端还开着的话，它连节点的流量又会被这边的 TUN 接走，可能变成代理套代理。另一个 VPN 同时接管路由的情况，见前面“和其他 VPN、代理软件冲突”一节。系统代理残留怎么清，见[系统代理残留的排查与清理](/posts/system-proxy-leftover/)。

Clash Verge Rev 的“虚拟网卡模式”和“系统代理”是两个各管各的开关，开 TUN 不会顺手关掉系统代理，提示里写的是 TUN “启用时无须打开系统代理”。两个都开着没关系，想让流量路径简单一点，只留 TUN 即可。排障时可以先只开 TUN，再只开系统代理，看问题跟着哪一边走（设置 → 系统设置最上面就是这两个开关）。

## 排查顺序

TUN 不生效的时候，按这个顺序一项项排查，一般很快就能定位问题。

先查权限。确认客户端是以管理员权限在跑，这是最常见的原因，排查成本也最低。Windows 右键客户端图标，选“以管理员身份运行”；macOS 重新开 TUN 时，留意系统的密码授权弹窗；Linux 用 `sudo` 启动，或者确认已经设置了 `CAP_NET_ADMIN`。

然后查软件冲突。Windows 打开任务管理器，macOS 打开活动监视器，确认没有别的 VPN 或代理软件在跑，重点看 WireGuard、Tailscale、公司 VPN 客户端和其他代理客户端。

接着看客户端日志。把日志级别调到 Debug，重新开关一次 TUN，看日志输出。`permission`、`denied` 一般是权限问题；`device`、`interface`、`create failed` 是虚拟网卡没建起来；`route`、`routing` 是路由设置失败；`dns`、`resolve` 是 DNS 配置的问题。（查完记得把日志级别调回去，Debug 日志本身也有开销。）

再换协议栈试试。在客户端设置里把 TUN 协议栈从默认的换成另一个（比如 gVisor 换成 system 或 mixed，反过来也一样），重启客户端测试。不同协议栈在不同系统环境下的兼容性不一样，换栈是成本很低的排查手段。

还不行就排除安全软件。临时关掉防火墙和杀毒软件，再测一次 TUN。关掉后正常了，就把客户端加进安全软件的排除列表，然后把安全软件重新打开。

然后检查 DNS 配置。看 `dns.enable` 是不是 `true`，`dns-hijack` 里有没有 `any:53`，上游 DNS 服务器能不能连上。DNS 配错的典型表现就是 ping IP 正常，网站打不开。

再验证局域网直连规则。检查分流规则里有没有 `192.168.0.0/16`、`10.0.0.0/8`、`172.16.0.0/12` 这些私有网段的 DIRECT 规则，少了它们，局域网设备就访问不了。

最后退回系统代理测一下。如果系统代理能正常用，问题就出在 TUN 本身，回头重点查上面那些 TUN 相关的配置。如果系统代理也不行，那就和 TUN 没关系了，是节点、订阅或者网络本身的问题，参考[节点连不上的排查流程](/posts/connectivity-checklist/)。

## 常见问题

TUN 和系统代理哪个更好？没有绝对的好坏，看使用场景。TUN 更全面，它捕获系统的所有流量，包括 UDP、DNS 和不读系统代理的程序。系统代理更轻量，不需要管理员权限，不会和 VPN 冲突，排障也简单。如果你只在浏览器里用代理、不打游戏、不需要 UDP，系统代理就够了；要游戏加速、防 DNS 泄漏，或者想让所有程序都走代理，才需要开 TUN。两者的原理之前写过，这里不再重复，见 [TUN 模式 vs 系统代理](/posts/tun-vs-system-proxy/)。

TUN 会让电脑变慢吗？会有一点影响，但正常情况下基本感觉不到。gVisor 协议栈在用户空间处理数据包，会占一些 CPU，下载大文件这类高带宽场景下，CPU 占用可能会上升一些。如果感觉明显变慢，可以试试换成 system 栈（性能最好，但兼容性稍差）；再看看是不是加载了太多分流规则（几万条规则会增加匹配开销）；还有确认日志级别不是 Debug（Debug 日志的 IO 开销不能忽略）。

手机上需要开 TUN 吗？不需要额外操作。iOS 和 Android 上的代理客户端，比如 Shadowrocket、Surge、sing-box，默认就是通过系统提供的 VPN 接口捕获所有流量，效果等同于桌面端的 TUN 模式。手机上开代理时出现的那个 VPN 图标，就说明所有流量已经被接管了。所以手机上其实没有“系统代理还是 TUN”这道选择题呢。

WSL2 在 TUN 下断网了怎么办？有四个思路。一是在分流规则里把 WSL 用的虚拟网段（一般在 `172.16.0.0/12` 范围内）设成 DIRECT。二是换成系统代理模式，系统代理不改路由表，不会影响 WSL 的网络。三是换 mixed 栈，有用户反馈 mixed 栈对 WSL 虚拟网络的兼容性比 gVisor 栈好。

四是在 WSL 里手动配代理，设置 `export http_proxy=http://宿主机IP:7890` 和 `export https_proxy=http://宿主机IP:7890`。默认的 NAT 模式下，宿主机 IP 按[微软 WSL 网络文档](https://learn.microsoft.com/en-us/windows/wsl/networking)的方法，用 `ip route show | grep -i default | awk '{ print $3}'` 取默认网关，代理客户端还要开 allow-lan。别用 `/etc/resolv.conf` 里的 nameserver：Windows 11 22H2 及以上默认开启了 DNS 隧道（`dnsTunneling`），那里写的是 `10.255.255.254`，并不是宿主机。如果改用 mirrored 模式（Windows 11 22H2 及以上），WSL 里直接用 `http://127.0.0.1:7890` 即可。详细步骤见 [命令行与开发工具走代理](/posts/terminal-proxy/) 的 WSL2 部分。

开了 TUN 之后完全断网怎么办？先别慌，关掉 TUN 网络就会恢复。如果客户端界面操作不了（比如客户端本身也依赖网络），直接在任务管理器里结束代理客户端的进程，系统网络会自动恢复。

完全断网一般说明 TUN 虚拟网卡建好了，路由表也改了，但代理客户端没能正确处理流量。常见原因有：节点本身就不可用（先用系统代理模式确认节点能用）；DNS 配置错误（见上面 DNS 配置问题那一节）；安全软件拦了 TUN 虚拟网卡上的流量；内核的出站网卡没选对，连接绕回了 TUN（见上面“出站绕回 TUN 与系统代理指错”那一节）。

每次开机都要重新开 TUN 吗？看客户端的设置。大多数客户端都支持“开机自启动”和“启动时自动开启 TUN”这两个选项。Clash Verge Rev 在设置 → 系统设置里打开“开机自启”即可，虚拟网卡模式的开关状态会被记住，不用单独设置。不过服务模式要装好，没装服务的话，它启动时可能会直接把 TUN 关掉；装好之后，开机就能全自动进 TUN，不需要任何手动操作。
