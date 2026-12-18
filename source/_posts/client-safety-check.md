---
title: "代理客户端安全自查：从下载入口、签名校验到出事后的处置"
date: 2026-09-24
updated: 2026-12-18
categories:
  - 隐私与安全
tags:
  - 安全
  - 隐私
  - 客户端
  - 签名校验
  - 新手入门
excerpt: "2026 年 5 月 CNCERT 提示的仿冒软件名单里就有 Clash。代理客户端认准 GitHub 本尊仓库再下载，装前核对 SHA256 和签名；发现可疑先断网，再到另一台干净的设备上重置订阅、改密码。"
index_img: /images/posts/client-safety-check.svg
---

## 前言

代理客户端站在你的设备和整个互联网之间。它接管系统代理或虚拟网卡，保存着你的订阅，有时要管理员权限，甚至还会让你装一张根证书。

所以装到一个仿冒或者被篡改的版本，后果远不止“被人看到访问了哪些网站”。仿冒的下载站也确实存在，2026 年 5 月国家互联网应急中心（CNCERT）的一份风险提示里，被仿冒的软件名单上就有 Clash。下面这些自查，普通用户也都能做。

## 客户端在威胁模型里的位置

### 它站在所有流量的必经之路上

之前在[代理能做什么、不能做什么](/posts/privacy-boundaries/)里讲过：用了代理，信任就从运营商转移到了机场。但这条链上还有一个常被忽略的角色，就是客户端本身。

机场只能看到经过它服务器的流量。客户端跑在你的设备上，看得更多，能做的也更多，具体到哪一步要看它的工作方式：

| 工作方式 | 客户端能看到什么 | 客户端能改动什么 |
|---------|----------------|----------------|
| 系统代理 | 遵循系统代理设置的应用（主要是浏览器）发出的每一个连接：目标域名、端口、流量大小和时间；明文 HTTP 的全部内容 | 决定每个连接走哪条路；篡改明文 HTTP 页面 |
| TUN / 系统 VPN 接口 | 几乎所有应用的 IP 数据包，包括 DNS 查询 | 在上面的基础上，还能伪造 DNS 应答、丢弃或重定向任意连接 |
| 你安装并信任了它生成的根证书（MITM） | 名单内域名的 HTTPS 明文：Cookie、登录令牌、表单内容 | 改写 HTTPS 请求和响应、向页面注入脚本 |
| 以管理员 / root / 系统服务身份运行 | 不再局限于网络：文件、进程、其他程序的数据（取决于系统隔离做得多严） | 安装驱动、常驻服务、修改系统设置 |

这里的边界在根证书。只要你没有信任它的根证书，HTTPS 的内容对客户端来说仍然是加密的。它能从 DNS 查询和 TLS 握手知道你连的是哪个域名，但读不到页面内容和密码。

一旦装上并信任了它的根证书，对名单里的域名，这条边界就没了。

比“看流量”更该警惕的一点是：客户端首先是一个在你电脑上运行的程序。安装程序一般要管理员权限，TUN 和服务模式也要高权限。被植入木马的安装包，其实就是套着代理界面的恶意程序，它能做的事和流量无关。

### 恶意或被篡改的客户端能做的事

这里只列有公开报告可查的风险类型。这些案例多半是借热门软件之名传播的恶意程序，或者同样握有网络权限的应用，拿来说明手法用，并不指认任何具体客户端有恶意行为。

远控木马：CNCERT 2026 年 5 月发过风险提示，黑产在 Bing 上做 SEO 引流，批量注册了 439 个仿冒域名，传播“银狐”类远控木马。仿冒对象集中在办公、浏览器和通讯 / 代理类软件，WPS 和 Chrome 合计约占 77%，名单里还有 Telegram、LetsVPN、快连和 Clash（报告还附了仿冒“Clash 官网”下载页的截图）。中招之后电脑会被远程控制，数据和账号都可能失守。

键盘记录、剪贴板与屏幕窃取：FortiGuard Labs 2025 年 9 月披露过针对中文用户的仿冒下载站。安装包会同时装上正版软件，用来掩人耳目，木马则在后台记录键盘、监控剪贴板、截屏。后果是密码、验证码、钱包地址被截获。

窃取凭据与浏览器数据：Apiiro 2024 年初披露过 GitHub 上的“仓库混淆”攻击。攻击者复制热门仓库，植入窃密程序后同名上传，再大量 fork，受感染的仓库超过 10 万个。浏览器里保存的密码、Cookie 会被外传。

注入脚本、拦截 TLS：2016 年 IMC 会议有篇论文，分析了 Google Play 上 283 个申请 VPN 权限的应用。其中 38% 至少被一个 VirusTotal 引擎报毒，被 5 个以上引擎同时判定的约占全部样本的 4%；另外有 2 款向用户流量注入广告和跟踪脚本，4 款篡改根证书信任并拦截 TLS。结果就是页面被篡改，隐私被持续收集。

把设备变成别人的出口节点：Google 威胁情报团队 2026 年 1 月公布了打击 IPIDEA 住宅代理网络的情况。对方借嵌入应用的 SDK 和木马化应用（包括几款功能正常的免费 VPN），把用户设备变成出口，涉及的 Android 应用超过 600 个。别人借你的 IP 作恶，IP 信誉受损，家里的内网也可能暴露。

挖矿：卡巴斯基 Securelist 2025 年 2 月披露了 StaryDobry 活动，在种子站传播捆绑了 XMRig 挖矿程序的游戏安装包。表现就是设备发热、耗电、变慢。

正规渠道推送恶意更新：2024 年 12 月发生了一次 Chrome 扩展供应链攻击（Sekoia 2025 年 1 月发布了分析）。攻击者用“政策违规”的钓鱼邮件，骗开发者授权恶意 OAuth 应用，拿到了十余个扩展的发布权限，再向已有用户推送窃取 Cookie 和令牌的版本。受影响的就有 Proxy SwitchyOmega (V3)、Internxt VPN、VPNCity。所以来源正确，也可能收到被投毒的更新。

这些案例有个共同点：恶意版本往往“能正常用”。仿冒安装包会顺手装上正版软件，木马化的免费 VPN 也真的能连上，所以“装上能翻墙”证明不了任何事。对代理客户端来说，先要确认的是来源可不可信。

## 下载来源

### 从可信入口出发

多数“装错软件”的事故，出在“搜索软件名、点第一个结果”这一步。

更稳妥的入口依次是：项目官方文档或上游内核文档列出的链接（比如 sing-box 官方文档专门有一页列出官方图形客户端）；然后是项目 GitHub 仓库 README 或 About 栏写明的官网和商店链接，“官网”以这里为准；再就是你已经核实过、一直在用的来源。

