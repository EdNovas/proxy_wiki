---
title: "软路由与旁路由：用 OpenWrt 让全家设备科学上网"
date: 2026-09-24
updated: 2026-11-29
categories:
  - 进阶技巧
tags:
  - OpenWrt
  - 软路由
  - OpenClash
  - 路由
  - 配置
  - 教程
excerpt: "把代理放到 OpenWrt 软路由或旁路由上，电视、IoT 设备和家人的手机配一次就都能走，OpenClash、nikki、HomeProxy 可以都装，但同一时间只能运行一个。主路由下发的 IPv6 会让设备悄悄绕过旁路由，旁路由一挂全家也跟着断网。"
index_img: /images/posts/soft-router-guide.svg
---

## 前言

智能电视、游戏机、IoT 设备大多装不了代理客户端。想让它们也走代理，常见的做法是把代理放到路由这一层，配一次全家都能用。

不过网关一出问题，全家也会一起断网，这一点在动手之前就要想好。

人在海外、想让家里设备连回国内的，分流方向正好反过来，见[回国路由器推荐](/posts/back-to-china-router/)。

## 路由层代理的思路

[TUN 模式](/posts/tun-vs-system-proxy/) 能接管一台设备的全部流量，前提是这台设备能装客户端。可下面这些设备通常装不了。

智能电视和电视盒子的系统封闭，就算装上了，用遥控器维护订阅也很难受。游戏机只能在网络设置里改 IP、网关、DNS，部分机型能填 HTTP 代理。音箱、摄像头、扫地机器人这类 IoT 设备，连设置界面都没有。还有家人的设备（让长辈理解“订阅过期要更新”，并不现实）。

路由层方案的思路是让设备根本不用知道代理的存在。设备照常把数据包发给网关，网关上的代理程序按规则决定直连还是走节点。

和每台设备装客户端相比，路由层代理能覆盖所有以它为网关的设备，客户端只能管能装软件的那几台。订阅和规则也只用在路由器上维护一份，不用每台分别更新。缺点是出了家门就失效了，装在设备上的客户端则在哪都照常工作。

一个订阅给全家共用合不合服务条款，以所用服务的规定为准，见[看懂机场参数](/posts/airport-parameters/)。

路由层方案的代价也很明显。网关挂了，所有以它为网关的设备都会断网，包括只刷国内视频的家人。

排障链条也变长了，问题可能出在设备、DHCP、DNS 转发、防火墙规则、代理核心、节点中的任何一环。

性能有天花板，全家代理流量的加解密都压在一台小设备的 CPU 上。

安全面也跟着扩大。网关看得到全家的流量，后台、订阅链接、第三方插件都要保护好。

## 三种拓扑

### OpenWrt 直接做主路由（拓扑 A）

光猫后面接一台 OpenWrt，拨号、DHCP、DNS、防火墙和代理都由它负责：

```text
光猫 ──▶ OpenWrt（拨号 / DHCP / DNS / 防火墙 / 代理）──▶ 交换机、AP ──▶ 所有设备
```

这种接法路径最简单，回程对称，IPv6 也由它统一下发。

代价是它就等于整个家庭网络了：调插件、升级固件的时候全家断网，原来的无线路由器也要改成 AP 模式。如果要让光猫改桥接、由 OpenWrt 拨号，还需要宽带账号和密码，部分地区得联系运营商修改光猫设置。

### 旁路由，也叫旁路网关（拓扑 B）

主路由不动，在局域网里再挂一台 OpenWrt（常见的是单网口），给它一个同网段的静态 IP，再让设备把网关和 DNS 指向它：

```text
设备 ──网关/DNS──▶ 旁路由 192.168.1.2（代理核心）
                         │
                         ▼  直连流量、到节点的连接
                   主路由 192.168.1.1 ──▶ 光猫 ──▶ 互联网
```

“旁路”是说它不在物理链路的主干上，所以主路由的拨号、Wi-Fi、Mesh 都不用动。

代价是网络里出现了两个“网关”。DHCP、IPv6 RA、DNS 分别由谁负责都要想清楚，配错了就会有流量绕过旁路由。

### 只给个别设备指定网关（拓扑 C）

这是旁路由的最小化用法。主路由的 DHCP 照旧，只有电视、游戏机这几台手动把网关和 DNS 填成旁路由，或者由主路由的 DHCP 标签只给这几台下发。旁路由挂了，也只影响这几台。

| 维度 | A：OpenWrt 主路由 | B：旁路由（全屋） | C：个别设备指定网关 |
|------|-----------------|-----------------|------------------|
| 改造成本 | 高：替换主路由、重新拨号 | 中：加一台设备、改 DHCP | 低：只改几台设备 |
| 故障影响面 | 全家断网，国内也断 | 所有指向旁路由的设备 | 只有指定的设备 |
| 恢复方式 | 修好 OpenWrt 或换回旧路由 | 主路由改回下发，设备续租或重连 | 设备改回自动获取 |
| IPv6 复杂度 | 低 | 高：主路由的 RA 会让设备绕路 | 中 |
| 回程路径 | 对称 | 可能不对称，需要 SNAT | 同 B |
| 适合谁 | 愿意把整个网络交给 OpenWrt | 主路由不想动、全家都要代理 | 少数设备需要代理 |

建议先 C 后 B：先让一台电视或游戏机指向旁路由，稳定一段时间再扩大范围。

另外要知道，OpenClash 的文档本身更推荐主路由部署。选旁路由的话，回程和 IPv6 的问题得自己处理，下文会讲到。

## 硬件选择

x86 小主机，比如 Intel N100 一类低功耗、多网口的机器，性能余量大，普遍有 AES-NI，内存和存储也能扩展。缺点是功耗和体积都比硬路由大，整机做工也参差不齐。

