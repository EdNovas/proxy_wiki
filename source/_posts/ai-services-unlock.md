---
title: "ChatGPT / Claude / Gemini 的 IP 策略与解锁"
date: 2026-05-10
updated: 2026-11-29
categories:
  - 流媒体与解锁
tags:
  - ChatGPT
  - Claude
  - Gemini
  - AI
  - 解锁
  - IP策略
excerpt: "ChatGPT 同时查地区和 IP 类型，香港节点直接被拒，热门共享节点也大多被标记过；Claude 主要限地区，Gemini 能上 Google 基本就能用。AI 域名最好单独分流到一个固定的美国或日本节点，别交给自动切换。"
index_img: /images/posts/ai-services-unlock.jpg
---

## 前言

很多人的节点看 Netflix 一点问题没有，打开 ChatGPT 却一直提示 Access denied；换成香港节点，干脆提示地区不可用。

AI 服务对访问 IP 的限制，和流媒体解锁有不少相似的地方，但出发点不一样，节点的选法也就跟着不一样。部分服务在中国大陆不能直接访问，部分会封数据中心 IP，各家的松紧程度差得还挺多。

![ChatGPT 地区限制提示](/images/inline/chatgpt-blocked.jpg)
*图片来源：[Tenorshare](https://www.tenorshare.com/)*

## 和流媒体解锁的区别

流媒体解锁要解决的是版权授权按地域切分的问题。Netflix 在不同国家有不同的内容库，解锁就是为了看到某个地区的内容（原理之前写过，见[流媒体解锁是什么](/posts/streaming-unlock-basics/)）。

AI 服务的限制，来源要多一些。

一层是合规和法律。OpenAI、Anthropic 这些公司在服务条款里明确列出了不支持的国家和地区，背后一般是出口管制法规、数据隐私法规，以及公司自己的风险评估。中国大陆、俄罗斯、伊朗等地区，被多数美国 AI 公司排除在服务范围之外。

再一层是防滥用。AI 服务的运营成本比流媒体高得多，每一次对话都在消耗 GPU 算力，而 GPU 算力有限，又贵。为了防止大规模滥用（比如用自动化脚本批量调用、拿免费额度套利），服务商会主动封掉大量数据中心 IP。这个逻辑和流媒体封数据中心 IP 差不多：正常用户不会从数据中心访问 ChatGPT。

还有反欺诈。ChatGPT 的免费版、Claude 的免费额度吸引了大量用户，其中有一部分人靠不停注册新账号来突破使用限制，而代理和 VPN 的 IP 正是这类行为的常见特征。把这些 IP 封掉，可以有效压住这类滥用。

### 策略变化快

和流媒体平台比，AI 服务的 IP 策略变化更频繁。这些公司还处在快速发展阶段，服务条款、可用地区、IP 检测策略都在不断调整。

一个月前还能正常用的 IP 段，下个月可能就被封了；之前限制很严的服务，也可能突然放宽了地区限制。

所以下面的具体信息有时效性，写的是截至更新日期的情况，实际用的时候以当时的测试结果为准（怎么测见[解锁检测工具](/posts/unlock-testing-tools/)）。

## ChatGPT（OpenAI）

[ChatGPT](https://chat.openai.com/) 是目前对 IP 限制最严格的主流 AI 服务。

### 可用地区

OpenAI 官方公布了一份支持国家列表。截至目前，中国大陆、中国香港（SAR）、俄罗斯、伊朗、朝鲜、叙利亚，以及其他受美国制裁的国家和地区，都用不了 ChatGPT。

注意香港是明确列在不可用地区里的，很多人在这里踩坑。

**别以为香港节点就能用 ChatGPT。**

### IP 限制

OpenAI 对 IP 类型的检测，比大多数流媒体平台都激进。

数据中心 IP 被大规模封锁。AWS、GCP、Azure、Vultr、DigitalOcean、BandwagonHost 这些主流云服务商的 IP 段都在封锁范围里，而且做法是对整个 ASN 或 IP 段批量标记，一封就是一大片。

共享的代理 IP 风险很高。被很多人同时用的代理出口 IP，会被检测出来然后封掉。这就是为什么很多机场的节点能看 Netflix，却用不了 ChatGPT：太多人从同一个 IP 访问 ChatGPT，触发了 OpenAI 的异常检测。

OpenAI 还会给 IP 打信誉分。它用的 IP 检测系统会综合看 IP 的类型、历史行为、并发访问量等多个维度。就算一个 IP 没被明确拉黑，信誉分低也可能导致频繁的人机验证，或者直接拒绝访问。原生 IP、住宅 IP 这些类型怎么区分，见[什么是原生 IP、广播 IP、住宅 IP](/posts/ip-types/)。

### 常见报错

用不合规的 IP 访问 ChatGPT，可能会看到“Access denied”或者“You do not have access to chat.openai.com”。也可能是反复弹 Cloudflare 人机验证，验证通过了还是进不去；或者登录后被强制登出，页面提示服务在你的地区不可用。

更严重的情况是账号被标记，甚至被封。这种情况不常见，但确实存在。OpenAI 的条款明确禁止从不支持的地区访问服务，如果系统发现你的账号长期从受限地区登录，理论上有权封号。

### 网页版和 API 的区别

这一点很关键：ChatGPT 网页版和 OpenAI API 的 IP 限制程度不一样。

网页版（chat.openai.com / chatgpt.com）限制最严，因为它直接面向终端用户，是滥用的重灾区。OpenAI 在网页版前面部署了 Cloudflare 的防护层，IP 类型和地区都查得很严。

API 就宽松一些。API 按量付费，用户已经用信用卡验证过身份，滥用的经济动机低，所以 API 对数据中心 IP 的封锁力度明显比网页版弱。很多在网页版被封的 IP，走 API 照样能正常调用。

所以如果你主要是要用 ChatGPT 的能力，不一定非得用网页界面，那么走 API 可以避开大部分针对数据中心 IP 的拦截。市面上有不少基于 OpenAI API 的第三方客户端，可用性通常比直接上网页版要好。

但地区限制对 API 一样有效。OpenAI 的[支持国家和地区列表](https://developers.openai.com/api/docs/supported-countries)写明，在列表之外访问或提供访问服务，可能导致账号被封禁或暂停，中国大陆和香港都不在列表里。

### 节点和订阅

节点方面，美国、日本、新加坡、台湾地区、英国的原生 IP 节点可用性最好。部分干净的数据中心 IP 现在还能用，但比例在持续下降。机场里标了“ChatGPT 可用”或“AI 解锁”的节点，一般是专门测过的。

ChatGPT Plus / Pro 订阅需要绑定支付方式。OpenAI 接受的支付方式有地区限制，中国大陆发行的信用卡通常用不了。常见的办法是用虚拟信用卡服务（比如 WildCard、Depay 等，这类第三方服务的状态变化也快，开卡充值前先确认它还在正常运营），或者用支持地区发行的实体信用卡。

## Claude（Anthropic）

[Claude](https://claude.ai/) 对 IP 类型的限制目前比 ChatGPT 宽松不少，它主要卡的是地区。

### 可用地区

Anthropic 一直在扩展 Claude 的可用地区。现在的支持地区列表里已经有一百八十多个国家和地区，美国、英国、日本、澳大利亚和许多欧洲国家都在里面。中国大陆、香港、澳门不在列表中。

和 OpenAI 不一样的是，Anthropic 对 IP 类型的检测并不算严。

### IP 限制

Claude 对数据中心 IP 的容忍度比较高。和 ChatGPT 比，它封数据中心 IP 的力度明显弱，很多在 ChatGPT 上被封的数据中心 IP，访问 Claude 还是正常的。这可能和 Anthropic 现在的用户规模、策略侧重有关（公司还在扩张，用户增长的优先级比严格管控 IP 高）。

限制主要在地区层面。只要你的 IP 地理位置在支持的国家，不管是住宅 IP 还是数据中心 IP，大概率都能正常用。

另外 Claude 免费版有明确的使用量限制。同一个 IP 的用量如果异常偏高，可能会触发额外的限制。这类限制主要是防滥用的，算不上地区封锁。

### 网页版和 API

Claude API 和网页版适用同一份地区限制。Anthropic 的 [Supported Regions Policy](https://www.anthropic.com/legal/supported-regions)（页面标注的是 2026 年 11 月 12 日起生效的版本）用同一份支持地区列表约束 Claude.ai、Claude Code 和 API / 开发者平台，并且按使用者的实际所在地来判断。中国大陆、香港、澳门都不在列表里。

API 用 API Key 认证、按量计费，技术层面的 IP 拦截可能比网页版少，但 API 的可用地区并不比网页版更广。

和 OpenAI 类似，如果你主要是要用 Claude 的能力，走 API 会更稳一些。

### 节点和订阅

美国、英国节点的可用性最好，日本节点一般也能正常用。数据中心 IP 多数情况下都可以，选择范围比 ChatGPT 宽很多。

Claude Pro 订阅同样需要绑定国际信用卡。支持的支付方式和 OpenAI 差不多，中国大陆发行的卡一般用不了，需要用虚拟信用卡或者海外卡解决。

## Google Gemini

Gemini 是三大主流 AI 服务里访问限制最宽松的。

### 可用地区

大多数能用 Google 服务的国家和地区，都能访问 Gemini。Google 的基础设施覆盖面极广，管 IP 的经验也最丰富，只是这些经验主要用在了扩大服务覆盖上，限制反倒是最松的。

中国大陆因为 Google 服务本身被墙，自然打不开 Gemini。另外 Google 自己的 [Gemini 可用地区列表](https://support.google.com/gemini/answer/13575153)里，中国大陆只标了“Workspace only”，个人账号本来就不在支持范围内。

只要你能访问 Google，基本就能用 Gemini。

### IP 限制

Gemini 对 IP 类型不敏感，封数据中心 IP 的力度是三家里最低的。Google 自己就是全球最大的云服务商之一（GCP），对来自数据中心的流量容忍度更高。

它的访问控制更多靠 Google 账号体系，IP 地址没那么重要。只要有一个正常的 Google 账号，从大多数 IP 都能正常用 Gemini。

付费版可能有额外的地区限制。付费的 Google AI Pro（以前叫 Gemini Advanced）在某些地区可能还没上线，这更多是产品推广节奏的问题，和 IP 封锁关系不大。

### 节点和订阅

几乎任何能访问 Google 的节点都能用 Gemini，美国、日本、新加坡、台湾地区等节点都可以，数据中心 IP 一般也不会遇到问题。

付费订阅走 Google One 平台。2025 年 5 月起 Gemini Advanced 这个名字已经停用，原来的 Google One AI Premium 套餐改名叫 Google AI Pro。Google 的支付体系比 OpenAI 和 Anthropic 成熟，支持的支付方式也更多，但中国大陆的支付方式还是不被接受，需要用外区 Google 账号配合国际支付方式。

## 其他 AI 服务

Midjourney 通过 Discord 提供服务（同时也有独立网页版）。Discord 本身在中国大陆被屏蔽，但只要你能访问 Discord，用 Midjourney 基本不会碰到 IP 相关的限制。Discord 对 IP 类型不敏感，数据中心 IP 也能正常用。

Microsoft Copilot（原 Bing AI）是微软的产品，按微软的说法，它在全球 170 多个市场可用，中国大陆和受禁运的地区例外，香港可以用。它的 IP 限制极少，可能是主流 AI 服务里最容易访问的，不过部分高级功能可能有地区差异。

Perplexity 的可访问性介于 ChatGPT 和 Gemini 之间。它对数据中心 IP 有一定限制，但远没有 ChatGPT 严，美国、日本等地区的节点一般都能正常用。

Suno、Udio 这类 AI 音乐生成服务属于垂直领域，限制通常比较少，但各家策略不一样，需要逐个测试。一般来说，能访问 ChatGPT 的节点也能访问它们。

## 各服务对比

| 服务 | 封锁力度 | 推荐地区 | 数据中心 IP 可用性 | API 限制 | 注册难度 |
|------|---------|---------|-----------------|---------|---------|
| ChatGPT 网页版 | 4 | US / JP / SG / TW | 差 | N/A | 需海外手机号 |
| ChatGPT API | 2 | 支持地区均可 | 中等 | 宽松 | 需国际支付方式 |
| Claude 网页版 | 3 | US / UK / JP | 中等 | N/A | 需海外手机号 |
| Claude API | 2 | 支持地区均可 | 较好 | 宽松 | 需国际支付方式 |
| Gemini | 2 | 广泛 | 较好 | 宽松 | 需 Google 账号 |
| Midjourney | 1 | N/A（走 Discord） | 好 | N/A | Discord 账号即可 |
| Copilot | 1 | 全球（中国大陆除外） | 好 | 宽松 | 微软账号即可 |
| Perplexity | 2 | US / JP | 中等 | 宽松 | 邮箱即可 |

封锁力度按 1 到 4 打分，数字越大越严：1 是几乎没有限制，4 是主动封锁数据中心 IP、同时限制地区。

## 节点怎么选

不同 AI 服务对节点的要求不一样。

ChatGPT 对节点质量的要求最高。优先选美国、日本的原生 IP 节点（可用性最好，被封的概率最低）；新加坡、台湾地区的节点可用性也不错，延迟对亚洲用户更友好。

香港节点别用。香港在 OpenAI 的封锁名单里，用香港 IP 访问可能导致账号被标记。热门的共享节点也尽量避开，一个节点要是有几千人同时在用，这个出口 IP 大概率已经被 OpenAI 标记了。

Claude 的要求宽松一些。美国、英国节点是首选，日本节点一般也可以，数据中心 IP 在大多数情况下不会有问题。选择范围比 ChatGPT 大很多，不需要刻意去找原生 IP 节点（香港照样不行哦，它不在 Claude 的支持列表里）。

如果你同时用好几个 AI 服务，建议在代理客户端里单独建一个“AI”策略组，把所有 AI 服务的域名都指过去，再选一个质量比较高的节点作为默认出口。这样 AI 服务能稳定用，其他流量的分流也不受影响。建策略组的写法可以参考[如何自定义规则](/posts/custom-rules/)。

## 分流规则

在 Clash（[mihomo](https://github.com/MetaCubeX/mihomo)）的配置里，可以给 AI 服务单独写一组分流规则：

```yaml
# AI 服务分流规则
rules:
  # OpenAI / ChatGPT
  - DOMAIN-SUFFIX,openai.com,AI
  - DOMAIN-SUFFIX,chatgpt.com,AI
  - DOMAIN-SUFFIX,oaistatic.com,AI
  - DOMAIN-SUFFIX,oaiusercontent.com,AI

  # Anthropic / Claude
  - DOMAIN-SUFFIX,anthropic.com,AI
  - DOMAIN-SUFFIX,claude.ai,AI
  - DOMAIN-SUFFIX,claude.com,AI

  # Google Gemini
  - DOMAIN-SUFFIX,gemini.google.com,AI
  - DOMAIN-SUFFIX,bard.google.com,AI
  - DOMAIN-SUFFIX,aistudio.google.com,AI

  # Midjourney
  - DOMAIN-SUFFIX,midjourney.com,AI

  # Perplexity
  - DOMAIN-SUFFIX,perplexity.ai,AI

  # Suno
  - DOMAIN-SUFFIX,suno.com,AI

  # 通用 AI 相关
  - DOMAIN-SUFFIX,openrouter.ai,AI
```

规则最后那一列的 AI 就是上面说的策略组，名字要和 `proxy-groups` 里建的组对上（对不上的话配置会报错）。

如果用 rule-provider，也可以把这些规则整理成一个独立的规则集文件，维护和更新都方便一些，具体见 [Clash 规则集详解](/posts/clash-rule-providers/)。

sing-box 的路由规则是 JSON 格式，写法不一样，但逻辑一样：把 AI 服务的域名指向专门的出站节点或者策略组即可。

## 注册账号

账号注册这一步，同样要注意 IP。

### 用干净的 IP 注册

注册新账号时，尽量用原生 IP 或者干净的住宅 IP。这些平台在注册阶段的 IP 检测，往往比日常使用时更严（注册是滥用者的必经之路，平台自然会在这里把门槛抬高）。

如果你用的是一个已经被很多人注册过的共享代理 IP，注册过程中可能会多出好几步验证，甚至直接被拒。

### 手机号验证

ChatGPT 和 Claude 注册都需要手机号验证，中国大陆的手机号（+86）在这些平台上通常不被接受。

有海外实体手机号的话，直接用就行。没有的话，可以用接码平台拿一个临时的海外手机号（注意选靠谱的平台，号码被大量复用的话注册会失败）；或者用 Google Voice 这类虚拟号码服务（部分平台可能不接受虚拟号码）。

### 支付方式

ChatGPT Plus、Claude Pro 这些付费订阅需要国际支付方式。

可以用虚拟信用卡服务，比如 WildCard 等平台提供专门针对 AI 服务订阅优化的虚拟卡，同样先确认平台还在正常运营。有海外银行账户的话，直接用海外实体信用卡就行。

还有一个办法是 Apple ID 余额。部分 AI 服务的 iOS 应用支持通过 App Store 订阅，可以用外区 Apple ID 配合礼品卡充值来付。

### 注册之后

不要频繁切换登录地区。今天从美国登录，明天从日本，后天又从新加坡，这种模式在 AI 平台的安全系统看来非常可疑，可能触发安全审查，甚至账号锁定。

选定一个地区之后尽量保持一致。偶尔切换一下问题不大，频繁跳来跳去风险就高了。

正常使用的情况下（不是大规模自动化调用），通过代理访问一般不会导致封号。但风险始终存在，因为技术上这确实违反了这些服务的使用条款。

## 常见坑

### 香港节点

这是最常见的坑之一。很多人想当然地觉得，香港节点是访问海外服务的最佳选择：延迟低、速度快、带宽充足。但 OpenAI 明确把香港列为不支持的地区，用香港 IP 访问 ChatGPT 不但会被拒绝，还可能让账号被标记。

如果你的机场默认节点是香港，一定要给 ChatGPT 相关的域名单独配分流规则，把流量导到美国、日本这些支持地区的节点上。

### Netflix 和 ChatGPT 的检测方式

流媒体解锁和 AI 服务用的是不同的 IP 检测数据库和策略。Netflix 可能用 MaxMind 的数据库来判断 IP 类型，OpenAI 则可能用另一套检测系统（包括但不限于 ipinfo.io、IPQualityScore 等）。

同一个 IP，在 MaxMind 里被标成住宅 IP（能解锁 Netflix），在 ipinfo.io 里却被标成数据中心 IP（用不了 ChatGPT），这种不一致完全可能发生。

所以别拿“能看 Netflix”去推断“能用 ChatGPT”，这两件事要分开测。

### 节点自动切换

很多代理客户端都支持自动切换节点，比如按延迟最低自动选、负载均衡等。普通上网这样很方便，但对 AI 服务来说可能会带来麻烦。

如果客户端在一次对话中间自动换了节点，你的 IP 突然从美国变成了日本，AI 平台的安全系统可能会判定这是异常行为。轻的话要重新验证，重的话会话直接中断。

建议给 AI 服务用固定节点，别用自动切换的策略组。实在要自动切换，至少把范围限制在同一个国家的节点之间吧。

### 浏览器指纹

IP 地址并不是 AI 平台检测的唯一维度。浏览器指纹（User-Agent、屏幕分辨率、时区、语言设置、已安装的插件等）也是判断用户真实性的重要参考。

比如你的 IP 显示在美国，浏览器的时区却是 UTC+8（中国标准时间），语言是 zh-CN，这种不一致可能会引起平台的怀疑。

这里建议用无痕或隐私模式访问 AI 服务；或者单独开一个浏览器配置文件（Profile），把语言和时区设置成和节点所在地区一致。同一个浏览器配置文件里，也别混着用不同地区的代理。指纹的原理之前写过，见[浏览器指纹与隐私防护](/posts/browser-fingerprint/)。

### 免费节点

免费代理节点（不管是免费机场，还是公开分享的节点）拿来访问 AI 服务，问题尤其严重。这些节点通常被大量用户共享，出口 IP 早就被各大 AI 平台标记了，ChatGPT 用不了。

**免费节点还可能因为节点提供者的监控，导致账号信息泄露。**

访问 AI 服务，用付费、有信誉的代理服务是基本要求。

## 长期方案

### API 优先

如果你是 AI 工具的重度用户，强烈建议考虑走 API。

API 的 IP 限制比网页版宽松。API 用户已经通过付费验证了身份，平台对 API 流量的 IP 管控明显更松（地区限制照样有，前面说过）。

API 也不受前端变化影响。网页版的 Cloudflare 防护、验证码机制经常变，API 调用不受这些影响。客户端也可以自由选，不必依赖官方网页界面，本地客户端、终端工具、自建前端都行。

接入方式可以直接用 OpenAI、Anthropic、Google AI 的官方 API；也可以通过 OpenRouter 这类 API 聚合服务统一调用多个模型；客户端可以用 ChatBox、LobeChat、NextChat 等开源项目连 API。编辑器和命令行里的 AI 工具怎么走代理，见 [AI 编程工具走代理](/posts/ai-dev-tools-proxy/)。

API 的缺点是按量付费，没有“包月无限用”的选项（不像 ChatGPT Plus 每月固定一个价）。不过对普通使用量的用户来说，API 每个月的花费通常比 Plus 订阅费低。

### 专门的 AI 解锁节点

越来越多的代理服务商注意到了 AI 解锁的需求，开始提供专门的“AI 解锁”节点组。

这类节点一般用的是测过 AI 服务可用性的 IP，用户密度比较低（减少因为共享 IP 被封的风险），而且会定期检测、更换被封的 IP。

如果你的机场有这类节点，在规则里把 AI 服务的域名指过去，是最省心的方案。

### 自建

如果你有一定技术能力，对可控性要求也更高，自建代理节点来访问 AI 服务也是可行的。

选服务商的时候要关注 IP 质量，别只看价格和带宽，部分小众 VPS 供应商的 IP 还没被大规模标记。然后定期检测你的 IP 还能不能用，可以用 ipinfo.io 查 IP 类型，或者直接打开 AI 服务试一下。IP 被封了，就联系供应商换 IP，或者干脆换一家吧。

自建的好处是独享 IP，别人的滥用行为影响不到你的 IP 信誉。坏处是成本比较高，维护需要一定技术能力，IP 被封之后也得自己想办法解决。

## 常见问题

为什么节点能看 Netflix，却用不了 ChatGPT？不同服务用的 IP 检测系统和数据库不一样。Netflix 主要依赖 MaxMind 这类地理位置数据库，OpenAI 则可能用 ipinfo.io、IPQualityScore 这些更侧重 IP 类型识别的服务。同一个 IP，在 A 数据库里是住宅 IP，在 B 数据库里可能就成了数据中心 IP。所以流媒体解锁和 AI 服务解锁要分别测，不能互相推断。

用代理访问 ChatGPT 会被封号吗？有风险，但实际概率比较低。OpenAI 的服务条款确实限制了从不支持的地区访问，技术上说，用代理绕过地区限制就是违反条款。但实际执行中，OpenAI 目前的主要精力放在封 IP 这一端（直接阻止访问），封禁单个账号并不是它现在的重点。如果你用的是干净的 IP（不是被大规模共享的代理 IP）、不频繁切换登录地区、只是正常的个人使用（不是自动化批量调用），账号还有正常的付费记录，封号风险就相对低一些。但风险始终存在，这一点心里要有数。

API 和网页版的 IP 限制有什么区别？API 的 IP 限制通常比网页版宽松得多，不过三家情况不太一样。

OpenAI 的 API 对数据中心 IP 的容忍度比网页版高，很多网页版被封的 IP 走 API 还能正常调用。但地区限制同样适用于 API，在[支持国家和地区列表](https://developers.openai.com/api/docs/supported-countries)之外（包括中国大陆和香港）访问，可能导致账号被封禁或暂停。

Anthropic 的 Claude API 在技术层面的 IP 拦截可能比网页版少，但和 claude.ai 网页版适用[同一份支持地区列表](https://www.anthropic.com/legal/supported-regions)，按使用者实际所在地判断，API 的可用地区并不比网页版更广。Google 的 Gemini API（通过 AI Studio 或 Vertex AI）地区限制和网页版大致相同，因为 Google 的 API 基础设施本身就是全球化的。

所以网页版碰到的如果是 IP 类型拦截，可以优先试试 API；如果是地区限制，换成 API 也一样存在。

有免费用这些 AI 服务的办法吗？三大主流 AI 服务都有免费层级。ChatGPT 免费版用的是 OpenAI 给免费用户的默认模型（截至 2026 年 11 月，官方帮助页写的是 GPT-5.6 Luna，早先是 GPT-4o mini，官方也写了默认模型和限额会随时间调整），日常文字对话不限条数，但有防滥用的限制，生图这类工具另算额度。Claude 免费版可以用 Sonnet 模型，用量有上限，按会话计算，每五小时重置一次，额度还会随需求浮动。Gemini 免费版功能比较完整，使用限制也相对宽松。这些免费层级在支持的地区都能直接用，难点在于怎么从受限地区访问。

哪个 AI 服务最容易访问呢？只看 IP 限制，从易到难大概是 Gemini、Copilot、Claude、Perplexity、ChatGPT。Gemini 最容易，只要能访问 Google 基本就能用，对 IP 类型也不敏感。Copilot 也很容易，微软服务的全球可用性好（不过中国大陆不在它的可用地区里）。Claude 中等，有地区限制，但 IP 类型查得不严。Perplexity 也是中等，有一定限制但不算严。ChatGPT 最难，地区限制加 IP 类型检测双重封锁。只是想先试试 AI 工具的话，从 Gemini 或 Copilot 开始最省事。

AI 服务的 IP 策略以后会怎么变？很难准确预测。从现在的情况看，可用地区在逐步扩展，OpenAI 和 Anthropic 都在开放更多地区，随着这些公司的国际化推进，限制可能会慢慢放宽。对数据中心 IP 的封锁则可能继续收紧，用户量越大，滥用问题只会越严重，封锁力度预计还会加强。API 可能保持相对宽松，按量付费本身就减少了滥用动机，预计 API 的 IP 限制不会大幅收紧。除了 IP 类型检测，以后还可能引入行为分析、设备指纹这些更高级的检测手段。所以用高质量的代理节点访问 AI 服务，在可预见的未来应该还是可行的，只是对节点质量的要求会越来越高。