自称官网或中文站的搜索结果、广告位、网盘和群文件，都不在这份名单里。[2026 各平台客户端推荐](/posts/client-recommendations-2026/) 整理了主流客户端的官方渠道，可以拿来当核对的起点，最终还是以项目仓库为准。

### 辨认 GitHub 上的本尊仓库

即便已经在 GitHub 上了，也可能点进仿冒仓库。

本尊仓库的地址，通常和 README、官方文档、社区长期引用的地址一致，组织账号可能还带经过域名验证的 Verified 标识。仿冒仓库常见的是名字高度相似（多一个字母、多一个连字符、加个 -pro、-cn 后缀），所有者账号也很新。

创建时间和提交历史也能看出问题。本尊一般有数年的提交记录、多名贡献者；仿冒仓库刚建不久，只有一两次提交，甚至只有一个 README 加一个压缩包。

再看 Fork 关系。本尊是独立仓库，或者在 README 里写明了继任关系；仿冒的会显示 forked from 官方仓库，但 Releases 里多出了官方没有的文件。

Releases 里，本尊每个版本都有更新说明，附件多由 CI 自动构建，常附 SHA256 或签名文件；仿冒的附件是带密码的压缩包，或者只有一个孤零零的 exe。

Issues 里，本尊有真实用户在提问，维护者也会回复；仿冒仓库的 Issues 被关闭或者几乎为空，README 还会引导你去别处下载。

Star 数只能作参考（它可以刷出来）。卡内基梅隆大学等机构发表在 ICSE 2026 的研究，用自研工具 StarScout 在 GitHub 上识别出约 600 万个疑似虚假 Star，其中大部分流向存活时间很短、用来传播钓鱼和恶意软件的仓库。所以 Star 多，说明不了仓库可信。

仓库的创建时间，可以用 GitHub 的公开 API 查到：

```bash
# 把 OWNER/REPO 换成你要核对的仓库
curl -s https://api.github.com/repos/OWNER/REPO | grep -E '"(full_name|fork|created_at|pushed_at|archived)"'
```

```powershell
# Windows PowerShell（5.1 里的 curl 是 Invoke-WebRequest 的别名，请用下面的写法）
$r = Invoke-RestMethod https://api.github.com/repos/OWNER/REPO
$r | Select-Object full_name, fork, created_at, pushed_at, archived
# fork 为 True 时，查看它是从哪个仓库 fork 出来的
$r.parent.full_name
```

`fork` 为 `true` 时，返回里还嵌着上游仓库（`parent`、`source`）的同名字段，bash 输出会多出几组。只看最前面那一组即可，那才是这个仓库自己的创建时间（别拿上游多年的历史给仿冒 fork 背书）。

未登录调用每小时限 60 次，按出口 IP 计算。经机场节点访问的话，出口 IP 是和别人共用的，额度可能早就用完了。

命令没有输出时，去掉 `| grep ...` 看原始返回。出现 `API rate limit exceeded`（PowerShell 下是 403 错误），就换个网络或者稍后再试。

一个号称“官方”、却是上个月才创建的仓库，基本可以直接排除了。

### 搜索结果与“汉化版、破解版、绿色版”

CNCERT 的风险提示把攻击链概括为“网络钓鱼 → 木马下载 → 进程注入 → 远控控制”。钓鱼站在 Bing 上做 SEO，只对从搜索引擎点进来的访问者展示下载页，直接输入域名就跳走，以此躲避分析。下载到的是带恶意程序的压缩包，运行后会把 Shellcode 注入系统关键进程。

CNCERT 判断这些页面“疑似由 AI 编码快速生成”，外观很专业，靠页面精不精致是分不出真假的。所以从你在搜索框里敲下软件名的那一刻，危险就已经开始了。

域名要看清。CNCERT 统计的这批域名大量使用字母重复、缺字、错拼等手法。官网地址以仓库 README 为准，不以搜索结果的标题为准。

“汉化版”“破解版”“绿色版”一律不碰。这些名目本身就是最常见的捆绑借口，你没法知道打包的人往安装包里加了什么。而主流开源客户端既不收费，多数也自带中文界面，根本没有“破解”或“汉化”的必要。

带解压密码的压缩包，是很明显的危险信号。加密之后，浏览器和杀毒软件在下载时看不到里面的内容，正规项目几乎不会这样发布安装包。

### 应用商店里的同名应用

应用商店有审核，门槛更高，但同样不是保险箱。

iOS 上，用户没法自行校验安装包，信任链完全建立在 App Store 和开发者账号上。所以请从项目 README 或官网给的链接跳转过去，再核对一下开发者名称。Apple 的审核指南禁止仿冒其他应用的名称和图标，但过了审核，也说明不了它做过安全审计。

来路不明的共享 Apple ID 别用，企业签名或第三方签名工具分发的 IPA 也别装，这些都无从核验。

Android 上，Google Play 里的版本不一定是官方发布的，有项目在 README 里明确声明过 Play 上的版本不是官方的（见 [2026 各平台客户端推荐](/posts/client-recommendations-2026/)）。第三方应用市场和 APK 下载站转存的安装包，要按下一节的方法核对签名。

HarmonyOS 上，多数鸿蒙代理客户端没有上架应用市场，只能用调试签名侧载。做法是把设备登记为某个华为开发者账号的调试设备（可以是你自己的，也可能是第三方签名工具或者别人的），再以调试身份安装。签名到期后，应用既不能安装也不能运行。

借用别人的账号或第三方工具签名时，你还要额外信任对方。详见 [鸿蒙代理客户端现状](/posts/harmonyos-proxy-clients/)。

## 完整性与签名

### 哈希、签名、发布证明各自能证明的事

先弄清楚每种校验手段能回答什么问题，免得产生“校验通过就放心了”的错觉：

| 手段 | 能证明 | 不能证明 |
|------|-------|---------|
| SHA256 与发布页公布的值一致 | 你的文件与发布页上那份完全相同，下载过程中没有损坏或被替换 | 发布页本身是真的；发布者值得信任 |
| GPG 签名 / 代码签名 | 文件出自持有某把私钥的人，签名后没被改过 | 私钥持有者就是你以为的那个人（需要从独立渠道核对公钥指纹或签名者名称）；签名者没有恶意 |
| GitHub 不可变发布与构建证明 | 发布后附件没有被替换；由哪个仓库发布，构建证明还能说明由哪个工作流构建 | 仓库里的代码本身无害 |
| 可复现构建 | 二进制确实是由公开的源码构建出来的 | 源码本身无害 |

这些校验回答的都是“这个文件是不是它”。至于“它值不值得信”，还是要看上一节的来源判断，两样缺一不可。

### SHA256：三个平台的命令

很多项目会在 Releases 里给每个附件配一个 `.sha256` 文件，或者在发布说明里列出哈希值。下载之后算一遍、比一遍即可：

