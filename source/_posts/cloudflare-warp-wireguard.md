---
title: Cloudflare WARP 与 WireGuard：免费隧道的妙用
date: 2026-05-25
updated: 2026-11-29
categories:
  - 协议与原理
tags:
  - WARP
  - WireGuard
  - Cloudflare
  - 隧道
  - IPv6
  - 解锁
index_img: /images/posts/cloudflare-warp-wireguard.png
excerpt: Cloudflare WARP 基于 WireGuard，装在 VPS 上当出口，能换成 Cloudflare 的 IP、补上缺的 IPv4 或 IPv6，缓解 ChatGPT 被拒、Google 老弹人机验证。Netflix、Disney+ 大多封了 Cloudflare IP，分流时只把 AI 和 Google 交给 WARP。
mermaid: true
---

## 前言

Cloudflare WARP 是 Cloudflare 推出的免费加密网络服务，底层用的是 WireGuard 协议。

它本身算不上传统意义上的代理工具，但在代理圈里用得很多。一般是装在海外的代理服务器上，让出口流量走 Cloudflare 的网络，换一个更干净的 IP，顺便补上 VPS 缺的 IPv6 或 IPv4。

如果你的 VPS 访问 ChatGPT 老被拒、Google 天天弹人机验证，或者机器只有 IPv4 没有 IPv6，可以先试试 WARP，反正是免费的嘛。

## WireGuard 协议简介

WARP 的底层就是 WireGuard。WireGuard 是一种比较新的 VPN 隧道协议，由 Jason Donenfeld 于 2017 年设计，2020 年正式合并进 Linux 内核。和 OpenVPN、IPSec 比起来，它的设计思路就两个字：极简。

| 对比维度 | WireGuard | OpenVPN | IPSec/IKEv2 |
|---------|-----------|---------|-------------|
| 代码行数 | ~4,000 行 | ~100,000 行 | ~400,000 行 |
| 加密套件 | 固定（Noise 框架） | 可配置（OpenSSL） | 可协商 |
| 握手速度 | 1-RTT | 多次往返 | 多次往返 |
| 协议层 | 内核层（UDP） | 用户层（TCP/UDP） | 内核层 |
| 配置复杂度 | 极低 | 中等 | 高 |
| 性能 | 极高 | 中等 | 高 |

WireGuard 的密钥交换基于 Noise 协议框架。默认的加密套件是 Curve25519 做密钥交换，ChaCha20-Poly1305 加密数据，BLAKE2s 做哈希。

这套加密套件不支持、也不需要协商，所有节点用的都是同一套。这种“不能配置”的设计，也就没有了因为配置不当带来的安全隐患。

### WireGuard 的核心概念

WireGuard 的配置其实就围绕三个东西。

Interface 是本地的隧道接口，里面放私钥和监听端口。Peer 是对端节点，里面放公钥、允许的 IP 范围（AllowedIPs）和端点地址。AllowedIPs 决定哪些流量走隧道，相当于路由规则。

一个最简的配置长这样：

```ini
[Interface]
PrivateKey = <your-private-key>
Address = 172.16.0.2/32
DNS = 1.1.1.1

[Peer]
PublicKey = <server-public-key>
Endpoint = server-ip:51820
AllowedIPs = 0.0.0.0/0, ::/0
```

`AllowedIPs = 0.0.0.0/0, ::/0` 表示所有 IPv4 和 IPv6 流量都走隧道，这就是全局代理模式。

## Cloudflare WARP 是什么

WARP 是 Cloudflare 在 WireGuard 协议的基础上做的网络服务，有几种不同的产品形态。

### WARP 客户端（1.1.1.1 App）

这是面向普通用户的免费 VPN 应用，Windows、macOS、Linux、iOS、Android 都有。它默认会把 DNS 查询发到 Cloudflare 的 1.1.1.1，并通过 WireGuard 隧道加密所有网络流量。

