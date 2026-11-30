---
title: 如何自定义规则：让特定网站走代理/直连/特定节点
date: 2026-05-10
updated: 2026-11-29
categories:
  - 规则与分流
tags:
  - 自定义规则
  - Clash
  - 分流
  - 配置
  - 进阶
index_img: /images/posts/custom-rules.webp
excerpt: 公司内网直连、游戏固定走日本节点这类规则，直接写进 Clash（mihomo）配置文件，订阅一更新就没了，长期用放进 Clash Verge Rev 的扩展脚本更稳。最常见的错误是把规则排在 MATCH 后面，那样永远轮不到它。
---

## 前言

机场订阅自带的规则集，加上 Loyalsoldier、ACL4SSR 这些社区公共规则集，已经覆盖了绝大多数常见网站（这几个规则集的区别见[常用规则集推荐与对比](/posts/popular-rulesets/)）。

但总有它们管不到的地方，这时候就得自己往 Clash（mihomo）里加规则了。

加规则本身不难，麻烦的是直接改配置文件的话，订阅一更新就没了。所以长期用的话，建议用 Clash Verge Rev 的扩展脚本来加。

## 什么时候需要自定义规则

最常见的情况是某个网站走错了路。一个被墙的网站没出现在任何公共规则集里，匹配到兜底规则走了直连，于是打不开。或者反过来，一个国内网站被误判成要走代理，访问反而变慢了。公共规则集不可能收录互联网上的每一个域名，漏掉的那个偏偏就是你要用的。

公司内网或者公司 VPN 要绕开代理。在公司网络里开着代理，内部的 GitLab、Jira、OA 系统、打印机管理页面这些只能在内网访问，流量一走代理就直接超时。这时候需要把公司的域名和 IP 段加进直连规则。

游戏要走特定地区的节点。比如玩日服的游戏，想让流量走日本节点，延迟最低；游戏服务器在韩国的，就走首尔的节点。通用的“Proxy”策略组不够精确，需要把游戏的域名和进程指到专门的节点组。

想屏蔽默认规则没覆盖到的广告和追踪器。公共的广告拦截规则集更新得再勤快，也总有漏网之鱼，比如某个 App 里弹出来的广告域名、某个网站上的追踪脚本。这些可以自己加 REJECT 规则屏蔽掉。

某些服务要走专用的节点组。ChatGPT、Claude 这些 AI 服务对 IP 地区有要求，Netflix、Disney+ 这类流媒体要能解锁的节点，Telegram 要稳定的线路。想让它们各走各的最优路径，别全混在一起，也得自己写规则。

## 自定义的三种方式

### 直接改配置文件

最直接的办法：打开 Clash 的 YAML 配置文件，在 `rules:` 段里插入自己的规则。

Clash 的规则是从上往下匹配、先到先得的。所以自定义规则一定要放在通用规则和兜底规则前面，放到 `MATCH,Proxy` 后面的话，它永远不会被匹配到。

```yaml
rules:
  # ========== 自定义规则 - 放在最前面 ==========
  # 公司内网直连
  - DOMAIN-SUFFIX,company-internal.com,DIRECT
  # 特定游戏走日本节点
  - DOMAIN-SUFFIX,specific-game.com,GameNodes
  # 某个网站强制走代理
  - DOMAIN,blocked-site.example.com,Proxy
  # 屏蔽某个广告域名
  - DOMAIN-SUFFIX,annoying-tracker.com,REJECT
  
  # ========== 以下是默认规则集 ==========
  - RULE-SET,reject,REJECT
  - RULE-SET,direct,DIRECT
  - RULE-SET,proxy,Proxy
  - GEOIP,CN,DIRECT
  - MATCH,Proxy
```

好处是简单直观，改完保存就生效。

坏处是机场订阅一更新，配置文件就被覆盖了，你加的规则会全部丢失，每次更新完都得手动再加一遍。只有两三条还能忍，规则一多就很痛苦了。

所以这种方式适合临时测试、规则极少（1-3 条），或者压根不用订阅更新的情况。

### 用 Clash Verge Rev 的扩展脚本（推荐）

[Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev) 有一个“扩展脚本”（Script，很多教程里也叫覆写脚本）功能，可以写一段 JavaScript，在订阅配置加载之后对它做修改。脚本是单独存放的，订阅更新覆盖不到它。订阅每次更新完它都会再跑一遍，把你的自定义规则重新塞进去。