ARM 开发板，比如 RK3328、RK3568、RK3588 这些芯片的板子（NanoPi R 系列就是），功耗低、体积小。但固件支持要看具体板型，用 TF 卡的还得考虑卡的寿命。

可刷机的硬路由自带 Wi-Fi，比如 MediaTek Filogic（MT7981、MT7986，ARM64），还有老款的 MT7621（MIPS）。问题是 CPU、内存、闪存都紧张。

按 Intel 官方规格，N100 是 4 核 4 线程，最高 3.4 GHz，TDP 6 W，支持 AES-NI。

硬路由要特别留意架构。HomeProxy 的包描述写明面向 ARM64 / AMD64；PassWall 的编译选项里，Xray、sing-box 默认只在 aarch64、arm、i386、x86_64 上启用。老的 MIPS 路由器就算能装上，也很难跑出理想的速度。

### 性能瓶颈

普通的 NAT 转发主要在内核里完成，甚至能交给硬件加速。被代理的连接则要转进用户态程序（mihomo、sing-box、Xray），匹配完规则再加密发往节点。

所以主要的开销在用户态转发和加解密上。没有硬件加密指令的设备，加解密的负担尤其突出。

选硬件时，加密指令、单核性能、内存与存储、网口这四样都要优先看。

加密指令：x86 看 AES-NI，ARMv8 看 Crypto 扩展。没有硬件 AES 时，ChaCha20-Poly1305 通常更快。

单核性能：一条连接的单个方向基本是串行处理的，所以单连接测速往往受单核性能约束。

内存与存储：核心常驻内存，GeoIP / GeoSite 和规则集越大，占用越高。硬路由的闪存可能装得下，却放不下后续的更新。

网口：宽带超过千兆时，千兆口本身就是上限。单网口旁路由的上传和下载共用一个口（以太网是全双工的，单向下载仍可接近线速，上下行同时跑满时才会互相挤占）。

另外，国内直连流量只要还被转进代理核心，就有用户态转发的开销。只有在防火墙层就放行的流量（比如 OpenClash 的“绕过中国大陆”）才走内核转发。

不过多数时候，速度先被节点和线路卡住了，见[速度慢的常见原因与优化思路](/posts/speed-optimization/)。

想确认设备有没有加密指令、加解密大概能跑多快，可以在 SSH 里执行：

```bash
# x86：有输出 aes 即支持 AES-NI
grep -m1 -o -w aes /proc/cpuinfo
# ARM：看 Features 行里是否有 aes、pmull、sha2
grep -m1 Features /proc/cpuinfo
# 粗测加解密吞吐（需安装 openssl-util）
openssl speed -evp aes-128-gcm
openssl speed -evp chacha20-poly1305
```

## 固件：OpenWrt、ImmortalWrt、iStoreOS

OpenWrt 官方是上游项目。截至 2026 年 11 月，稳定版是 25.12 系列，25.12.0 于 2026-03-05 发布，包管理器改用 apk。官方表示 24.10 在 2026 年 9 月后不再提供安全更新（现在已经过了这个时间）。

官方源里没有 OpenClash、nikki、PassWall、HomeProxy 这些 LuCI 插件，sing-box 核心倒是在官方 packages 源里。OpenClash、PassWall 可以从项目 Releases 安装，nikki 可以添加它自己的 feed。HomeProxy 没有独立的发布渠道，主要随 ImmortalWrt 软件源提供，在官方 OpenWrt 上需要自行编译，或者用它的 CI 构建产物。

ImmortalWrt 是 OpenWrt 的分支，面向中国大陆用户，移植了更多软件包，支持的设备也更多，提供 24.10、25.12 系列。它的 LuCI 源里自带 luci-app-openclash、luci-app-homeproxy、luci-app-passwall，只是版本可能落后于项目上游。

iStoreOS 是基于 OpenWrt 的入门级路由兼 NAS 系统，带 iStore 应用商店，插件通过 iStore 或手动安装。截至 2026 年 11 月，它的 GitHub 仓库默认分支已经是 istoreos-25.12，仓库简介里写的活跃分支却还是基于 OpenWrt 24.10 的 istoreos-24.10（两处还对不上呢）。实际能下载到的固件版本和后续的安全更新，以官方发布说明为准。

防火墙后端方面，OpenWrt 22.03 起默认使用基于 nftables 的 firewall4（fw4）。还停留在 iptables（fw3）的，多是很老或者第三方改版的固件。

OpenWrt 和 ImmortalWrt 的后台默认在 `192.168.1.1`，root 没有密码。

**首次登录请立即在 LuCI“系统 → 管理权”里设置密码**，SSH 里用 `passwd`。

“集成全部插件”的第三方整合固件，来源不透明，往往也不再更新。网关又看得到全家的流量，所以建议用官方或公开源码的分支，插件自己装。

25.12 换成 apk 之后，常用命令也跟着变了（出自 OpenWrt 官方的对照表，24.10 及更早用的是 opkg）。更新软件源从 `opkg update` 换成 `apk update`；安装、卸载从 `opkg install 包名`、`opkg remove 包名` 换成 `apk add 包名`、`apk del 包名`；安装本地未签名的包从 `opkg install ./xxx.ipk` 换成 `apk add --allow-untrusted ./xxx.apk`。

注意 `--allow-untrusted` 会跳过签名校验，只对确认过来源的包用。

## 代理插件的选择