注意新版客户端有个变化：从 2024 年底开始，Cloudflare 逐步把 1.1.1.1 和 WARP 客户端的首选隧道协议换成了 MASQUE（跑在 HTTP/3 上），详见 [Cloudflare 的博客](https://blog.cloudflare.com/masque-now-powers-1-1-1-1-and-warp-apps-dex-available-with-remote-captures/)。WireGuard 还能用，在客户端的隧道协议设置里可以手动选。后面讲的服务器端脚本和配置，走的都还是 WireGuard。

### WARP+

WARP 的付费版。它用 Cloudflare 的 Argo 智能路由，走优化过的网络路径，延迟更低，速度也更快。

### Zero Trust（Cloudflare One）

企业级产品。它把 WARP 和访问控制、设备管理、DLP 这些安全功能整合在一起，用来替代传统的企业 VPN。

### WARP 在代理场景中的角色

在代理圈里，WARP 最常见的用途是装在服务器端，当出口优化工具用。

直接在客户端拿它翻墙就不太行了（速度和稳定性都撑不住）。

整个结构大概是这样：

```mermaid
flowchart LR
    subgraph 客户端
        A[用户设备]
    end
    
    subgraph 代理服务器
        B[Xray / sing-box] --> C[WARP 隧道]
    end
    
    subgraph Cloudflare
        D[WARP 网络] --> E[目标网站]
    end
    
    A -->|代理协议| B
    C -->|WireGuard| D
    
    style C fill:#f5a623,color:#fff
    style D fill:#5b8def,color:#fff
```

代理服务器通过 WARP 隧道，把出口流量接进 Cloudflare 的全球网络，拿到一个 Cloudflare 分配的 IP。这个 IP 通常比 VPS 的原生 IP 更“干净”（信誉更高），而且自带 IPv6。

## WARP 的用途

### 获取干净 IP

很多 VPS 的 IP 被大量代理用户用过，早就被各种服务拉进了灰名单或者黑名单。

WARP 把出口流量转到 Cloudflare 的网络上，等于换成了一个 Cloudflare 的 IP。这些 IP 同时被数百万正常用户在用，信誉度极高。

比如 ChatGPT、New Bing（现在已经改名叫 Copilot 了）这些 AI 服务封了大量 VPS IP 段，接上 WARP 之后可以正常访问；Google 搜索老弹人机验证，接上 WARP 之后会明显减少；还有些网站的反爬机制，会直接把 VPS IP 当成高风险来源。

AI 服务具体怎么查 IP，之前写过，这里不再重复，见[ChatGPT / Claude / Gemini 的 IP 策略与解锁](/posts/ai-services-unlock/)。

### IPv4/IPv6 互转

很多便宜的 VPS 只有 IPv4 没有 IPv6，或者只有 IPv6 没有 IPv4。

WARP 提供双栈支持。不管 VPS 原来是哪种网络，接上 WARP 之后，IPv4 和 IPv6 出口就都有了。

```mermaid
flowchart TB
    subgraph 仅IPv4的VPS
        A1[VPS: 仅 IPv4] --> W1[WARP]
        W1 --> B1[获得 IPv6 出口 ✓]
    end
    
    subgraph 仅IPv6的VPS
        A2[VPS: 仅 IPv6] --> W2[WARP]
        W2 --> B2[获得 IPv4 出口 ✓]
    end
    
    style W1 fill:#f5a623,color:#fff
    style W2 fill:#f5a623,color:#fff
    style B1 fill:#4a9,color:#fff
    style B2 fill:#4a9,color:#fff
```

### 解锁特定服务

有些流媒体和网络服务，会看 IP 的归属来决定给不给你用。

WARP 分配的 IP 属于 Cloudflare（AS13335），通常可以解锁 ChatGPT / OpenAI，它们对 WARP IP 比较友好；Google 学术的人机验证会少一些；部分流媒体也能解锁，要看分到的 IP 在哪个区域。

注意，WARP IP 并不能解锁所有服务。Netflix、Disney+ 这些主流流媒体，通常会检测并封锁已知的 Cloudflare IP 段。

### 绕过目标站的 IP 封锁

如果 VPS 的 IP 被某个网站封了，走 WARP 出口就能换个 IP 继续访问。

VPS IP 被 Google、OpenAI 这类服务封掉的时候，这招特别有用。

## 部署方式

在代理服务器上装 WARP 有好几种办法。一般推荐直接用一键脚本，想自己掌控每一步的，再考虑手动配置。

### fscarmen/warp 一键脚本

[fscarmen/warp](https://gitlab.com/fscarmen/warp) 是目前最流行、也最好用的 WARP 一键部署脚本。

它支持多种 Linux 发行版，依赖安装、WireGuard 内核模块加载、WARP 账户注册这些麻烦事，脚本都会自动处理。

```bash
# 下载并运行脚本
wget -N https://gitlab.com/fscarmen/warp/-/raw/main/menu.sh && bash menu.sh
```

运行之后是一个交互式菜单。

WARP 可以按 WireGuard 的方式装（内核级的 WireGuard 或者用户态的 wireguard-go，两种都支持的系统可以用 `k` 参数切换），也可以装官方的 WARP Linux Client。网络可以选 IPv4 only、IPv6 only 或者双栈。有 WARP+ License Key 的话也可以填进去，速度会好一些。脚本还会自动识别系统环境和网络状况，选一个最合适的方案。

另外，WARP-GO 模式用的是同一个仓库里单独的 `warp-go.sh` 脚本。

常用操作也可以直接带参数运行：

```bash
# 安装 WARP 双栈（IPv4 + IPv6）
bash menu.sh 4

# 仅安装 IPv6 WARP（给仅 IPv4 的 VPS 添加 IPv6 出口）
bash menu.sh 6

# 仅安装 IPv4 WARP（给仅 IPv6 的 VPS 添加 IPv4 出口）
bash menu.sh 4

# 查看 WARP 状态
bash menu.sh s

# 卸载 WARP
bash menu.sh u
```

注意上面的注释有两处和项目 README 对不上，以 README 为准：双栈的参数是 `d`，也就是 `bash menu.sh d`，`4` 是 IPv4 单栈。`s` 是设置 IPv4 / IPv6 的优先级（`s 4`、`s 6`、`s d`），README 里没有单独查看状态的参数，不带参数运行 `bash menu.sh` 会进入菜单。

推荐它是因为维护活跃，一直在跟进 Cloudflare WARP 的变化；Debian、Ubuntu、CentOS、Alpine、Arch 等主流发行版几乎都支持；KVM、OpenVZ、LXC 这些 VPS 虚拟化环境的差异也会自动处理。

它会按 Linux 版本和虚拟化方式自动选 WireGuard 的实现，内核不支持 WireGuard 模块的时候，会自动换成用户态的方案。交互式菜单和命令行参数都有，新手老手都能用。

### 手动配置 WireGuard

如果你更喜欢自己掌控每一步，也可以直接用 WireGuard 连 Cloudflare 的 WARP 网络。

先注册一个 WARP 账户，拿到 WireGuard 的配置参数。这里可以用 [warp-reg](https://github.com/badafans/warp-reg) 这类工具：

```bash
# 使用 warp-reg 注册账户
./warp-reg
```

注册完会拿到私钥、对端公钥、IPv4/IPv6 地址和端点信息。

然后写 WireGuard 配置，私钥和地址按注册结果填即可：

```ini
[Interface]
PrivateKey = <从注册结果获取>
Address = 172.16.0.2/32, fd01:5ca1:ab1e:xxxx:xxxx:xxxx:xxxx:xxxx/128
DNS = 1.1.1.1
MTU = 1280

[Peer]
PublicKey = bmXOC+F1FxEMF9dyiK2H5/1SUtzH0JuVo51h2wPfgyo=
AllowedIPs = 0.0.0.0/0, ::/0
Endpoint = engage.cloudflareclient.com:2408
```

这份配置的 AllowedIPs 也是全局的。

**手动配置时记得先把 SSH 排除在隧道外面，不然启动隧道之后可能直接连不上服务器。**

具体做法见文末的常见问题。

最后启动隧道，再看一下状态。配置文件要放在 `/etc/wireguard/warp.conf`，`wg-quick` 才认得 `warp` 这个名字：

```bash
# 启动 WireGuard
wg-quick up warp

# 查看状态
wg show
```

### WARP-GO（用户态方案）

有些 VPS 不支持 WireGuard 内核模块，比如某些 OpenVZ 虚拟化的机器，这时可以用 WARP-GO 这种用户态实现。

WARP-GO 是第三方实现，由 CoiaPrant 和 ProjectWARP 团队开发，项目地址是 [ProjectWARP/warp-go](https://gitlab.com/ProjectWARP/warp-go)。fscarmen/warp 仓库里有对应的一键脚本，运行 `wget -N https://gitlab.com/fscarmen/warp/-/raw/main/warp-go.sh && bash warp-go.sh` 即可。它的参数比 menu.sh 少一些，`4`、`6`、`d`、`u` 这些常用的都有。

menu.sh 这边也有兜底：内核方案拿不到 WARP IP 时，它会回退到用户态的 wireguard-go 再试一次。

## 代理软件集成 WARP

### Xray-core 出站配置

在 Xray-core 里，可以加一个绑定 WARP 接口的出站，再用路由规则把特定流量指过去：

```json
{
  "outbounds": [
    {
      "protocol": "freedom",
      "tag": "direct",
      "settings": {}
    },
    {
      "protocol": "freedom",
      "tag": "warp",
      "settings": {
        "domainStrategy": "UseIPv6"
      },
      "streamSettings": {
        "sockopt": {
          "interface": "warp"
        }
      }
    }
  ],
  "routing": {
    "rules": [
      {
        "type": "field",
        "domain": [
          "openai.com",
          "chat.openai.com",
          "ai.com"
        ],
        "outboundTag": "warp"
      },
      {
        "type": "field",
        "domain": [
          "google.com",
          "googleapis.com"
        ],
        "outboundTag": "warp"
      }
    ]
  }
}
```

这个配置的意思是：访问 OpenAI 和 Google 的流量从 WARP 接口出去（用的是 Cloudflare 的 IP），其他流量直连。

### sing-box 出站配置

sing-box 的思路一样，用一个 direct 出站绑定 WARP 的网卡，再写路由规则：

```json
{
  "outbounds": [
    {
      "type": "direct",
      "tag": "direct"
    },
    {
      "type": "direct",
      "tag": "warp-out",
      "bind_interface": "warp",
      "inet6_bind_address": "::"
    }
  ],
  "route": {
    "rules": [
      {
        "domain_suffix": ["openai.com", "ai.com"],
        "outbound": "warp-out"
      }
    ]
  }
}
```

### WireGuard 出站（无需系统级 WARP）

sing-box 和 Xray-core 都内置了 WireGuard 出站，可以不在系统层面装 WARP，直接在代理软件里建一条 WireGuard 隧道连 Cloudflare。

下面是 sing-box 的 WireGuard 出站示例：

```json
{
  "type": "wireguard",
  "tag": "warp-wg",
  "server": "engage.cloudflareclient.com",
  "server_port": 2408,
  "local_address": [
    "172.16.0.2/32",
    "fd01:5ca1:ab1e:xxxx::/128"
  ],
  "private_key": "<your-private-key>",
  "peer_public_key": "bmXOC+F1FxEMF9dyiK2H5/1SUtzH0JuVo51h2wPfgyo=",
  "mtu": 1280
}
```

这种方式的好处是不依赖系统的 WireGuard 支持，缺点是性能比内核级方案略低一点。

注意这是 sing-box 的旧写法。sing-box 1.11.0 起 WireGuard 出站已经弃用，改由 endpoint 代替，1.13.0 起旧的出站已经移除了。新版本要按[官方的弃用和迁移说明](https://sing-box.sagernet.org/deprecated/)改成 endpoint 的写法，私钥、地址、对端公钥这些参数照样要填。

## WARP 链式代理（Warp-in-Warp）

在一些极端场景下，单层 WARP 分到的 IP 还是不满足需求，比如分到了一个信誉不好的 Cloudflare IP 段。

这时候有人会用 WARP 链式代理，在一层 WARP 里面再套一层 WARP。第三方项目 [warp-plus](https://github.com/bepass-org/warp-plus) 就带了这个模式（`--gool` 参数，项目主要面向伊朗用户）。它的 README 说，把两个 WARP 实例串起来，可以换出口位置、绕过地区限制。

不过这只是项目自己的说法。Cloudflare 的官方文档里没找到这种用法的说明，只说 WARP 给的 IP 代表你的大致位置。第二层出来的 IP 会不会变、会变到哪个地区，都没有官方说法，只能自己试。

示意如下（图里的“不同的 Cloudflare IP”是这种方案想要的效果，不保证一定能拿到）：

```mermaid
flowchart LR
    A[代理服务器] --> B[WARP 第一层]
    B --> C[Cloudflare 网络]
    C --> D[WARP 第二层]
    D --> E[不同的 Cloudflare IP]
    E --> F[目标网站]
    
    style B fill:#f5a623,color:#fff
    style D fill:#7b61ff,color:#fff
```

fscarmen/warp 脚本的参数里没有现成的 Warp-in-Warp 选项。README 里提到链式代理的，只有一个手动模板（拿来解锁 ChatGPT 的）：在 Xray 里用已经注册好的 WARP 账户建一个 wireguard 出站，再让 freedom 出站通过 `proxySettings` 走它。这个模板只套了一层 WARP，真要套两层，得照这个思路自己写配置。不过一般情况下单层 WARP 就够了，链式方案等有特殊需求再折腾吧。

链式代理的一般原理，见[代理链与链式代理](/posts/proxy-chain/)。

## WARP 的局限性

### 不适合直接翻墙

WARP 没法拿来直接翻墙。它虽然提供加密隧道，但 Cloudflare 的 WARP 端点（engage.cloudflareclient.com）在中国大陆的连通性很差。

在大陆直接用 WARP 客户端，通常要么连不上，要么慢得没法用。WARP 的正确用法是装在海外的代理服务器上，别装在客户端。

### IP 地址不固定

WARP 分到的 IP 可能会变。官方客户端也没法选地区，[Cloudflare 的 FAQ](https://developers.cloudflare.com/warp-client/known-issues-and-faq/) 说 WARP 给的 IP 代表你的大致位置（装在服务器上，一般就是服务器附近）。

fscarmen/warp 脚本能做的是反复换 IP 碰运气。`warp i` 会不停更换 WARP IP，直到拿到能解锁 Netflix 的 IP，后面还可以带上想要的 Netflix 地区（README 里的例子是 `warp i jp`，刷日本 Netflix）。要刷多久说不准，README 建议放在 screen 或 nohup 下后台跑。

如果你需要一个稳定的特定地区 IP（比如日本 IP 解锁日区服务），WARP 就不是最佳选择了。

### 流媒体解锁能力有限

Cloudflare 的 IP 被大量用户共享，Netflix、Disney+ 这些主流流媒体，已经把大部分 Cloudflare IP 段拉进了封锁名单。

所以 WARP 主要适合解锁 AI 服务（ChatGPT 等），拿来解锁流媒体效果有限。

### 增加一跳延迟

走 WARP 出口的流量多了一跳，要从代理服务器先到 Cloudflare 的网络，延迟会多 10-30ms。

对延迟敏感的场景，建议只给需要的流量开 WARP，别全局走 WARP。

## 和代理搭配使用

### 精确分流

别让所有流量都走 WARP。用代理软件的路由规则，只让需要干净 IP 的流量（AI 服务、Google 这些）走 WARP，其他的直连：

```mermaid
flowchart TB
    A[代理服务器接收到流量] --> B{目标是否需要干净 IP?}
    B -->|是: OpenAI, Google 等| C[走 WARP 出口]
    B -->|否: 其他网站| D[直接出口]
    
    C --> E[Cloudflare IP 访问]
    D --> F[VPS 原生 IP 访问]
    
    style C fill:#f5a623,color:#fff
    style D fill:#4a9,color:#fff
```

### 定期检查 WARP 状态

WARP 连接可能因为各种原因断掉，建议加一个定时任务检查一下。

下面这行放进 crontab，每 5 分钟通过 warp 接口 ping 一次 1.1.1.1，ping 不通就把 warp 接口重启一遍：

```bash
# 检查 WARP 是否正常（crontab 每 5 分钟检查一次）
*/5 * * * * ping -c 2 -W 3 -I warp 1.1.1.1 > /dev/null 2>&1 || (wg-quick down warp && wg-quick up warp)
```

### WARP 端点的选择

Cloudflare WARP 有好几个端点地址和端口可以选。

域名端点 engage.cloudflareclient.com 用的是 2408 端口。IPv4 地址有 162.159.193.1 和 162.159.192.1，这两个的端口有 2408、500、1701、4500 可选。IPv6 地址有 [2606:4700:d0::a29f:c001] 和 [2606:4700:d1::a29f:c101]，端口都是 2408。

如果默认端点连得不稳定，就换其他端点或者端口试试吧（WireGuard 配置里改 Endpoint 那一行即可）。

## 常见问题

WARP 和代理服务器一起用会冲突吗？一般不会，但路由规则要配对。要保证代理服务器自己的入站流量不走 WARP，只有出站到特定目标的流量才走 WARP。fscarmen/warp 脚本安装的时候会自动处理路由配置，避免出现“把自己锁在外面”的情况。

WARP 和 WARP+ 差别大吗？拿来做代理服务器出口的话，差别不大。WARP+ 的 Argo 智能路由主要优化的是客户端到 Cloudflare 网络这一段，而代理服务器本身的网络条件一般就不错。免费的 WARP 足够满足大多数需求了。

为什么装完 WARP，SSH 就断了呢？一般是 WARP 的路由规则把 SSH 连接的路由也覆盖了。fscarmen/warp 脚本会自动处理这个问题；如果是手动装的，需要确保 SSH 流量不走 WARP 隧道，办法是在 WireGuard 配置里把 SSH 相关的 IP 排除出去。

OpenVZ/LXC 虚拟化的 VPS 能用 WARP 吗？可以。OpenVZ/LXC 不支持加载内核模块，所以用不了内核版的 WireGuard，但可以用 WARP-GO 或者 wireguard-go 这类用户态方案。fscarmen/warp 脚本会自动检测虚拟化类型，选合适的方案。

## 相关链接

- [fscarmen/warp](https://gitlab.com/fscarmen/warp)：最好用的 WARP 一键部署脚本
- [Cloudflare WARP 官方页面](https://1.1.1.1/)：WARP 客户端下载
- [WireGuard 官方网站](https://www.wireguard.com/)：WireGuard 协议文档
- [Xray-core](https://github.com/XTLS/Xray-core)：支持 WireGuard 出站的代理内核
- [sing-box](https://github.com/SagerNet/sing-box)：支持 WireGuard 的代理内核（新版本里是 endpoint）
