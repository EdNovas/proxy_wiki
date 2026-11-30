---
title: "代理流量用得太快：先查是谁在跑流量，再把它分流出去"
date: 2026-11-29
updated: 2026-11-29
categories:
  - 排障手册
tags:
  - 流量
  - 规则
  - 排障
  - 配置
excerpt: "服务商只算经过节点的流量，系统更新、Steam 下载、BT 这些大户一旦走了代理，套餐很快见底。在连接页按下载量排序找出来，用 GEOSITE、PROCESS-NAME 规则分到直连；面板涨得比客户端还多，就要怀疑订阅链接泄露。"
index_img: /images/posts/traffic-usage.svg
---

## 前言

服务商面板上一般只有一个“已用流量”的总数。月初刚重置，没几天就用掉一大半，到底是谁用的，面板不会告诉你。

其实大部分客户端的连接页里，每条连接走了哪个节点、跑了多少流量都记着。找到是谁，再加一两条规则把它分到直连，一般就解决了。

## 服务商怎么算流量

服务商算的是经过节点的流量，上传和下载一般加在一起算（相册备份、网盘同步、BT 做种都是上传大户，看用量时可别只盯着下载哦）。直连的流量走你自己的宽带，不扣套餐，所以分流规则写对了，本身就能省很多流量。

节点标了倍率的话，扣的是实际流量乘以倍率。倍率之前写过，这里不再展开，见 [看懂机场参数](/posts/airport-parameters/)。

估算的时候记一个换算：带宽的单位是 bit，流量的单位是 byte，差 8 倍。一个下载把 100 Mbps 跑满一小时，就是 100 ÷ 8 × 3600 = 45000 MB，大约 45 GB。后台有一个大下载在跑，一两个小时就能吃掉一个小套餐。

### 客户端和面板对不上的原因

mihomo 内核记的总上传、总下载，是所有经过它的连接加起来，DIRECT 直连的也算在里面。Clash Verge Rev 首页的“流量统计”和连接页顶上的“下载量”“上传量”都来自这里，所以客户端显示的数字一般比面板大（节点倍率大于 1 时另说）。

FlClash 在“工具 > 常规”的“连接”分组里有一个“仅统计代理流量”开关（和“自动关闭连接”放在一起，不同版本位置可能不一样）。打开以后就只算走代理的那部分，和面板对起来方便一些。

这些计数存在内核的内存里，内核一重启就从零开始。看整月的用量，还是以面板为准。

面板那边乘了倍率，单位也可能不一样：有的按 1024 进位，有的按 1000，1 GiB 比 1 GB 多 7% 左右。

还有协议开销。加密、协议头、握手都要占字节，客户端看到的是解密以后的数据，面板按什么口径统计各家并不公开，差一点很正常。

多台设备共用一个订阅时，面板显示的是所有设备的总和。路由器上跑代理全家一起用，或者局域网里有别的设备借你电脑的代理（见 [局域网共享代理](/posts/lan-proxy-sharing/)），流量也都算在这一个订阅头上。

如果只有你一台设备在用，又觉得用量不对劲，要拿同一段时间的数字来比。比如早上开机时记下面板的已用流量，内核不重启用到晚上，看面板涨了多少（先把倍率算进去），再和客户端这段时间走代理的流量比。

客户端这边，FlClash 打开“仅统计代理流量”再看，v2rayN 看节点的“今日下载”“今日上传”。Clash Verge Rev 的总数含直连，面板涨得比它还多，就更可疑了。

面板涨得明显更多，就要怀疑订阅链接泄露了。处理办法一般是在服务商面板里重置订阅链接，细节见 [代理客户端安全自查](/posts/client-safety-check/)。

Clash Verge Rev 订阅卡片上的“已使用 / 总量”，是服务商在订阅响应里带过来的（`subscription-userinfo` 这个响应头），只在更新订阅时刷新。想看最新用量，手动更新一次订阅即可。

## 找出跑流量的连接