| 插件 | 核心 | 配置方式 | 防火墙 | 适合谁 |
|------|------|---------|-------|-------|
| OpenClash | mihomo | Clash YAML 订阅 + LuCI 选项 + 覆写 | fw3 / fw4 | 习惯 Clash 订阅和规则的用户，中文资料最多 |
| nikki | mihomo | mihomo 配置文件 + Mixin 覆写 | 仅 fw4 | 系统较新、想用接近原生 mihomo 配置的用户 |
| HomeProxy | sing-box | LuCI 表单分页配置 | 仅 fw4 | ImmortalWrt 用户、ARM64 / x86-64 设备 |
| PassWall / PassWall2 | Xray、sing-box 等 | LuCI 表单，节点 + 分流 | fw3 / fw4 各有实现 | 节点以 Xray 生态为主的用户 |
| ShellCrash | mihomo、sing-box | SSH 交互式脚本 + 可选 Web 面板 | 脚本自行处理 | 梅林、Padavan 等非 OpenWrt 固件，或普通 Linux |

装插件之前，先得解决下载的问题。安装时路由器本身还没有代理，访问 GitHub（插件 Releases、feed 脚本、核心文件）可能很慢，甚至直接失败。

常用办法是在已经能访问的电脑上，把插件包和核心文件下载好，再通过 LuCI“系统 → 软件包 → 上传软件包”安装。也可以用 `scp -O 文件名 root@192.168.1.2:/tmp/` 传到路由器上，再用命令安装（OpenWrt 默认的 SSH 服务 dropbear 不带 SFTP，而 OpenSSH 9.0 起 scp 默认走 SFTP，所以要加 `-O`）。ImmortalWrt 用户可以直接从它的软件源装。

不管选哪个，同一时间只运行一个代理插件。

OpenClash 文档明确提到，它不能和 PassWall、AdGuard Home 这类同样修改 DNS 或防火墙的插件共存。

### OpenClash

OpenClash 是 OpenWrt 上资料最多的 Clash 系插件，Clash 家族的关系见[Clash 系列全解](/posts/clash-family/)。

运行模式分兼容模式（Redir-Host）和 Fake-IP 两类，各自还有 TUN 与混合变体，项目文档把 Fake-IP 模式作为日常首选。

它依赖 dnsmasq-full，因为精简版的 dnsmasq 缺少 ipset / nftset 支持。默认的 DNS 链路是“设备 → dnsmasq（53）→ 核心（7874）”。另外还有“绕过中国大陆”“旁路网关（旁路由）兼容”“仅允许内网”这些实用选项。

注意，OpenClash 文档认为旁路由组网存在固有的网络层面缺陷，强烈建议用主路由部署。它的 IPv6 方案也写明只适用于主路由拨号环境，旁路由不适用。所以选了旁路由，下文的回程 SNAT 和 IPv6 绕行问题就得自己处理。

替换 dnsmasq 时，局域网设备会暂时没有 DNS 和 DHCP，新包万一装不上就更麻烦了（路由器自己一般不受影响：dnsmasq 停止时，启动脚本会把路由器自己的 DNS 切回上游）。所以 opkg 系统建议先把包下载好再替换：

```bash
# OpenWrt 24.10 及更早：先下载，再删旧装新
cd /tmp
opkg update
opkg install dnsmasq-full --download-only
opkg remove dnsmasq
opkg install dnsmasq-full --cache /tmp
rm -f /tmp/dnsmasq-full*.ipk   # /tmp 是内存盘，装完清理
```

25.12 的 apk 系统可以直接在 LuCI“系统 → 软件包”里操作，或者执行官方对照表里的示例：

```bash
# OpenWrt 25.12（apk）
apk --update-cache add dnsmasq-full
# 若提示与 dnsmasq 冲突，再删旧装新
apk del dnsmasq && apk add dnsmasq-full
```

两种系统都请插着网线操作。

### nikki

nikki 的前身是 OpenWrt-mihomo（旧仓库地址现在会跳转到 nikkinikki-org/OpenWrt-nikki），同样用 mihomo 核心。

README 列出的前提是 OpenWrt ≥ 24.10、内核 ≥ 5.13、firewall4，支持 Redirect / TPROXY / TUN 与 IPv4 / IPv6。

它的行为主要由 mihomo 配置文件决定，各段是什么意思，见[mihomo 配置文件逐段详解](/posts/mihomo-config-anatomy/)。官方推荐的安装方式是这样的：

```bash
# 添加 feed（只需一次）
wget -O - https://github.com/nikkinikki-org/OpenWrt-nikki/raw/refs/heads/main/feed.sh | ash
# opkg 系统
opkg install nikki luci-app-nikki luci-i18n-nikki-zh-cn
# apk 系统
apk add nikki luci-app-nikki luci-i18n-nikki-zh-cn
```

注意第一条命令会以 root 执行远程脚本，并把 nikki 仓库的签名公钥加进系统信任（apk 系统写入 `/etc/apk/keys/nikki.pem`，opkg 系统执行 `opkg-key add`），之后这个源里的包都会被当作可信包安装。

稳妥一点的话，可以先把脚本下载下来，确认内容再运行。脚本末尾会自己执行 `opkg update` 或 `apk update`：

```bash
wget -O /tmp/feed.sh https://github.com/nikkinikki-org/OpenWrt-nikki/raw/refs/heads/main/feed.sh
cat /tmp/feed.sh    # 确认内容
ash /tmp/feed.sh
```

### HomeProxy

HomeProxy 由 ImmortalWrt 项目维护，基于 sing-box（见[Sing-box 使用指南](/posts/singbox-guide/)），依赖 `firewall4` 与 `kmod-nft-tproxy`。

代理方式可以选 Redirect TCP、Redirect TCP + TProxy UDP（默认）、Redirect TCP + Tun UDP、Tun TCP/UDP，路由模式默认是“绕过中国大陆”。

订阅能解析分享链接、Base64 列表和 SIP008，不能直接导入 Clash YAML。

### PassWall / PassWall2

