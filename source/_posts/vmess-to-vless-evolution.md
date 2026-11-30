---
title: 从 VMess 到 VLESS：协议演进史
date: 2026-05-10
updated: 2026-11-29
categories:
  - 协议与原理
tags:
  - VMess
  - VLESS
  - Reality
  - 协议
  - 历史
  - 演进
excerpt: VMess 只管把内容加密，后来的 TLS 类方案让流量看起来像 HTTPS，2023 年的 Reality 干脆借用真实网站的身份，单看流量很难认出这是台代理服务器。新部署首选 VLESS+Reality，还在用 VMess 的节点下次维护时迁过去。
index_img: /images/posts/vmess-to-vless-evolution.png
---

## 前言

选代理协议，很多人的做法是别人推荐什么就用什么。平时这样问题不大，但封锁一来、节点成批失效的时候，不懂协议原理就很难判断问题出在哪，也不知道该怎么应对。

协议每升级一次，背后都对应着 GFW 的一种新检测手段。所以了解协议怎么演进，其实就是在了解 GFW 的检测怎么升级。

把从 VMess 到 VLESS+Reality 这条时间线理清楚，为什么现在推荐这个组合，自己心里也就有数了。

## 2015-2017：VMess 时代

2015 年，Victoria Raymond 发布了 V2Ray 项目。它的核心协议 VMess（V2Ray Message Protocol），是继 Shadowsocks 之后最重要的代理协议。

VMess 的设计思路和 Shadowsocks 差别很大。SS 追求极简，只做加密转发。

VMess 则在协议层面加了不少东西：基于 UUID 的用户认证、自带的一层加密，还有指令头里的时间戳校验，用来防重放攻击（所以客户端和服务器的系统时间差太多，就会连不上）。

这一阶段的 GFW 主要靠封端口和 IP 黑名单，在协议层面的识别能力有限。所以 VMess 的设计在当时是足够安全的。

## 2018-2019：Clash 与生态成熟

2018 年，Dreamacro 发布了 Clash（原版 Clash 在 2023 年 11 月已经删库，现在用的一般是它的分支 mihomo，详细经过见[Clash 系列全解](/posts/clash-family/)）。

Clash 在协议上没有带来新东西，它改变的是用户体验，把代理从“能用”推到了“好用”。

它的核心创新是规则分流：按域名、IP、地理位置、进程名这些条件，把不同的流量分给不同的代理节点，或者走直连。配置文件用 YAML 写，规则写起来、分享起来都很方便。

这一时期的主流部署方案是 VMess + WebSocket + TLS。客户端用 Clash 做规则分流，传输用 VMess/WS/TLS，再套一层 CDN 中转，这就是那个年代最典型的代理方案。

## 2020：VLESS、XTLS 与 Xray 分家

2020 年是个转折点，技术和社区两条线上同时出了大变化。

### 技术线：VLESS 与 XTLS 的诞生

开发者 RPRX 的思路是：外层既然已经有 TLS 了，协议层就不需要再加密一遍。按这个思路设计出来的就是 VLESS。

它去掉了协议层的加密，加密完全交给外层的 TLS；协议头也精简了，协议指纹更少；UUID 认证还是保留着。

VLESS 最早是 2020 年 8 月以预览版加进 v2ray-core v4.27.0 的。同年 9 月的 v4.29.0 又加入了 RPRX 的 XTLS，发布说明里写的是 VLESS 和 XTLS 搭配使用，可以减少重复的 TLS 加解密，性能更好。

### 社区线：V2Fly 与 Xray 的分裂