操作也简单。打开 Clash Verge Rev，进入“订阅”页面，在正在使用的那个订阅上点右键，选“扩展脚本”，然后把脚本写进去保存即可。

右键菜单里还有个“扩展覆写配置”，那个是用 YAML 合并配置的，这里我们用的是脚本。订阅页面里还有一个“全局扩展脚本”，写在那里的对所有订阅都生效，并且先于单个订阅的扩展脚本执行（不同版本的界面和菜单名可能不太一样，以自己装的版本为准）。

最基础的脚本长这样，把自定义规则插到现有规则的最前面：

```javascript
// Clash Verge Rev 覆写脚本
function main(config) {
  // 定义自定义规则 - 这些规则会被插入到所有规则的最前面
  const customRules = [
    // 公司内网直连
    "DOMAIN-SUFFIX,company.com,DIRECT",
    "DOMAIN-SUFFIX,internal.corp,DIRECT",
    "IP-CIDR,10.0.0.0/8,DIRECT,no-resolve",
    
    // 特定网站走代理
    "DOMAIN-SUFFIX,special-site.com,Proxy",
    "DOMAIN,blocked-site.example.com,Proxy",
    
    // 游戏走特定节点组
    "PROCESS-NAME,game.exe,GameNodes",
    "DOMAIN-SUFFIX,game-server.com,GameNodes",
    
    // 屏蔽广告
    "DOMAIN-SUFFIX,ad-tracker.com,REJECT",
  ];
  
  // 将自定义规则插入到现有规则的最前面
  config.rules = [...customRules, ...config.rules];
  
  return config;
}
```

如果订阅里没有你想用的策略组（比如没有“AI-Services”这个组），可以在脚本里把策略组和规则一起建好。下面这个脚本按节点名筛出日本节点和美国节点，各建一个组：

```javascript
function main(config) {
  // ---- 1. 添加自定义策略组 ----
  // 从现有的节点中筛选出日本节点，创建一个"Gaming-JP"策略组
  const allProxies = config.proxies.map(p => p.name);
  const jpProxies = allProxies.filter(name => 
    name.includes("日本") || name.includes("JP") || name.includes("Japan")
  );
  
  if (jpProxies.length > 0) {
    config["proxy-groups"].push({
      name: "Gaming-JP",
      type: "url-test",
      proxies: jpProxies,
      url: "http://www.gstatic.com/generate_204",
      interval: 300,
    });
  }
  
  // 创建一个"AI-Services"策略组
  const usProxies = allProxies.filter(name =>
    name.includes("美国") || name.includes("US") || name.includes("United States")
  );
  
  if (usProxies.length > 0) {
    config["proxy-groups"].push({
      name: "AI-Services",
      type: "select",
      proxies: [...usProxies, "DIRECT"],
    });
  }
  
  // ---- 2. 添加自定义规则 ----
  const customRules = [
    // AI 服务走专用组
    "DOMAIN-SUFFIX,openai.com,AI-Services",
    "DOMAIN-SUFFIX,chatgpt.com,AI-Services",
    "DOMAIN-SUFFIX,anthropic.com,AI-Services",
    "DOMAIN-SUFFIX,claude.ai,AI-Services",
    "DOMAIN-SUFFIX,claude.com,AI-Services",
    
    // 游戏走日本节点
    "DOMAIN-SUFFIX,riotgames.com,Gaming-JP",
    "PROCESS-NAME,LeagueClient.exe,Gaming-JP",
  ];
  
  config.rules = [...customRules, ...config.rules];
  
  return config;
}
```

注意它是按节点名里的“日本”“JP”“美国”“US”这些字样来筛的。一个都筛不出来的话，组就不会建，后面指向这个组的规则会因为找不到策略组而报错（见后面的常见错误）。

这种方式的好处是订阅更新覆盖不到，脚本逻辑也够灵活，可以按现有节点动态建策略组，配一次就能长期用。

缺点是需要一点 JavaScript 基础。脚本写错了，整个配置可能都加载不起来（原始配置不会丢，把脚本改对就能恢复）。

长期用的自定义规则、需要自动建策略组、靠订阅更新节点的，都适合这种方式。大多数人选它就对了。

### 自己写一个 rule-provider 文件

