---
title: "回国路由器推荐：海外全家设备连回国内，GL.iNet MT3000 装 OpenClash"
date: 2026-12-19 12:00:00
updated: 2026-12-25 02:05:42
categories:
  - 进阶技巧
tags:
  - 回国
  - 路由器
  - OpenClash
  - OpenWrt
  - 软路由
excerpt: "回国路由器是一台装了 OpenClash 或 PassWall 的 OpenWrt 路由器，电视、盒子连它的 Wi-Fi 就是国内 IP。GL.iNet MT3000 起步，吃力换 MT6000；OpenClash 别选“绕过中国大陆”，全局模式选回国节点最省事。"
index_img: /images/posts/back-to-china-router.svg
---

## 前言

人在海外，家里的电视、机顶盒打开国内的视频 App，不少内容提示“仅限中国大陆地区播放”，音乐 App 里也有很多歌放不了。

手机和电脑装个客户端、选回国节点就能解决。可电视、盒子、老人的平板往往装不了客户端，装上了也没人会维护。

这种情况在家里放一台回国路由器就行：设备连上它的 Wi-Fi，出去就是国内 IP，设备上什么都不用装。

## 三种做法的取舍

1. 每台设备装客户端。手机、平板、电脑选回国节点即可，出门也能用，客户端怎么选见[2026 各平台客户端推荐](/posts/client-recommendations-2026/)。电视、盒子、游戏机多半装不了，每台还得各自维护。
2. 电脑开局域网共享。电脑上的客户端打开局域网连接，电视在 Wi-Fi 设置里填电脑的 IP 和端口，做法见[局域网共享设置](/posts/lan-proxy-sharing/)。临时用很方便，但电视上的 App 不一定走这个代理，电脑一关也就断了。
3. 回国路由器。路由器上装好代理插件，连它的设备全部走回国节点，电视、游戏机不用任何设置，电脑也不用开着。代价是要买一台路由器，设置一遍要花点时间。

家里有电视、盒子要看国内内容的，推荐第三种；只有手机和电脑的，装客户端就够了。

## 回国路由器和两种接法

回国路由器（也有人叫回国智能网关，帮助中心叫回国软路由）就是一台能装 OpenClash 或 PassWall 的 OpenWrt 路由器，接在家里现有的路由器后面。想回国的设备连它的 Wi-Fi，不想回国的设备继续连原来的 Wi-Fi。

[软路由与旁路由](/posts/soft-router-guide/)讲的是国内翻墙的方向：国内网站直连，国外网站走节点。回国正好反过来，国内的网站和 App 走回国节点，其他流量直连或者也走回国。插件、DNS、IPv6 的坑差不多，分流设置要反着来，后面单独讲。

### 当二级路由（推荐）

MT3000 的 WAN 口接家里路由器的 LAN 口，它会发一个自己的 Wi-Fi，网段默认是 192.168.8.x。

1. 只有连它的设备走回国，插件或节点出了问题，也只影响这几台。
2. 家里多了一个 Wi-Fi。手机可能自己切到信号强的那个，电视、盒子只保存回国 Wi-Fi 就不会连错。
3. 两个 Wi-Fi 是两个网段。手机连着原来的 Wi-Fi 时，找不到回国 Wi-Fi 下的电视，投屏要两边连同一个 Wi-Fi。
4. 家里路由器也是 192.168.8.x 网段的，GL 后台会提示 LAN 网段冲突，按 GL 文档把 MT3000 的 LAN 地址改成 192.168.10.1 这类即可。

### 当主路由

MT3000 直接接光猫或调制解调器，换掉原来的路由器，全家设备都经过它。

1. 开全局模式的话，全家都是国内 IP。Google、YouTube 打不开，本地的银行、外卖 App 看到的也是中国 IP。想国内走回国、其他直连，就得自己写分流规则。
2. 插件或节点出问题，全家一起断网。
3. MT3000 是便携路由器，信号覆盖整套房子可能不够，当主路由建议直接用 MT6000。
4. 运营商绑定了旧路由器 MAC 地址的，换上以后可能上不了网，按 GL 文档克隆旧路由器的 MAC，或者重启光猫。

