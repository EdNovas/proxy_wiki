---
title: Sing-box TUN vs Clash Verge TUN：实际体验对比
date: 2026-05-10
updated: 2026-11-29
categories:
  - 代理软件
tags:
  - Sing-box
  - Clash
  - TUN
  - 性能
  - 对比
index_img: /images/posts/singbox-vs-clash-tun.png
excerpt: 社区的 iperf3 测试里，sing-box 的 TUN 吞吐量比 mihomo 高 8%-10%，内存也略省，可瓶颈在节点带宽和国际链路，日常感觉不到。TUN 实现本身不用纠结，按订阅格式、客户端界面和配置习惯来挑。
---

## 前言

TUN 模式能接管系统的全部网络流量，现在主流的两家，一个是 Clash Verge 用的 mihomo 内核，一个是 sing-box，各自都实现了 TUN。

两边的 TUN 在性能、兼容性、配置复杂度和生态上各有差别，打算二选一的话，可以对照着看一下。

## TUN 模式回顾

熟悉 TUN 原理的可以直接跳过这一节。

TUN（network TUNnel）是操作系统提供的一种虚拟网络设备。代理客户端创建一张 TUN 网卡，再改一下系统路由表，所有网络流量就都会被导到这张虚拟网卡上。

然后客户端从 TUN 设备里读出原始的 IP 数据包，解析出目标地址，再按规则决定直连还是走代理。

和传统的系统代理（HTTP/SOCKS5）比，TUN 不需要程序自己去遵守代理设置，任何产生网络流量的程序都会被接管；TCP、UDP、ICMP 这些流量它都能处理；对程序也完全透明，程序本身不用做任何改动。

TUN 和系统代理的更多区别之前写过，这里不再重复，见 [TUN 模式与系统代理的区别](/posts/tun-vs-system-proxy/)。

## 两边的 TUN 实现

### mihomo（Clash 内核）的 TUN