### Clash Verge Rev 的连接页

先看首页的流量图。流量一直很高、自己又没在下东西，那就打开左边栏的“连接”看看吧。

这里我们先切到表格视图（页面上方有列表视图和表格视图的切换按钮）。表格每一列的表头都能点，点“下载量”排序，再点一次就是从大到小。

列表视图也能排序，但只能按当前的上传速度、下载速度排，适合抓正在跑的大流量。

每一行主要看四列。“主机”是目标域名或 IP；“链路”是这条连接最后走的出口，写着 DIRECT 就是直连，不扣套餐；“规则”是命中的那条规则；“进程”是哪个程序发起的连接。

找到下载量很大、链路又不是 DIRECT 的那几行，就是要找的元凶。“规则”那一栏告诉你它是被哪条规则送去代理的，后面改规则就从这里下手。

“进程”只对本机程序有效。局域网里其他设备借代理上网的连接拿不到进程信息，只能看“源地址”，按 IP 认设备（表格里没显示的列，可以在“列设置”里打开）。

上方的搜索框能按主机、目标 IP 和进程名过滤。表格视图的“类型”一列会写出入站方式和 tcp/udp，比如 `Tun(udp)`。

顶上的“活跃”和“已关闭”要留意一下。mihomo 的接口只返回当前还开着的连接，“已关闭”里的记录是界面自己攒下来的，最多保留 500 条，客户端一重启就没了。

而且只有连接页开着的时候才记。切到别的页面、窗口关到托盘的时候断开的连接，在这里是查不到的。一个大文件已经下完、连接断开了，就可能查不到。所以怀疑有东西在偷跑流量，最好趁它还在跑的时候去看。

### Web 面板

直接跑 mihomo 内核的话（路由器、Linux 服务器、Docker），可以用 metacubexd 或 zashboard 这类 Web 面板看连接。它们同样有活动和已关闭两个列表，能排序，能看进程和源 IP。面板怎么装见 [mihomo 的 Web 控制面板](/posts/clash-dashboard/)。

在路由器上跑的话，全家设备的流量都在这里，按源 IP 一看就知道是哪台设备。zashboard 还能给源 IP 起名字（设置里叫“源IP标签”），认设备方便一点。

sing-box 本身没有连接页，打开 Clash API 以后可以用 metacubexd 或 Yacd-meta 看（metacubexd 主要面向 mihomo，连 sing-box 时个别功能可能对不上；zashboard 从 3.23.0 起不再支持 sing-box）。在配置文件里加一段：

```json
{
  "experimental": {
    "clash_api": {
      "external_controller": "127.0.0.1:9090",
      "external_ui": "ui",
      "secret": "换成一串随机字符"
    }
  }
}
```

`external_controller` 只监听 `127.0.0.1` 即可，`secret` 也建议设上（sing-box 文档写明，监听 `0.0.0.0` 时必须设）。

`external_ui` 让 sing-box 自己托管面板文件，目录是空的话，它会自动下载 Yacd-meta。下载走的是默认出站，要换出站就用 `external_ui_download_detour` 指定。然后浏览器打开 `http://127.0.0.1:9090/ui`，在面板里填 `http://127.0.0.1:9090` 和这串密钥即可。

用在线版面板的话，sing-box 1.10 起要在 `access_control_allow_origin` 里写上面板的地址，并把 `access_control_allow_private_network` 设为 true，不然很可能连不上。在线版为什么常连不上，见 [mihomo 的 Web 控制面板](/posts/clash-dashboard/) 里在线版那一节。

### v2rayN

v2rayN 默认用 Xray 内核，没有逐条连接的列表，只能按节点统计。

要看流量，先打开“设置 > 参数设置 > v2rayN 设置”里的“启用流量统计”（改完要重启 v2rayN）。之后节点列表里的“今日下载”“今日上传”“总下载”“总上传”几列就有数字了，按节点记的是走代理的流量。