## 回国路由器推荐：MT3000 和 MT6000

帮助中心推荐的最低配置是 GL.iNet Beryl AX（GL-MT3000），系统原生就是 OpenWrt，设置简单。要跑 OpenClash 这类占用高的插件，帮助中心建议用 Flint 2（GL-MT6000）。

| 型号 | GL-MT3000（Beryl AX） | GL-MT6000（Flint 2） |
|------|------|------|
| 定位 | 便携路由器，196 g | 家用路由器，761 g |
| 芯片 | MT7981B 双核 1.3GHz | MT7986A 四核 2.0GHz |
| 内存 | 512MB DDR4 | 1GB DDR4 |
| 闪存 | 256MB NAND | 8GB eMMC |
| Wi-Fi | Wi-Fi 6 AX3000（574 + 2402 Mbps） | Wi-Fi 6 AX6000（1148 + 4804 Mbps） |
| 网口 | 2.5G WAN 1 个，千兆 LAN 1 个 | 2.5G 2 个（WAN、WAN/LAN），千兆 LAN 4 个 |
| 供电 | Type-C 5V/3A | DC 12V/4A |

只给一两台电视、盒子用，可以先买 MT3000。设备多、要当主路由，或者 OpenClash 跑得吃力（运行状态页里内核的 CPU 一直很高、后台打开很慢），就换 MT6000。

GL 的固件版本页写着，这两款的官方固件基于 OpenWrt 21.02（受芯片厂商 SDK 限制），另有一版基于原生 OpenWrt 24.10 的 op24 固件，下面按官方固件讲。写作时（2026 年 12 月）下载中心的最新稳定版是 4.11.5。

价格以 GL 官网为准。GL 中国官网写明国内版和海外版的系统有功能差异，国内版也不能切换成海外版，人在海外的在当地渠道买就行。

## 设置步骤