```powershell
# Windows PowerShell：Get-FileHash 的默认算法就是 SHA256
Get-FileHash .\客户端安装包.exe -Algorithm SHA256

# 直接与发布页公布的值比较，输出 True 才算一致
# PowerShell 的 -eq 比较字符串时不区分大小写，不必担心大小写差异
(Get-FileHash .\客户端安装包.exe).Hash -eq '把发布页上的 64 位哈希值粘贴到这里'
```

```bash
# macOS
shasum -a 256 客户端安装包.dmg

# Linux
sha256sum 客户端安装包.deb

# 如果校验文件的格式是「哈希值 + 两个空格 + 文件名」，可以让工具自动比对，显示 OK 才算通过
sha256sum -c 客户端安装包.deb.sha256        # Linux
shasum -a 256 -c 客户端安装包.dmg.sha256     # macOS
```

校验文件只有哈希值、没有文件名的时候，`-c` 用不了。这时请完整比对 64 位字符，或者用 PowerShell 的 `-eq` 写法，别只看开头几位。

微软文档指出，MD5 和 SHA1 已经不再被认为能抵御攻击。所以只提供 MD5 的话，只能发现下载损坏，防不了蓄意篡改。

发布页一旦被人控制，哈希值可以和安装包一起被换掉。所以哈希只能证明“和这个页面上公布的一致”，页面本身是真是假，还是要靠前面的来源判断。

### 进阶：GPG 签名与 GitHub 发布证明

有的项目用 GPG 给发布文件签名，比如 v2rayN，验证命令见 [2026 各平台客户端推荐](/posts/client-recommendations-2026/) 的“校验下载的文件”一节。这里要紧的是公钥指纹要从独立渠道核对（比如项目 README），不能只信和安装包放在一起的那份公钥。

GitHub 在 2025 年 10 月正式推出了“不可变发布”（Immutable releases）。发布之后，附件和对应的标签都不能再修改，并且会自动生成可验证的发布证明，Releases 页面上会显示带锁图标的 Immutable 标识。

项目启用了它，或者启用了构建证明（artifact attestation）时，可以用 GitHub CLI 验证：

```bash
# 需要先安装 GitHub CLI 并登录
# 验证某个版本是否为不可变发布
gh release verify v1.2.3 -R OWNER/REPO

# 验证本地文件是否与该版本发布的附件一致
gh release verify-asset v1.2.3 ./下载的文件 -R OWNER/REPO

# 如果项目说明启用了构建证明，可以验证文件由哪个仓库的工作流构建
gh attestation verify ./下载的文件 -R OWNER/REPO
```

目前多数代理客户端还没有启用这些机制。验证不了也不代表文件有问题，退回到哈希加来源判断即可。

### Windows：看数字签名

右键安装包，选“属性”，如果有“数字签名”选项卡，就能看到签名者名称；没有这个选项卡，说明文件没有签名。也可以用 PowerShell 查看：

```powershell
Get-AuthenticodeSignature .\客户端安装包.exe | Format-List Status, StatusMessage, SignerCertificate
```

结果这么看。

`NotSigned` 是没有签名。开源项目很常见，SmartScreen 会提示“未知发布者”，这时以哈希校验为主要依据。

`Valid`，而且签名者和项目方一致，说明签名完整有效，是个好信号。

同样是 `Valid`，但签名者是和项目无关的公司或个人，说明文件被别人重新打包签过名。这种高度可疑，不要运行。

`NotTrusted` 或 `UnknownError`，是有签名，但证书链不受系统信任（常见于自签名证书），或者签名本身无效。这时签名者名称证明不了身份，按未签名对待，以哈希和来源为准。

`HashMismatch` 是签名之后文件被改动过，立即删除。

例外是代签。有些开源项目由 SignPath Foundation 这类机构免费签名，机构确认安装包是由公开仓库构建的之后，以自己的名义担保，所以签名者显示的是代签机构。是否属实，以项目 README 的说明为准。

另外，别为了让安装包“能运行”，就给来源不明的文件加杀毒软件排除项。只有官方渠道下载、哈希无误的客户端，才谈得上排除误报（参见 [平台特有问题](/posts/platform-specific/)）。

### macOS：codesign 与 spctl

macOS 自带的两个命令，可以看清一个 App 的签名和 Gatekeeper 的态度：

```bash
# 查看签名信息：Authority 行是证书链，TeamIdentifier 是开发者团队 ID
codesign -dv --verbose=4 /Applications/某客户端.app

# 严格校验签名是否完整、包内文件是否被改动（Apple 技术说明中模拟 Gatekeeper 检查的写法）
codesign --verify --deep --strict --verbose=2 /Applications/某客户端.app

# 询问 Gatekeeper 的评估结果：accepted 或 rejected，source 说明依据（例如 Notarized Developer ID）
spctl -a -t exec -vv /Applications/某客户端.app
```

结果是 `accepted`，来源是经过公证的 Developer ID，说明签名者身份经过 Apple 确认，这是最好的情况。

只有临时签名（`Signature=adhoc`）的情况，在开源客户端里常见。Gatekeeper 会拦截它，这时只能靠哈希和来源判断。

`codesign --verify` 报告文件被修改过的，不要运行。

很多教程会让你用 `xattr -d com.apple.quarantine` 去掉隔离标记，来绕开 Gatekeeper。这相当于主动关掉系统的最后一道检查，只应该在哈希核对无误之后做，来源不明的 App 绝对不要这样做。

### Android：看 APK 的签名证书指纹

Android 要求所有应用都必须签名，而且更新版本必须由同一个签名者签发（v3 签名方案支持密钥轮换，属于例外）。所以 APK 的签名证书指纹，就相当于发布者的身份证。

```bash
# 打印 APK 的签名证书信息
apksigner verify --print-certs 下载的客户端.apk
```

apksigner 随 Android SDK Build-Tools（24.0.3 及以上）提供，运行需要 Java。Windows 上要用 build-tools 里对应版本目录下的 `apksigner.bat`，没加进 PATH 的话要写完整路径。

输出里有签名证书的 SHA-256 摘要。它和官方 Releases 同一版本 APK 或 README 公布的指纹一致，就是同一个签名者。

只为核对一次就去装个 SDK，门槛未免有点高。更省事的办法是用上面的 SHA256 命令，比较下载站的 APK 和官方 Releases 同一版本的 APK：哈希完全一致就是同一个文件，不用再查签名了。

F-Droid 版和 GitHub 版互相不能覆盖安装，这倒不一定是坏事哦。F-Droid 通常会用自己的密钥重新签名，只有项目支持可复现构建时，才直接分发开发者原签名的 APK。真正的警报是：某个下载站拿到的 APK，指纹和所有官方渠道都对不上。