自定义规则一多，到了几十条甚至上百条，全写在脚本或配置文件里就不好管了。这时候可以把它们单独放进规则文件，用 rule-provider 加载。rule-provider 本身是什么之前写过，这里不再重复，见[Clash 规则集详解](/posts/clash-rule-providers/)。

我们先在 Clash 配置目录下建一个 `custom` 文件夹，规则文件都放在这里面。

纯域名列表的话，建一个 `my-direct-domains.txt`，一行一个域名：

```text
company.com
internal.corp
oa.mycompany.cn
gitlab.mycompany.com
jira.mycompany.com
vpn.mycompany.com
printer.office.local
```

带规则类型前缀的混合规则，建一个 `my-custom-rules.txt`，这种要用 classical behavior：

```text
DOMAIN-SUFFIX,company.com
DOMAIN-SUFFIX,internal.corp
IP-CIDR,10.0.0.0/8,no-resolve
IP-CIDR,172.16.0.0/12,no-resolve
IP-CIDR,192.168.0.0/16,no-resolve
PROCESS-NAME,enterprise-vpn.exe
```

然后在配置里引用：

```yaml
rule-providers:
  my-direct-domains:
    type: file
    behavior: domain
    path: ./custom/my-direct-domains.txt
    format: text

  my-custom-rules:
    type: file
    behavior: classical
    path: ./custom/my-custom-rules.txt
    format: text

rules:
  # 自定义规则集 - 放在其他 RULE-SET 前面
  - RULE-SET,my-direct-domains,DIRECT
  - RULE-SET,my-custom-rules,DIRECT
  
  # 然后是默认规则
  - RULE-SET,reject,REJECT
  - RULE-SET,google,Proxy
  # ... 其他规则
  - GEOIP,CN,DIRECT
  - MATCH,Proxy
```

配合扩展脚本用的话，可以在脚本里动态注入 rule-provider 的定义：

```javascript
function main(config) {
  // 添加自定义 rule-provider
  if (!config["rule-providers"]) {
    config["rule-providers"] = {};
  }
  
  config["rule-providers"]["my-direct"] = {
    type: "file",
    behavior: "domain",
    path: "./custom/my-direct-domains.txt",
    format: "text",
  };
  
  // 在规则最前面引用
  config.rules.unshift("RULE-SET,my-direct,DIRECT");
  
  return config;
}
```

好处是规则和配置分开，规则再多也好管理。规则文件可以单独编辑，不影响主配置。托管到 GitHub 这类平台的话，还能设置自动更新。

缺点是多了一层文件要管。本地文件也没法在多台设备之间自动同步（除非托管到远程）。

自定义规则比较多、要在几台设备之间共用、想单独维护和做版本管理的，适合这种方式。

## 实用场景示例

### 公司内网直连

上班开着代理，公司内部系统又必须直连，不然打不开。

```yaml
# 公司域名直连
- DOMAIN-SUFFIX,company.com,DIRECT
- DOMAIN-SUFFIX,corp.internal,DIRECT
- DOMAIN-SUFFIX,oa.mycompany.cn,DIRECT
- DOMAIN-SUFFIX,mail.mycompany.com,DIRECT

# 公司 IP 段直连（RFC 1918 私有地址）
- IP-CIDR,10.0.0.0/8,DIRECT,no-resolve
- IP-CIDR,172.16.0.0/12,DIRECT,no-resolve
- IP-CIDR,192.168.0.0/16,DIRECT,no-resolve

# 如果公司有专用的公网 IP 段
- IP-CIDR,203.0.113.0/24,DIRECT
```

注意 IP-CIDR 规则后面的 `no-resolve`。它的作用是：请求的目标是域名时，不要为了匹配这条规则先去解析 DNS、再拿 IP 来比。这样能省掉不必要的 DNS 查询，匹配也更快。只用来匹配内网 IP 段的规则，加上 `no-resolve` 是个好习惯。

另外官方文档提到，如果前面已经有规则触发过 DNS 解析，带 `no-resolve` 的 IP 规则照样能匹配上。

### 游戏走特定地区节点

游戏服务器在日本，想走日本节点降低延迟，可以这样写：

