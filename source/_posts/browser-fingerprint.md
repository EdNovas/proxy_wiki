---
title: 浏览器指纹与隐私防护：代理之外的追踪手段
date: 2026-05-25
updated: 2026-11-29
categories:
  - 隐私与安全
tags:
  - 浏览器指纹
  - 隐私
  - WebRTC
  - Canvas
  - 反追踪
index_img: /images/posts/browser-fingerprint.webp
excerpt: 挂上代理只换掉了 IP，Canvas、WebGL、字体这些浏览器指纹照样能认出你，WebRTC 还可能漏出真实 IP。客户端里的 client-fingerprint 只伪装到代理服务器那一段，网站看到的仍是浏览器自己的 TLS 指纹。
mermaid: true
---

## 前言

很多人以为挂上代理就算匿名上网了：真实 IP 藏起来了，网站就不知道你是谁。

但网站认人不光靠 IP。现在的网站可以靠浏览器指纹（Browser Fingerprint），在不看 IP、不用 Cookie 的情况下，照样追踪和识别用户。代理在隐私上能管到哪一步，之前单独写过，见[代理能做什么、不能做什么](/posts/privacy-boundaries/)。

## 浏览器指纹的原理

浏览器指纹，就是把浏览器和设备的各种技术特征收集起来，拼成一个能认出你的标识。

和人的指纹一个道理：单看某一个特征并不唯一，好几个特征凑在一起，就能把一个人认出来。

一个普通的浏览器，会暴露下面这些信息：

```mermaid
mindmap
  root((浏览器指纹))
    基础信息
      User-Agent 字符串
      浏览器语言
      时区
      屏幕分辨率
      色深
      平台(OS)
    高级指纹
      Canvas 指纹
      WebGL 指纹
      AudioContext 指纹
      字体列表
    网络特征
      WebRTC IP 泄露
      HTTP/2 指纹
      TLS 指纹(JA3/JA4)
    行为特征
      鼠标移动模式
      键盘输入节奏
      触摸屏特征
      滚动行为
```

EFF（电子前哨基金会）2010 年做过一个研究，把这类特征组合起来，83.6% 的浏览器可以被唯一识别。装了 Flash 或 Java 插件的浏览器里，这个比例高达 94.2%（这两样插件现在早就淘汰了）。

## 主要的指纹维度

### User-Agent

这是最基础的一项。User-Agent 字符串里写着浏览器名称、版本号、操作系统这些信息，比如：

```
Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36
```

从这一串里能看出：操作系统是 Windows 10 64位（Windows 11 的 UA 里写的也是 NT 10.0，光看 UA 分不出来），浏览器是 Chrome 125，渲染引擎是 Blink（字符串里写的是 AppleWebKit）。

UA 和代理也有点关系。很多代理客户端会在 TLS 握手时用 `client-fingerprint: chrome` 模拟 Chrome 的 TLS 指纹（比如 VLESS+Reality）。不过它只管你到代理服务器这一段，是给 GFW 看的。

网站那边看到的 UA 和 TLS 指纹，都还是你浏览器自己的。所以平时用 Firefox、客户端里填 chrome，网站并不会看到两者对不上，原因见后面 TLS 指纹那一节。

### Canvas 指纹

Canvas 是 HTML5 的绘图 API。不同的浏览器、操作系统、GPU 渲染同一段绘图指令，出来的像素会有一点点差别，这点差别就是 Canvas 指纹。

网站拿 Canvas 指纹的代码，大概是这样：

```javascript
// 网站用来获取 Canvas 指纹的典型代码
const canvas = document.createElement('canvas');
const ctx = canvas.getContext('2d');
ctx.textBaseline = 'top';
ctx.font = '14px Arial';
ctx.fillStyle = '#f60';
ctx.fillRect(125, 1, 62, 20);
ctx.fillStyle = '#069';
ctx.fillText('BrowserFP', 2, 15);
// 将 canvas 转为数据并哈希，得到指纹
const fingerprint = canvas.toDataURL();
```

每台设备渲染出来的像素数据都略有不同（GPU 驱动、字体渲染引擎、抗锯齿算法都不一样），所以同样的绘图指令，算出来的哈希值也不一样，这个值就是你的 Canvas 指纹。

### WebGL 指纹

和 Canvas 指纹类似，只是换成了 WebGL（3D 图形）API，能暴露的硬件信息更多：GPU 渲染器名称（比如“ANGLE (NVIDIA GeForce RTX 4080)”）、GPU 厂商、支持的 WebGL 扩展列表、着色器精度。

这几项凑在一起，可以把你的设备认得非常准。

### AudioContext 指纹