PassWall 和 PassWall2 由 Openwrt-Passwall 组织维护。编译选项里同时有 iptables 与 nftables 两套透明代理实现，检测到 firewall4 时默认用 nftables。

用 Xray 核心的要注意：PassWall 仓库公告提到，自 2026 年 6 月 1 日起 Xray-core 不再接受 `allowInsecure`。自签证书的节点需要提供 `pinnedPeerCertSha256`，或者改用 sing-box 核心。

### ShellCrash

ShellCrash 是在 Shell 环境里部署和管理 mihomo / sing-box 的脚本，不依赖 LuCI，适合刷不了 OpenWrt 的设备。

它的安装方式是“下载远程脚本以 root 执行”，官方命令里还带了跳过证书校验的参数。所以建议先把脚本下载下来看一遍，命令以项目 README 为准。

## 透明代理的原理

“透明代理”是说设备什么代理都不用设置，数据包到了网关，就被防火墙规则或路由表转交给代理程序。主要有三种机制。

REDIRECT 在 NAT 阶段把目标地址改成本机端口（mihomo 的 `redir-port`），程序再通过连接跟踪查回原始目标。它最简单，但 Linux 内核文档指出它会改写数据包，UDP 场景下拿不到原始目标地址，所以只适合 TCP。

TPROXY 在 mangle 阶段打标记，配合策略路由把包当作发往本机的来处理，交给 `tproxy-port`。它不改目标地址，TCP 和 UDP 都能处理。除了策略路由，还需要 `kmod-nft-tproxy`（fw4）或 `iptables-mod-tproxy`（fw3）。

TUN 则是由路由表把流量导进虚拟网卡，需要 `kmod-tun`。代理程序从网卡读出 IP 包，原始目标地址直接从包头读取，再借助系统协议栈（system）或用户态协议栈（gVisor 等）还原成 TCP / UDP 连接，所以 TCP 和 UDP 都支持。mihomo 从 v1.19.32 起默认用自研的 mips 栈（这个 mips 是协议栈的名字，和前面说的 MIPS 架构路由器没关系）。

sing-box 从 1.10.0 起提供仅限 Linux 的 `auto_redirect`，文档说明它会自动往 OpenWrt 的 fw4 表里插入兼容规则；mihomo 的 TUN 也有 Linux 专用的 `auto-redirect`。

TPROXY 依赖的策略路由，内核文档里的示例如下。插件会自动完成这一步，列出来只是为了理解原理：

```bash
# 带 mark 1 的包查 100 号表，该表把所有地址都当作本机地址
ip rule add fwmark 1 lookup 100
ip route add local 0.0.0.0/0 dev lo table 100
```

mihomo 文档写明 `redir-port` 只处理 TCP（Linux、macOS），`tproxy-port` 处理 TCP 与 UDP（仅 Linux）。

OpenClash 的非 TUN 模式和 HomeProxy 的默认方式，都是“REDIRECT 管 TCP、TPROXY 管 UDP”。OpenClash 在 Redir-Host 模式下还有一个“UDP 流量转发”开关（默认开启），关掉后 UDP 就不再交给核心。

所以游戏语音、QUIC、NAT 类型这些依赖 UDP 的场景，一定要确认 UDP 走的是 TPROXY 或 TUN，详见[代理能打游戏吗](/posts/gaming-and-proxy/)。

### iptables 与 nftables

fw3 时代插件往 iptables 里插规则，fw4 时代往 nftables 里加规则（OpenClash 把链加在 `inet fw4` 表中，nikki 则用独立的 `inet nikki` 表）。

对用户的影响主要是依赖包不一样，装错依赖是“插件启动了但不生效”的常见原因。另外排查时要用 `nft list ruleset` 查看全部表，别再照着旧教程敲 `iptables -t nat -L` 了。

### DNS 劫持

DNS 也要交给代理核心，Fake-IP 才能生效。

以 OpenClash 为例，“本地 DNS 劫持”有两种方式。默认的“Dnsmasq 转发”先用防火墙把局域网所有 53 端口的请求重定向到 dnsmasq，再由 dnsmasq 转给核心（7874），同时把 dnsmasq 的缓存设为 0。“防火墙转发”则把 53 端口请求直接重定向到核心，绕过 dnsmasq。

这两种都能接住设备里写死的 IPv4 DNS（比如 `8.8.8.8`）。走 DoH / DoT 的设备就劫持不到了，处理办法见[各客户端 DNS 配置最佳实践](/posts/dns-best-practices/)。

### Fake-IP 与 Redir-Host

原理之前写过，这里不再重复，见[Fake-IP vs Redir-Host：一次讲清楚](/posts/fake-ip-vs-redir-host/)。

放到路由器上用 Fake-IP，全家设备拿到的都是 `198.18.x.x` 假地址，要维护好 `fake-ip-filter`（NTP、STUN、游戏平台、局域网域名）。插件停掉以后，设备缓存的假地址还会让部分网页短时间打不开。

Redir-Host 让设备拿到真实 IP，对 BT / PT 和 P2P 更友好，但要自己处理 DNS 污染。

多数家庭用 Fake-IP 即可。跑 PT 的 NAS 可以用访问控制排除掉，或者加一条 `SRC-IP-CIDR,192.168.1.x/32,DIRECT`。

## 旁路由配置步骤

这里以主路由 `192.168.1.1`、旁路由 `192.168.1.2` 为例，旁路由的系统是 OpenWrt / ImmortalWrt。

刚刷好的 OpenWrt 默认也是 `192.168.1.1`，会和主路由冲突。所以先单独用网线连电脑把 IP 改好，再接进局域网。