想看每一条连接，要等 v2rayN 跑起 sing-box 内核的时候（比如开了 TUN，或者节点本身用 sing-box 内核），主界面才会出现“当前连接”标签页，能看到主机、规则、链路和进程。出现的条件不同版本可能不一样。v2rayN 的基本用法见 [v2rayN / v2rayNG 使用指南](/posts/v2ray-clients-guide/)。

### 手机上的客户端

安卓上基于 mihomo 的客户端一般也有连接页。比如 FlClash 0.9.5 在“请求”页顶部切到“连接”就能看，手机上“请求”页在“工具”里（新版界面改动不少，位置以实际为准）。安卓上 mihomo 的 `PROCESS-NAME` 能匹配应用包名，按 App 分流也做得到。

iPhone 上的客户端一般拿不到是哪个 App 发起的连接，只能按域名认（[游戏与代理](/posts/gaming-and-proxy/) 那篇也提过）。Shadowrocket 的“数据”标签页能看连接记录和每条连接命中的规则，见 [Shadowrocket 使用指南](/posts/shadowrocket-guide/)。

### 系统自带的统计

Windows 11 在“设置 > 网络和 Internet > 高级网络设置 > 数据使用量”里能看各个应用用了多少流量，可以当个旁证。

但开着系统代理时，浏览器这些程序是先连到本机的代理端口，真正往外发数据的是代理内核，所以出网流量的大头会记在内核的进程名下。想知道是谁，还是连接页好用。

## 常见的流量大户

| 来源 | 连接页里的样子 | 处理 |
|------|------|------|
| 系统更新 | 微软、苹果的下载域名，持续大流量 | 加 `microsoft@cn`、`apple@cn` 直连，或者暂停自动更新 |
| 网盘、相册同步 | 上传量很大 | 能直连的直连，不能的挑时间同步 |
| 游戏平台下载 | Steam、Epic 的下载域名，动辄几十 GB | 下载地区选国内，加 `steam@cn` 直连 |
| BT 和 PT | 一大堆连向各国 IP 的连接 | `PROCESS-NAME` 直连 |
| 视频 | YouTube、Netflix 的视频域名 | 调低画质，关掉自动播放 |
| 规则漏了国内 | 国内网站命中 `MATCH`，或者开着全局 | 切回规则模式，补上国内直连规则 |
| 开发下载 | Docker、Hugging Face 的域名 | 少清缓存，能用国内源的用国内源 |
| 手机后台 | 系统更新、App 更新、相册备份 | 苹果的下载走直连，安卓用分应用代理只放需要的 App |

表里说的直连规则，加法统一见后面“加规则把它分出去”一节。

### 系统更新

Windows 更新一般用“传递优化”来下载。微软的文档写明了，用户登录着的时候，传递优化会用当前用户的代理设置。所以开着系统代理，更新包也会经过客户端（开 TUN 就更不用说了）。

经过客户端以后，就看规则怎么分。订阅规则里如果有一条把微软的域名整个送去代理（比如单独分了一个“微软服务”策略组，选的又是某个节点），几个 GB 的更新包就全走了代理。

处理办法是在规则最前面加一条 `GEOSITE,microsoft@cn,DIRECT`。MetaCubeX 的规则数据里，这个分类收录了 `download.windowsupdate.com`、`dl.delivery.mp.microsoft.com` 这些更新下载用的域名。

传递优化还有 P2P 功能，会把下好的更新传给别的电脑。在“设置 > Windows 更新 > 高级选项 > 传递优化”里，“允许从其他设备下载”建议关掉，或者只选“本地网络上的设备”。

选“Internet 和我的本地网络上的设备”的话，你的电脑会给网上其他电脑上传更新，这些上传走了代理一样扣流量。

同一个页面的“高级选项”里还能限制后台下载的带宽，以及每月的上传上限。