```yaml
# 需要先在 proxy-groups 中定义 Gaming-JP 策略组
# proxy-groups:
#   - name: Gaming-JP
#     type: url-test
#     proxies: [JP-01, JP-02, JP-03]
#     url: http://www.gstatic.com/generate_204
#     interval: 300

# Steam 平台
- DOMAIN-SUFFIX,steampowered.com,Gaming
- DOMAIN-SUFFIX,steamcommunity.com,Gaming
- DOMAIN-SUFFIX,steamstatic.com,Gaming
- DOMAIN-SUFFIX,steam-chat.com,Gaming
- PROCESS-NAME,steam.exe,Gaming

# 英雄联盟日服
- DOMAIN-SUFFIX,riotgames.com,Gaming-JP
- DOMAIN-SUFFIX,leagueoflegends.com,Gaming-JP
- PROCESS-NAME,LeagueClient.exe,Gaming-JP
- PROCESS-NAME,League of Legends.exe,Gaming-JP

# 最终幻想14
- DOMAIN-SUFFIX,finalfantasyxiv.com,Gaming-JP
- DOMAIN-SUFFIX,square-enix.com,Gaming-JP
- PROCESS-NAME,ffxiv_dx11.exe,Gaming-JP

# 原神（国际服）
- DOMAIN-SUFFIX,hoyoverse.com,Gaming
- DOMAIN-SUFFIX,mihoyo.com,Gaming
- PROCESS-NAME,GenshinImpact.exe,Gaming
```

示例里同时用了 `Gaming` 和 `Gaming-JP` 两个组，两个都要先在 `proxy-groups` 里定义好（注释里只写了 Gaming-JP 的定义）。

注意，`PROCESS-NAME` 规则本身并不依赖 TUN。只要 `find-process-mode` 没设成 `off`（mihomo 默认是 `strict`），系统代理模式下本机程序发起的连接一样能按进程名匹配。

但游戏客户端大多不认系统代理（UDP 流量也走不了系统代理），流量压根进不了 Clash，规则自然也就没法生效。所以游戏场景还是建议开 TUN 模式，在客户端设置里找到 TUN 选项打开即可。两种模式的区别见[TUN 模式 vs 系统代理](/posts/tun-vs-system-proxy/)。

另外，局域网里其他设备连过来的连接拿不到进程信息，`PROCESS-NAME` 对它们无效。

### AI 服务走专用节点组

ChatGPT、Claude 这些 AI 服务对 IP 地区有要求。有些节点的 IP 被它们封了，有些节点所在的地区根本用不了这些服务。把 AI 服务单独分一个组，切到能用的节点会方便很多。

```yaml
# AI 服务 - 走专用策略组
# OpenAI / ChatGPT
- DOMAIN-SUFFIX,openai.com,AI-Services
- DOMAIN-SUFFIX,chatgpt.com,AI-Services
- DOMAIN-SUFFIX,oaistatic.com,AI-Services
- DOMAIN-SUFFIX,oaiusercontent.com,AI-Services
- DOMAIN-SUFFIX,ai.com,AI-Services

# Anthropic / Claude
- DOMAIN-SUFFIX,anthropic.com,AI-Services
- DOMAIN-SUFFIX,claude.ai,AI-Services
- DOMAIN-SUFFIX,claude.com,AI-Services   # 含 platform.claude.com（登录与 OAuth 令牌刷新）

# Google AI
- DOMAIN-SUFFIX,gemini.google.com,AI-Services
- DOMAIN-SUFFIX,deepmind.google,AI-Services
- DOMAIN-SUFFIX,bard.google.com,AI-Services

# Microsoft Copilot
- DOMAIN-SUFFIX,copilot.microsoft.com,AI-Services

# Perplexity
- DOMAIN-SUFFIX,perplexity.ai,AI-Services

# Midjourney
- DOMAIN-SUFFIX,midjourney.com,AI-Services

# Suno (AI 音乐)
- DOMAIN-SUFFIX,suno.com,AI-Services
```

AI-Services 这个组建议用 `select`（手动选择），别用 `url-test`（自动选最快的）。延迟最低的节点不一定能正常访问这些 AI 服务，手动选才能保证切到的是真能用的那个。各家 AI 服务具体怎么限制 IP，见[ChatGPT / Claude / Gemini 的 IP 策略与解锁](/posts/ai-services-unlock/)。

### 强制某些网站走代理

有些网站在国内能打开，但走代理更快、功能更全，或者你就是想用境外 IP 访问、看到不一样的内容。