动手前先在电脑上看一下默认网关：Windows 用 `ipconfig`，Linux 用 `ip route`，macOS 用 `netstat -rn`。主路由不在 192.168.1.x 网段的（不少品牌路由器默认用别的网段），下文所有 `192.168.1.x` 都要换成自己的网段。

旁路由的地址要选在主路由 DHCP 地址池之外，或者在主路由上把它设成保留地址。不然可能和其他设备的 IP 冲突，出现时好时坏的断网。

### 旁路由的静态 IP、网关与 DNS

命令改自 OpenWrt 官方的“Bridged AP”文档，在旁路由的 SSH 里执行：

```bash
uci set network.lan.proto='static'
uci set network.lan.ipaddr='192.168.1.2'
uci set network.lan.netmask='255.255.255.0'
uci set network.lan.gateway='192.168.1.1'
uci set network.lan.dns='192.168.1.1'
uci commit network
```

多网口的设备，在 LuCI“网络 → 接口 → 设备”里编辑 `br-lan`，把连主路由的网口加进网桥端口。也可以直接把网线插在已经属于 `br-lan` 的口上（x86 设备哪个口是 LAN 以实际配置为准，插错了就进不了后台）。用不到的 WAN 接口可以删掉。

### DHCP 由谁来发

同一网段只能有一个 DHCP 服务器。

先确认主路由能不能自定义 DHCP 下发的“默认网关”。OpenWrt、梅林这些固件可以；不少光猫和品牌家用路由器只能改 DNS、不能改网关，而只改 DNS 并不会让流量经过旁路由。

主路由能改网关的，推荐让旁路由不发 DHCP，由主路由把网关和 DNS 下发成旁路由（恢复起来简单），然后执行下面的命令。

主路由改不了的，那就退回拓扑 C 吧，在设备上手动填写。或者在主路由后台关掉 DHCP，旁路由保持默认的 DHCP 开启，并跳过下面的命令。

走后一种的话，OpenWrt 检测到网段里已经有其他 DHCP 服务器时，默认不会提供服务，所以必须先关掉主路由的 DHCP。旁路由上的 dnsmasq 默认把自己作为网关和 DNS 下发，代价是旁路由一挂，新设备连地址都拿不到。

旁路由不发 DHCP 时，在旁路由上关闭 DHCP 和 IPv6 通告：

```bash
uci set dhcp.lan.ignore='1'
uci set dhcp.lan.dhcpv4='disabled'
uci set dhcp.lan.dhcpv6='disabled'
uci set dhcp.lan.ra='disabled'
uci commit dhcp
/etc/init.d/network restart   # SSH 会断开，用新 IP 重连
```

主路由也是 OpenWrt 的话，可以只给指定设备下发（DHCP 选项 3 是网关，6 是 DNS）：

```bash
# 在主路由上：定义标签 viaproxy
uci set dhcp.viaproxy='tag'
uci add_list dhcp.viaproxy.dhcp_option='3,192.168.1.2'
uci add_list dhcp.viaproxy.dhcp_option='6,192.168.1.2'
# 给电视做静态分配并打标签（MAC 换成你的设备）
uci add dhcp host
uci set dhcp.@host[-1].name='living-tv'
uci set dhcp.@host[-1].mac='AA:BB:CC:DD:EE:FF'
uci set dhcp.@host[-1].ip='192.168.1.50'
uci set dhcp.@host[-1].tag='viaproxy'
uci commit dhcp
/etc/init.d/dnsmasq restart
```

想让全屋都走旁路由，就把两条 `dhcp_option` 加到 `dhcp.lan` 上（`uci add_list dhcp.lan.dhcp_option='3,192.168.1.2'`，6 号选项同理），再提交并重启 dnsmasq。

### 装插件，确认 DNS 链路

这里以 OpenClash 为例走一遍最小流程（选项名称随版本会略有变化，以插件界面为准）。

先按上文把 dnsmasq 换成 dnsmasq-full。

然后从 OpenClash Releases 下载和系统匹配的安装包（24.10 及更早用 `.ipk`，25.12 用 `.apk`），在 LuCI“系统 → 软件包 → 上传软件包”里安装。命令行安装和完整的依赖列表以项目 README 为准，fw4 系统需要 `kmod-nft-tproxy`。ImmortalWrt 可以直接在软件包列表里搜 `luci-app-openclash`。

装好后我们进入“服务 → OpenClash”，在“插件设置 → 版本更新”里先选好和 CPU 匹配的编译版本，再下载 mihomo（Meta）核心。这个页面可以切换下载用的 CDN 地址，直连 GitHub 不通的话可以试试。

然后在“配置订阅”里填入订阅地址并更新。再到“插件设置 → 模式设置”里，运行模式选 Fake-IP，旁路由场景记得打开“旁路网关（旁路由）兼容”。

都设置好以后，启动插件。

插件启动后，我们在一台走旁路由的设备上执行 `nslookup www.google.com`。Fake-IP 模式下，Server 应该是 `192.168.1.2`，返回地址在 `198.18.0.0/15` 内。

如果 Server 是主路由或者运营商的 IPv6 DNS，说明 DNS 绕过了旁路由，看下文 IPv6 那一节。

之后再打开插件自带的控制面板看连接日志，确认电视这些设备的连接命中了预期的规则和节点。

### 回程路径

旁路由直接转发给主路由的流量，主路由回包时发现目标设备就在同一网段，会直接发给设备，不再经过旁路由。这样就形成了不对称路径，可能导致部分连接异常。

常见做法是让旁路由对转发流量做 SNAT。OpenClash 的“旁路网关（旁路由）兼容”会对它处理的流量做 MASQUERADE；通用的做法是开启旁路由 lan 区域的 IP 动态伪装：

```bash
# 默认配置中第一个 zone 是 lan，改过防火墙的先用 uci show firewall 确认
uci set firewall.@zone[0].masq='1'
uci commit firewall
/etc/init.d/firewall restart
```