Android 拒绝用不同签名的包覆盖安装，这正是签名机制在保护你。遇到这个提示，先把新包的证书指纹和官方渠道对照一下，确认它来自官方再决定去留。直接卸载重装会清空应用数据，也等于绕过了这道保护。

还有一个容易误读的地方。JDK 的 `keytool -printcert -jarfile` 只认旧式的 v1 签名，遇到只用 v2 / v3 签名的 APK，会输出 `Not a signed jar file`，看上去像是“没有签名”。请以 apksigner 的结果为准。

## 开源与闭源

“开源的就安全”和“闭源的就有后门”，都是常见的误解。

这里借用华润赢客户端目录对代码状态的分类口径，分成开源、源码不完整、未公开三档，每档再补两个问题：你能验证多少，必须信任多少。

源码完整公开、可以独立构建的，代码可以审阅，理论上可以自己构建再比对，社区也能接手。你必须信任的是：下载的二进制确实由这份源码构建（除非有可复现构建），以及真有人认真看过代码。作者停更后，可以 fork 延续。

源码不完整的，比如只公开界面、核心以预编译库引入、缺少构建脚本或者依赖私有组件，你只能看到公开的部分，必须信任闭源的那部分。作者停更后，公开的部分能延续，闭源的部分不行。

源码未公开的，你只能观察它的行为，必须信任的是开发者的信誉、商店审核和商业模式。作者停更就没法延续了。

### 开源的局限

代码公开只提供了审计的可能，有没有人真的审过，要另外看。没人看过的开源代码，和闭源差不了多少。

你实际运行的是二进制。没有可复现构建的话，就没法确认 Releases 里的安装包是由仓库代码编译出来的。

构建和发布环节也是攻击面。前面的 Chrome 扩展事件里，出事的环节是被钓鱼拿走的发布权限，跟源码没关系。

可复现构建（Reproducible Builds）是说：给定同样的源码、构建环境和步骤，任何人都能构建出逐位相同的产物，第三方因此可以独立验证二进制确实来自公开源码。F-Droid 就是靠这个，在自行构建的结果和开发者 APK 一致时，直接分发开发者原签名的版本。

### 闭源客户端的信任基础

Surge、Shadowrocket、Quantumult X 这些 iOS 付费客户端都不开源。但它们有长期经营的开发者、清楚的商业模式（卖软件本身），也要过 App Store 审核。

对闭源软件，你信任的是开发者长期以来的表现：可不可追溯、是不是持续维护、有没有不良记录。

### 许可证也看一眼

仓库里没有许可证文件的话，按 GitHub 文档的说明，适用默认版权规则：别人可以查看和 fork，但无权使用、修改或再分发。作者一旦停更，社区就很难正式接手。

GPL 附加了额外条款的，比如加了命名、商用方面的限制，不影响个人使用，但会影响二次分发。

闭源的部分没法被接手。Clash Premium 内核一直以闭源二进制发布，2023 年 11 月作者删库后就此终止。延续 Clash 配置格式的，是早在 2021 年就从开源 Clash fork 出来的 Clash.Meta（现在的 mihomo），见 [Clash 系列全解](/posts/clash-family/) 和 [代理客户端演进史](/posts/proxy-client-history/)。

## 权限要和功能对得上

### Android：VpnService 与 Root 模块

绝大多数 Android 客户端是通过系统的 VpnService 接口工作的。首次连接时，系统会弹窗请求你同意；连接期间，状态栏会有钥匙图标和系统通知；同一时间只能有一个 VPN 在运行。

它能接管经过虚拟网卡的全部流量，但仍然被关在应用沙箱里，读不到其他应用的私有数据。

Root 方案（Magisk、KernelSU 等模块）则不一样。

前提上，VpnService 不需要任何准备，系统原生支持；Root 模块要先解锁 Bootloader 并获取 Root。权限来源上，前者是系统弹窗、你点同意，后者是你给模块或应用授予 root。

能做的事上，VpnService 接管的是虚拟网卡上的流量；Root 模块能用 iptables 做透明代理、修改系统分区、把证书放进系统信任区，以及任何 root 能做的事。系统提示上，前者有钥匙图标和常驻通知，后者通常没有 VPN 图标。

风险边界上，VpnService 受沙箱约束；用 Root 模块则等于把整台手机交给它，刷机本身还有数据丢失、失去保修、部分应用拒绝运行的风险。Root 透明代理的原理和取舍见 [Android Root 透明代理](/posts/android-root-transparent-proxy/)。

再看客户端要的权限。代理客户端合理需要的有：网络、VPN、通知（维持前台服务）。用分应用代理时，需要列出已安装的应用。

用“按 Wi-Fi 名称切换规则”这类功能时，较新的 Android 版本要求授予定位权限（通常还得打开系统定位）才能读到 Wi-Fi 名称。这是系统的限制，光凭这一条说明不了客户端在收集位置。

下面这些权限和代理功能无关，出现了就该警惕：短信、通讯录、通话记录、无障碍服务（能读取屏幕内容并代替你点击）、设备管理器。

### iOS 与 macOS：Network Extension 和描述文件

iOS 客户端通过 Network Extension 框架（数据包隧道提供者）创建 VPN 配置，在“设置 → 通用 → VPN 与设备管理”里能看到。它接管网络流量，App 本身仍在沙箱里。

真正要多一分警惕的是描述文件。它可以安装根证书、配置 VPN 和其他系统设置，除非你明确知道它的用途，否则来路不明的描述文件别装。

macOS 上，客户端可能需要你批准网络扩展或系统扩展，有的还会安装以 root 身份运行的特权辅助程序来管理 TUN。批准之前，确认它来自你刚核验过的那个 App。

### 桌面端：服务模式、管理员权限与 TUN 驱动

TUN 模式要创建虚拟网卡、改写路由表，所以需要管理员权限。

Windows 上，sing-box 和 mihomo 所用的 sing-tun 库，都是借助 Wintun 驱动创建虚拟网卡的。Wintun 最初是为 WireGuard 开发的，按微软的驱动签名要求提供已签名版本。

“服务模式”是把一个高权限组件装成常驻的系统服务。这样开关 TUN 就不用每次点 UAC 了，代价是多了一个常驻的高权限组件。只用系统代理、不用 TUN 的话，就没必要装服务。两种模式的区别见 [TUN 模式 vs 系统代理](/posts/tun-vs-system-proxy/)。

其他权限请求，可以这样判断合不合理。

UAC 或管理员密码：开启 TUN、安装服务模式时弹出来是正常的；只用系统代理，却每次启动都要管理员权限，就要警惕了。

安装系统服务或守护进程：应该是你主动开了服务模式。你没开，它自己装了，或者卸载后服务还在，都不对劲。

安装根证书：应该是你主动开启了 MITM 功能。首次运行就要求安装、又说不清用途的，要警惕。