```yaml
# GitHub - 国内虽然能访问，但速度极不稳定，走代理更流畅
- DOMAIN-SUFFIX,github.com,Proxy
- DOMAIN-SUFFIX,githubusercontent.com,Proxy
- DOMAIN-SUFFIX,github.io,Proxy
- DOMAIN-SUFFIX,githubassets.com,Proxy

# Stack Overflow - 国内能访问但经常很慢
- DOMAIN-SUFFIX,stackoverflow.com,Proxy
- DOMAIN-SUFFIX,stackexchange.com,Proxy
- DOMAIN-SUFFIX,sstatic.net,Proxy

# Docker Hub - 镜像拉取经常超时
- DOMAIN-SUFFIX,docker.com,Proxy
- DOMAIN-SUFFIX,docker.io,Proxy

# npm 源 - 默认源在国内很慢（也可以改用国内镜像，但走代理更简单）
- DOMAIN-SUFFIX,npmjs.org,Proxy
- DOMAIN-SUFFIX,npmjs.com,Proxy

# Wikipedia - 部分地区已被墙
- DOMAIN-SUFFIX,wikipedia.org,Proxy
- DOMAIN-SUFFIX,wikimedia.org,Proxy
```

### 屏蔽特定域名

公共广告拦截规则之外，自己再补一份屏蔽名单。

```yaml
# 屏蔽特定广告和追踪域名
- DOMAIN-SUFFIX,annoying-ads.com,REJECT
- DOMAIN-SUFFIX,user-tracker.net,REJECT

# 用关键词匹配批量屏蔽 - 注意：关键词匹配范围广，可能误伤
- DOMAIN-KEYWORD,adservice,REJECT
- DOMAIN-KEYWORD,analytics,REJECT
- DOMAIN-KEYWORD,tracking,REJECT

# 屏蔽特定 App 的联网请求（建议开启 TUN 模式，确保该 App 的流量都经过 Clash）
- PROCESS-NAME,bloatware.exe,REJECT
```

`DOMAIN-KEYWORD` 的匹配范围很广，用的时候要小心。`DOMAIN-KEYWORD,analytics,REJECT` 会屏蔽所有域名里带“analytics”的请求，可能把正常网站的功能也弄坏（有些网站的 analytics 子域名并不是拿来做追踪的）。

所以建议优先用精确的 `DOMAIN-SUFFIX`，少用模糊的 `DOMAIN-KEYWORD`。只有确定这个关键词不会误伤的时候，再上关键词规则。

## 调试自定义规则

规则写好以后，还得确认它真的生效了。没生效的话，也要能查出原因。

### 查看规则匹配结果

在 Clash Verge Rev 里打开“连接”页面。这里列出了当前所有活跃的网络连接。每条连接里，Host 是目标域名或 IP，Rule 是匹配到的规则（比如 `DOMAIN-SUFFIX,github.com`），Chains 是用到的策略组和最终节点，Type 是连接类型，TCP 或 UDP。

找到你要检查的那条连接，看 Rule 这一列。显示的如果不是你写的自定义规则，说明规则没匹配上，一般是位置不对（放在了别的规则后面），或者写法有误。

实际操作时，我们先在浏览器里打开目标网站，然后马上切到 Clash Verge Rev 的连接页面看。注意一个网站可能产生好几条连接（主页面、CSS、JS、图片可能来自不同的域名），要找对是哪一条。

### 常见错误和排查方法

#### 规则放在了兜底规则后面

这是最常见的错误。`MATCH,Proxy` 会匹配所有流量，放在它后面的规则永远不会被检查到。

```yaml
# 错误写法
rules:
  - RULE-SET,proxy,Proxy
  - GEOIP,CN,DIRECT
  - MATCH,Proxy               # 这条匹配一切，后面的规则永远无效
  - DOMAIN-SUFFIX,my-site.com,DIRECT  # 永远不会被匹配到
```

```yaml
# 正确写法
rules:
  - DOMAIN-SUFFIX,my-site.com,DIRECT  # 自定义规则放最前面
  - RULE-SET,proxy,Proxy
  - GEOIP,CN,DIRECT
  - MATCH,Proxy
```

#### 域名拼写错误

