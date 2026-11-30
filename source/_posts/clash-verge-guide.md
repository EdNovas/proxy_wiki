---
title: Clash Verge Rev 使用指南
date: 2026-05-10
updated: 2026-11-29
categories:
  - 代理软件
tags:
  - Clash Verge
  - mihomo
  - 教程
  - 配置
  - Windows
  - macOS
index_img: /images/posts/clash-verge-guide.webp
excerpt: "Clash Verge Rev 是原版 Clash Verge 停更后由社区接手的分支，跑 mihomo 内核，Windows、macOS、Linux 都能装。导入订阅、选节点、开系统代理就能用，游戏和命令行也要走代理再开 TUN，Windows 上得先装服务模式或以管理员身份运行。"
---

## 前言

Clash Verge Rev 是现在桌面端最受欢迎的代理客户端之一，内核是 [mihomo](https://github.com/MetaCubeX/mihomo)，界面直观，规则分流也很强。

装上以后，左边一排标签，设置页里一堆开关，新手很容易不知道该动哪个。每个开关该怎么选，这里都直接给推荐值。

## Clash Verge Rev 是什么

Clash Verge Rev 是一个跨平台的代理客户端，支持 Windows、macOS 和 Linux。

它的前身是 Clash Verge。原项目停止维护以后，社区接手继续开发，在名字后面加了个“Rev”，和原版区分开。

底层用的是 [mihomo](https://github.com/MetaCubeX/mihomo)（原 Clash Meta）内核。mihomo 是目前 Clash 生态里功能最全的内核，VLESS、Reality、Hysteria 2、TUIC 这些新一代协议都支持。所以除了传统的 Shadowsocks 和 VMess，新协议的节点它也能用。

项目地址：[https://github.com/clash-verge-rev/clash-verge-rev](https://github.com/clash-verge-rev/clash-verge-rev)

## 安装

### Windows

打开 [Clash Verge Rev 的 GitHub Releases 页面](https://github.com/clash-verge-rev/clash-verge-rev/releases)，在最新版本的 Assets 列表里，找文件名带 `x64-setup.exe` 的安装包。Windows 版现在只有 exe 安装包，找不到 `x64.msi` 是正常的。

绝大多数现代 Windows 电脑选 `x64` 版本即可。设备是 ARM 处理器的（部分高通骁龙笔记本），选 `arm64` 版本。

下载后双击运行，按向导装好。安装过程中可能会提示安装 WebView2 Runtime，同意即可（界面要靠它才能显示出来）。

如果系统缺 WebView2 又怎么都装不上，可以换成文件名带 `x64_fixed_webview2-setup.exe` 的安装包，它内置了 WebView2 环境，只在这种情况下才需要用。

装好以后，在桌面或开始菜单找到 Clash Verge Rev 的图标，双击打开。

### macOS

同样到 [Releases 页面](https://github.com/clash-verge-rev/clash-verge-rev/releases) 下载 `.dmg` 文件。Apple Silicon（M1/M2/M3/M4）芯片选 `aarch64.dmg`，Intel 芯片选 `x64.dmg`。

不确定是哪种芯片的话，点左上角苹果菜单里的“关于本机”看一眼就知道了。

然后打开 `.dmg`，把应用拖进 Applications 文件夹。

第一次打开时，macOS 可能会拦下来，提示“无法验证开发者”。这里我们到“系统设置 → 隐私与安全性”，在页面底部找到 Clash Verge Rev 的提示，点“仍要打开”即可。

### Linux

Linux 按发行版选包：Debian、Ubuntu 系下载 `.deb` 包，运行 `sudo dpkg -i xxx.deb` 安装；Fedora、RHEL 系下载 `.rpm` 包。

现在的发布页只有 deb 和 rpm 两种包，x64、arm64、armhf 都有，没有 `.AppImage`。Arch 系可以从 AUR 装，包名是 `clash-verge-rev-bin`。

注意 Linux 下 TUN 模式还要额外配权限，后面单独说。

## 导入订阅

客户端打开以后，第一件事是导入机场订阅。

点左侧的 Profiles 标签（中文界面叫“订阅”），页面顶部有一个输入框和一个下载按钮。

把从机场拿到的订阅链接粘贴进输入框，点下载按钮或者直接按回车。

等几秒钟，客户端会拉取订阅内容，把所有节点解析出来。成功后下方会多出一张配置卡片，上面有配置名称、节点数量和更新时间。

注意确认这张卡片是选中状态（高亮的那张才生效哦）。

### 订阅格式

Clash Verge Rev 用的是 Clash（YAML）格式的订阅。大多数机场都提供这种格式，有的会标成“Clash”或“Clash Meta”订阅。

如果机场只给了通用订阅链接，客户端通常也能自动识别并转换，mihomo 内核对多种格式都做了兼容处理。

### 定时更新

配置卡片右侧有一个菜单按钮，点开可以设置自动更新间隔。

建议设成每 12 小时或每 24 小时更新一次。这样机场新增或调整了节点，不用每次手动去刷新。

## 系统代理和 TUN 模式

订阅导进来以后，还要选一种方式让系统流量经过代理。Clash Verge Rev 有两种核心工作模式。

### 系统代理

点 Settings 标签，找到“系统代理”（System Proxy）开关打开即可。

系统代理的原理是在本地起一个 HTTP/SOCKS5 代理服务器，再修改操作系统的代理设置，让支持系统代理的应用（主要是浏览器）把流量转到这个端口。

它的好处是配置简单，不需要管理员权限，对系统的改动也小。缺点是只能接住一部分应用的流量，游戏、部分命令行工具、UDP 流量这些都不走系统代理。

只需要浏览器翻墙的话，系统代理已经够用了。

### TUN 模式

还是在设置页，找到 TUN Mode 开关打开。新版中文界面里，它在“系统设置”下面，叫“虚拟网卡模式”。

TUN 需要更高的权限。Windows 上用普通权限是跑不了 TUN 的，官方 FAQ 写的是要么装好服务模式，要么以管理员身份运行客户端。没装服务时，开关旁边会出现一个警告图标，按提示安装服务即可，服务模式的说明见后面“常用设置”一节。

macOS 上首次开启会弹出管理员权限请求，同意即可。Linux 的权限设置后面单独说。

TUN 模式会创建一个虚拟网卡，再修改系统路由表，让所有网络流量都先经过代理客户端处理。游戏、原生应用、UDP 流量，全部都能接管到。

好处是全局生效，没有遗漏，DNS 查询也能接管。缺点是需要管理员权限，还可能和 VPN 或虚拟机软件冲突。

开 TUN 的话，建议把浏览器的安全 DNS 关掉。浏览器自己的 DoH 是加密的 443 连接，客户端劫持不到，会绕开 Fake-IP，按域名写的规则就会失效（sniffer 能找回一部分）。

两种模式的详细对比之前写过，这里不再重复，见 [TUN 模式 vs 系统代理](/posts/tun-vs-system-proxy/)。

### TUN 的协议栈

TUN 设置里有一个 Stack 选项。新版中文界面叫“TUN 模式堆栈”，在“虚拟网卡模式”旁边的设置图标里。

新版本有 system、gVisor、mixed、Mips 四个选项，默认是 Mips。旧版本只有前三个，默认 gVisor。

Mips 是 mihomo 自研的 IP 协议栈，mihomo v1.19.31 加入，v1.19.32 起成了默认值，所以要配 v1.19.31 及以上的内核才能用。[mihomo 文档](https://wiki.metacubex.one/config/inbound/tun/)里写的是“如无使用问题，建议使用 mips 栈”。

另外三个：system 用系统原生的网络栈，性能最好，但兼容性略低；gVisor 是用户态网络栈，兼容性最好，但带宽高的时候 CPU 占用会高一些；mixed 是两者结合（TCP 走 system，UDP 走 gVisor）。

新用户保持默认的 Mips 就行。它推出的时间还不长，用着有问题，再换成 mixed 或 gVisor 对比一下；遇到性能问题，可以切到 system 试试。

注意开着防火墙的话，system 和 mixed 这两个栈用不了。Windows 上要到 Windows 安全中心的“允许应用通过防火墙”里放行内核，macOS 和 Linux 一般不用额外配置。

## 节点选择与延迟测试

点左侧的 Proxies（代理）标签，可以看到机场配好的策略组。

### 延迟测试

每个策略组旁边有一个闪电图标，点一下就会对组里所有节点测延迟。测完以后，每个节点后面会显示延迟数值，单位是 ms。

150ms 以下通常显示绿色，延迟很低，体验好；150~300ms 通常显示黄色，能用，日常浏览没问题；超过 300ms 或者超时的，延迟太高或不可用，建议跳过。

### 选择策略

策略组里除了具体的节点，一般还有几种自动策略可选。

auto（url-test）会自动选延迟最低的节点，并定期重测，适合懒人，交给程序选就行。

fallback 按顺序尝试节点，前一个不可用就自动切到下一个，适合追求稳定的。

load-balance 在多个节点之间做负载均衡，适合需要高吞吐的场景。

select 就是手动选，你点哪个就用哪个。

不想操心的话，把主策略组设成 auto 就行。有特定需求的（比如要某个地区的 IP），用 select 手动指定。

## 配置覆写：Script 与 Merge

Clash Verge Rev 有一套配置覆写的功能，可以在不改原始订阅的情况下自定义配置。

这个在订阅更新时特别有用，自定义的规则不会被冲掉。

### Script（扩展脚本）

Script 是用 JavaScript 脚本来动态修改配置，新版本里叫“扩展脚本”，v1.7.x 起改的名。

在订阅页面右键配置卡片，选“扩展脚本”，就能打开编辑器。也有全局扩展脚本，所有订阅通用的改动可以写在那里；单个订阅自己的扩展脚本最后执行。

比如在所有规则最前面插一条自定义规则：

```javascript
// 在所有规则最前面插入一条自定义规则
export default function main(config) {
  config.rules.unshift("DOMAIN-SUFFIX,openai.com,美国节点");
  return config;
}
```

注意官方文档里的模板是 `function main(config, profileName)`，开头没有 `export default`。`profileName` 是 v1.7.3 加的参数，可以用来区分是哪个订阅。自己写的时候照官方模板来更稳妥，上面这段如果保存时报错，把 `export default` 删掉即可。

这种方式最灵活，但需要一点编程基础。

### Merge（扩展配置）

不想写脚本的话，可以用 Merge，新版本里叫“扩展配置”（右键菜单里显示的是“扩展覆写配置”）。它用 YAML 格式来追加或覆盖配置项。

比如想改 DNS 设置，写在扩展配置里就行，每次订阅更新后，它会自动和原始配置合并。

想在订阅的规则前面加几条自己的规则，新版本要到订阅右键菜单的“编辑规则”里可视化地加。以前写在 Merge 里的 prepend-rules 这类前置、追加规则，都挪到这里了。

这几种方式的目的是一样的：把个性化配置和订阅分开。订阅可以放心更新，自定义的部分不会丢。

## 策略组与分流规则

Clash 系客户端的核心优势之一就是规则分流。规则具体是怎么匹配的，之前写过，见[什么是规则分流](/posts/what-are-rules/)。

### 策略组的作用

策略组除了装节点，也是分流规则的执行单元。

一个典型的机场订阅，策略组可能长这样：“节点选择”是主策略组，大部分流量都走这里；“流媒体”给 Netflix、Disney+、YouTube 这些流媒体服务用；“AI 服务”给 ChatGPT、Claude、Gemini 这些 AI 服务用；“国内直连”接住匹配到国内域名和 IP 的流量，直接连，不走代理。

每个策略组都可以单独选节点或者自动策略，流量就能分得很细。

### 查看连接日志

Connections（连接）标签页里，可以实时看到当前所有活跃连接的详细信息：目标域名或 IP、匹配到的规则、走的哪个策略组和节点、上传和下载速度、连接持续了多久。

排查“某个网站为什么打不开”，这里是最有用的工具。请求被哪条规则匹配、走了哪个节点，一眼就能看清，然后就能判断是节点的问题还是规则的问题了。

## 日志查看

Logs（日志）标签页记录了 mihomo 内核运行时的各种事件。遇到问题的时候，日志是最重要的诊断工具。

常见的几个日志级别：info 是正常运行信息；warning 是警告，不一定影响使用，但最好留意一下；error 是错误，通常说明某个功能出问题了。

日志级别可以在设置里调。平时设成 info 即可，排查问题时可以切到 debug，信息会详细很多。

## 常用设置

### 开机自启

设置里找到“开机自启”（Auto Launch，新版在“系统设置”里），打开即可。这样每次开机代理都会自动生效，不用再手动打开客户端。

### 局域网连接

打开 Allow LAN（局域网连接，新版在“Clash 设置”里）以后，局域网里的其他设备，比如手机、平板，就可以通过你的电脑来使用代理。

做法是在其他设备的 Wi-Fi 设置里，把代理服务器填成电脑的局域网 IP，端口填 Clash Verge Rev 的混合端口（默认 7897）。手机、电视、游戏机各自在哪里填，见[局域网共享代理](/posts/lan-proxy-sharing/)。

### 混合端口

Mixed Port 是客户端监听的本地代理端口，默认 7897，HTTP 和 SOCKS5 两种协议都支持。

一般不需要改，端口被别的软件占了再换一个就行（不少老教程里写的是 7890，以设置里“端口设置”显示的为准）。

### 外部控制

Clash Verge Rev 支持通过 RESTful API 做外部控制，可以用其他工具来管理代理，比如 Yacd 面板或命令行。外部控制的端口和密钥，在设置里可以查看和修改。

注意现在的版本默认没开 HTTP 外部控制（界面和内核之间走的是命名管道或 Unix socket），要在设置里打开“外部控制”后才会监听，默认地址是 `127.0.0.1:9097`。网页面板怎么接，见 [mihomo Web 面板](/posts/clash-dashboard/)。

### 服务模式

Windows 上，Clash Verge Rev 可以以系统服务的方式运行，服务会以系统权限启动内核。

开启服务模式后，用 TUN 模式不用每次都弹管理员权限请求，而且用户注销后代理依然保持运行。需要 TUN 模式的话，这个十分方便。

安装方法：新版本里打开“虚拟网卡模式”开关时，没装服务会弹出提示，按提示安装即可；旧版本是在设置里找到 Clash Verge Service（服务模式），点安装。装不上的话，看看是不是 360、金山毒霸这类杀毒软件把服务安装拦下来了。

## Linux 上的额外注意事项

Linux 上用 TUN 模式要额外设置权限，通常是给二进制文件加 `setcap` 权限：

```bash
sudo setcap cap_net_admin,cap_net_bind_service=ep /path/to/clash-verge
```

或者直接以 root 身份运行。具体用哪种，看自己的发行版和桌面环境吧。

另外，Linux 上系统代理的表现也因桌面环境而异。GNOME 和 KDE 对系统代理支持得比较好，其他窗口管理器可能要手动配置环境变量。

## 和其他客户端的比较

| 特性 | Clash Verge Rev | Clash for Windows（已停更） | Clash Nyanpasu |
|------|----------------|---------------------------|----------------|
| 内核 | mihomo | Clash Premium | mihomo / Clash Rust / Meow |
| 当前维护状态 | 活跃 | 已停止 | 活跃 |
| 平台 | Win / macOS / Linux | Win / macOS / Linux | Win / macOS / Linux |
| TUN 模式 | 支持 | 支持 | 支持 |
| 服务模式 | 支持 | 支持 | 支持 |
| 配置覆写 | Script / Merge | Parsers / Mixin | YAML / JavaScript / Lua |

之前用 Clash for Windows 的，迁到 Clash Verge Rev 是最自然的，功能更强，而且一直在更新。

更多客户端的对比见 [2026 各平台代理客户端推荐清单](/posts/client-recommendations-2026/)。

## 常见问题

Clash Verge Rev 和 Clash Verge 是什么关系？Clash Verge Rev 是 Clash Verge 的社区延续版。原版 Clash Verge 的仓库在 2023 年 11 月归档、停止维护，社区开发者 fork 了项目继续开发，加上了“Rev”后缀（常见的说法是 Revolution 的缩写，项目 README 里没有明说）。功能上完全兼容原版，还有大量改进。

导入订阅失败怎么办？可以按这个顺序排查：先确认订阅链接复制完整，末尾没被截断，也没多出空格；再确认网络本身是通的（连基本的网络都不通，订阅自然下载不下来）；然后在浏览器里直接打开订阅链接，看看有没有内容返回；接着确认机场账号状态正常、套餐已经生效；这些都没问题的话，可能是机场的订阅接口暂时出了故障，稍后再试吧。

开了代理，浏览器能翻墙，某些应用却不行，这是怎么回事呢？这是系统代理模式下的正常现象。系统代理只能接住会读取系统代理设置的应用，很多原生应用和游戏不会去读。解决办法是切到 TUN 模式，详见 [TUN 模式 vs 系统代理](/posts/tun-vs-system-proxy/)。

TUN 模式开了没效果，所有网页都打不开？先检查是不是以管理员身份运行的，Windows 上可以在设置里安装服务模式来解决权限问题。然后看看有没有其他 VPN 或虚拟机软件的网卡在冲突。最后翻一下日志里有没有报错。更完整的排查步骤见 [TUN 模式不生效](/posts/tun-not-working/)。

配置更新后，自定义规则丢了？用扩展脚本、扩展配置或者右键菜单的“编辑规则”来管理自定义规则，别直接改订阅配置。这样每次订阅更新，你自定义的部分都会自动保留。

Clash Verge Rev 是免费的吗？是的，完全免费，而且开源，源代码在 [GitHub](https://github.com/clash-verge-rev/clash-verge-rev) 上公开。客户端不用花钱，代理服务（机场订阅）是另外一笔开销。

## 相关资源

- [Clash Verge Rev GitHub 仓库](https://github.com/clash-verge-rev/clash-verge-rev)：下载和问题反馈
- [mihomo GitHub 仓库](https://github.com/MetaCubeX/mihomo)：内核项目
- [Clash Wiki（MetaCubeX）](https://wiki.metacubex.one/)：mihomo 的官方文档，有完整的配置参考
- [TUN 模式 vs 系统代理](/posts/tun-vs-system-proxy/)：两种工作模式的详细对比
- [什么是规则分流](/posts/what-are-rules/)：Clash 规则是怎么工作的