不想让它在流量紧的时候自动下载，可以把当前网络设成按流量计费。打开“设置 > 网络和 Internet > WLAN”，点进当前连接的网络，打开“按流量计费的连接”即可（有线网络在“以太网”里）。之后 Windows 更新只会自动下载优先更新，其他的等你手动点。代价是微软商店的下载也可能暂停，不需要时记得关掉。

macOS 上用 mihomo 系的客户端，加一条 `GEOSITE,apple@cn,DIRECT` 即可。规则数据的 `apple@cn` 分类里有 `updates.cdn-apple.com`、`swcdn.apple.com` 这些系统更新的下载域名，也有 App Store 和中国区 iCloud 的不少域名。

iPhone 上的 Shadowrocket 没有 GEOSITE 这种规则类型，要用 Apple 直连的规则集（`RULE-SET`）或者 `DOMAIN-SUFFIX` 规则代替，规则怎么写见 [Shadowrocket 使用指南](/posts/shadowrocket-guide/)。

### 网盘和相册同步

第一次开 iCloud 照片、换新手机恢复备份、网盘第一次全量同步，几十 GB 的上传下载都很正常，而且多半在后台悄悄进行。

先在连接页里看它们走了哪条规则。中国区 Apple ID 的 iCloud 数据存在国内，`apple@cn` 已经覆盖了一部分域名。其他国内网盘走了代理的话，加一条 `DOMAIN-SUFFIX` 直连规则即可。

Google 相册、Google Drive 这类国内连不上的，只能走代理。那就别在套餐快见底的时候开全量同步，先在同步软件里暂停，等流量重置以后再说。

### 游戏平台下载

Steam、Epic 上一个游戏动辄几十 GB，更新也经常好几 GB。它们在国内都有下载服务器，没必要走代理。

Steam 这边，我们先在“Steam > 设置 > 下载”里，把“下载地区”（英文界面叫 Download Region）手动选成一个国内城市，然后加一条 `GEOSITE,steam@cn,DIRECT`。这个分类收录的是 Steam 国内下载服务器和蒸汽平台的域名。

写 `PROCESS-NAME,steam.exe,DIRECT` 也能让下载直连。但下载地区还是海外的话，就成了直连海外的 CDN，速度可能很慢。所以先把下载地区改成国内，再用 `steam@cn` 按域名分最稳妥。

Epic 的国内下载地址在 `epicgames@cn` 里。想一次覆盖更多游戏平台，可以用 `category-games@cn`，它把各家游戏平台标了 cn 的域名合在一起。

PS5、Switch、Xbox 这些主机自己不跑代理客户端，它们的下载只有在借电脑代理、或者走旁路由的时候才会经过代理。主机下载不想走代理的话，要么别把主机接进来，要么在旁路由上按主机的 IP 写一条 `SRC-IP-CIDR` 直连规则（见 [局域网共享代理](/posts/lan-proxy-sharing/) 和 [软路由与旁路由](/posts/soft-router-guide/)）。

### BT 和 PT

**很多服务商的用户协议明确禁止用节点跑 BT/PT，被发现可能直接停用账号。**

qBittorrent 这类 BT 软件有自己的代理设置（在选项的“连接”页里），一般不读系统代理，所以只开系统代理时它本来就是直连。

开了 TUN 就不一样了。它连各国 peer 的连接会被一起接管，IP 不在国内的，匹配不到 `GEOIP,CN`，就落到最后的 `MATCH` 走了代理（做种的上传也一起算进去）。

处理办法是在规则最前面加一条 `PROCESS-NAME,qbittorrent.exe,DIRECT`，进程名以连接页“进程”一栏显示的为准。`PROCESS-NAME` 只对本机程序有效，`find-process-mode` 也不能设成 `off`，细节见 [如何自定义规则](/posts/custom-rules/)。

NAS 或者另一台机器在跑 BT、又通过旁路由上网的话，进程名是匹配不到的。按它的 IP 写一条 `SRC-IP-CIDR,192.168.1.x/32,DIRECT` 即可（IP 换成那台机器的）。