2020 年 11 月，RPRX 从 v2ray-core fork 出了 [Xray-core](https://github.com/XTLS/Xray-core)，并以此为基础独立发展。原版这边则由 [V2Fly](https://www.v2fly.org/) 社区继续维护（两边分家的起因是围绕 XTLS 的许可证分歧，见[V2Ray、Xray、sing-box 核心对比](/posts/core-comparison/)）。

Xray 后来成了 VLESS 和 XTLS 的主要载体，在功能和性能上也逐渐超过了原版 V2Ray。

## 2021-2022：TLS 指纹成为焦点

2021 年 11 月起，GFW 开始只凭首包“看起来随机”，就被动地、按概率封锁 Shadowsocks、VMess 这类全加密流量（见 [USENIX Security 2023 论文](https://gfw.report/publications/usenixsecurity23/en/)；2023 年 3 月 15 日起就没再观察到了，详见 [GFW 如何识别全加密流量](/posts/fully-encrypted-detection/)）。

2022 年 10 月，Trojan、VLESS 这些 TLS 类工具也出现了[大规模封锁](https://github.com/net4people/bbs/issues/129)。研究者推测和客户端的 TLS 指纹（JA3 一类）有关，但这一点没有经过测量证实。

Go 语言标准库的 TLS 实现，产生的 JA3 指纹和主流浏览器完全不同。所以就算 TLS 加密本身做得再完美，握手阶段的指纹也已经暴露了“这不是浏览器”。

[uTLS](https://github.com/refraction-networking/utls) 库其实早就有了（GitHub 仓库建于 2017 年），设计它就是为了模拟浏览器的 TLS 指纹、对抗这类检测。

Xray-core 和后来的 [sing-box](https://github.com/SagerNet/sing-box) 都集成了 uTLS。用户只需要配置 `fingerprint: chrome`，就能模拟 Chrome 的 TLS 指纹（各家客户端里这个选项的叫法还不太一样）。指纹检测的原理之前单独写过，见[TLS 指纹识别](/posts/tls-fingerprinting/)。

Trojan 协议在这几年里，经历了从兴起到慢慢边缘化的过程。它依赖真实的域名和证书，这就带来了运维上的风险：域名可能被封，证书续签也可能暴露身份。

## 2023：Reality

2023 年初，RPRX 在 Xray-core v1.8.0 里发布了 Reality，一次解决了代理部署里三个老大难问题。

先是域名。Reality 通过“借用”目标网站的 TLS 证书来完成握手，自己不需要域名，也不需要证书。

然后是 TLS 指纹。Reality 配合 uTLS，整个 TLS 握手过程从指纹上看，和真实访问目标网站几乎没法区分。

还有主动探测。没通过认证的连接，会被直接转发给目标网站，拿到的是真实的响应。探测的一方分辨不出这是代理服务器，还是一个正常的反向代理。

部署也比传统 TLS 方案简单：不用买域名，不用申请和维护 TLS 证书，也不用跑一个 Web 服务器做回落。Reality 发布后，很快就成了社区推荐的首选方案。原理和配置的细节见[VLESS + Reality 深度解析](/posts/vless-reality-deep-dive/)。

## 2024-2025：XHTTP 与 AnyTLS

传输层这边，社区还在继续探索。

XHTTP 是 Xray-core 在 2024 年推出的传输方式，它把代理数据封装成标准的 HTTP 请求，流量模式更接近正常的网页浏览。AnyTLS 则是在 TLS 连接内部加入填充和分片，用来打乱流量模式。两者的原理分别见[XHTTP + Reality](/posts/xhttp-reality/)和[AnyTLS](/posts/anytls-explained/)。

同一时期，sing-box 也逐步成了跨平台的主流核心。

## 2026：当前格局

第一梯队是 VLESS + Reality，也是现在社区的首选推荐。抗检测能力、部署难度、性能这三方面，它平衡得最好。

第二梯队是 [Hysteria2](https://hysteria.network/)，用来补 UDP 场景。网络对 UDP 友好的话，它的性能十分出色。推荐和 VLESS+Reality 同时部署（一个走 TCP，一个走 UDP，装在同一台服务器上也不冲突）。

统一平台这边是 sing-box，它正在成为跨平台统一的代理核心。

## 演进的规律

回头看，大致可以分成三个阶段。

2015-2019 年是协议加密阶段，办法是把流量内容加密。它的局限是：加密流量本身就是一个特征。

2019-2022 年是流量伪装阶段，办法是让代理流量看起来像正常的 HTTPS 流量。被普遍怀疑的突破口是 TLS 指纹（目前还没有经过测量证实）。

2023 年至今是身份借用阶段，办法是借用真实网站的身份。审查者就算做主动探测，也分不清这是代理服务器还是真实网站。

三个阶段连起来看，方向一直是从隐藏“传的是什么”，转到隐藏“这里有一台代理服务器”。

## 常见问题

VMess 彻底淘汰了吗？技术上已经过时了，但还有大量存量用户和节点在用。新部署不推荐再用 VMess。如果你现有的节点还是 VMess，建议下次维护的时候迁到 VLESS+Reality。

下一代协议会是什么样？几个值得关注的方向：ECH（Encrypted Client Hello）的普及、QUIC 协议的成熟，还有 AI 驱动的流量分析。

我需要关心协议演进吗？这个要看你怎么用了。用商业机场的话，不太需要关注这些。自己搭节点的，建议关注一下 Xray-core 和 sing-box 的 Release 页面。如果你本身就是技术爱好者，强烈建议深入了解。