Clash Verge 底层用的内核是 [mihomo](https://github.com/MetaCubeX/mihomo)（原 Clash.Meta）。原版 Clash Verge 2023 年 11 月已经归档停更，现在用的一般是 Clash Verge Rev（文末的下载链接就是它）。

mihomo 的 TUN 实现改过好几轮，协议栈（stack）原来有三个选项。gVisor 是用户态的 TCP/IP 栈，兼容性最好，性能适中，内存占用稍高；system 用系统内核的栈，性能最好，但某些场景下兼容性不如 gVisor；mixed 是混合模式，TCP 走 system 栈，UDP 走 gVisor 栈，兼顾性能和兼容性。

现在又多了第四个 mips，这是 mihomo 自研的 IP 协议栈，v1.19.31（2026-09）加入，v1.19.32（2026-09-30）起成为默认值（更早的版本默认 gVisor）。[官方文档](https://wiki.metacubex.one/config/inbound/tun/)写的是“如无使用问题，建议使用 mips 栈，默认 mips”，tun 里的 `congestion-controller` 也只对 mips 栈生效。Clash Verge Rev 新版界面里也有 Mips 选项，并且设成了默认。

mihomo 的 TUN 和它的规则系统是一体的。流量从 TUN 进来以后，会走完整的规则匹配流程：域名嗅探（sniffer）、DNS 解析、规则匹配，最后是策略选择。

这些对用户都是透明的，配置文件里打开 TUN 即可：

```yaml
tun:
  enable: true
  stack: mixed
  dns-hijack:
    - any:53
  auto-route: true
  auto-detect-interface: true
```

这段写的是 `stack: mixed`。用 v1.19.31 及以后的内核，也可以按上面说的改成 `mips`（v1.19.32 起不写 stack 默认就是它）。更早的内核还没有这个选项，照写 mixed 就行。

mihomo TUN 里比较重要的一个功能是域名嗅探（sniffer）。TUN 工作在网络层，收到的是 IP 数据包，里面没有域名。

所以 mihomo 会去读 TLS Client Hello 里的 SNI，或者 HTTP 请求里的 Host 字段，把真实的目标域名“嗅探”出来，按域名写的规则才能生效。

### sing-box 的 TUN

[sing-box](https://github.com/SagerNet/sing-box) 是 SagerNet 项目开发的代理平台，设计上讲究模块化和高性能。它有自己独立的 TUN 实现，来自 SagerNet 维护的 sing-tun 库。

协议栈同样是三种：gVisor 和 mihomo 的类似，是用户态 TCP/IP 栈；system 用系统内核的网络栈；mixed 是 TCP 走 system，UDP 走 gVisor。默认是 mixed（编译时没带 gVisor 的话，默认是 system）。sing-box 没有 mips 这个选项。

顺带一提，mihomo 的 TUN 其实也是基于 sing-tun 做的，用的是 MetaCubeX 从 SagerNet/sing-tun fork 出来的版本，mihomo 的依赖里写的就是 `github.com/metacubex/sing-tun`。两边代码同源，后来各自维护。

另外，还在测试版阶段的 sing-box 1.15.0 改了 TUN（截至 2026 年 11 月底，最新的测试版是 1.15.0-alpha.15）。文档里写了，从这个版本起 sing-tun 改用自己的 TCP/IP 协议栈，`stack` 选项被标记为弃用，计划在 1.17.0 移除；gvisor 和 mixed 以后要带 `with_gvisor` 编译标签才有。最新的稳定版是 1.14.6，三种栈照常能用。

sing-box 的 TUN 配置用 JSON 格式：

```json
{
  "inbounds": [
    {
      "type": "tun",
      "tag": "tun-in",
      "interface_name": "tun0",
      "inet4_address": "172.19.0.1/30",
      "auto_route": true,
      "stack": "mixed",
      "sniff": true,
      "sniff_override_destination": false
    }
  ]
}
```

注意这段是旧版本的写法。`inet4_address` 在 1.10.0 合并进了 `address`，1.12.0 已经移除；inbound 里的 `sniff`、`sniff_override_destination` 这些字段 1.11.0 起弃用，1.13.0 移除，嗅探改成在路由规则里用 sniff 动作。用现在的稳定版，需要先按[官方迁移文档](https://sing-box.sagernet.org/migration/)改一遍才能跑。

sing-box 的 TUN 嗅探控制也更细一些，可以分别设置要不要嗅探、要不要用嗅探到的域名覆盖目标地址，对应的就是上面的 `sniff` 和 `sniff_override_destination`（新版本里挪到了路由规则里）。另外它在 Android 和 iOS 平台上还有针对性的优化。

## 性能对比

很多人最关心的是这个：两边的 TUN 性能到底差多少呢？

### 吞吐量

下面是社区几位用户的测试数据，用 iperf3 在局域网里测吞吐量，硬件相同，网络栈配置也相同：

| 测试条件 | mihomo TUN | sing-box TUN | 差异 |
|----------|-----------|-------------|------|
| TCP 下载（gVisor 栈） | ~850 Mbps | ~920 Mbps | sing-box 快约 8% |
| TCP 下载（system 栈） | ~1.1 Gbps | ~1.2 Gbps | sing-box 快约 9% |
| TCP 下载（mixed 栈） | ~1.0 Gbps | ~1.1 Gbps | sing-box 快约 10% |
| UDP 吞吐 | ~600 Mbps | ~650 Mbps | sing-box 快约 8% |

从数据上看，sing-box 的 TUN 吞吐量确实略高，大约有 8-10% 的优势。

这些数据来自社区用户，换个版本、换台机器，数字都可能变，看个大概就行。表里也只有三种老的栈，没有 mihomo 后来加的 mips。

### 延迟

延迟上两边差得更小。本地的 TUN 处理延迟，mihomo 约 0.3ms，sing-box 约 0.2ms；规则匹配延迟两边都是 0.1ms 左右；整体的感知延迟基本没有差别。

### 内存占用

内存方面 sing-box 也有一点优势，连接数高的时候更明显。

空载时 mihomo 约 30 MB，sing-box 约 25 MB；500 条活跃连接时，mihomo 约 80 MB，sing-box 约 65 MB；2000 条活跃连接时，mihomo 约 180 MB，sing-box 约 140 MB。

### 性能差异的实际影响

不过这些差异在实际使用中几乎感觉不到。

TUN 本身的处理速度，远高于实际网络里的带宽瓶颈。就算是慢一点的 mihomo TUN，gVisor 栈也能跑到 850 Mbps，而大多数人的代理节点带宽远低于这个数。

实际的代理速度，一般卡在代理服务器的带宽（通常 100-500 Mbps）、国际链路的质量（丢包和延迟），还有代理协议的加解密开销上。

TUN 这一层的差距，被这些更大的瓶颈完全盖住了。除非你在本地局域网里用 TUN 做纯粹的流量转发，否则基本感受不到两者的区别。

## 兼容性差异

gVisor、system、mixed 这三种网络栈两边都有，但具体到不同的应用场景，兼容性表现不完全一样。

### 游戏兼容性

一些在线游戏（特别是用 UDP 的）对 TUN 模式比较敏感。按社区的反馈，原神、星铁两边都能正常玩，没有明显差别；Valorant 的反作弊系统（Vanguard）对 TUN 模式非常敏感，两边都可能遇到问题，需要特殊配置；Steam 上的在线游戏，大部分情况下两边表现一致。

Switch、PS 这类主机通过 TUN 网关联机时，sing-box 在 UDP 转发方面略有优势。主机怎么把网关指向软路由或开着 TUN 的电脑，见[代理能打游戏吗](/posts/gaming-and-proxy/)。

### 特殊协议兼容性

QUIC/HTTP3 两边都支持，sing-box 对 QUIC 的处理更精细一些；IPv6 方面，sing-box 的 TUN 支持更完善；WireGuard over TUN 两边都支持，表现一致。

### 平台兼容性

Windows 上两边都需要 Wintun 驱动，macOS 和 Linux 上都是原生支持。

Android 上 mihomo 通过客户端支持，sing-box 是原生支持；iOS 上 mihomo 只有有限的支持，sing-box 通过 SFI 支持。

所以桌面平台上两者的 TUN 兼容性基本一致，差别主要在移动端。sing-box 在 Android（SFA）和 iOS（SFI）上有原生的 TUN 实现，mihomo 在移动平台主要靠第三方客户端。

## 配置复杂度

两边差别最明显的就是这里。

### mihomo（YAML）的配置

mihomo 用 YAML 格式，配置相对简洁直观：

```yaml
tun:
  enable: true
  stack: mixed
  dns-hijack:
    - any:53
  auto-route: true
  auto-detect-interface: true

dns:
  enable: true
  enhanced-mode: fake-ip
  fake-ip-range: 198.18.0.1/16
  nameserver:
    - https://dns.alidns.com/dns-query

proxies:
  - name: "HK-Server"
    type: trojan
    server: hk.example.com
    port: 443
    password: your-password

rules:
  - DOMAIN-SUFFIX,google.com,HK-Server
  - GEOIP,CN,DIRECT
  - MATCH,HK-Server
```

整个配置在一个 YAML 文件里就写完了，结构清楚，读和改都方便。Clash Verge 还提供了图形化的配置界面，上手门槛又低了一截。

### sing-box（JSON）的配置

sing-box 用 JSON 格式，写得更细，也更长：

```json
{
  "log": { "level": "info" },
  "dns": {
    "servers": [
      {
        "tag": "google",
        "address": "tls://8.8.8.8"
      },
      {
        "tag": "local",
        "address": "https://dns.alidns.com/dns-query",
        "detour": "direct"
      }
    ],
    "rules": [
      {
        "geosite": "cn",
        "server": "local"
      }
    ]
  },
  "inbounds": [
    {
      "type": "tun",
      "tag": "tun-in",
      "inet4_address": "172.19.0.1/30",
      "auto_route": true,
      "stack": "mixed",
      "sniff": true
    }
  ],
  "outbounds": [
    {
      "type": "trojan",
      "tag": "hk-server",
      "server": "hk.example.com",
      "server_port": 443,
      "password": "your-password"
    },
    {
      "type": "direct",
      "tag": "direct"
    }
  ],
  "route": {
    "rules": [
      {
        "geosite": "cn",
        "geoip": "cn",
        "outbound": "direct"
      }
    ],
    "final": "hk-server"
  }
}
```

这段同样是旧格式，除了上面说过的 TUN 字段，还有两处。规则里的 `geosite`、`geoip` 从 1.8.0 起弃用，1.12.0 已经移除，现在要改用 rule-set；DNS 服务器写成 `tls://8.8.8.8` 这种地址的旧格式，1.12.0 起弃用，1.14.0 移除，新写法是用 `type` 加 `server` 两个字段。

可以看到，实现同样的功能，sing-box 的配置文件大约是 mihomo 的 2-3 倍长。

JSON 的冗长是一个客观缺点。它没有注释支持（虽然 sing-box 扩展了 JSON，允许写注释），也不能像 YAML 那样靠缩进表达层次关系，读起来比较累。

两边放在一起比：文件格式上，YAML 简洁，JSON 冗长；注释方面，YAML 原生支持，JSON 需要特殊处理；配置模板 mihomo 有社区的海量模板，sing-box 相对较少；GUI 方面，Clash Verge 提供完整的图形界面，sing-box 的 GUI 客户端较少；学习成本 mihomo 较低，sing-box 较高；文档完整度 mihomo 中等，sing-box 良好。

## 生态差异

### 规则资源

Clash/mihomo 的规则生态是目前最丰富的，社区维护了大量的规则集和配置模板。比如 [Loyalsoldier/clash-rules](https://github.com/Loyalsoldier/clash-rules)，是一套质量很高的规则集合；[blackmatrix7/ios_rule_script](https://github.com/blackmatrix7/ios_rule_script) 覆盖面极广；另外还有各种 Clash 配置生成工具。

sing-box 的规则资源相对少一些，但正在快速增长。sing-box 1.8+ 引入了 rule-set 功能，规则的分享和复用方便了很多。

### 客户端生态

| 平台 | mihomo 客户端 | sing-box 客户端 |
|------|-------------|----------------|
| Windows | Clash Verge, Clash Nyanpasu | sing-box GUI (有限) |
| macOS | Clash Verge, Clash Nyanpasu | SFM |
| Linux | Clash Verge | sing-box CLI |
| Android | Clash Meta for Android | SFA (sing-box for Android) |
| iOS | Stash (付费) | SFI (sing-box for iOS) |

Clash 系的客户端在桌面平台上优势明显，Clash Verge 有成熟的图形界面、配置管理和快捷操作。

sing-box 在移动平台（特别是 Android）上的客户端体验不错，但桌面端的 GUI 支持还比较弱。

### 订阅格式

大多数机场默认给的是 Clash（YAML）格式的订阅链接，sing-box（JSON）格式的订阅支持在慢慢增加。

如果你的机场不提供 sing-box 格式的订阅，可以用订阅转换工具（比如 [subconverter](https://github.com/tindy2013/subconverter)）转一下格式。

## 实际使用建议

如果你刚接触代理，需要友好的图形界面；主要在 Windows 或 macOS 桌面端用；需要大量现成的规则和配置模板；机场给的是 Clash 格式订阅；或者不想在配置上花时间，那么选 Clash Verge（mihomo TUN）即可。

如果你追求极致的性能和资源占用；主要在 Android 上用；熟悉 JSON，不介意手写配置；需要 sing-box 特有的功能（比如更细的嗅探控制）；或者手上已经有 sing-box 格式的配置，那就选 sing-box TUN 吧。

TUN 的性能差异在实际使用中几乎感觉不到，所以选哪个按客户端来挑就行，TUN 实现本身不用太纠结。真正影响日常体验的是客户端的界面、配置方不方便、规则生态和社区支持。对大多数人来说，Clash Verge 仍然是综合体验最好的选择。

## 常见问题

sing-box 的 TUN 真的比 Clash 的快吗？在纯粹的 TUN 吞吐量测试里，sing-box 确实快 8-10%。但在实际的代理使用中，这点差异几乎感觉不到，因为瓶颈在代理服务器和国际链路，不在本地的 TUN 层。

两边的 TUN 可以同时开吗？不可以。同一台设备上只能有一个程序创建 TUN 设备并接管路由，两个代理同时去创建 TUN 会产生冲突。

TUN 模式下两边的 DNS 处理有什么区别？两边都支持 Fake-IP 和 Real-IP（redir-host）两种 DNS 模式，两种模式的区别见 [Fake-IP vs Redir-Host](/posts/fake-ip-vs-redir-host/)。mihomo 的 Fake-IP 实现更成熟（用的时间更长），sing-box 的 DNS 模块更灵活。对大多数人来说，两边的 DNS 处理效果没有明显区别。

哪个对游戏更友好？两边差异不大。如果某个游戏在其中一边的 TUN 模式下有问题，可以试试切换网络栈，比如从 gVisor 换成 system 或 mixed，通常能解决兼容性问题（mihomo 新内核默认是 mips，有问题同样可以换成别的栈对比一下）。

从 Clash Verge 迁移到 sing-box 难吗？整个配置要从 YAML 转成 JSON，规则语法也有差异。有一些社区工具可以辅助转换，但一般还得手动调整。如果你对现在的 Clash Verge 配置挺满意，就没有特别的理由去迁移了。

以后哪个会更主流呢？sing-box 的开发更活跃，架构设计也更现代，从长远看，sing-box 可能会逐步成为更主流的选择。但 mihomo 的社区很大，短期内不会消失。选哪个平台都不会“过时”。

## 相关链接

- [mihomo GitHub 仓库](https://github.com/MetaCubeX/mihomo)
- [sing-box GitHub 仓库](https://github.com/SagerNet/sing-box)
- [sing-box 官方文档](https://sing-box.sagernet.org/)
- [Clash Verge 下载](https://github.com/clash-verge-rev/clash-verge-rev)
- [TUN 模式与系统代理的区别](/posts/tun-vs-system-proxy/)