规则不会做模糊匹配。`DOMAIN-SUFFIX,gooogle.com,Proxy`（多了一个 o）是匹配不到 `google.com` 的，写的时候还是仔细核对一下拼写吧。

排查的话，在连接日志里搜目标域名，看它实际命中的是哪条规则。命中的如果是兜底的 `MATCH` 或者其他通用规则，没轮到你的自定义规则，就说明你的规则没匹配上。

#### rule-provider 的 behavior 填错

规则文件里是纯域名列表，一行一个域名，behavior 却设成了 `classical`，Clash 会尝试解析每一行的规则类型前缀，找不到前缀，这些规则就一条也加载不进去（mihomo 只会在日志里逐行报解析警告，不会报配置错误，所以不太容易发现）。

```yaml
# 错误：文件内容是纯域名，但 behavior 写了 classical
my-rules:
  type: file
  behavior: classical     # 错！应该是 domain
  path: ./custom/domains.txt
  format: text
```

```yaml
# 正确
my-rules:
  type: file
  behavior: domain        # 纯域名列表用 domain
  path: ./custom/domains.txt
  format: text
```

反过来，文件里写的是 `DOMAIN-SUFFIX,xxx.com` 这种带前缀的规则，behavior 就必须用 `classical`。

#### 策略组名称不存在

规则指向的策略组，必须在 `proxy-groups` 里定义过。比如写了 `DOMAIN-SUFFIX,example.com,GameNodes`，配置里却没有叫“GameNodes”的策略组，Clash 就会报错。

排查时看 Clash Verge Rev 的日志页面，配置加载失败时一般会输出具体的错误信息。

#### 订阅更新把自定义规则覆盖了

直接在配置文件里加的规则，订阅一更新，新的配置文件替换掉旧的，你的修改就全没了。

解决办法是改用扩展脚本，或者用独立的 rule-provider 文件再配合扩展脚本。扩展脚本是在订阅配置加载之后才跑的，不受更新影响。

## 规则语法速查表