修改 hosts 或系统 DNS：应该是你启用了相关功能。未经说明就改了的，要警惕。

开机自启：应该是你在设置里打开的。默认开启而且关不掉的，也要警惕。

### MITM 证书的风险与清理

Surge、Quantumult X、Loon、Shadowrocket、Stash 等客户端都提供 HTTPS 解密（MITM）功能。客户端生成一张根证书，你安装并信任它，此后对名单里的域名，客户端就能以“中间人”的身份解开 HTTPS。

它是拿来重写请求、屏蔽广告、运行脚本的，和翻墙、分流本身无关，普通使用不需要开。

确实要用的话，先要知道证书私钥就在你的配置里。以 Surge 为例，官方手册说明证书是在本地用随机密钥生成的，保存在配置文件和钥匙串中，私钥以 `ca-p12` 字段写在配置里。

**所以把开启了 MITM 的完整配置分享出去，就等于交出了根证书私钥。**

不要用别人给的固定证书。Surge 官方指南提醒过：打包了固定根证书和私钥的工具非常不安全，网络一旦被劫持，攻击者就能用这把公开的私钥解密你的流量。应该在本地生成自己独有的证书。

远程模块和脚本，要当作代码对待。别人的模块可能顺带往 MITM 名单里加域名，再附上脚本，这些脚本能读到解密后的 Cookie 和令牌。所以只导入可信来源的，导入后检查一下名单，银行、支付、邮箱类的域名不要放进去。

Android 上要更谨慎。从 Android 7.0 起，面向新系统版本开发的应用默认不信任用户自行安装的 CA 证书。于是有些教程会让你用 Root 模块把证书移进系统信任区，这等于让所有应用都信任它，风险也随之放大。

用完之后，按平台清理。

iOS / iPadOS：先到“设置 → 通用 → 关于本机 → 证书信任设置”关闭完全信任，再到“设置 → 通用 → VPN 与设备管理”选中对应的描述文件，点“移除描述文件”。

macOS：打开“钥匙串访问”，搜索证书名称并删除。如果是以描述文件安装的，macOS 15 及以上在“系统设置 → 通用 → 设备管理”中移除，macOS 13、14 在“系统设置 → 隐私与安全性”最下方的“描述文件”中移除。

Windows：运行 `certmgr.msc`，在“受信任的根证书颁发机构 → 证书”里找到并删除（本机范围的证书需要用管理员身份打开 `certlm.msc`）。

Android：在“设置 → 安全（与隐私）→ 更多安全设置 → 加密与凭据 → 用户凭据”里删除，各厂商的路径略有不同。用 Root 模块移入系统区的，需要停用并移除该模块。

同时记得在客户端里关掉 MITM。如果分享过含证书的配置，就重新生成证书，并删除旧证书的信任。Shadowrocket 的安装步骤见 [Shadowrocket 使用指南](/posts/shadowrocket-guide/)，按相反顺序操作即可移除。

## 维护状态与停更的风险

### 维护状态的信号

仓库被归档（Archived）时，仓库顶部会有提示横幅，API 返回的 `archived` 字段也能看到。归档后所有内容变为只读，不能再提交 Issue、PR，也不能发布。归档可以撤销，但很少发生。

最近一次推送看 API 的 `pushed_at`，半年以上没有任何推送，就需要留意了。

最近一次正式发布看 Releases 页，或者 API 的 `releases/latest`，拿去和所用内核上游的发布节奏对比一下。

Issue 响应看 Issues 页。大量“连不上”“新系统打不开”的问题无人回复，也是个信号。

README 声明看仓库首页顶部，写着“不再维护”“请寻找替代品”一类字样的，就不用多说了吧。

内置内核版本可以在客户端的关于页或日志里看，落后上游很多个版本，同样要留意。

用 API 看得更清楚。以原版 Clash Verge 为例：

```bash
curl -s https://api.github.com/repos/zzzgydi/clash-verge | grep -E '"(archived|created_at|pushed_at|updated_at)"'

# 查看某个仓库最近一次正式发布的版本号与时间
curl -s https://api.github.com/repos/OWNER/REPO/releases/latest | grep -E '"(tag_name|published_at)"'
```

```powershell
Invoke-RestMethod https://api.github.com/repos/zzzgydi/clash-verge | Select-Object full_name, archived, created_at, pushed_at, updated_at

# 最近一次正式发布
Invoke-RestMethod https://api.github.com/repos/OWNER/REPO/releases/latest | Select-Object tag_name, published_at
```

`releases/latest` 只返回最新的正式版。返回 `Not Found`，说明项目没有正式版（可能只发预发布版），直接去 Releases 页面看即可。命令没有输出时，先按上文的方法排除频率限制。

按写作时（2026 年 9 月）的查询结果，这个仓库返回的 `archived` 为 `true`，`pushed_at` 停在 2023-11-03，`updated_at` 却是最近的日期。

原因是 `updated_at` 记录的是“仓库对象”本身的任何变化，描述、设置等元数据都算（GitHub 没有公开完整的触发条件）。一个早已归档的仓库，`updated_at` 还在刷新，正好说明它反映的不是代码。所以判断活跃度看 `pushed_at` 和 Releases，不看 `updated_at`。

### 停更带来的问题

协议会过时。VLESS、Reality、Hysteria2 这些近几年的主流协议，停更的客户端不会再跟进，连不上的时候，你可能还以为是机场的问题。

漏洞也不再修。客户端要解析订阅、规则、配置这些“别人提供的内容”，解析环节本身就是攻击面。CVE-2022-26255 记录了 Clash for Windows 0.19.8 可以被注入代理名称的特制内容触发任意代码执行，节点名这种看似无害的字段，也能成为攻击载体。停更之后，这类问题再出现也没人修，内置的浏览器内核、TLS 库等组件也会一起老化。

“最新版”也来源不明。官方渠道关闭以后，网上流传的“最新版”“修复版”都没法核验。

维护活跃也不代表可以放松，Chrome 扩展事件说明正规渠道的更新也可能被劫持。务实一点的做法是关注项目公告和 Issues，更新之后留意有没有突然出现的新权限请求或证书安装提示。迁移成本一般很低，替代选择见 [2026 各平台客户端推荐](/posts/client-recommendations-2026/)。

## 订阅链接本身就是凭据

订阅链接里通常带着一段代表你账号的令牌，拿到它的人能拉取你全部节点的地址、端口、UUID 或密码。

后果包括：别人用你的流量；占用在线设备数，把你挤下线；多地同时使用，可能被机场判定为共享而封号。自建节点泄露的，则是服务器凭据本身。

常见的泄露途径有这几种：求助时截图或贴出完整配置，没有打码；粘贴进来路不明的“在线订阅转换”网站，对方可以记录链接并随时自行拉取（风险和自建方案见 [订阅转换与管理](/posts/subscription-management/)）；云剪贴板、输入法云同步把链接带到了别处；上传的客户端日志里带着订阅地址。

