---
title: 代理链与链式代理：多层跳转的原理和配置
date: 2026-05-25
updated: 2026-11-29
categories:
  - 进阶技巧
tags:
  - 代理链
  - 链式代理
  - 多跳
  - 安全
  - 隐私
index_img: /images/posts/proxy-chain.png
excerpt: "mihomo 的 relay 组从 v1.19.17 起移除，Xray 也删了出站的 proxySettings，照旧写法配置会直接加载不起来，现在分别改用 dialer-proxy 和 sockopt.dialerProxy，sing-box 用 detour。链超过三层，延迟越加越大，安全收益却越来越小。"
mermaid: true
---

## 前言

代理链（Proxy Chain）就是把多个代理服务器串起来，流量依次经过每一层代理，最后才到达目标网站。机场常见的“中转节点”，其实也算一种代理链。

想自己串一条链的话，几个内核的写法各不相同，方向还很容易写反。另外 mihomo 的 relay 组和 Xray 的 `proxySettings` 现在都已经移除了，照着旧写法抄会直接报错。

## 代理链的结构

最基本的代理架构里，流量路径是这样的：

```
客户端 → 代理服务器 → 目标网站
```

代理链则是在中间多加几个代理节点：

```
客户端 → 代理 A → 代理 B → (代理 C → ...) → 目标网站
```

每个代理节点只知道自己的上游和下游是谁，不知道完整的链路。这样就没有哪一个节点能掌握完整的通信信息，这也是代理链最主要的价值。

```mermaid
flowchart LR
    A[客户端<br/>知道: A的地址] --> B[代理 A<br/>知道: 客户端IP + B的地址]
    B --> C[代理 B<br/>知道: A的IP + C的地址]
    C --> D[代理 C<br/>知道: B的IP + 目标地址]
    D --> E[目标网站<br/>知道: C的IP]
    
    style A fill:#5b8def,color:#fff
    style B fill:#f5a623,color:#fff
    style C fill:#7b61ff,color:#fff
    style D fill:#4a9,color:#fff
```

拿上图这条三层的链来说：代理 A 知道客户端的真实 IP，但不知道你最终访问的是什么网站；代理 C 知道访问的目标网站，但不知道客户端的真实 IP；代理 B 既不知道客户端 IP，也不知道目标网站；目标网站只看得到代理 C 的 IP。

## 代理链的用途

### 增强匿名性

单层代理的问题在于，代理服务器手里有全部的信息。它既知道你是谁（客户端 IP），也知道你在访问什么（目标地址）。

如果这台代理服务器被攻破、被传唤，或者运营者本身就不可信，你的隐私就完全暴露了。

代理链把这些信息分散到多个节点上。就算其中一个节点被攻破，攻击者也拿不到完整的通信信息。

Tor（洋葱路由）的基本原理就是这个：通过入口节点、中间节点、出口节点三层代理，实现匿名通信。

### 绕过多层封锁

有些网络环境存在好几层封锁。比如第一层是公司或学校的内网防火墙，封掉了大部分代理协议的端口；第二层是 GFW，封锁国际出口的代理流量。

单个代理可能只能突破其中一层，用代理链就可以一层一层地突破：

```mermaid
flowchart LR
    subgraph 内网
        A[客户端] --> B[内网代理<br/>突破内网防火墙]
    end
    
    subgraph 境内
        B --> C[境内中转<br/>优化国际出口]
    end
    
    subgraph 境外
        C --> D[境外代理<br/>突破 GFW]
    end
    
    D --> E[目标网站]
    
    style B fill:#f5a623,color:#fff
    style C fill:#7b61ff,color:#fff
    style D fill:#4a9,color:#fff
```

### 中转与落地分离

这是代理服务里最常见的链式架构：把“中转”和“落地”放到不同的服务器上。

中转服务器放在线路好的位置（比如 CN2 GIA 线路的 VPS），负责优化客户端到境外这一段的传输路径。

落地服务器放在目标服务所在的地区（比如日本、美国），负责最后去访问目标网站。

```mermaid
flowchart LR
    A[客户端<br/>中国大陆] -->|CN2 GIA| B[中转服务器<br/>香港/日本]
    B -->|内网/优化线路| C[落地服务器<br/>美国]
    C --> D[Netflix / ChatGPT]
    
    style B fill:#f5a623,color:#fff
    style C fill:#4a9,color:#fff
```