代价是主路由上所有流量都显示来自 `192.168.1.2`，按设备统计、家长控制这些功能会失效。

### IPv6 的坑：设备悄悄绕过旁路由

主路由或光猫会通过 RA 给设备下发 IPv6 地址和默认路由，往往还通过 RDNSS 或 DHCPv6 下发 IPv6 DNS。

结果就是访问有 AAAA 记录的网站时，设备直接从主路由走 IPv6，完全不经过旁路由。设备还会用主路由或运营商的 IPv6 DNS，分流失效，还会造成[DNS 泄漏](/posts/dns-leak/)。IPv6 的基础知识见[IPv4 与 IPv6 基础](/posts/ipv4-vs-ipv6-basics/)。

处理办法有三种。

最省事的是关掉局域网 IPv6：主路由 LAN 不发 RA、不开 DHCPv6，代价就是没有 IPv6 了。

第二种是地址照发，DNS 只走 IPv4：主路由不通告 IPv6 DNS，代理核心不给代理域名返回真实 AAAA。这需要主路由支持该设置。

第三种是让旁路由完整接管 IPv6：开启插件的 IPv6 代理，并让旁路由发出优先级更高的 RA。配置复杂，不建议新手用。

第二种借鉴了 OpenClash 文档的思路：DNS 只走 IPv4 查询并经过分流，流量仍然可以走 IPv6。

但这份文档的完整方案面向的是主路由拨号环境，还要求开启 AAAA 解析。旁路由上只能用到“主路由不下发 IPv6 DNS”这一半，而且代理域名不能返回真实 AAAA，否则设备拿到 IPv6 地址后，会直接从主路由出去。

主路由是 OpenWrt 的话，这样设置：

```bash
# 继续下发 IPv6 地址，但不把自己通告为 IPv6 DNS
# （LuCI 中对应「本地 IPv6 DNS 服务器」）
uci set dhcp.lan.dns_service='0'
uci commit dhcp
/etc/init.d/odhcpd restart
# 若决定关闭局域网 IPv6，把上面 dns_service 那一行换成下面两行，
# 再同样 commit 并重启 odhcpd：
# uci set dhcp.lan.ra='disabled'
# uci set dhcp.lan.dhcpv6='disabled'
```

光猫直接下发 IPv6 的，要到光猫上找对应的设置，找不到就只能关掉 IPv6 了。

### DNS 回环与转发链

旁路由场景下的 DNS 链路是：设备 → 旁路由 dnsmasq → 代理核心 DNS → 直连域名交给上游，代理域名返回 Fake-IP，由节点在远端解析。

常见的回环是主路由的上游被设成了旁路由，而旁路由或代理核心的上游又是主路由。查询就在两者之间来回打转，直到超时。

所以主路由的上游永远指向运营商或公共 DNS，别指回旁路由；代理核心的上游写明确的公共 DNS 或 DoH 地址；旁路由的系统 DNS 指向主路由。

mihomo 的 `default-nameserver` 必须写 IP，`proxy-server-nameserver` 专门解析节点域名。把这两项写清楚，能避开核心启动时的自举问题。

排查时，在旁路由上分别向主路由、dnsmasq 和代理核心查询同一个域名，哪一段超时，断点就在哪一段：

```bash
nslookup www.google.com 192.168.1.1     # 主路由
nslookup www.google.com 127.0.0.1       # 旁路由上的 dnsmasq
# 查询非 53 端口要用 dig：opkg install bind-dig 或 apk add bind-dig
dig @127.0.0.1 -p 7874 www.google.com   # OpenClash 核心默认 DNS 端口
```

## 旁路由挂了全家断网的风险

代理核心崩溃、但防火墙规则还在的时候，被劫持的流量无处可去，国内网站也会跟着打不开。

缓解的办法里，投入最低的是分级接入：只让真正需要的设备走旁路由，手机和电脑用自己的客户端。

然后是保留主路由的 DHCP，这样恢复时只要在主路由上删掉下发旁路由的那几个选项。

缩短租期也有用。DHCP 的变更要等设备续租才生效，OpenWrt 默认租期是 12 小时；着急的话，让设备断开重连一下 Wi-Fi，也会重新获取。

再给家人留一份应急说明，写清“先重启旁路由，不行再在主路由后台删除网关下发”。

守护与自启也要做好：用插件自带的看门狗，x86 小主机在 BIOS 里打开来电自启。

投入最高的是网关冗余，算进阶玩法。主路由也是 OpenWrt 的话，可以两台都装 keepalived（VRRP），让主路由在旁路由失联时接管同一个虚拟网关 IP。光猫和多数品牌路由器跑不了 keepalived。

VRRP 默认只感知对端在不在线。要应对“核心崩溃但规则还在”的情况，还需要用 `track_script` 检测代理进程或 DNS 端口。

## 安全：别让网关变成后门

后台不要对外。OpenWrt 默认防火墙拒绝 WAN 入站，别把 LuCI 或 SSH 端口转发到公网。远程管理先用 WireGuard 之类的方式回到家里的网络。

旁路由的后台对整个局域网都可见，访客和 IoT 设备也能访问它。所以要设强密码，SSH 改用密钥登录。

控制面板也要加密钥。mihomo 的 `external-controller`（OpenClash 默认 9090 端口）要设置 `secret`。OpenClash 的“仅允许内网”默认是开启的，别随手关掉。

及时更新。24.10 已经过了安全更新截止期，新装建议直接用 25.12。插件和核心也要跟着更新，更新前先备份配置。

订阅链接就是凭据，插件配置和系统备份文件里都有它。**求助时不要发备份文件或没打码的截图**，泄漏了就到服务商后台重置。公共订阅转换的风险见[订阅转换与管理](/posts/subscription-management/)。

