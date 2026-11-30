---
title: 订阅转换与管理：SubConverter、Sub-Store 完全指南
date: 2026-05-25
updated: 2026-11-29
categories:
  - 客户端教程
tags:
  - 订阅转换
  - SubConverter
  - Sub-Store
  - Clash
  - 订阅管理
index_img: /images/posts/subscription-management.webp
excerpt: "订阅链接里装着全部节点的地址和密码，丢给公共转换服务，对方就能记下一份。SubConverter 管转格式、套 ACL4SSR 规则，Sub-Store 能合并多个机场、去重和跑脚本，两者都能用 Docker 自建，记得套上 HTTPS。"
mermaid: true
---

## 前言

订阅（Subscription）是机场把节点配置发给用户的标准方式。麻烦在于各家客户端认的格式不一样：Clash 要 YAML，sing-box 要 JSON，Shadowrocket 认 Base64 编码的 URI 列表。

机场给的格式和手上的客户端对不上，或者想把几个机场合在一起、把节点筛一筛改改名，就要用到订阅转换工具。现在主流的方案是 SubConverter 和 Sub-Store 两个。

## 为什么需要订阅转换

### 各家客户端的订阅格式

每种客户端都有自己偏好的格式：

| 客户端 | 支持的订阅格式 |
|--------|--------------|
| Clash / mihomo | YAML（Clash 配置文件） |
| sing-box | JSON（sing-box 配置文件） |
| Shadowrocket | Base64 编码 URI、Clash YAML |
| Quantumult X | 自有格式、URI 列表 |
| Surge | Surge 配置格式、URI 列表 |
| V2rayN | Base64 编码 URI、JSON |
| Loon | Loon 配置格式 |

一个机场可能只提供一种格式的订阅链接（通常是 Base64 编码的 URI 列表），但用户可能用的是别的客户端，中间的格式转换就交给订阅转换工具。

### 自定义订阅内容

就算格式对得上，很多人也想改改订阅里的内容。比如加自己的分流规则（机场给的默认规则可能不够细）；过滤掉不需要的节点，像流量消耗节点、速度慢的节点；把节点名统一成一种格式；再加几个策略组，按地区或者按用途分组。

转换工具把机场订阅、自定义规则和节点过滤规则揉到一起，再输出成各个客户端的配置：

```mermaid
flowchart LR
    A[机场订阅链接<br/>Base64 URI 列表] --> B[订阅转换工具]
    C[自定义规则] --> B
    D[节点过滤规则] --> B
    B --> E[Clash YAML 配置]
    B --> F[sing-box JSON 配置]
    B --> G[Surge 配置]
    
    style B fill:#f5a623,color:#fff
```

## SubConverter：经典订阅转换方案

