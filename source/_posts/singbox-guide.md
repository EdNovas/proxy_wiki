---
title: Sing-box 使用指南
date: 2026-05-10
updated: 2026-11-29
categories:
  - 代理软件
tags:
  - Sing-box
  - 教程
  - 配置
  - JSON
index_img: /images/posts/singbox-guide.png
excerpt: sing-box 用 JSON 配置，分 inbound、outbound、route 三层，Clash 订阅不能直接导入，字段名也换了（name 叫 tag，port 叫 server_port）。新手先用 Clash Verge Rev 跑 mihomo（教程多，机场支持好），想深度自定义再换 sing-box。
---

## 前言

[sing-box](https://github.com/SagerNet/sing-box) 是 SagerNet 的开发者从零写的一个通用代理平台，配置文件用 JSON，主流代理协议基本都支持。它既是一个内核，也在慢慢做自己的客户端生态。

它和 Clash 系最直观的区别就是配置格式，订阅也不能直接通用。所以从 Clash 换过来的话，得先把它的配置结构弄明白，不然拿到一份配置都不知道从哪看起。

## sing-box 是什么

项目给自己的定位是“通用代理平台”。注意这里用的词是“平台”，范围比“代理工具”“代理内核”都大，它想做的是一套统一的、能撑起各种使用场景的代理基础设施。

它完全是从头用 Go 写的，没有分叉任何现有项目。协议支持很全面，Shadowsocks、VMess、VLESS、Trojan、Hysteria、Hysteria 2、TUIC、WireGuard、Tor 都支持，主流协议几乎全覆盖了。

平台覆盖 Windows、macOS、Linux、iOS 和 Android，iOS、Android 上的官方客户端分别叫 SFI、SFA。

架构是模块化的，入站（inbound）、出站（outbound）、路由（route）三层分得很清楚。

项目地址：[https://github.com/SagerNet/sing-box](https://github.com/SagerNet/sing-box)

官方文档：[https://sing-box.sagernet.org/](https://sing-box.sagernet.org/)

## 配置格式：JSON 和 YAML

Clash 系用 YAML，sing-box 用 JSON。同一个 VLESS 节点，在 Clash 里是这么写的：

```yaml
proxies:
  - name: "我的节点"
    type: vless
    server: example.com
    port: 443
    uuid: xxx-xxx
```

换成 sing-box 的 JSON 是这样，注意字段名也变了，`name` 变成了 `tag`，`port` 变成了 `server_port`：

```json
{
  "outbounds": [
    {
      "tag": "我的节点",
      "type": "vless",
      "server": "example.com",
      "server_port": 443,
      "uuid": "xxx-xxx"
    }
  ]
}
```

JSON 结构严谨，解析起来没有歧义，很适合程序生成和处理。缺点是人读起来不如 YAML 舒服，而且标准 JSON 不支持注释（sing-box 的解析器其实允许写注释，只是这不属于 JSON 标准）。

## 配置结构

一份完整的 sing-box 配置由几个核心模块组成，用 sing-box 得先把这个结构弄懂。

### Inbound（入站）

入站管的是 sing-box 从哪里接收要代理的流量。常见的有这几种：`tun` 会创建一块虚拟网卡，接管系统的所有流量（相当于 Clash 的 TUN 模式）；`mixed` 同时监听 HTTP 和 SOCKS5（相当于 Clash 的混合端口）；`http` 和 `socks` 就是单纯的 HTTP 代理、SOCKS5 代理入站。

```json
{
  "inbounds": [
    {
      "type": "mixed",
      "tag": "mixed-in",
      "listen": "127.0.0.1",
      "listen_port": 7890
    },
    {
      "type": "tun",
      "tag": "tun-in",
      "auto_route": true,
      "strict_route": true,
      "stack": "mixed"
    }
  ]
}
```

例子里的 mixed 入站监听在 `127.0.0.1`，只有本机能连。想共享给局域网里的手机、电视，把 `listen` 改成 `0.0.0.0` 即可，防火墙怎么放行见[局域网共享代理](/posts/lan-proxy-sharing/)。

TUN 里的 `stack` 在现在的稳定版里照常能用（截至 2026 年 11 月底，稳定版是 1.14.6）。还在测试阶段的 1.15.0 把它标成了弃用，计划在 1.17.0 移除。TUN 的细节之前单独写过，见 [Sing-box TUN 和 Clash Verge TUN 的对比](/posts/singbox-vs-clash-tun/)。

### Outbound（出站）

出站管的是流量往哪里发，每个出站对应一个代理节点，或者一种特殊的处理方式。

`direct` 是直连，不走代理；`block` 直接丢弃流量；`dns` 专门处理 DNS 查询。然后是 vless、vmess、trojan、shadowsocks、hysteria2 这些代理协议。另外还有两种组：`selector` 是手动选择组，类似 Clash 的 select 策略组；`urltest` 会自动选延迟最低的节点，类似 Clash 的 url-test。

```json
{
  "outbounds": [
    {
      "type": "selector",
      "tag": "proxy",
      "outbounds": ["auto", "node-hk", "node-jp"],
      "default": "auto"
    },
    {
      "type": "urltest",
      "tag": "auto",
      "outbounds": ["node-hk", "node-jp"],
      "interval": "5m"
    },
    {
      "type": "vless",
      "tag": "node-hk",
      "server": "hk.example.com",
      "server_port": 443,
      "uuid": "xxx"
    },
    {
      "type": "direct",
      "tag": "direct"
    },
    {
      "type": "block",
      "tag": "block"
    }
  ]
}
```

例子里 `proxy` 是手动选择组，默认选中 `auto`；`auto` 每 5 分钟测一次 `node-hk` 和 `node-jp`，用延迟最低的那个。例子只写出了 `node-hk`，`node-jp` 要自己补上，不然启动时会报找不到这个出站。

注意 `block` 和 `dns` 这两种特殊出站是老写法，1.11.0 起弃用，1.13.0 已经移除。新版本要改成在路由规则里用 `reject`、`hijack-dns` 这类规则动作（rule action），具体怎么改看[官方迁移文档](https://sing-box.sagernet.org/migration/)。

### Route（路由）

路由决定哪些流量走哪个出站，也就是分流规则。sing-box 的规则从上往下匹配，命中一条就停：

```json
{
  "route": {
    "rules": [
      {
        "geosite": ["cn"],
        "outbound": "direct"
      },
      {
        "geoip": ["cn", "private"],
        "outbound": "direct"
      },
      {
        "geosite": ["category-ads-all"],
        "outbound": "block"
      }
    ],
    "final": "proxy"
  }
}
```

`final` 指定的是一条规则都没匹配上时用哪个出站，一般设成你的代理策略组即可。

例子里的 `geosite`、`geoip` 只有老版本能用。它们 1.8.0 起弃用，1.12.0 已经移除，新版本要换成下面的 rule set。sing-box 和 Clash 在规则写法上的区别，见 [Sing-box 的路由规则与 Clash 规则的区别](/posts/singbox-vs-clash-rules/)。

### Rule Set（规则集）

rule set 是 sing-box 1.8 版本引入的，用来替代传统的 GeoIP/GeoSite 数据库。它可以从远程 URL 加载，规则管理起来更灵活：

```json
{
  "route": {
    "rule_set": [
      {
        "type": "remote",
        "tag": "geosite-cn",
        "format": "binary",
        "url": "https://raw.githubusercontent.com/SagerNet/sing-geosite/rule-set/geosite-cn.srs"
      }
    ],
    "rules": [
      {
        "rule_set": ["geosite-cn"],
        "outbound": "direct"
      }
    ]
  }
}
```

## DNS 配置

sing-box 的 DNS 是一个独立的模块，功能很强大，支持多种 DNS 协议和分流策略：

```json
{
  "dns": {
    "servers": [
      {
        "tag": "remote-dns",
        "address": "https://dns.google/dns-query",
        "detour": "proxy"
      },
      {
        "tag": "local-dns",
        "address": "https://dns.alidns.com/dns-query",
        "detour": "direct"
      }
    ],
    "rules": [
      {
        "geosite": ["cn"],
        "server": "local-dns"
      }
    ],
    "final": "remote-dns"
  }
}
```

这段配置做的是一个常见的 DNS 分流：国内域名交给阿里 DNS，走直连解析；其他域名交给 Google DNS，走代理解析。这样国内网站解析得快，海外域名也能避开 DNS 污染。

不过这段也是旧格式。DNS 服务器写成 `address` 加一个地址的写法，1.12.0 起弃用，1.14.0 已经移除，新写法用 `type` 和 `server` 两个字段；规则里的 `geosite` 同样要换成 rule set。想在现在的稳定版上跑，得先按迁移文档改一遍。

## 配合订阅使用

sing-box 的配置是纯 JSON，没有 Clash 那样统一的订阅格式标准。实际用起来有三种办法。

### sing-box 格式订阅

部分机场已经开始提供 sing-box 原生格式的订阅链接。这种订阅下载下来就是一份完整的 sing-box JSON 配置，直接用即可，最省事。

### 订阅转换

机场只给 Clash 格式订阅的话，可以用 subconverter 这类订阅转换工具把它转成 sing-box 格式。不过转换不一定完美，复杂的规则可能还得手动调。转换工具怎么用，见[订阅转换与管理](/posts/subscription-management/)。

### 手写配置

有技术能力的，也可以自己手写 sing-box 配置。灵活性最高，门槛也最高，适合自建节点、或者需要高度自定义的人。

## 图形界面客户端

普通用户直接用命令行版的 sing-box，门槛比较高。好在有好几个图形客户端是基于 sing-box 内核做的，用起来简单很多。

### 桌面端

sing-box 官方现在三个桌面平台都有客户端，都只认 sing-box JSON 配置。

macOS 上是 SFM。1.14 起它不再上架 Mac App Store，要从 [GitHub Releases](https://github.com/SagerNet/sing-box/releases) 下载独立版，或者用 Homebrew 装。

Windows 和 Linux 上是 1.14 版本新推出的 sing-box for Desktop（SFW、SFL），同样从 GitHub Releases 下载，Windows 要求 10 及以上。

订阅格式比较杂、又想用 sing-box 内核的，可以看 Hiddify 和 Karing。两个都是 sing-box 系内核（Karing 用的是修改版），sing-box、Clash、V2Ray 格式的订阅都能导入。各平台客户端更详细的情况见 [2026 各平台代理客户端推荐清单](/posts/client-recommendations-2026/)。

### Android

官方客户端是 SFA（sing-box for Android），可以从 [Google Play](https://play.google.com/store/apps/details?id=io.nekohasekai.sfa)、F-Droid 或 GitHub 下载。

第三方的有 NekoBox for Android，由 [MatsuriDayo](https://github.com/MatsuriDayo/NekoBoxForAndroid) 开发，支持 sing-box 内核，界面也友好。

**NekoBox 的 README 写明，Google Play 上的版本自 2024 年 5 月起已被第三方控制，要用只从 GitHub Releases 下载。**

### iOS

官方客户端 SFI（sing-box for iOS）在 1.14.0 换了开发者账号，现在以“sing-box MT”为名重新上架 App Store（美区免费，要求 iOS 15.0 以上）。下载需要非中国区的 Apple ID。

## 命令行使用

服务器部署，或者习惯用命令行的，sing-box 用起来很直接：

```bash
# 运行
sing-box run -c config.json

# 检查配置文件是否合法
sing-box check -c config.json

# 格式化配置文件
sing-box format -c config.json

# 查看版本
sing-box version
```

`format` 默认只把格式化后的结果打印出来，加 `-w` 才会写回文件。

配置文件放哪里，要看你怎么运行它。命令行不带 `-c` 的话，sing-box 默认读当前工作目录下的 `config.json`。Windows 上一般把 `config.json` 和程序放在同一个目录，在那个目录里运行即可。

Linux 上用官方安装包装好的 systemd 服务，读的是 `/etc/sing-box` 目录，配置写进 `/etc/sing-box/config.json` 即可。

macOS 用 Homebrew 的服务来启动的话，读的是 Homebrew 前缀下的 `etc/sing-box/config.json`（Apple 芯片的 Mac 一般是 `/opt/homebrew/etc/sing-box/config.json`）。

## sing-box 与 mihomo 的比较

这是很多人关心的问题。两个都是优秀的代理内核，只是设计思路不同。

| 对比维度 | sing-box | mihomo（Clash Meta） |
|---------|---------|---------------------|
| 配置格式 | JSON | YAML |
| 设计思路 | 从零开发，不依赖任何现有项目 | Clash 生态的延续和增强 |
| 协议支持 | 基本相同，都覆盖了主流协议 | 基本相同 |
| 规则系统 | 基于 rule set 的模块化设计 | 兼容 Clash 规则格式，支持 rule-provider |
| 客户端生态 | 自有客户端（SFA/SFI）+ 少量第三方 | 大量 Clash 生态客户端（Verge Rev、Nyanpasu 等） |
| 订阅兼容 | 自有格式，Clash 格式需要转换 | 完全兼容 Clash 订阅格式 |
| 社区规模 | 增长中，但相对较小 | 成熟且庞大的 Clash 社区 |
| 学习曲线 | 较陡（JSON 配置需要理解完整结构） | 较缓（大量教程和现成配置可参考） |

### 怎么选

新手先通过 Clash Verge Rev 这类客户端用 mihomo 即可，生态成熟、教程多，机场支持也好。

高级用户可以选 sing-box。它的架构更现代，配置结构更清晰，适合需要深度自定义的场景。

用 iOS 的话，sing-box 的官方客户端（现在叫 sing-box MT）值得关注。

自建节点的，两个都能当服务端用，sing-box 在这方面的文档更完善。

另外，两个项目的开发者之间也有交流和互相借鉴。可以把它们看成同一个领域里的两种设计方案，按自己的需求挑吧。

## 从 Clash 迁移到 sing-box

现在用 Clash、想试试 sing-box 的话，配置里的概念大致这么对应：

| Clash 概念 | sing-box 对应 |
|-----------|-------------|
| proxies | outbounds |
| proxy-groups | outbounds（selector / urltest 类型） |
| rules | route.rules |
| rule-providers | route.rule_set |
| dns.nameserver | dns.servers |
| tun.enable | inbounds 中添加 tun 类型 |
| mixed-port | inbounds 中添加 mixed 类型 |

sing-box 没有 proxy-providers 这个概念。订阅管理由 SFA、SFI 这些客户端负责，内核本身不管订阅更新。

规则匹配逻辑也略有不同。sing-box 的一条路由规则里可以写多个条件：不同类别的条件之间是 AND 关系，同一类里的条件（比如同属目标地址的 `domain_suffix` 和 `ip_cidr`）之间是 OR，命中一个就算。Clash 的普通规则一条只写一个条件，要组合条件得用 AND、OR、NOT 这类逻辑规则。

DNS 配置也更灵活，sing-box 的 DNS 分流可以基于更多维度，包括出站标签。不过按出站标签匹配的 `outbound` 规则项，1.12.0 起已经标记为弃用了。

## 常见问题

sing-box 适合新手吗？看你怎么用。如果用 SFA、SFI 这类图形客户端，配上机场提供的 sing-box 格式订阅，上手难度和 Clash 客户端差不多。要是得自己手写 JSON 配置，门槛就高不少了。

机场不提供 sing-box 格式的订阅怎么办？可以用订阅转换服务把 Clash 格式转成 sing-box 格式；也可以换一个能解析多种订阅格式的 sing-box 系客户端，比如 Hiddify、Karing；或者继续用 Clash 生态的客户端，没必要强行迁移。

sing-box 比 mihomo 快吗？绝大多数场景下，两者的性能差异可以忽略不计。代理速度的瓶颈几乎总是在节点本身（服务器带宽、线路质量、延迟），很少卡在内核的处理速度上。所以别因为一句“性能更好”就盲目切换哦。

sing-box 是免费的吗？内核完全免费，而且开源。官方客户端 SFA 和 SFI 也是免费的（SFI 现在叫 sing-box MT，在 App Store 免费下载）。

配置文件有语法错误怎么排查？运行 `sing-box check -c config.json` 即可，它会指出语法错误和出错的位置，具体到第几行第几列。JSON 最常见的错误是多了逗号（JSON 不允许末尾逗号）和漏了引号。

## 相关资源

- [sing-box GitHub 仓库](https://github.com/SagerNet/sing-box)：项目源码和发布
- [sing-box 官方文档](https://sing-box.sagernet.org/)：完整的配置参考
- [NekoBox for Android](https://github.com/MatsuriDayo/NekoBoxForAndroid)：支持 sing-box 的 Android 客户端
- [sing-box 配置文档](https://sing-box.sagernet.org/configuration/)：各个配置模块的官方说明