## 不想折腾路由器的替代方案

### 电脑开“局域网连接”当代理服务器

mihomo 的 `allow-lan` 允许局域网设备连接本机的代理端口。Clash Verge Rev 设置页里对应的是“局域网连接”开关，默认混合端口是 7897。

其他设备在 Wi-Fi 设置里手动填 HTTP 代理即可（电脑 IP 加端口），手机、电视、游戏机具体怎么填，见[局域网共享设置](/posts/lan-proxy-sharing/)。

这种方式只是一个代理服务器，当不了网关。只有遵循系统代理设置的应用会走它，游戏的 UDP 不会走。

开启后记得放行电脑的防火墙，并用 `lan-allowed-ips` 限制来源。这个白名单会覆盖默认的 `0.0.0.0/0`，而且本机发起的连接同样要过这道检查。所以必须把本机回环地址一起写上，不然电脑自己的系统代理也会被拒绝：

```yaml
allow-lan: true
lan-allowed-ips:
  - 127.0.0.1/8      # 本机，必须保留
  - ::1/128
  - 192.168.1.0/24   # 换成自己的局域网网段
```

在 Clash Verge Rev 里，`allow-lan` 以设置页的“局域网连接”开关为准。

`authentication` 可以给代理端口加用户名和密码。但 Android 的 Wi-Fi 代理设置和不少电视、游戏机都没有填账号的地方，加了反而连不上。而且加了之后本机程序也要认证，除非另外用 `skip-auth-prefixes` 豁免本机。

家庭局域网用 `lan-allowed-ips` 限制来源通常就够了，完整写法见[mihomo 配置文件逐段详解](/posts/mihomo-config-anatomy/)。

### 电脑开热点或网络共享，再开 TUN

Windows 的“移动热点”、macOS 的“互联网共享”可以让电视、游戏机连到电脑上。电脑上的客户端开启 TUN 后，这些设备的流量（包括 UDP）有机会经过它。

能不能被 TUN 接管，取决于系统、客户端和 TUN 实现。先拿一台设备试试吧，而且电脑得一直开着。

### Surge for Mac 网关模式

Surge 官方知识库介绍了两种用法。一种是设备手动把网关设成 Mac 的 IP、DNS 设成 `198.18.0.2`；另一种是开启 Surge 内置的 DHCP 服务器（需要关闭原有的 DHCP）。

官方建议有线连接加静态 IP，并提醒不要随意移动或关闭这台 Mac。Surge Mac 6.0 起可以发送更高优先级的 RA 来接管 IPv6。另外，Surge 是付费软件哦。

### 一台常开的 Linux 主机

NAS 或者旧电脑可以跑 ShellCrash（支持普通 Linux 和 Docker），也可以直接运行 mihomo / sing-box 的 TUN（开启 `auto-route`；Linux 上建议同时开启 mihomo 的 `auto-redirect` 或 sing-box 的 `auto_redirect`）。然后持久开启 IP 转发，再按拓扑 C 让个别设备指向它。

注意 `sysctl -w` 重启后就失效了，失效后指向这台主机的设备会整体断网，所以要写进配置文件：

```bash
echo 'net.ipv4.ip_forward=1' | sudo tee /etc/sysctl.d/99-forward.conf
sudo sysctl --system
```

装了 Docker 的主机要多留意。Docker 自己开启 IP 转发时，会把防火墙的转发策略设为丢弃，其他设备转发过来的流量会被静默丢掉。

可以按 Docker 文档，在 `/etc/docker/daemon.json` 里加入 `"ip-forward-no-drop": true`，然后重启 Docker；或者自行放行转发流量。

### 每台设备装客户端

手机和电脑往往更适合直接装客户端，出门也能用，见[2026 各平台客户端推荐](/posts/client-recommendations-2026/)。

## 排障清单

能上国内、上不了国外。常见原因是设备的网关或 DNS 没指向代理网关、插件没在运行，或者节点不可用。先在设备上用 `nslookup` 看 DNS 服务器和返回的地址，再看插件日志。

国内外都上不了。常见原因是核心崩溃但规则还在、旁路由的网关或 DNS 配错了，或者出现了 DNS 回环。先停掉插件看能不能恢复，再在旁路由上 `ping 223.5.5.5`。

能 ping 通（延迟还低得反常），网页却打不开。OpenClash 下 ping 从不经过节点；TUN / 混合模式下 ping Fake-IP，会得到核心伪造的约 0 ms 回复，不代表节点可用。所以别拿 ping 判断节点能不能用，要用 `curl -I` 测 HTTP，再看连接日志。

ping 不通，网页却正常。Fake-IP 非 TUN 模式下，OpenClash 的防火墙会直接拒绝发往 Fake-IP 段的 ping，属于正常现象，以 `curl -I` 或浏览器的结果为准。

部分设备不走代理。常见原因是设备拿到了主路由的 IPv6 或 DNS、设备设了静态 IP，或者是访问控制名单的问题。查一下设备的 IPv6 地址和 DNS，再查插件的黑白名单。

游戏 NAT 严格、语音不通。常见原因是 UDP 只被 REDIRECT 或者根本没被代理、节点不支持 UDP，或者 STUN 域名拿到了假地址。改用 TPROXY / TUN，再检查 `fake-ip-filter`。

时间不同步、证书报错。常见原因是 NTP 域名拿到了 Fake-IP，在 `fake-ip-filter` 里加上 NTP 域名，再在路由器上用 `date` 查一下时间。

投屏、打印机出问题，或者 Windows 提示无 Internet。常见原因是 `.local`、`.lan` 和连接检测域名拿到了假地址，把这些域名加进 `fake-ip-filter`。