这样中转可以挑线路最好的位置（但可能没有解锁能力），落地可以挑能解锁的位置（但线路可能一般），两边取长补短。

### IP 漂白

代理的出口 IP 被目标服务封了的话，可以在后面再加一层代理，换一个 IP 出去：

```
客户端 → 主代理（IP被封） → WARP/另一个代理 → 目标网站（看到新IP）
```

之前写过的 WARP 用法就是这种做法的一个特例：WARP 相当于一种特殊的“第二层代理”（部署方法见 [Cloudflare WARP 与 WireGuard](/posts/cloudflare-warp-wireguard/)）。

## 代理链的类型

### 静态链（Static Chain）

链路里的每个节点都提前配好，每次连接都走同一条路径。这是最简单、也最常见的方式。

```
客户端 → 固定代理A → 固定代理B → 目标
```

好处是配置简单、延迟稳定。缺点是路径固定，链上哪个节点出了问题，整条链就断了。

### 动态链（Dynamic Chain）

链路里的某些节点可以动态选择。某个节点不可用时，自动跳到下一个可用的节点。

```
客户端 → 代理A → 代理B(不可用,跳过) → 代理C → 目标
```

好处是容错性好。缺点是配置复杂，链路长度也不固定。

### 随机链（Random Chain）

每次连接都随机挑不同的中间节点，追踪起来更难。

```
连接1: 客户端 → A → D → 目标
连接2: 客户端 → B → C → 目标
连接3: 客户端 → A → C → 目标
```

好处是最难追踪。缺点是延迟不稳定，有些组合可能会很慢。

## 在代理软件里配置代理链

### mihomo：relay 与 dialer-proxy

Clash 系的内核原来是通过 `proxy-groups` 的 `relay` 类型来实现代理链的：

```yaml
proxies:
  - name: "中转-香港"
    type: trojan
    server: hk-relay.example.com
    port: 443
    password: password1
    sni: hk-relay.example.com

  - name: "落地-美国"
    type: vless
    server: us-exit.example.com
    port: 443
    uuid: your-uuid
    network: tcp
    tls: true
    reality-opts:
      public-key: your-public-key
      short-id: abcd1234
    client-fingerprint: chrome

proxy-groups:
  - name: "链式代理"
    type: relay
    proxies:
      - "中转-香港"
      - "落地-美国"
```

relay 类型会让流量按照 proxies 列表的顺序，依次经过每个代理节点。上面的配置相当于：

```
客户端 → 中转-香港 → 落地-美国 → 目标网站
```

链里每个节点都要能被上一个节点连上：第一个节点（中转-香港）要能从客户端直接连上，最后一个节点（落地-美国）要能访问目标网站，落地-美国本身也要能被中转-香港连上。

链越长延迟越高，一般不建议超过 3 层。

注意，上面这种 relay 写法只适用于旧内核。mihomo 在 v1.18.6 把 relay 组标记为弃用，v1.19.17 起彻底移除。

**新内核读到 `type: relay` 会直接报错，整份配置都加载不起来。**

现在的写法是在节点上写 `dialer-proxy`，意思是“连这个节点之前，先经过另一个节点或策略组”。对应上面的例子，我们把 relay 组删掉，在“落地-美国”这个节点上加一行 `dialer-proxy: "中转-香港"`，再在策略组里选它即可，效果一样（批量设置和迁移的写法见 [mihomo 配置文件逐段详解](/posts/mihomo-config-anatomy/)）。

如果中转用的是机场的订阅节点，mihomo 文档还建议：自建的落地节点没有特殊需求的话，别用 Hysteria2、TUIC、WireGuard 这类 UDP 协议，也别用 Reality、ShadowTLS 这类 TLS 伪装协议（订阅节点可能过不去），选 SS（AEAD）或者 VMess 这种最简单的就行。

### sing-box：detour

sing-box 通过出站（outbound）之间的嵌套来实现代理链：