下面是 Clash / mihomo 常用的规则类型（完整的规则说明见 [mihomo 官方文档](https://wiki.metacubex.one/)）：

| 类型 | 语法 | 示例 | 说明 |
|------|------|------|------|
| 精确域名 | `DOMAIN` | `DOMAIN,example.com,Proxy` | 只匹配 `example.com` 本身，不匹配子域名 |
| 域名后缀 | `DOMAIN-SUFFIX` | `DOMAIN-SUFFIX,google.com,Proxy` | 匹配 `google.com` 及其所有子域名 `*.google.com` |
| 域名关键词 | `DOMAIN-KEYWORD` | `DOMAIN-KEYWORD,google,Proxy` | 域名中包含 `google` 就匹配 |
| IP 段 | `IP-CIDR` | `IP-CIDR,1.2.3.0/24,DIRECT` | 匹配目标 IP 在指定范围内 |
| IPv6 段 | `IP-CIDR6` | `IP-CIDR6,2001:db8::/32,DIRECT` | 匹配目标 IPv6 地址在指定范围内（mihomo 里它只是 `IP-CIDR` 的别名） |
| 国家 IP | `GEOIP` | `GEOIP,CN,DIRECT` | 根据 GeoIP 数据库判断目标 IP 所属国家 |
| 进程名 | `PROCESS-NAME` | `PROCESS-NAME,chrome.exe,Proxy` | 匹配发出请求的进程名（仅对本机发起的连接有效，`find-process-mode` 不能为 `off`） |
| 目标端口 | `DST-PORT` | `DST-PORT,22,DIRECT` | 匹配目标端口号 |
| 源端口 | `SRC-PORT` | `SRC-PORT,7777,DIRECT` | 匹配来源端口号 |
| 规则集 | `RULE-SET` | `RULE-SET,my-rules,Proxy` | 引用 rule-provider 中定义的规则集 |
| GeoSite | `GEOSITE` | `GEOSITE,google,Proxy` | 使用内置 GeoSite 数据库匹配（mihomo） |
| 兜底 | `MATCH` | `MATCH,Proxy` | 匹配所有未被前面规则命中的流量，必须放最后 |

### 规则的排列顺序

规则的顺序直接决定分流对不对。按下面的优先级从上往下排：
```
1. REJECT 规则（广告拦截）—— 最先处理，避免广告请求浪费带宽
2. 自定义直连规则（公司内网等）—— 确保内网流量不走代理
3. 自定义代理/特定节点规则 —— 特殊网站走指定路径
4. 公共规则集（RULE-SET）—— 覆盖常见网站
5. GEOIP,CN,DIRECT —— 兜底：中国 IP 直连
6. MATCH,Proxy —— 最终兜底：剩余流量走代理
```

## 完整示例：从零加一套自定义规则

用一个完整的例子把上面的内容串起来。假设需求是这样的：公司内网域名 `*.mycompany.com` 和 `*.internal.corp` 直连；GitHub 系列域名走代理（默认规则没覆盖到）；ChatGPT 和 Claude 走一个专门的美国节点组；英雄联盟走日本节点；再屏蔽一个烦人的广告域名 `spam-tracker.net`。

推荐用扩展脚本来实现：

```javascript
function main(config) {
  // ---------- 创建策略组 ----------
  const allProxies = config.proxies.map(p => p.name);
  
  // AI 服务策略组 - 筛选美国节点
  const usProxies = allProxies.filter(name =>
    /美国|US|United States|America/i.test(name)
  );
  if (usProxies.length > 0) {
    config["proxy-groups"].push({
      name: "AI-Services",
      type: "select",
      proxies: usProxies,
    });
  }
  
  // 游戏策略组 - 筛选日本节点
  const jpProxies = allProxies.filter(name =>
    /日本|JP|Japan|Tokyo|Osaka/i.test(name)
  );
  if (jpProxies.length > 0) {
    config["proxy-groups"].push({
      name: "Gaming-JP",
      type: "url-test",
      proxies: jpProxies,
      url: "http://www.gstatic.com/generate_204",
      interval: 300,
    });
  }
  
  // ---------- 自定义规则 ----------
  const customRules = [
    // 1. 屏蔽广告
    "DOMAIN-SUFFIX,spam-tracker.net,REJECT",
    
    // 2. 公司内网直连
    "DOMAIN-SUFFIX,mycompany.com,DIRECT",
    "DOMAIN-SUFFIX,internal.corp,DIRECT",
    "IP-CIDR,10.0.0.0/8,DIRECT,no-resolve",
    
    // 3. GitHub 走代理
    "DOMAIN-SUFFIX,github.com,Proxy",
    "DOMAIN-SUFFIX,githubusercontent.com,Proxy",
    "DOMAIN-SUFFIX,github.io,Proxy",
    "DOMAIN-SUFFIX,githubassets.com,Proxy",
    
    // 4. AI 服务走专用组
    "DOMAIN-SUFFIX,openai.com,AI-Services",
    "DOMAIN-SUFFIX,chatgpt.com,AI-Services",
    "DOMAIN-SUFFIX,anthropic.com,AI-Services",
    "DOMAIN-SUFFIX,claude.ai,AI-Services",
    "DOMAIN-SUFFIX,claude.com,AI-Services",
    
    // 5. 英雄联盟走日本节点
    "DOMAIN-SUFFIX,riotgames.com,Gaming-JP",
    "DOMAIN-SUFFIX,leagueoflegends.com,Gaming-JP",
    "PROCESS-NAME,LeagueClient.exe,Gaming-JP",
  ];
  
  config.rules = [...customRules, ...config.rules];
  
  return config;
}
```

脚本里筛节点用的正则带了 `i`，不区分大小写。所以 `US` 也会匹配到 Russia、Australia 这种名字里带“us”的节点，节点名比较乱的话，自己把正则改严一点。

保存脚本后，Clash Verge Rev 会自动重新加载配置。然后我们打开“连接”页面，访问 `github.com`，确认连接日志里显示的规则是 `DOMAIN-SUFFIX,github.com`，走的是 Proxy 策略组。再访问一下公司内网域名，确认走的是 DIRECT 即可。

## 常见问题

自定义规则会影响性能吗？几乎不会，放心加吧。Clash 的规则匹配本身就很快，几条到几十条自定义规则的影响完全可以忽略。就算加上公共规则集的几千条规则，在现在的设备上也感觉不到延迟。

真到了上百条的量级，建议整理成 rule-provider 文件，用 `domain` 或 `ipcidr` behavior 加载。这两种 behavior 会把规则加载进高效的数据结构（哈希表或前缀树），查询速度接近 O(1)，比逐条线性匹配快得多。

怎么找到某个网站对应的域名？可以用浏览器的开发者工具：按 F12，切到 Network（网络）面板，再访问目标网站，就能看到浏览器发出的所有请求和它们的目标域名。主域名一般就是地址栏里那个，但很多网站还会从别的域名加载资源，比如 CDN、API。

也可以看 Clash 的连接日志。访问目标网站后，到 Clash Verge Rev 的“连接”页面里搜。这里显示的是实际经过代理客户端的所有连接，比浏览器开发者工具更全（非浏览器应用的流量也在里面）。

还可以用命令行。在 PowerShell 或终端里用 `nslookup` 或 `ping` 看域名的解析结果，确认域名有没有写对（开着 TUN 加 Fake-IP 的话，解析出来的可能是 198.18 开头的假地址，不用奇怪哦）。

订阅更新后自定义规则丢了怎么办？这算是最经典的坑了。直接改配置文件加的规则，每次订阅更新都会被覆盖。

解决办法很明确：用 Clash Verge Rev 的扩展脚本。扩展脚本独立于订阅配置，订阅更新只替换配置文件本身，碰不到脚本。每次加载配置时脚本都会自动跑一遍，把你的自定义规则注进去。

如果你用的客户端不支持这类脚本，替代办法是把自定义规则写成本地的 rule-provider 文件，再在配置里引用。订阅更新如果不覆盖 rule-providers 段和本地文件，规则就能留下来。但这取决于具体客户端和订阅转换服务的行为，没有扩展脚本可靠。

可以给特定应用设置不同的代理节点吗？可以，用 `PROCESS-NAME` 规则：

```yaml
# 微信走直连
- PROCESS-NAME,WeChat.exe,DIRECT
# Chrome 浏览器走代理
- PROCESS-NAME,chrome.exe,Proxy
# Telegram 走专用节点组
- PROCESS-NAME,Telegram.exe,Telegram
# Steam 走游戏节点
- PROCESS-NAME,steam.exe,Gaming
```

前提是流量能进到 Clash，并且 `find-process-mode` 不能设成 `off`（mihomo 默认是 `strict`；官方文档推荐在路由器上设成 `off`）。进程规则不生效的话，先检查最终生效的配置（包括订阅或客户端写进去的部分）里，这一项是不是被设成了 `off`。

系统代理模式下也能识别本机连接的来源进程，但代理客户端只看得到遵循系统代理设置的应用的流量，不走系统代理的程序（比如很多游戏）根本不会经过 Clash。TUN 模式通过虚拟网卡捕获所有流量，这类程序也能管到，所以按应用分流时更推荐开 TUN。注意进程识别只对本机发起的连接有效，局域网其他设备经由本机代理的流量，没法按进程名匹配。

查进程名的方法：打开任务管理器（Ctrl+Shift+Esc），在“详细信息”标签页里找到目标程序，“名称”这一列显示的就是 `PROCESS-NAME` 要填的值。

DOMAIN 和 DOMAIN-SUFFIX 该用哪个？绝大多数情况用 `DOMAIN-SUFFIX`。`DOMAIN-SUFFIX,google.com` 会匹配 `google.com` 本身，以及 `www.google.com`、`mail.google.com` 等所有子域名。一个网站一般有很多子域名，分别用于主站、API、CDN、静态资源等，用 `DOMAIN-SUFFIX` 一条规则就能全部覆盖。

`DOMAIN,www.google.com` 只匹配 `www.google.com` 这一个域名。只有确实需要单独控制某个子域名的路由（让其他子域名走别的规则）时才用它。

规则能用正则表达式吗？原版 Clash 的规则不支持正则，mihomo 现在支持了：`DOMAIN-REGEX` 按正则匹配域名，`PROCESS-NAME-REGEX` 按正则匹配进程名，另外还有一个 `DOMAIN-WILDCARD`，只支持 `*` 和 `?` 两种通配符（见 [mihomo 的规则说明](https://wiki.metacubex.one/config/rules/)）。

内核不支持这几种规则的话，还有两个替代办法。一个是用 `DOMAIN-KEYWORD` 做模糊匹配，虽然不是正则，但简单的模式也能覆盖一些。另一个是用扩展脚本动态生成规则，JavaScript 里想用什么逻辑都行（正则、字符串处理都可以），生成好再注入配置即可。