### 视频

Netflix 官方给的数字是高清每小时最多约 3 GB，4K 每小时最多约 7 GB。YouTube 官方没有公布每种画质每小时用多少流量，帮助页里只说画质越高用得越多。每天看几个小时，一个月一两百 GB 很正常。

视频走不了直连，想省只能从画质和自动播放下手。

YouTube 电脑端点播放器里的设置（齿轮）图标，在“画质”里选。手机端在“头像 > 设置 > 视频画质偏好”里设默认值，有自动、高画质、省流量和高级几个选项，套餐紧的话选省流量即可。

自动播放也要注意。一个视频放完会接着放下一个，网页开着去干别的，它能一直放下去。播放器上有自动播放的开关，不需要就关掉。

Netflix 可以在网页版账户页面的个人资料里，进播放设置选数据用量（手机 App 在 App 设置里，只管移动数据）。低是每小时最多 0.3 GB，中最多 0.7 GB，套餐紧的话选“中”即可。

### 规则漏了国内

这一类最隐蔽：国内的流量也在走代理，连接页里却看不出哪个程序特别异常。

先看模式。Clash Verge Rev 首页和“代理”页上方都有规则、全局、直连三个模式。全局模式下所有流量都走代理，规则一条都不看。临时开了全局，用完记得切回规则。

再看连接页里国内网站的连接。“规则”一栏如果是 `Match`（规则里写作 `MATCH`），说明前面的规则一条都没匹配上，掉到了最后。

正常的配置，`MATCH` 前面一般会有 `GEOSITE,cn,DIRECT` 和 `GEOIP,CN,DIRECT` 这两条。订阅自带的规则一般都有，自己手写的配置，或者订阅转换时选了奇怪的模板，就可能漏掉。原理见 [什么是分流规则](/posts/what-are-rules/) 和 [GeoIP / GeoSite 数据库](/posts/geoip-geosite/)，现成的规则集见 [常用规则集推荐与对比](/posts/popular-rulesets/)。

还有一种情况：国内网站用了境外的 CDN，IP 不在 CN 范围里，域名又没被收录，就会走代理。这种自己加一条 `DOMAIN-SUFFIX` 直连规则即可。

### 开发下载

Docker 拉镜像、Hugging Face 下模型，一次就是几 GB 到几十 GB。这两个的官方源在国内直连一般都不好用，只能走代理。想省流量，要么少下几次，要么换国内的镜像和替代站。

Hugging Face 下过的模型默认缓存在 `~/.cache/huggingface/hub`，同一个文件不会重复下。但清了缓存、换了机器，或者换了一个自带模型目录的工具，都会再下一遍。国内的魔搭社区（ModelScope）也托管了不少开源模型，能在那里下的就直连下。

Docker 镜像的层也有本地缓存，`docker system prune -a` 清掉以后再拉就是全量。Docker、pip、npm 怎么配代理和国内源，见 [命令行与开发工具走代理](/posts/terminal-proxy/)（Docker Hub 的国内加速地址这几年变动很频繁，用之前先确认还能用）。

### 手机后台

手机开着客户端的 VPN 模式时，所有 App 的流量都会进客户端。系统更新、App 自动更新、相册备份，都在后台跑。

iPhone 上把苹果的下载分到直连，大部分就不扣代理流量了。支持 GEOSITE 的客户端用 `apple@cn`，Shadowrocket 用规则集或域名规则。还不放心的话，可以在“设置 > 通用 > 软件更新 > 自动更新”里把“自动安装”和“自动下载”关掉。

安卓客户端一般有分应用代理。FlClash 叫“访问控制”，有黑名单和白名单两种模式；v2rayNG 叫“分应用代理”，不开“绕行模式”时是勾选的应用走代理，打开以后反过来。

FlClash 用白名单模式，v2rayNG 不开“绕行模式”，都能只让需要翻墙的几个 App 进代理，后台那些国内 App 就完全不经过客户端了。