```json
{
  "outbounds": [
    {
      "type": "trojan",
      "tag": "relay-hk",
      "server": "hk-relay.example.com",
      "server_port": 443,
      "password": "password1",
      "tls": {
        "enabled": true,
        "server_name": "hk-relay.example.com"
      },
      "detour": "exit-us"
    },
    {
      "type": "vless",
      "tag": "exit-us",
      "server": "us-exit.example.com",
      "server_port": 443,
      "uuid": "your-uuid",
      "tls": {
        "enabled": true,
        "reality": {
          "enabled": true,
          "public_key": "your-public-key",
          "short_id": "abcd1234"
        }
      }
    }
  ]
}
```

`detour` 是 sing-box 的拨号字段，官方文档的解释是“上游出站的 tag”。放在这里，就是 `relay-hk` 的流量会通过 `exit-us` 发出：它去连香港的服务器之前，要先经过 `exit-us`。

所以按上面这样写，流量交给 `relay-hk` 时，实际路径是：客户端 → exit-us（美国）→ relay-hk（香港）→ 目标网站，目标网站看到的是香港的 IP。和前面 Clash 的例子正好反过来了，写的时候留意一下哦。

想要香港进、美国出，`detour` 应该写在 `exit-us` 上，填 `relay-hk`，然后在路由里把流量交给 `exit-us`。

### Xray-core：proxySettings 与 dialerProxy

Xray-core 原来是通过出站的 `proxySettings` 实现出站链的：

```json
{
  "outbounds": [
    {
      "tag": "relay-hk",
      "protocol": "trojan",
      "settings": {
        "servers": [{
          "address": "hk-relay.example.com",
          "port": 443,
          "password": "password1"
        }]
      },
      "streamSettings": {
        "security": "tls",
        "tlsSettings": {
          "serverName": "hk-relay.example.com"
        }
      },
      "proxySettings": {
        "tag": "exit-us"
      }
    },
    {
      "tag": "exit-us",
      "protocol": "vless",
      "settings": {
        "vnext": [{
          "address": "us-exit.example.com",
          "port": 443,
          "users": [{
            "id": "your-uuid"
          }]
        }]
      },
      "streamSettings": {
        "security": "reality",
        "realitySettings": {
          "serverName": "www.microsoft.com",
          "publicKey": "your-public-key",
          "shortId": "abcd1234"
        }
      }
    }
  ]
}
```

`proxySettings.tag` 指定这个出站的流量要先经过哪个出站节点，方向和 sing-box 的 `detour` 一样，所以这份配置同样是先到美国、再到香港。

另外，Xray-core 从 v26.9.9（2026-09）起已经移除了出站的 `proxySettings`，配置里还写着它的话，新版本会报错、加载不了。