Xray 核心的自签证书节点失效。原因是 2026-06-01 起 Xray 不再接受 `allowInsecure`，找节点提供方要 `pinnedPeerCertSha256`，或者换 sing-box 核心。

`fake-ip-filter` 的完整写法见[Fake-IP 模式下的 DNS 问题排查](/posts/fake-ip-dns-issues/)，节点本身的问题见[节点连不上？系统排查流程](/posts/connectivity-checklist/)。

路由器 SSH 里常用的几条只读检查命令：

```bash
tail -n 50 /tmp/openclash.log        # OpenClash 运行日志
nft list ruleset | grep -c tproxy    # fw4 下 TPROXY 规则条数
ip rule show                         # TPROXY / TUN 所需的策略路由
logread | tail -n 50                 # 系统日志，看 dnsmasq、odhcpd 报错
```

## 常见问题

软路由和旁路由是一回事吗？这两个词说的是两个维度。“软路由”指硬件形态，就是 x86 小主机或开发板装上 OpenWrt 这类系统；“旁路由”指网络位置，不做主路由，作为同网段的另一个网关。软路由可以做主路由，也可以做旁路由，刷了 OpenWrt 的硬路由同样能当旁路由。

旁路由一定要关 DHCP 吗？同一网段有两个 DHCP 服务器时，设备会随机拿到其中一个的地址和网关，现象就是时好时坏。所以要么关掉旁路由的 DHCP，由主路由把旁路由下发为网关（推荐，恢复简单）；要么关掉主路由的 DHCP，由旁路由来发。IPv6 的 RA 和 DHCPv6 也要一起考虑。

主路由是光猫，改不了下发的网关怎么办？有三个选择：在需要代理的设备上手动填写（拓扑 C）；关掉光猫的 DHCP，由旁路由来发；或者把光猫改成桥接，由 OpenWrt 做主路由（拓扑 A）。改光猫之前，先确认自己能恢复原来的配置，部分高级设置需要运营商的管理员账号。

几个代理插件能同时装着吗？装着可以，别同时运行就行。它们都会接管 dnsmasq 和防火墙规则，同时启用会互相覆盖。切换时先停止旧插件、禁用它的开机自启，再启动新插件。

旁路由会拖慢国内网速吗？多一跳局域网转发的延迟可以忽略。真正可能变慢的原因有三个：国内流量也被送进了代理核心；DNS 没用国内上游，解析到了远端的 CDN；单网口旁路由在上下行同时大流量时会争带宽（以太网是全双工的，单向下载仍可接近线速，但上传和下载同时跑满时，同一方向上会有两股流量挤在这一个口上）。前两个可以用“绕过中国大陆”这类选项和正确的 DNS 配置解决。

怎么判断路由器是不是速度瓶颈？在同一时刻对比两组数据：电脑用客户端直连同一节点的速度，和经过路由器的速度；同时在路由器上用 `top` 看 CPU 有没有跑满。测速和延迟数字本身是什么意思，见[延迟测试数字的含义](/posts/latency-test-explained/)。

## 外部参考

- [OpenWrt 25.12.0 发布说明](https://openwrt.org/releases/25.12/notes-25.12.0)：apk 迁移与 24.10 安全更新截止时间
- [OpenWrt opkg 与 apk 命令对照](https://openwrt.org/docs/guide-user/additional-software/opkg-to-apk-cheatsheet)
- [OpenWrt 防火墙配置](https://openwrt.org/docs/guide-user/firewall/firewall_configuration)：22.03 起默认 firewall4
- [OpenWrt Bridged AP 文档](https://openwrt.org/docs/guide-user/network/wifi/wifiextenders/bridgedap)：静态 IP 与关闭 DHCP / RA
- [OpenWrt DHCP 配置](https://openwrt.org/docs/guide-user/base-system/dhcp_configuration)：静态分配与 DHCP 标签 ／ [DHCP 选项参考](https://openwrt.org/docs/guide-user/base-system/dhcp)：`force` 选项与默认租期
- [ImmortalWrt](https://github.com/immortalwrt/immortalwrt) ／ [iStoreOS](https://github.com/istoreos/istoreos)
- [OpenClash](https://github.com/vernesong/OpenClash) ／ [OpenClash 使用手册](https://github.com/vernesong/OpenClash/blob/dev/.github/skills/openclash-user-guide/SKILL.md)：DNS 劫持、ICMP 处理、IPv6 与旁路由说明
- [nikki](https://github.com/nikkinikki-org/OpenWrt-nikki) ／ [HomeProxy](https://github.com/immortalwrt/homeproxy)
- [PassWall](https://github.com/Openwrt-Passwall/openwrt-passwall) ／ [PassWall2](https://github.com/Openwrt-Passwall/openwrt-passwall2) ／ [ShellCrash](https://github.com/juewuy/ShellCrash)
- [mihomo 文档](https://wiki.metacubex.one/) ／ [sing-box TUN 文档](https://sing-box.sagernet.org/configuration/inbound/tun/)
- [Linux 内核 TPROXY 文档](https://docs.kernel.org/networking/tproxy.html)
- [Surge 网关模式指南](https://kb.nssurge.com/surge-knowledge-base/guidelines/gateway)
- [Docker 包过滤与防火墙](https://docs.docker.com/engine/network/packet-filtering-firewalls/)：`ip-forward-no-drop`
- 站内相关：[Fake-IP vs Redir-Host](/posts/fake-ip-vs-redir-host/)、[各客户端 DNS 配置最佳实践](/posts/dns-best-practices/)、[TUN 模式 vs 系统代理](/posts/tun-vs-system-proxy/)、[代理能打游戏吗](/posts/gaming-and-proxy/)