代价是新装的 App 默认不走代理，要用的时候得记得去加一下。

## 加规则把它分出去

规则自上而下匹配，命中第一条就停（规则只在规则模式下生效，开着全局模式加了也没用）。所以新加的直连规则要放在订阅规则的最前面，放在后面的话，会被前面那条代理规则先截走。

用 Clash Verge Rev 的话，别直接改订阅文件（一更新订阅就被覆盖了）。这里我们到“订阅”页，在当前订阅上点右键，选“编辑规则”。

“规则类型”选 `PROCESS-NAME` 或者 `GEOSITE`，“规则内容”填进程名或者分类名，“代理策略”选 DIRECT，然后点“添加前置规则”，最后保存即可。

手写配置的话，写成这样：

```yaml
rules:
  # BT 软件直连，进程名以连接页显示的为准
  - PROCESS-NAME,qbittorrent.exe,DIRECT
  # 系统更新、应用商店、游戏平台的国内下载服务器
  - GEOSITE,microsoft@cn,DIRECT
  - GEOSITE,apple@cn,DIRECT
  - GEOSITE,steam@cn,DIRECT
  # 下面接原来的规则
```

`@cn` 是 GeoSite 里的属性标记。`microsoft@cn` 只取 microsoft 分类里标了 cn 的那部分域名，其余的微软域名照旧按后面的规则走，所以不用担心把需要代理的微软服务也弄成直连。

这些分类名来自 MetaCubeX 的规则数据。GEO 数据库太旧的话可能没有某个分类，配置会校验失败，先更新一下 GEO 数据库再试（Clash Verge Rev 在“设置”页的“Clash 设置”里有“更新 GeoData”，不同版本位置可能不一样）。

改完规则，已经建立的连接还是按老规则走。在连接页点“关闭全部”，或者把正在下载的任务暂停再开始，新的连接才会按新规则匹配。

最后回到连接页确认一下，那几条大流量连接的“链路”变成 DIRECT 就对了。

## 不建议的做法

### 调健康检查的间隔

博主一般建议健康检查的间隔保持默认的 300 秒（为了省流量去调它，省下的很少）。

自动选择这类策略组会定时测延迟（健康检查）。它请求的是一个返回 204、没有内容的网址，mihomo 默认是 `https://www.gstatic.com/generate_204`。一次测试就是新建一条连接、做一次 HTTPS 握手、收一个空响应，数据量在 KB 级别。

策略组的 `interval` 不写时按 300 秒算，一个节点一天测 288 次，一个月 8640 次。每次按 10 KB 往大了估，一个节点一个月 86 MB 左右；一个组里 30 个节点一起测，一个月 2.6 GB 左右，比看一小时高清视频还少一点。

而且 `lazy` 默认是 true，没在用的策略组不会定时测。

所以把间隔拉得很长、甚至关掉，省下的也就这么多，节点挂了还不能自动切换。反过来也别把间隔改成十几秒，300 秒改成 10 秒，这部分流量直接翻 30 倍（订阅里有好几个自动选择组的话，可能还要再乘一下）。

### 频繁跑测速

客户端里的“延迟测试”只测延迟，流量很少。Speedtest 这类测速要把带宽跑满十来秒，300 Mbps 跑 10 秒就是 375 MB，测着玩几次，几个 GB 就没了。

### 开直连模式再手动切

有人为了省流量，平时开直连模式，要翻墙时再切到规则或者全局。

这样省下来的和规则写对了一样多（规则模式下国内流量本来就直连），代价是要一直手动切。切忘了的话，要么网站打不开，要么开着全局忘了切回来，国内流量又全走了代理。

规则模式加几条直连规则，比手动切靠谱。

## 常见问题

开了 TUN 以后流量明显变多了，正常吗？一般是规则没覆盖到。只开系统代理时，游戏、BT、系统服务这些不读系统代理的程序本来就是直连；开了 TUN，它们全被接管，规则没覆盖到的就落到 `MATCH` 走了代理。打开连接页按进程看一遍，把不该走代理的加成直连即可，TUN 和系统代理的区别见 [TUN 模式 vs 系统代理](/posts/tun-vs-system-proxy/)。