浏览器的音频引擎处理同一段音频数据，也会因为硬件和软件的差异，输出一点点不同的结果。AudioContext 指纹就是靠分析这些差异来认设备。

### 字体指纹

网站可以用 JavaScript 检测系统里装了哪些字体。不同操作系统预装的字体不一样，用户自己也可能装了额外的字体，所以字体列表的组合是一个很强的识别特征。

### 屏幕与硬件信息

屏幕宽高、色深、CPU 核心数、内存、触摸点数这些，几行 JavaScript 就能读到：

```javascript
// 网站可以获取的屏幕/硬件信息
screen.width         // 屏幕宽度
screen.height        // 屏幕高度
screen.colorDepth    // 色深
navigator.hardwareConcurrency  // CPU 核心数
navigator.deviceMemory         // 设备内存（GB）
navigator.maxTouchPoints       // 触摸点数
```

## WebRTC：最危险的泄露源

### WebRTC 的作用

WebRTC（Web Real-Time Communication）是浏览器内置的实时通信技术，视频通话、语音通话、文件传输这类点对点通信都靠它。

为了能和对方直接连上，WebRTC 要收集本机所有网络接口的信息，包括本地 IP 地址和公网 IP 地址。

### WebRTC 泄露原理

问题就出在这里：WebRTC 发现 IP 的这套机制会绕过代理设置。就算你配了 HTTP 代理或 SOCKS 代理，WebRTC 还是可能通过 STUN 服务器拿到你的真实公网 IP。

```mermaid
flowchart TB
    subgraph 期望的行为
        A1[浏览器] -->|所有流量| B1[代理服务器]
        B1 --> C1[目标网站]
        C1 --> D1[看到: 代理IP ✓]
    end
    
    subgraph WebRTC泄露
        A2[浏览器] -->|普通流量| B2[代理服务器]
        A2 -->|WebRTC STUN| E2[STUN 服务器]
        E2 -->|返回真实IP| A2
        A2 -->|WebRTC 数据通道| C2[目标网站]
        C2 --> D2[看到: 真实IP ✗]
    end
    
    style D1 fill:#4a9,color:#fff
    style D2 fill:#e74c3c,color:#fff
```

**系统代理和浏览器里的代理设置，通常管不到 WebRTC 的 STUN 请求。**

这些请求直接从网卡发出去，不走代理。浏览器代理设置那篇也提过这一点，见[浏览器代理设置](/posts/browser-proxy/)。

### WebRTC 泄露的检测