带截图的完整步骤见帮助中心的[回国软路由设置教程](https://help.ednovas.me/ke-hu-duan-shi-yong-shuo-ming-1/hui-guo-ruan-lu-you-she-zhi-jiao-cheng)。GL 后台的菜单按英文界面写，括号里是中文界面的叫法。

1. MT3000 的 WAN 口用网线接家里路由器的 LAN 口，通电。我们用电脑或手机连上 MT3000 的 Wi-Fi，名称和密码印在机身标签上。
2. 浏览器打开 192.168.8.1，选语言、设管理员密码。这个密码后面登录 LuCI 和 SSH 都要用。
3. 到 SYSTEM > Time Zone 点同步，把时间校准。时间不准的话，在线升级会下载失败，节点也可能连不上（TLS 证书要校验时间，VMess 这类协议还要求两端时间差在一两分钟内）。
4. 到 SYSTEM > Upgrade（系统 > 升级）把固件升到最新。
5. NETWORK > Network Mode（网络 > 网络模式）保持 Router，不能选 Access Point。AP 模式下 MT3000 不做 NAT 和 DHCP，设备的流量不会经过它的代理插件。
6. NETWORK > IPv6 里的 Enable IPv6 保持关闭，原因见后面的分流一节。
7. SYSTEM > Advanced Settings（系统 > 高级设置）点 Go To LuCI，用户名 root，密码同后台。LuCI 是英文的话，在 System > Software 里更新列表，装上 luci-i18n-base-zh-cn 就是中文界面，后面 OpenClash 的选项按中文界面写。
8. 装 OpenClash 或 PassWall，见下面两小节。
9. 导入订阅。OpenClash 在 服务 > OpenClash > 配置订阅 里点“添加”，填订阅地址，“在线订阅转换”保持关闭（打开会把订阅链接交给第三方转换服务），保存后点“更新配置”，再到运行状态页启动。PassWall 在“节点订阅”页添加，帮助中心那篇有截图。
10. 选回国节点、改代理模式，见后面的分流一节。

### 装 OpenClash

OpenClash 官方的装法是从 [Releases](https://github.com/vernesong/OpenClash/releases) 下载安装包，在 LuCI 的 系统 > 软件包 上传安装。写作时最新版是 v0.48.002，GL 官方固件用 opkg，下载 `.ipk` 那个。

装之前先把依赖装好。我们在电脑的终端里用 SSH 登录路由器（Windows 和 macOS 都自带 ssh 命令），先看防火墙和 dnsmasq 是哪个版本：

```bash
# 密码是后台管理员密码
ssh root@192.168.8.1
# firewall4 是 nftables，只有 firewall 是 iptables；dnsmasq 要的是 dnsmasq-full
opkg list-installed | grep -E '^(firewall4?|dnsmasq(-full)?) '
```

1. 列表里只有 dnsmasq、没有 dnsmasq-full 的，先换成 dnsmasq-full（OpenClash 文档写明精简版缺 ipset/nftset，DNS 劫持会失效）。替换时局域网会短暂没有 DNS，插着网线操作，步骤见[软路由那篇](/posts/soft-router-guide/#OpenClash)。
2. 其余依赖照 [OpenClash README](https://github.com/vernesong/OpenClash) 里对应防火墙那组的 opkg 命令装，这组命令末尾还会顺便下载最新版 OpenClash 装好。

装好后刷新页面，服务 > OpenClash 就出来了。首次启动前要下载内核：插件设置 > 版本更新 里的编译版本选 linux-arm64（这两款都是 64 位 ARM 处理器），再下载内核。人在海外，路由器直连 GitHub 一般没问题。

OpenClash 文档写明它和 AdGuard Home、PassWall 不兼容。GL 后台自带的 AdGuard Home 别打开，OpenClash 和 PassWall 也只留一个在运行。

### 帮助中心用的 iStore 和 run 包

帮助中心那篇走的是另一条路：先装 iStore 应用商店（iStoreOS 的开源 OpenWrt 软件中心），再装第三方打包的 `.run` 插件包。run 包把插件和依赖打在一起，省得一个个装依赖（iStore 自己的说明也提醒，OpenWrt 版本多，商店里的插件不一定都能装上）。

PassWall 官方的 [Releases](https://github.com/Openwrt-Passwall/openwrt-passwall/releases) 只有界面包，Xray、sing-box 这些核心要按它的说明另外添加软件源安装，比 OpenClash 麻烦一些。帮助中心提到新版 PassWall 可能有问题，推荐用 25.8.1 这个老版本，或者改用 OpenClash。

**插件要从项目官方仓库或可信的来源下载。** `.run` 是用 root 权限执行的安装脚本，路由器又看得到全家的流量，来路不明的包别装。

## 回国方向的分流设置

回国的目标是让国内的网站和 App 走回国节点、拿到国内 IP，其他流量看需要，直连或者也走回国。国内翻墙常开的几个选项，在这里要关掉或者反过来用。

### OpenClash 的代理模式和区域绕过

1. 插件设置 > 流量控制 >“实验性：绕过指定区域 IP”不能选“绕过中国大陆”。它让目标是大陆 IP 的流量不进内核、直接出去，回国时等于把要回国的流量放走了。保持默认的“禁用”即可。
2. 同一个下拉框里的“海外用户回国模式”方向相反，让目标不是大陆 IP 的流量不进内核。下面的全局模式用不到它。
3. 最省事的做法：插件设置 > 模式设置 > 代理模式选“Global【全局代理（需前往控制面板手动指定节点）】”。启动后我们在运行状态页打开控制面板，在 GLOBAL 里选一个回国节点，连这台路由器的设备就全是国内 IP 了。
4. 想在同一个 Wi-Fi 里国内走回国、国外直连，就用“Rule【策略代理】”模式自己写规则：国内的域名和 IP 指向回国节点，其余走 DIRECT，写法见[如何自定义规则](/posts/custom-rules/)。

### PassWall 的代理模式

PassWall 在 基本设置 > 模式 里，代理模式默认是大陆白名单（中国列表直连、其余走代理），这是国内翻墙的方向。

回国要改过来。写作时的 26.12 版在“代理模式”里选“中国列表（回国）”或“全局代理”；帮助中心用的 25.8.1 是在“切换模式”里点“中国列表”或“全局代理”，再保存并应用。

### DNS 和 IPv6

国内的视频、音乐网站按 DNS 查询从哪里来分配 CDN。在海外解析的话，可能拿到海外节点的地址，速度慢；规则按 IP 判断时，还会被当成海外流量直连出去。

全局模式加上 OpenClash 默认的 Fake-IP（增强）模式，域名会原样交给回国节点，在国内那头解析，不用另外设置。自己写规则分流的，要让国内域名的 DNS 查询也从回国节点出去（mihomo 的 nameserver 地址后面加 `#节点或策略组名` 就是经它查询，还要配好 proxy-server-nameserver，见 [mihomo DNS 文档](https://wiki.metacubex.one/config/dns/)）。PassWall 的 DNS 按帮助中心那篇填即可。

OpenClash 的设置页还提醒了一句：浏览器开启安全 DNS，会导致分流异常。电视、电脑浏览器里的“安全 DNS”记得关掉。

IPv6 要关掉。设备拿到 IPv6 地址后，访问支持 IPv6 的网站可能直接从 IPv6 出去，绕过代理。GL 后台的 IPv6 保持关闭，OpenClash 插件设置 > IPv6 设置 里也保持默认的关闭（它的设置页写着“路由不建议开启 IPv6 和相关服务，目前反馈的网络连接问题多数与它有关”）。

## EdNovas云 的回国节点

EdNovas云 是本站站长运营的机场，从 2021 年稳定运营至今。海外套餐的订阅链接可以直接导入 OpenClash 和 PassWall，导入步骤见帮助中心的[回国软路由设置教程](https://help.ednovas.me/ke-hu-duan-shi-yong-shuo-ming-1/hui-guo-ruan-lu-you-she-zhi-jiao-cheng)。

1. 海外套餐每月 ¥30 起，含近 40 个回国节点（价格以购买页为准，能用的节点以面板显示为准）
2. 回国节点落地广州、上海、杭州、深圳、河源、绍兴
3. 适合看视频、听音乐、用国内 App，竞技类游戏不推荐
4. 回国节点有访问日志记录
5. 优惠码“EdNovas云”9 折，每个账号限用一次

官网：[ednovas.me](https://ednovas.me)

### 各地回国延迟

| 家宽测点所在地 | 到国内落地机的往返（毫秒，2026-12-18 北京时间白天的中位数） |
|------|------|
| 香港 | 8 |
| 台湾 | 31 |
| 新加坡 | 42 |
| 马来西亚 | 48 |
| 日本 | 60 |
| 韩国 | 65 |
| 加拿大西部 | 151 |
| 欧洲 | 163 |
| 美国西部 | 164 |
| 澳洲 | 166 |
| 加拿大东部 | 202 |
| 美国东部 | 203 |

各地按线路分开的数字见 [EdNovas云 介绍](/posts/ednovas-cloud/#回国节点延迟实测)。

## 常见问题

电视和游戏机怎么连？和连普通 Wi-Fi 一样，在设备的网络设置里选回国路由器的 Wi-Fi，离得近的也可以用网线接 MT3000 的 LAN 口，设备上不用装任何东西。游戏机联机对战走回国节点，延迟大致就是上面表里的数字。

只想让电视走回国，手机照常用？二级路由的接法本来就是这样：电视连回国 Wi-Fi，手机留在原来的 Wi-Fi。当主路由的话，在 OpenClash 的 插件设置 > 黑白名单 里按设备的 IP 或 MAC 指定走不走代理（Fake-IP 模式下要先把 插件设置 > DNS 设置 里的“本地 DNS 劫持”改成“使用防火墙转发”，界面上有提示）。

设置好了，电视上的 App 还是提示仅限中国大陆？先拿手机连同一个回国 Wi-Fi，打开一个查 IP 的网站，看出口是不是国内。是国内 IP 的，把 App 彻底关掉重开，或者重启一下电视；不是的话，回头查代理模式、“绕过中国大陆”和 IPv6 这三处。

设置好以后打不开 Google、YouTube 了？全局模式下所有流量都从国内落地机出去，国内打不开的网站在这个 Wi-Fi 下也打不开。要用这些网站的设备，连回原来的 Wi-Fi 就行。

控制面板里回国节点测延迟显示超时？OpenClash 默认的面板拿 `www.gstatic.com/generate_204` 测延迟，这是 Google 的地址，回国节点的出口在国内，测出来超时或者数字很大，不一定是节点坏了。选上以后打开国内网站试试，能正常打开就没问题。

速度和什么有关？主要看三样：所在地区到国内的线路（上面的延迟表）、路由器的处理能力（MT3000 跑 OpenClash 吃力时换 MT6000）、家里 Wi-Fi 的信号。国内晚高峰时延迟也会比白天高一些。

需要一直开着电脑吗？不需要。代理跑在路由器上，电脑关了不影响，只有电脑开局域网共享的做法才要一直开着。

路由器放在国内能用吗？回国节点是给人在海外连回国内用的，放在国内没有意义。想在国内用这台路由器翻墙，要按反方向重新配（国内直连、国外走节点），见[软路由与旁路由](/posts/soft-router-guide/)；EdNovas云 的海外套餐在大陆也用不了。

> 参考：[帮助中心：回国软路由设置教程](https://help.ednovas.me/ke-hu-duan-shi-yong-shuo-ming-1/hui-guo-ruan-lu-you-she-zhi-jiao-cheng)、[GL-MT3000 产品页](https://www.gl-inet.com/products/gl-mt3000/)、[GL-MT6000 产品页](https://www.gl-inet.com/products/gl-mt6000/)、[GL-MT3000 硬件规格](https://docs.gl-inet.cn/router/4/resources/specification/gl-mt3000_spec/)、[GL-MT6000 硬件规格](https://docs.gl-inet.cn/router/4/resources/specification/gl_mt6000_spec/)、[GL-MT3000 中国官网介绍](https://www.gl-inet.cn/products/gl-mt3000/)、[GL.iNet 固件与 OpenWrt 版本](https://www.gl-inet.com/pages/firmware-versions)、[GL.iNet 网络模式](https://docs.gl-inet.com/router/en/4/interface_guide/network_mode/)、[GL.iNet 时区](https://docs.gl-inet.com/router/en/4/interface_guide/time_zone/)、[GL.iNet 固件升级](https://docs.gl-inet.com/router/en/4/interface_guide/upgrade/)、[GL.iNet 高级设置（LuCI）](https://docs.gl-inet.com/router/en/4/interface_guide/advanced_settings/)、[GL.iNet LAN 网段冲突](https://docs.gl-inet.com/router/en/4/faq/how_to_resolve_a_subnet_conflict/)、[GL.iNet 换路由器后上不了网](https://docs.gl-inet.com/router/en/4/faq/no_internet_after_replacing_the_old_router_with_glinet/)、[OpenClash](https://github.com/vernesong/OpenClash)、[PassWall](https://github.com/Openwrt-Passwall/openwrt-passwall)、[iStore](https://github.com/istoreos/istore)、[mihomo DNS 文档](https://wiki.metacubex.one/config/dns/)、[MetaCubeXD 面板](https://github.com/MetaCubeX/metacubexd)、[Xray VMess 文档](https://xtls.github.io/config/outbounds/vmess.html)