客户端显示上传比下载还多，是哪里出问题了吗？不一定是问题。BT 做种、相册和网盘备份、传递优化给别的电脑传更新，都是以上传为主。在连接页里按“上传量”排序，看是哪个进程就清楚了。

流量用完以后还能上网吗？直连的部分不受影响，国内网站照常打开（走的是你自己的宽带）。走代理的那部分会断掉或者被限速，具体看服务商的规定，见 [看懂机场参数](/posts/airport-parameters/)。

订阅里节点很多，会不会一打开客户端就在后台耗流量呢？只有自动选择这类组会定时测延迟，`lazy` 默认开着，没在用的组也不测。一直在用的话，按上面的粗算，一个 30 个节点的组一个月两三个 GB。

如果连接页里怎么排序都看不出异常，面板上的用量却还在涨，就按前面说的方法拿同一段时间的数字对一下面板和客户端，确认对不上再去重置订阅链接。

> 参考自：[mihomo API 文档](https://wiki.metacubex.one/api/)、[mihomo 规则](https://wiki.metacubex.one/config/rules/)、[mihomo 策略组](https://wiki.metacubex.one/config/proxy-groups/)、[mihomo 源码 tunnel.go](https://github.com/MetaCubeX/mihomo/blob/Meta/tunnel/tunnel.go)、[mihomo 源码 adapter.go](https://github.com/MetaCubeX/mihomo/blob/Meta/adapter/adapter.go)、[mihomo GeoSite 属性解析 utils.go](https://github.com/MetaCubeX/mihomo/blob/Meta/component/geodata/utils.go)、[MetaCubeX meta-rules-dat](https://github.com/MetaCubeX/meta-rules-dat)、[v2fly domain-list-community](https://github.com/v2fly/domain-list-community)、[Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev)、[v2rayN](https://github.com/2dust/v2rayN)、[v2rayNG](https://github.com/2dust/v2rayNG)、[FlClash](https://github.com/concord-net/FlClash)、[metacubexd](https://github.com/MetaCubeX/metacubexd)、[zashboard](https://github.com/Zephyruso/zashboard)、[zashboard 结束 sing-box 支持的说明](https://github.com/Zephyruso/zashboard/blob/main/docs/sing-box-deprecation.md)、[sing-box Clash API](https://sing-box.sagernet.org/configuration/experimental/clash-api/)、[Windows 中的传递优化](https://support.microsoft.com/zh-CN/Windows/Deployment/Updates-Lifecycle/delivery-optimization-in-windows)、[Using a proxy with Delivery Optimization](https://learn.microsoft.com/en-us/windows/deployment/do/delivery-optimization-proxy)、[Windows Update 客户端如何选择代理](https://learn.microsoft.com/en-us/troubleshoot/windows-server/installing-updates-features-roles/windows-update-client-determines-proxy-server-connect)、[Windows 中按流量计费的连接](https://support.microsoft.com/zh-cn/windows/windows-%E4%B8%AD%E7%9A%84%E6%8C%89%E6%B5%81%E9%87%8F%E8%AE%A1%E8%B4%B9%E7%9A%84%E8%BF%9E%E6%8E%A5-7b33928f-a144-b265-97b6-f2e95a87c408)、[更新 iPhone 或 iPad](https://support.apple.com/en-us/118575)、[YouTube 更改视频画质](https://support.google.com/youtube/answer/91449)、[Netflix 数据用量](https://help.netflix.com/en/node/87)、[Hugging Face 环境变量与缓存](https://huggingface.co/docs/huggingface_hub/package_reference/environment_variables)、[qBittorrent 选项说明](https://github.com/qbittorrent/qBittorrent/wiki/Explanation-of-Options-in-qBittorrent)