打开 [browserleaks.com/webrtc](https://browserleaks.com/webrtc) 或者 [ipleak.net](https://ipleak.net/)，就能看到浏览器有没有 WebRTC 泄露。

挂着代理，这些网站还能显示你的真实 IP，那就是漏了。

### WebRTC 泄露的防护

最彻底的办法是用 TUN 模式。TUN 模式会在系统层面建一张虚拟网卡，所有流量（包括 WebRTC）都会被强制交给代理客户端。

注意前提是 STUN 请求按规则走了代理，规则要是把它分到了直连，照样会漏。

Clash Verge、sing-box 这些客户端都支持 TUN 模式，它和系统代理的区别见[TUN 模式与系统代理](/posts/tun-vs-system-proxy/)。

不想开 TUN 的话，可以从浏览器下手。Chrome 可以装 [WebRTC Leak Prevent](https://chrome.google.com/webstore/detail/webrtc-leak-prevent/) 这类控制 WebRTC 的扩展，或者用策略文件把它禁掉。

Firefox 不用装扩展，在 `about:config` 里设置 `media.peerconnection.enabled = false` 即可。Brave 自带 WebRTC 泄露保护。

注意，完全禁用 WebRTC 之后，部分网站的视频通话功能就用不了了（比如 Google Meet、Discord 语音）。

## TLS 指纹与代理的关系

TLS 指纹（JA3/JA4）也是一个重要的指纹维度。浏览器和服务器建立 TLS 连接时，Client Hello 消息里带着浏览器支持的密码套件、扩展、曲线这些信息，组合起来就是 TLS 指纹。怎么算、怎么防，之前单独写过，见[TLS 指纹识别](/posts/tls-fingerprinting/)。

### 代理场景里的 TLS 指纹

用 VLESS+Reality 这类方案时，代理客户端会伪装 TLS 指纹（比如 `client-fingerprint: chrome`）。这个伪装只作用在客户端到代理服务器的那条 TLS 连接上。

直觉上容易把链路想成两段 TLS，第二段由代理内核自己去连目标网站，像下面这样：

```mermaid
flowchart LR
    A[浏览器<br/>Chrome TLS 指纹] -->|TLS 1: 浏览器指纹| B[代理服务器]
    B -->|TLS 2: Go/Rust 指纹| C[目标网站]
    
    style A fill:#5b8def,color:#fff
    style B fill:#f5a623,color:#fff
```

按这张图，目标网站看到的是代理内核的指纹，和 Chrome 的 UA 对不上。但这张图画错了。

浏览器访问 HTTPS 网站时，TLS 握手是浏览器自己和目标网站做的。代理服务器只负责把加密后的数据原样转发，既解不开，也不会重新握手。拿 HTTP 代理来说，CONNECT 隧道建好之后就是原样转发两边的数据，见 [MDN 的说明](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Methods/CONNECT)，其他代理协议转发 HTTPS 流量也是一个道理。

所以只要客户端没开 MITM 解密，目标网站看到的 TLS 指纹就是你浏览器自己的，和 UA 是对得上的。图里写的 Rust 也不对，sing-box 和 Xray-core 一样是用 Go 写的。

可能带上 Go 程序指纹的是另一条连接，也就是代理客户端连代理服务器的那条（图里把这一段标成了浏览器指纹，其实是代理客户端自己发起的）。这条连接要是用 Go 原生的 TLS 库发起，GFW 很容易看出这不是浏览器，`client-fingerprint` 要解决的就是这个。

### uTLS 的作用

Xray-core 和 sing-box 都用 uTLS 库来模拟各种浏览器的 TLS 指纹。配置项的名字各家不一样：mihomo 里叫 `client-fingerprint`，Xray 里叫 `fingerprint`，sing-box 里是 `utls` 下面的 `fingerprint`。

配置 `client-fingerprint: chrome` 之后，客户端到代理服务器那条连接的 Client Hello 会照着 Chrome 的样子来构造，在 GFW 看来就像一个普通的 Chrome 在访问网站。目标网站那一段本来就是浏览器自己的指纹，uTLS 管不到，也不需要管。

uTLS 也不完美。它模拟的指纹可能和最新版 Chrome 有细微差别，高级的检测手段还是可能发现异常。[sing-box 的 TLS 文档](https://sing-box.sagernet.org/configuration/shared/tls/)现在已经把 uTLS 标成了“不推荐”（文档给的理由是研究人员多次发现它的指纹漏洞）。

## HTTP/2 指纹

HTTP/2 协议的各种参数（SETTINGS 帧、窗口大小、优先级、头部压缩表等）也能用来识别客户端。不同的浏览器和 HTTP 库，用的 HTTP/2 参数默认值都不一样：

| 参数 | Chrome | Firefox | Safari | Go net/http |
|------|--------|---------|--------|-------------|
| HEADER_TABLE_SIZE | 65536 | 65536 | 4096 | 4096 |
| INITIAL_WINDOW_SIZE | 6291456 | 131072 | 2097152 | 4194304 |
| MAX_HEADER_LIST_SIZE | 262144 | - | - | 10485760 |

表里的“-”表示 SETTINGS 帧里不带这个参数。Firefox 正式版不带，Nightly 版会带 262144。

如果你的 User-Agent 声称是 Chrome，HTTP/2 参数却是 Go 的默认值，对方就知道你不是真正的 Chrome。

浏览器挂代理不会掉进这个坑：HTTP/2 跑在浏览器和网站之间的那条 TLS 里面，代理看不到也改不了。会对不上的，是用 Go 这类 HTTP 库写的程序改了 UA 去冒充浏览器。

## 综合防护策略

### 分层防护

防护可以按网络层、协议层、应用层三层来看：

```mermaid
flowchart TB
    A[网络层防护] --> B[代理隐藏 IP]
    B --> C[TUN 模式防 WebRTC 泄露]
    
    D[协议层防护] --> E[TLS 指纹模拟]
    E --> F[HTTP/2 指纹一致性]
    
    G[应用层防护] --> H[浏览器指纹防护]
    H --> I[Canvas/WebGL 随机化]
    I --> J[UA 与环境一致]
    
    style A fill:#5b8def,color:#fff
    style D fill:#f5a623,color:#fff
    style G fill:#4a9,color:#fff
```

图里协议层那两项要分开看。TLS 指纹模拟防的是代理流量被 GFW 认出来；HTTP/2 指纹在浏览器挂代理时本来就是浏览器自己的，只有用程序冒充浏览器时才需要去对齐。

### 具体措施

必做的基本防护有三条。用 TUN 模式代理（防止 WebRTC 泄露和 [DNS 泄露](/posts/dns-leak/)）；代理客户端配好 `client-fingerprint: chrome`（这一条防的是代理连接被识别，网站那边的指纹不受它影响）；浏览器的语言和时区，和代理出口所在的地区保持一致。

建议做的进阶防护：用浏览器扩展控制 WebRTC 的行为；换用隐私浏览器（Firefox 加隐私配置，或者 Brave）；定期清理 Cookie 和本地存储；装 [CanvasBlocker](https://addons.mozilla.org/firefox/addon/canvasblocker/) 这类扩展把指纹随机化。

给高级用户的极致防护：用反指纹浏览器（比如 Mullvad Browser、Tor Browser）；用虚拟机隔离，不同用途放在不同的虚拟机环境里；统一设备环境，操作系统、分辨率、字体集都用标准化的配置。

### 反指纹浏览器

| 浏览器 | 原理 | 适合场景 |
|--------|------|---------|
| [Tor Browser](https://www.torproject.org/) | 统一所有用户的指纹 | 最高匿名需求 |
| [Mullvad Browser](https://mullvad.net/browser) | 基于 Firefox，统一指纹 | 日常隐私浏览 |
| [Brave](https://brave.com/) | 随机化指纹 + 内置广告拦截 | 日常使用 |
| Firefox + 隐私配置 | 手动配置各种隐私选项 | 可定制需求 |

反指纹浏览器的思路有两种。一种是统一指纹（Tor、Mullvad），让所有用户的指纹完全一样，谁也分不出谁；另一种是随机化指纹（Brave、CanvasBlocker），每次生成不同的指纹，几次访问之间关联不起来。

两种各有利弊。统一指纹可能让你和其他 Tor 用户一样“可疑”（有些网站专门针对 Tor 用户）；随机化的指纹则可能因为不够自然，被检测出来。

## 指纹检测工具

做完防护，拿这几个工具验证一下效果吧。

[BrowserLeaks](https://browserleaks.com/) 能做全面的指纹检测，它的 TLS 检测 [tls.browserleaks.com](https://tls.browserleaks.com/) 可以看 JA3/JA4 TLS 指纹。[AmIUnique](https://amiunique.org/) 评估你的指纹有多独特。[Cover Your Tracks](https://coveryourtracks.eff.org/) 是 EFF 的指纹追踪测试。

IP、DNS、WebRTC 泄露可以用 [ipleak.net](https://ipleak.net/) 一起测。想看更高级的指纹检测，可以试试 [CreepJS](https://abrahamjuliot.github.io/creepjs/)。

注意挂着代理测 TLS 指纹，测到的还是浏览器自己的指纹（原因见上面 TLS 那一节），代理连接的 uTLS 效果在这里是测不出来的。

## 常见问题

用了代理，还需要担心浏览器指纹吗？看你的需求。如果只是为了访问被封锁的网站，IP 层面的代理一般就够了。但如果你需要更高的匿名性，比如不想被网站追踪、要防止账号关联，浏览器指纹就是必须考虑的因素。

无痕（隐私）模式能防浏览器指纹吗？不能。无痕模式只是不保存浏览历史、Cookie 和缓存，Canvas、WebGL、User-Agent 这些指纹参数完全不受影响，你的指纹在无痕模式和正常模式下是一模一样的。

只改 User-Agent 够不够？远远不够。UA 是最容易检测的指纹维度之一，也是最容易伪造的。现在的指纹追踪主要靠 Canvas、WebGL、AudioContext 这些“被动”指纹，它们由硬件和系统特征决定，很难人为控制。只改 UA 还可能适得其反：UA 说自己是某个操作系统，字体列表、Canvas 渲染这些却对不上，反而会被标记成异常。

VPN 和代理在指纹防护上有区别吗？从浏览器指纹的角度看，没有区别。VPN 和代理都只改了 IP 这一层的信息，对浏览器指纹没有任何影响，真正影响指纹的是你用的浏览器和防护措施。

为什么换了 IP，有些网站还是能认出我呢？很可能是浏览器指纹在起作用。你换了不同的代理节点，IP 不一样了，但设备和浏览器还是同一套，浏览器指纹就不会变，网站可以靠指纹把这些不同 IP 的访问关联到同一个用户身上。

代理只管得了 IP 这一层，浏览器指纹、DNS 泄露、WebRTC 泄露都得单独处理，做完防护记得拿上面那几个检测网站测一遍。

## 参考链接

- [BrowserLeaks](https://browserleaks.com/)：全面的浏览器指纹检测
- [AmIUnique](https://amiunique.org/)：浏览器指纹唯一性研究
- [Cover Your Tracks](https://coveryourtracks.eff.org/)：EFF 指纹追踪测试
- [CanvasBlocker](https://addons.mozilla.org/firefox/addon/canvasblocker/)：Firefox 的 Canvas 指纹防护扩展
- [Tor Browser](https://www.torproject.org/)：最注重隐私的浏览器
- [Mullvad Browser](https://mullvad.net/browser)：Mullvad 与 Tor Project 合作开发的隐私浏览器