还有一点常被忽略：订阅里的内容也是输入。CVE-2022-26255 说明节点名这种字段都可能被利用，来自他人的覆写脚本、远程规则集、模块，也应当像代码一样对待。

发现可能泄露时，机场用户在面板里重置订阅链接（多数面板有这个功能）、修改密码、查看流量和设备记录；自建用户就更换 UUID 或密码，Reality 节点重新生成密钥对。

## 管理接口：别把遥控器挂在外面

mihomo 等内核提供外部控制接口（`external-controller`），图形客户端和 Web 面板都靠它工作。

按 mihomo 的 API 文档，能访问它的人可以查看所有活动连接（目标地址、进程名、命中的规则，相当于你正在访问的每个网站），可以用任意内容重新加载配置（比如把流量指向他控制的服务器），还能触发内核重启和升级。

所以最低限度，`external-controller` 只监听 `127.0.0.1`（例如 `127.0.0.1:9090`），不要改成 `0.0.0.0`。省略地址、只写 `:9090` 的写法，同样会监听所有网卡。

一定要设置足够长的随机 `secret`，别沿用教程里的示例值。

以 Unix 套接字或 Windows 命名管道方式开放的控制接口，不做 secret 校验，没有明确需要就别启用。

开启 `allow-lan` 共享代理时，用 `lan-allowed-ips` 限定来源，或者用 `authentication` 设置认证，否则同一网络里的任何人都能用你的代理。机器有公网 IP 的话，就等于在公网上开了一个开放代理。给手机、电视共享代理的具体做法，见 [局域网共享代理](/posts/lan-proxy-sharing/)。

路由器、VPS 上的 Web 面板，不要直接暴露到公网，更不要通过明文 HTTP 远程访问，否则 secret 会以明文形式在网络上传输。

逐项配置和自检命令见 [mihomo 配置文件逐段详解](/posts/mihomo-config-anatomy/)，路由器场景见 [软路由与旁路由](/posts/soft-router-guide/)，给终端和容器共享代理时的注意事项见 [命令行与开发工具走代理](/posts/terminal-proxy/)。

## 安装前 10 项自查清单

可以打印出来，或者存进备忘录，每装一个新客户端就对照一遍。

1. 入口：从项目 README 或官方文档点进下载页。地址要和文档一致，不能是搜索结果里的仿冒站、网盘或群文件。
2. 仓库身份：看所有者、创建时间、提交历史、fork 关系。要历史长、有真实维护者，不是新建的同名仓库。
3. 维护状态：看 Archived 横幅和最近一次发布时间。要未归档，近几个月内有发布。
4. 文件形式：看 Releases 附件。不能是带密码的压缩包，也不能是汉化、破解、绿色版。
5. 哈希：用 `Get-FileHash`、`shasum -a 256`、`sha256sum` 算一遍，和发布页公布的值完全一致。
6. 签名：看数字签名选项卡、`codesign` / `spctl`、`apksigner`。签名者和项目方一致；没签名的话，哈希必须通过。
7. 权限：看安装和首次运行时的权限请求。要和功能对应，不索要短信、通讯录、无障碍、设备管理器。
8. 根证书：看是否要求安装证书或描述文件。不需要 MITM 就不装。
9. 管理接口：看 `external-controller`、`secret`、`allow-lan`。地址是 `127.0.0.1`（不能是 `0.0.0.0`，也不能只写端口），并且已经设了 secret；局域网共享有白名单或认证。
10. 订阅：看导入方式。直接粘贴进客户端，不经过不信任的转换站；截图前先打码。

## 发现可疑之后的处置

如果签名对不上、杀毒软件报出了明确的木马家族名，或者电脑出现不明进程和弹窗，就按下面的顺序处理。

### 先断网

拔网线，或者关掉 Wi-Fi。远控木马和窃密程序要联网才能外传数据、接收指令，所以先切断再处理。

### 退出、卸载，并检查残留

Windows 上，可以用下面这些命令查残留：

```powershell
# 残留的系统代理（浏览器等使用的 WinINet 设置）
# ProxyEnable 为 0x1 表示系统代理开着，0x0 表示关着
# 关着的时候，残留的 ProxyServer（如 127.0.0.1:7890）不会生效
# ProxyServer、AutoConfigURL 提示找不到指定的注册表项或值，说明从没设置过
reg query "HKCU\Software\Microsoft\Windows\CurrentVersion\Internet Settings" /v ProxyEnable
reg query "HKCU\Software\Microsoft\Windows\CurrentVersion\Internet Settings" /v ProxyServer
reg query "HKCU\Software\Microsoft\Windows\CurrentVersion\Internet Settings" /v AutoConfigURL

# WinHTTP 代理（部分系统组件使用）
netsh winhttp show proxy

# 残留的服务（同时匹配服务名和显示名）、计划任务和虚拟网卡
$kw = 'clash|mihomo|verge|sing-box|v2ray|xray'
Get-Service | Where-Object { $_.Name -match $kw -or $_.DisplayName -match $kw }
Get-ScheduledTask | Where-Object TaskName -Match $kw
Get-NetAdapter | Select-Object Name, InterfaceDescription, Status

# 受信任的根证书（CurrentUser\Root 已包含本机范围的证书），按证书有效期起始时间（NotBefore，不是安装时间）倒序列出前 10 个
Get-ChildItem Cert:\CurrentUser\Root | Sort-Object NotBefore -Descending | Select-Object -First 10 Subject, NotBefore, Thumbprint
```

如果 `ProxyEnable` 是 `0x1`，或者 `AutoConfigURL` 有值，而客户端已经卸载了，请到“设置 → 网络和 Internet → 代理”里关掉。关掉代理之后反而上不了网的情况，见 [系统代理残留排查](/posts/system-proxy-leftover/)。

关键词请按你实际装过的客户端调整。

根证书那一条：本地生成的 MITM 证书，有效期通常从生成当天开始，所以会排在前面。但外设驱动、游戏平台等正常软件也可能装有本地根证书，名称陌生说明不了它就是恶意的，请对照装过的软件逐个判断。

想确认某张证书是不是装在本机范围（删除需要管理员权限），把 `CurrentUser` 换成 `LocalMachine` 再查一遍。开机自启项可以在任务管理器的“启动应用”里查看。

macOS 上：