现在要改用 `streamSettings.sockopt.dialerProxy`，填的是另一个出站的 tag，这个出站的连接会通过它发出（见 [Xray 文档：sockopt](https://xtls.github.io/config/transports/sockopt.html)）。想要香港进、美国出，就在 `exit-us` 的 sockopt 里把 dialerProxy 填成 `relay-hk`。

## 中转与落地的实际架构

在机场（代理服务提供商）的实际运营里，中转加落地是最常见的代理链形式。

### 隧道中转

中转服务器和落地服务器之间通过转发或者加密隧道直连，常见的方案有这几种：

| 中转方式 | 原理 | 优点 | 缺点 |
|---------|------|------|------|
| iptables 端口转发 | 直接在内核层面转发数据包 | 性能最高，配置简单 | 无加密，功能简单 |
| gost 隧道 | 通过 gost 建立加密隧道 | 灵活性高，支持多种协议 | 需要额外部署 |
| WireGuard 隧道 | 建立 VPN 隧道互联 | 加密、内核级性能 | 配置稍复杂 |
| 专线（IPLC/IEPL） | 运营商提供的国际专线 | 最稳定，不经过 GFW | 价格最贵 |

iptables 端口转发、gost、WireGuard 这几种中转方式的原理和取舍之前写过，这里不再重复，见 [端口转发与中转](/posts/port-forwarding-relay/)。

### IPLC/IEPL 专线中转

IPLC（国际私有租用线路）和 IEPL（国际以太网专线）是最高端的中转方案。

它们的流量不走公共互联网（所以也不经过 GFW），直接在运营商的内部网络里传输：

```mermaid
flowchart LR
    subgraph 公网中转
        A1[客户端] -->|经过 GFW| B1[境外代理]
    end
    
    subgraph 专线中转
        A2[客户端] --> C2[境内入口]
        C2 -->|IPLC 专线<br/>不经过 GFW| D2[境外出口]
    end
    
    B1 --> E[目标网站]
    D2 --> E
    
    style C2 fill:#f5a623,color:#fff
    style D2 fill:#4a9,color:#fff
```

IPLC/IEPL 的好处是延迟极低、十分稳定（不受 GFW 影响），缺点是价格比公网方案高得多，毕竟是运营商的专线嘛。专线和其他线路的区别见 [直连 vs 中转 vs CDN](/posts/line-types-explained/)。

## 性能影响

代理链每多一层，延迟就会多一些。

### 延迟计算

```
总延迟 ≈ Σ(客户端到代理1) + Σ(代理1到代理2) + ... + Σ(代理N到目标)
```

以一个典型的两层链为例：客户端到香港中转 40ms，香港中转到美国落地 130ms，美国落地到目标网站 10ms，加起来总延迟大约 180ms。

相比直连美国（约 160ms），多了大约 20ms。但中转用的是优化线路，实际体验可能反而更好：优化线路丢包率低、带宽高，往往能弥补多出来的这点延迟。

### 带宽瓶颈

代理链的带宽受限于链里最慢的那一段。比如中转线路带宽有 500Mbps，但落地服务器只有 100Mbps，那整条链最多也就跑 100Mbps。

### 层数建议

日常使用不超过 2 层（中转 + 落地）。有高匿名需求的，可以用 3 层（Tor 的标准配置）。

不建议超过 3 层，多出来的层数带来的安全收益越来越小，延迟代价却越来越大。

## 安全考量

### 信任链问题

代理链的安全性，取决于链里最不可信的那个节点。

如果攻击者同时控制了链的入口和出口节点，就可以通过流量关联分析（traffic correlation）把两头的流量对应起来，匿名性也就破了。

这是 Tor 网络的已知弱点：攻击者如果运营了大量的入口节点和出口节点，就有一定概率同时控制同一条链路的两端。

### 每一层都要加密

代理链里的每一层都应该使用独立的加密。

**链里哪一段没有加密，经过这一段的流量就会暴露给这个节点的运营者，以及网络上的任何监听者。**

实际配置的时候，用 VLESS + Reality、Trojan 这类本身就带 TLS 加密的协议，每一层就都有独立的加密保护。

### 日志风险

链里的每个节点都可能记录连接日志。单个节点的日志就算不包含完整信息，多个节点的日志合起来分析，仍然可能还原出完整的通信链路。

所以代理链也算不上万能的安全方案，尽量选信誉好、明确声明不保留日志的服务商和节点。

## 常见问题

代理链是越长越安全吗？不一定，2-3 层通常就够了。链再长，延迟和复杂度都会上去，安全收益却越来越小。而且链越长，出故障的点也越多。

机场的“中转节点”算代理链吗？算。机场的中转节点就是一种两层代理链：你的流量先到中转服务器（通常在境内或香港），再到落地服务器（目标地区）。

能不能把不同机场的节点串起来？技术上可以（旧内核用 Clash 的 relay 类型，新内核用 `dialer-proxy`），但一般没有必要。不同机场的节点之间，连接质量很难保证，可能会很慢或者不稳定。

代理链和 VPN 多跳是一回事吗？原理差不多，实现方式不一样。VPN 多跳一般是同一家 VPN 服务商的多台服务器串起来，用的是统一的 VPN 协议。代理链更灵活，可以混着用不同的代理协议和不同的服务商。

## 相关链接

- [mihomo 文档 - Proxy Groups](https://wiki.metacubex.one/config/proxy-groups/)：relay 代理组配置（v1.19.17 起已移除）
- [mihomo 文档 - dialer-proxy](https://wiki.metacubex.one/config/proxies/dialer-proxy/)：relay 的替代写法和迁移示例
- [sing-box 文档 - Outbound](https://sing-box.sagernet.org/configuration/outbound/)：detour 链式出站
- [Xray-core 文档](https://xtls.github.io/)：proxySettings（已移除）和 sockopt.dialerProxy 链式配置
- [Tor 项目](https://www.torproject.org/)：三层洋葱路由的参考实现