[SubConverter](https://github.com/tindy2013/subconverter) 由 tindy2013 开发，是最早也是用得最广的订阅转换工具，几乎所有主流订阅格式之间都能互转。

具体支持 Clash、Surge、Quantumult X、Loon、sing-box、SSD、SS/SSR/VMess URI 等格式之间的转换（sing-box 是 2024 年的 v0.9.0 才加上的，README 的支持类型表里还没列）。转换的同时，还能套用 ACL4SSR、Loyalsoldier 这类远程规则集，按关键词保留或排除节点，用正则表达式批量重命名节点，以及自定义策略组和分流规则。

### 使用公共转换服务

最省事的办法是直接用公共的 SubConverter 前端，比如 [ACL4SSR 在线订阅转换](https://acl4ssr-sub.github.io/)。

打开以后，先粘贴你的机场订阅链接。然后目标客户端选你在用的那个，比如 Clash。远程规则配置也选一个，比如 ACL4SSR_Online_Full。最后点生成，就能拿到转换后的订阅链接。

### 自建 SubConverter

公共服务有隐私风险：你的订阅链接会经过第三方的服务器，而链接里就是全部节点的信息。自建一个 SubConverter 就没有这个问题。

用 Docker 部署即可：

```bash
docker run -d --restart=always \
  -p 25500:25500 \
  --name subconverter \
  tindy2013/subconverter:latest
```

配置文件是 pref.toml，示例如下：

```toml
[common]
# API 模式（设为 true 启用 API 访问）
api_mode = true

# 默认外部配置
default_external_config = ""

# 排除备注中的节点
exclude_remarks = ["(到期|剩余|流量|官网|续费)"]

# 插入自定义规则
enable_insert = true

# 过滤不支持的协议
filter_deprecated = true
```

上面的注释和选项名有几处和官方文档对不上。`api_mode` 设成 true 的作用是防止直接加载本地订阅、直接提供本地文件，要访问这些内容得带上 `&token=`。这个选项多用于部署公共转换服务（自带的示例配置里是 false）。`enable_insert` 管的是要不要把 `insert_url` 里的节点加进输出的订阅。过滤不支持协议的选项叫 `filter_deprecated_nodes`，放在 `[node_pref]` 下面，照上面写在 `[common]` 里可能不生效。

想要网页界面的话，再配一个 [sub-web](https://github.com/CareyWang/sub-web) 前端：

```bash
docker run -d --restart=always \
  -p 18080:80 \
  --name sub-web \
  careywong/subweb:latest
```

### SubConverter API 调用

SubConverter 提供 RESTful API，转换参数直接写在 URL 里：

```
http://your-server:25500/sub?target=clash&url=你的订阅链接&config=远程规则配置
```

`target` 是目标格式，比如 clash、surge、quan、loon、singbox（quan 是老的 Quantumult，Quantumult X 要写 quanx）。

`url` 填源订阅链接，需要先做 URL 编码，比如 https%3A%2F%2Fexample.com%2Fsub。有多个订阅的话，用 `|` 连起来再编码。

`config` 填远程规则配置的 URL，比如 ACL4SSR 的规则配置地址。

`include` 和 `exclude` 都填正则，前者只保留匹配到的节点，比如 `香港|日本`；后者把匹配到的节点排除掉，比如 `过期|维护`。`rename` 是重命名规则，写成 `旧名称@新名称`。这三个参数放进 URL 之前也要先编码。

`emoji` 填 true 或 false，决定节点名前面加不加 emoji 标识。`list` 也是 true / false，设成 true 就只输出节点列表（对 Clash 来说就是只有节点的 Proxy Provider 格式）。

### 常用远程规则配置

远程规则配置决定了策略组和分流规则，推荐用 ACL4SSR 这一套。常用的有四个：ACL4SSR_Online 是基础版，常用分流都有；ACL4SSR_Online_Full 是完整版，分类更多；ACL4SSR_Online_Full_NoAuto 也是完整版，只是去掉了自动测速；ACL4SSR_Online_Mini 是精简版，只留必要的分流。

这些规则配置的 URL 在 [ACL4SSR 项目](https://github.com/ACL4SSR/ACL4SSR) 里都能找到。ACL4SSR 和其他几套规则集的区别之前写过，这里不再重复，见[常用规则集推荐与对比](/posts/popular-rulesets/)。

## Sub-Store：更强大的订阅管理

[Sub-Store](https://github.com/sub-store-org/Sub-Store) 最早由 Peng-YM 开发，现在仓库放在 sub-store-org 组织下。SubConverter 主要做格式转换，Sub-Store 提供的是完整的订阅管理能力，功能也更强。

### Sub-Store 和 SubConverter 的区别

| 特性 | SubConverter | Sub-Store |
|------|-------------|-----------|
| 核心定位 | 格式转换 | 订阅管理平台 |
| 节点操作 | 过滤、重命名 | 过滤、重命名、排序、去重、脚本处理 |
| 自定义脚本 | 不支持 | 支持 JavaScript 脚本 |
| GUI 管理界面 | 需要额外前端 | 内置 Web 管理界面 |
| 多订阅合并 | 支持 | 支持，更灵活 |
| 学习曲线 | 较低 | 中等 |
| 部署复杂度 | 简单 | 中等 |

### 核心概念

Sub-Store 里有三个概念，先弄清楚再上手吧。

单条订阅（Subscription）对应一个机场的订阅链接，可以对它做过滤、重命名、排序等节点操作。

组合订阅（Collection）把多条单条订阅合成一个，能去重、统一管理，适合同时用好几个机场的人。

节点操作（Node Actions）是一条处理节点的管道，按顺序一步一步执行：

```mermaid
flowchart LR
    A[原始节点列表] --> B[过滤]
    B --> C[重命名]
    C --> D[排序]
    D --> E[去重]
    E --> F[自定义脚本]
    F --> G[输出]
    
    style B fill:#5b8def,color:#fff
    style C fill:#f5a623,color:#fff
    style D fill:#7b61ff,color:#fff
    style E fill:#4a9,color:#fff
    style F fill:#e74c3c,color:#fff
```

### 部署 Sub-Store

推荐用 Docker 部署：

```bash
docker run -d --restart=always \
  -p 3001:3001 \
  -v /path/to/data:/data \
  --name sub-store \
  xream/sub-store:latest
```

注意 Sub-Store Docker 版的数据目录是容器里的 `/opt/app/data`。上面写的 `/data` 建议改成 `/opt/app/data`，不然重建容器之后数据可能就没了。

不想自己准备服务器的话，可以看看官方 Wiki 的安装一节。那里没有列 Vercel、Cloudflare Workers 这类 Serverless 部署，除了 Docker 版，列的是代理 App 版和 Android 版。代理 App 版以脚本模块的形式跑在 Surge、Loon、Quantumult X、Stash、Egern、Shadowrocket 这些客户端里；Android 版有 Magisk / KernelSU / APatch 模块、SubCase App 和 Termux 几种装法。具体步骤可以从[官方仓库](https://github.com/sub-store-org/Sub-Store)进 Wiki 看。

### 使用 Sub-Store

部署好之后，浏览器打开 `http://your-server:3001` 就是管理界面。

先在“单条订阅”页面添加机场的订阅。名称随意，自己认得出就行。URL 粘贴机场给的订阅链接。User-Agent 看情况填：部分机场会根据 UA 返回不同的格式，这里设成对应客户端的 UA 即可。

然后给每个订阅配置节点操作。正则过滤可以写 `(?i)(流量|到期|官网)`，把名字里带流量、到期、官网的信息节点过滤掉。正则重命名可以把 `\s*\[.*?\]\s*` 替换成空，去掉节点名里的方括号标签。排序按名称或类型排，去重按服务器地址或名称去。

用了多个机场的话，可以再建一个组合订阅把它们合起来，只有一个机场就跳过这步。组合订阅里能设去重规则，免得不同机场给的同一个节点出现好几次。

最后，Sub-Store 会给每个单条订阅和组合订阅各生成一个 URL，在客户端里把它当订阅链接用即可。URL 格式一般是这样：

```
http://your-server:3001/download/subscription-name?target=clash
```

组合订阅的路径是 `/download/collection/名称`。客户端用的是 mihomo 内核的话，`target` 建议写 `ClashMeta` 或 `mihomo`（写 `clash` 输出的是老 Clash 的格式，Hysteria2、TUIC 这类老 Clash 不支持的协议默认会被过滤掉）。

### 自定义脚本（高级）

Sub-Store 最强大的功能，是能用 JavaScript 脚本处理节点。注意 Docker 版要设置 `SUB_STORE_FRONTEND_BACKEND_PATH` 这个环境变量，脚本操作和脚本过滤才会生效。上面那条启动命令就没设，要用脚本的话，记得自己加上 `-e SUB_STORE_FRONTEND_BACKEND_PATH=/你的路径`（路径怎么取见后面的“后端路径前缀”）。

比如给所有节点加一个前缀：

```javascript
function operator(proxies) {
  return proxies.map(p => {
    p.name = "🚀 " + p.name;
    return p;
  });
}
```

按延迟排序：

```javascript
function operator(proxies) {
  return proxies.sort((a, b) => {
    const delayA = a.delay || 9999;
    const delayB = b.delay || 9999;
    return delayA - delayB;
  });
}
```

这段读的是节点对象里的 `delay` 字段。Sub-Store 自带的节点处理流程里没有测速这一步，节点默认没有这个字段，所有节点都会按 9999 算，顺序不会变。要配合能写入延迟数据的脚本，这个排序才有用。

只保留特定地区的节点：

```javascript
function operator(proxies) {
  const regions = ["香港", "日本", "台湾", "新加坡", "美国"];
  return proxies.filter(p => 
    regions.some(r => p.name.includes(r))
  );
}
```

## 安全与隐私注意事项

### 订阅链接的敏感性

订阅链接里有你全部节点的信息：服务器地址、端口、密码或 UUID 等。

**任何人拿到这个链接，都能直接用你的节点。**

所以不要用不可信的公共转换服务，你的订阅链接会经过第三方服务器，对方可以把你所有的节点信息记下来。能自建就优先自建，用 Docker 部署 SubConverter 或 Sub-Store 都行。订阅链接也建议定期换一换，大多数机场都支持重置订阅链接。截图没打码、云剪贴板这类泄露途径，之前在[代理客户端安全自查](/posts/client-safety-check/)里写过。

### HTTPS 加密

自建转换服务的话，务必启用 HTTPS。订阅链接和转换后的配置里都是敏感信息，HTTP 明文传输有被中间人截取的风险。

用 Nginx 反代加 Let's Encrypt 证书即可：

```nginx
server {
    listen 443 ssl http2;
    server_name sub.your-domain.com;
    
    ssl_certificate /path/to/cert.pem;
    ssl_certificate_key /path/to/key.pem;
    
    location / {
        proxy_pass http://127.0.0.1:25500;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

例子里反代的是 SubConverter 的 25500 端口，Sub-Store 的话改成 3001 即可。也建议把容器端口只映射到本机，比如写成 `-p 127.0.0.1:3001:3001`，这样外面只能通过反代访问。

### 后端路径前缀

Sub-Store 防未授权访问，靠的是一段别人猜不到的后端路径（作用相当于一个访问 Token）。在环境变量里设置：

```bash
SUB_STORE_FRONTEND_BACKEND_PATH=/your-secret-path
```

路径建议用一串随机字符，别带特殊符号。设好以后，管理界面要用 `http://your-server:3001?api=http://your-server:3001/your-secret-path` 这样的地址打开，订阅链接的路径里也会多出这一段。

## 常见工作流

### 单机场

```mermaid
flowchart LR
    A[机场订阅链接] --> B[SubConverter<br/>格式转换 + 规则]
    B --> C[Clash 订阅链接]
    C --> D[Clash Verge<br/>导入使用]
    
    style B fill:#f5a623,color:#fff
```

最简单的情况：用 SubConverter 把机场订阅转成 Clash 格式，同时套上 ACL4SSR 的分流规则。

### 多机场

```mermaid
flowchart LR
    A1[机场 A 订阅] --> C[Sub-Store<br/>合并 + 去重 + 规则]
    A2[机场 B 订阅] --> C
    A3[自建节点] --> C
    C --> D[统一订阅链接]
    D --> E[各客户端]
    
    style C fill:#f5a623,color:#fff
```

用 Sub-Store 把几个机场的订阅合起来，去重以后生成一个统一的订阅链接。

### 团队共享

```mermaid
flowchart LR
    A[机场订阅] --> B[Sub-Store<br/>统一管理]
    B --> C1[成员 A 配置<br/>全节点访问]
    B --> C2[成员 B 配置<br/>仅限亚洲节点]
    B --> C3[成员 C 配置<br/>仅限美国节点]
    
    style B fill:#f5a623,color:#fff
```

用 Sub-Store 给不同成员生成不同的订阅，每个人能用哪些节点，靠过滤规则来控制。

## 常见问题

公共转换服务安全吗？敏感场景下不建议用。公共转换服务的运营者可以记录你的订阅链接和节点信息，对隐私有要求的话，应该自建。不涉及敏感操作的普通使用，知名的公共服务（比如 ACL4SSR）通常是可信的，但风险自担。

转换后的订阅链接会实时更新吗？会的。转换服务每次收到请求，都会去原始订阅链接拉最新的节点，再实时转换。所以机场更新节点以后，你的转换链接也会同步更新（客户端那边要刷新一下订阅才行）。

SubConverter 和 Sub-Store 哪个好？只要简单的格式转换加规则，用 SubConverter 就行，更简单。需要多机场合并、脚本处理、精细过滤这些高级的节点管理，就用 Sub-Store，更强大。两个也可以配合着用：Sub-Store 管节点，SubConverter 负责格式转换。

订阅更新频率设多少合适？大多数客户端都支持自动更新订阅，建议 12-24 小时更新一次。更新太频繁没有意义（机场不会每小时换一次节点），还可能被机场当成异常行为。

能把 Clash 配置转成 sing-box 配置吗？可以，SubConverter 支持 `target=singbox` 输出。注意 [sing-box 官方](https://github.com/SagerNet/sing-box)并没有提供这类转换工具，命令行里的 `rule-set convert` 只能把 AdGuard 的 DNS 过滤规则转成规则集。Sub-Store 也能用 `target=sing-box` 输出 sing-box 格式，但给的只有节点，不带分流规则。

## 相关链接

- [SubConverter](https://github.com/tindy2013/subconverter)：经典订阅转换后端
- [sub-web](https://github.com/CareyWang/sub-web)：SubConverter 前端界面
- [Sub-Store](https://github.com/sub-store-org/Sub-Store)：高级订阅管理平台
- [ACL4SSR](https://github.com/ACL4SSR/ACL4SSR)：最常用的远程分流规则
- [Loyalsoldier 规则集](https://github.com/Loyalsoldier/clash-rules)：另一套高质量分流规则
- [ACL4SSR 在线转换](https://acl4ssr-sub.github.io/)：公共转换前端