```bash
# 当前生效的代理设置（HTTP、HTTPS、SOCKS、自动代理配置）
scutil --proxy

# 列出本机所有网络服务的准确名称
networksetup -listallnetworkservices

# 查看某个网络服务的代理状态，把 Wi-Fi 换成上一条列出的服务名
networksetup -getwebproxy "Wi-Fi"
networksetup -getsecurewebproxy "Wi-Fi"
networksetup -getsocksfirewallproxy "Wi-Fi"

# 列出用户级和管理员级被设置了自定义信任的证书
security dump-trust-settings
security dump-trust-settings -d

# 残留的特权辅助程序和启动项（含对所有用户生效的 /Library/LaunchAgents）
ls /Library/LaunchDaemons /Library/LaunchAgents /Library/PrivilegedHelperTools ~/Library/LaunchAgents
```

另外检查一下“系统设置 → 通用 → 登录项与扩展”（macOS 13、14 为“通用 → 登录项”），以及描述文件列表（macOS 15 及以上在“通用 → 设备管理”，macOS 13、14 在“隐私与安全性 → 描述文件”）。

Linux 上：

```bash
# 当前 shell 的代理变量，以及配置文件里下次开终端时会重新生效的残留
env | grep -i proxy
grep -isE 'proxy' ~/.bashrc ~/.profile ~/.zshrc /etc/environment

# 已安装的系统服务与用户服务（包括没在运行的）
systemctl list-unit-files --type=service | grep -Ei 'clash|mihomo|sing-box|xray|v2ray'
systemctl --user list-unit-files --type=service | grep -Ei 'clash|mihomo|sing-box|xray|v2ray'

# 桌面登录自启项
ls ~/.config/autostart/

# GNOME 桌面的系统代理模式
gsettings get org.gnome.system.proxy mode
```

手机上，iOS 检查“设置 → 通用 → VPN 与设备管理”里有没有残留的 VPN 配置和描述文件，以及“证书信任设置”。Android 检查“网络和互联网 → VPN”里的条目（可以选择忘记），以及前面提到的用户凭据、无障碍服务列表和设备管理应用列表。

### 在另一台干净的设备上更换凭据

**键盘记录程序可能还在运行，所以不要在可疑设备上改密码。**

换一台可信的设备，先重置订阅链接，修改机场账号密码；自建节点就更换 UUID、密码和密钥。

然后修改可疑客户端运行期间登录过的重要账号密码，尤其是它装过根证书或以管理员身份运行过的情况。

再给重要账号开启两步验证，并退出其他设备上的登录。

这台设备上用过加密货币钱包的，应该视为密钥可能已经泄露，按钱包方的安全指引处理。

### 扫描，必要时重装系统

用系统自带的或可信的安全软件全盘扫描一遍。但扫描干净证明不了没问题，多引擎扫描同样存在漏报。

如果可疑程序曾以管理员或 root 身份运行过、装过驱动或证书，最稳妥的是备份个人数据后重装系统。重装会清空数据，务必先备份，备份时也不要带上来源不明的可执行文件。

### 保留证据，向项目方反馈

记下下载地址，保存文件的 SHA256 值。遇到仿冒仓库或站点，可以到原项目的 Issues 提醒维护者，或者用 GitHub 的举报功能报告仿冒仓库，也算帮下一个差点点进去的人避个坑吧。

## 常见问题

杀毒软件报毒，就说明客户端有问题吗？不一定。修改系统代理和 DNS、安装虚拟网卡驱动、监听端口，这些行为本身就容易触发启发式检测，官方渠道的开源客户端被误报并不少见。先核对来源、哈希和签名，再看报毒名称：泛泛的“可疑行为”和明确的木马家族名，分量完全不同。可以上传到 VirusTotal 看多引擎结果，但上传的文件可能会被共享给安全厂商和付费用户，含个人信息的文件别传。反过来，没有报毒也不代表安全。

GitHub 上 Star 很多的仓库就可信吗？不能这么判断。前面提到的研究识别出约 600 万个疑似虚假 Star，大量流向传播钓鱼和恶意软件的短命仓库。Star 只能参考，要结合创建时间、提交历史、维护者，以及官方文档有没有引用这个地址一起看。

从 App Store 或 Google Play 下载就一定安全吗？门槛更高，但也不是保证。商店里仍然有名字近似的应用和非官方发布的版本；2016 年那项研究分析的 283 个 VPN 应用全部来自 Google Play，其中就有向流量注入脚本、拦截 TLS 的应用；Chrome 扩展事件也说明商店的更新渠道可能被劫持。商店解决的是“文件确实来自某个开发者账号”，解决不了“这个开发者值不值得信任”。

机场自己发的专用客户端安全吗？这相当于把信任集中到了同一方。机场本来就能看到经过它服务器的流量元数据，专用客户端又跑在你的设备上，能看到的更多，而且多为闭源或二次打包，外人很难核验。机场同时提供标准订阅的话，更稳妥的是用通用的开源客户端导入；必须用专用客户端时，同样按清单检查，别授予和代理无关的权限。（利益相关：本站站长运营的 EdNovas云 也发专用客户端，同时可以把订阅导入第三方客户端，上面的判断对它同样适用，见 [EdNovas云介绍](/posts/ednovas-cloud/)。）

只开系统代理、不开 TUN，是不是就安全了？经过客户端的流量会少一些，但它仍然是一个在你电脑上运行的程序，安装程序本身往往就以管理员权限运行。安不安全，主要看程序本身可不可信，工作模式是次要的。不需要时不开 TUN、不装服务，是减少攻击面的好习惯，但替代不了来源核验。

装过 MITM 证书忘了删，会怎样？只要证书还被信任，拿到它私钥的人在能劫持你网络路径的时候，就可以对这台设备冒充任意网站。而私钥恰好就在你的客户端配置里，配置一旦外流，风险就成了现实。不用就删，并在客户端里关掉 MITM；配置分享过的话，就重新生成证书。

停更的客户端还能连上，继续用有什么问题？“能连上”只说明协议还兼容。停更意味着漏洞不再修、组件逐渐老化、新协议不会跟进，而它还要持续解析来自网络的订阅和规则。迁移到仍在维护的同类客户端，成本一般只是重新导入一次订阅而已。

## 外部参考

以下链接都在写作时实际访问核对过（2026-09-24 前后）：

- [国家互联网应急中心：黑产团伙批量搭建高仿真钓鱼网站传播银狐木马的风险提示（2026-05-22）](https://www.cert.org.cn/publish/main/10/2026/20260522113326926111046/20260522113326926111046_.html)；[风险提示原文 PDF（含仿冒软件统计与钓鱼页样例）](https://www.cert.org.cn/publish/main/upload/File/SilverFox.pdf)；[澎湃新闻转载](https://m.thepaper.cn/newsDetail_forward_33209189)
- [FortiGuard Labs：SEO Poisoning Attack Targets Chinese-Speaking Users with Fake Software Sites](https://www.fortinet.com/blog/threat-research/seo-poisoning-attack-targets-chinese-speaking-users-with-fake-software-sites)
- [Developer Tech：GitHub suffers from over 100K infected repos](https://www.developer-tech.com/news/github-suffers-over-100k-infected-repos/)：转述 Apiiro 披露的仓库混淆攻击
- [Ikram 等：An Analysis of the Privacy and Security Risks of Android VPN Permission-enabled Apps（IMC 2016）](https://dl.acm.org/doi/10.1145/2987443.2987471)
- [Google Cloud 威胁情报：Disrupting the World's Largest Residential Proxy Network](https://cloud.google.com/blog/topics/threat-intelligence/disrupting-largest-residential-proxy-network)
- [Securelist：StaryDobry campaign spreads XMRig miner via torrents](https://securelist.com/starydobry-campaign-spreads-xmrig-miner-via-torrents/115509/)
- [Sekoia：Targeted supply chain attack against Chrome browser extensions（2025-01-22）](https://www.sekoia.com/blog/targeted-supply-chain-attack-against-chrome-browser-extensions)
- [He 等：Six Million (Suspected) Fake Stars in GitHub（ICSE 2026）](https://arxiv.org/abs/2412.13459)
- [Microsoft Learn：Get-FileHash](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.utility/get-filehash)；[Get-AuthenticodeSignature](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.security/get-authenticodesignature)；[SignatureStatus 枚举](https://learn.microsoft.com/en-us/dotnet/api/system.management.automation.signaturestatus)
- [SignPath Foundation](https://signpath.org/)：为开源项目免费代签的机构
- [Apple TN2206：macOS Code Signing In Depth](https://developer.apple.com/library/archive/technotes/tn2206/_index.html)：codesign 与 spctl 的检查写法
- [Android Developers：apksigner](https://developer.android.com/tools/apksigner)；[Android 开源项目：APK 签名方案](https://source.android.com/docs/security/features/apksigning)
- [Android Developers：VpnService](https://developer.android.com/reference/android/net/VpnService)；[网络安全配置（用户 CA 的默认信任规则）](https://developer.android.com/privacy-and-security/security-config)；[Wi-Fi 相关权限](https://developer.android.com/develop/connectivity/wifi/wifi-permissions)
- [Google 帮助：在 Android 上连接 VPN](https://support.google.com/android/answer/9089766)；[添加和移除证书](https://support.google.com/pixelphone/answer/2844832)
- [Apple 开发者文档：NEPacketTunnelProvider](https://developer.apple.com/documentation/networkextension/nepackettunnelprovider)；[App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)
- [Apple 支持：信任手动安装的证书描述文件](https://support.apple.com/en-us/102390)；[在 iPhone 上安装或移除配置描述文件](https://support.apple.com/guide/iphone/install-or-remove-configuration-profiles-iph6c493b19/ios)；[更改 Mac 上的设备管理设置](https://support.apple.com/guide/mac-help/mh35474/mac)（macOS 14 版本见 [此页](https://support.apple.com/guide/mac-help/mh35474/14.0/mac/14.0)）；[登录项与扩展设置](https://support.apple.com/guide/mac-help/mtusr003/mac)
- [Surge 手册：HTTPS 解密（MITM）](https://manual.nssurge.com/http/mitm.html)；[Understanding Surge 官方指南](https://manual.nssurge.com/book/understanding-surge/en/)
- [mihomo 文档：通用配置](https://wiki.metacubex.one/config/general/)；[mihomo 文档：API](https://wiki.metacubex.one/api/)
- [GitHub Docs：归档仓库](https://docs.github.com/en/repositories/archiving-a-github-repository/archiving-repositories)；[为仓库授权许可](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository)；[验证组织域名](https://docs.github.com/en/organizations/managing-organization-settings/verifying-or-approving-a-domain-for-your-organization)
- [GitHub Docs：验证发布的完整性](https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/secure-your-dependencies/verifying-the-integrity-of-a-release)；[GitHub Changelog：Immutable releases 正式可用](https://github.blog/changelog/2025-10-28-immutable-releases-are-now-generally-available/)；[使用构建证明确立来源](https://docs.github.com/en/actions/security-for-github-actions/using-artifact-attestations/using-artifact-attestations-to-establish-provenance-for-builds)
- [GitHub REST API：获取仓库（fork 时附带 parent 与 source）](https://docs.github.com/en/rest/repos/repos#get-a-repository)；[获取最新正式版](https://docs.github.com/en/rest/releases/releases#get-the-latest-release)；[频率限制](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api)
- [GitHub API 示例：原版 Clash Verge 仓库信息](https://api.github.com/repos/zzzgydi/clash-verge)；[GitHub 社区讨论：updated_at 与 pushed_at 的区别](https://github.com/orgs/community/discussions/24442)
- [CVE-2022-26255](https://www.cve.org/CVERecord?id=CVE-2022-26255)：Clash for Windows 0.19.8 任意代码执行漏洞记录
- [Reproducible Builds：定义](https://reproducible-builds.org/docs/definition/)；[F-Droid：Reproducible Builds](https://f-droid.org/docs/Reproducible_Builds/)
- [Wintun](https://www.wintun.net/)：Windows TUN 驱动；[sing-tun 源码中的 wintun 目录](https://github.com/SagerNet/sing-tun/tree/dev/internal)
- [MetaCubeX/mihomo 仓库信息](https://api.github.com/repos/MetaCubeX/mihomo)：创建于 2021-05-20
- [sing-box 文档：官方图形客户端](https://sing-box.sagernet.org/clients/)：从上游文档找客户端入口的示例
- [VirusTotal 文档：How it works](https://docs.virustotal.com/docs/how-it-works)

客户端目录与时间线线索参考：华润赢（[huarun.win](https://huarun.win/)）

选题和“开源 / 源码不完整 / 未公开”三档分类参考了：[首页 FAQ](https://huarun.win/)、[编辑与收录标准](https://huarun.win/editorial-policy)、[源码不完整分类](https://huarun.win/incomplete-source)。文中的事实都已回到上面列出的一手来源核实过。

站内相关文章：

- [代理能做什么、不能做什么（安全与隐私的边界）](/posts/privacy-boundaries/)：机场、运营商、目标网站分别能看到什么
- [2026 各平台代理客户端推荐清单](/posts/client-recommendations-2026/)：各客户端的官方获取渠道与停更名单
- [代理客户端演进史](/posts/proxy-client-history/)：删库、归档、改名背后的来龙去脉
- [订阅转换与管理](/posts/subscription-management/)：公共转换服务的风险与自建方案
- [mihomo 配置文件逐段详解](/posts/mihomo-config-anatomy/)：external-controller、secret、allow-lan 的配置与自检
- [DNS 泄漏是什么、怎么检测、怎么防](/posts/dns-leak/)：换完客户端后顺手做一次泄漏检测
- [浏览器指纹与隐私防护](/posts/browser-fingerprint/)：代理之外的追踪手段
