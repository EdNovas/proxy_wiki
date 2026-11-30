---
title: "mihomo 的 Web 控制面板：metacubexd、zashboard 怎么装、怎么用"
date: 2026-11-29
updated: 2026-11-29
categories:
  - 代理软件
tags:
  - mihomo
  - Clash
  - 配置
  - 面板
excerpt: "在软路由、服务器或 Docker 里跑 mihomo，切节点、看连接要靠 metacubexd、zashboard、Yacd-meta 这类 Web 面板。面板交给内核用 external-ui 在 /ui 下托管，在线版常碰到的混合内容、跨域和 Chrome 本地网络权限问题就都绕开了。"
index_img: /images/posts/clash-dashboard.svg
---

## 前言

在 Linux 服务器、软路由或者 Docker 里直接跑 mihomo 内核，是没有图形界面的。想切个节点、看看某个网站走了哪条规则，就得靠 Web 面板。

网上的面板教程不少还停在原版 Yacd 那一代，在线版的地址也变过，zashboard 的在线版写这篇时已经打不开了。照着老教程填地址，很可能页面开了，后端却死活连不上。

版本以写这篇时为准：mihomo v1.19.34，Clash Verge Rev v2.5.10。

## 面板和 external-controller

mihomo 的配置里写了 `external-controller`，内核就会在这个地址上开一个 RESTful API。切节点、测延迟、看连接、重载配置，都是调这个 API 完成的。

面板就是这个 API 的网页前端。它是一堆静态文件，跑在你的浏览器里，所有请求都由浏览器直接发给内核。

所以面板本身不代理任何流量，也不保存你的节点。关掉面板网页，代理照常能用；换一个面板，节点和规则也不受影响。

面板文件放哪都行：可以交给 mihomo 自己在 `/ui` 路径下托管，可以用别人托管好的在线版，也可以用 Docker 单独跑一个。

这个 API 能看到你访问的每一个网站，还能改写运行中的配置，所以 secret 和监听地址一定要管好。细节之前写过，见 [mihomo 配置文件逐段详解](/posts/mihomo-config-anatomy/) 的 external-controller 一节。

## 用得上面板的场景

除了前言说的服务器、软路由和 Docker，家里的小主机上用 systemd 跑 mihomo，或者用 Android 的 root 模块（见 [Android root 透明代理](/posts/android-root-transparent-proxy/)），也都是直接跑内核，一样用得上面板。

用 Clash Verge Rev 这类图形客户端的，一般用不上。客户端自己就有代理、连接、规则、日志这几页，功能和面板差不多。真想用的话，Clash Verge Rev 也能一键打开外部面板，见后面单独一节。

OpenWrt 上的 OpenClash 已经带了 metacubexd 和 zashboard，插件里能切换和更新面板，一般不用自己装（路由器的整体方案见 [软路由与旁路由](/posts/soft-router-guide/)）。

## 几个常见的面板

没有特别偏好就用 metacubexd（官方出品，内核默认就下它，在线版也最多）。想放进内核以后、打开就自动认出后端的，选 zashboard；面板要放进路由器这类存储小的机器，用 zashboard 的 `dist-no-fonts.zip`。习惯老 Yacd 界面的，用 Yacd-meta。

MetaCubeX 就是开发 mihomo 的团队，metacubexd 是他们自己做的面板，项目简介就写着“The Official One”。内核默认下载的面板就是它。写这篇时最新是 v1.278.0（2026-11-28 发布）。

它有概览、代理、连接、规则、日志、配置这几页，带 32 套主题和中文界面。metacubexd 现在还出了桌面版和集成内核的 Docker 镜像 `ghcr.io/metacubex/metacubexd-server`，这两种自带内核，用法和下面讲的纯面板不一样（桌面版的安装包没有代码签名）。

zashboard 是个人开发者 Zephyruso 写的，写这篇时最新是 v3.30.0（2026-10-29 发布）。连接表格可以按住左键拖动，右键能复制单元格内容；右键节点卡片就能测速。

它还会自动尝试连接当前网页所在的地址。所以放进内核的 `/ui` 里用时，后端地址会自动填好，再填上 secret 即可（metacubexd 默认去连 `http://127.0.0.1:9090`）。

zashboard 正式版分了几种打包：`dist.zip` 带字体，v3.30.0 的大约 9 MB；`dist-no-fonts.zip` 不带字体，不到 3 MB，路由器这类存储小的机器用它正好（下载链接旁边标的 7.81 MB、1.44 MB 是旧数字）。

注意 zashboard 从 3.23.0 起不再支持 sing-box（连 sing-box 的 Clash API 兼容接口也不支持了），主要面向 mihomo。它对浏览器版本也有要求：Chrome 111、Firefox 128、Safari 16.4 及以上（老电视、老手机的浏览器可能打不开）。

Yacd-meta 是 MetaCubeX 维护的 Yacd 分支，写这篇时最新是 v0.8.0（2026-11-17 发布），适配了 mihomo 的新功能，2026 年 9 月以来还在连续发版。

原版 Yacd 的仓库是 haishanh/yacd，版本停在 2022 年 11 月的 v0.3.8，老教程里的原版地址就别再用了吧。

用 sing-box 的话，它的 `experimental.clash_api` 提供的是兼容 Clash 的接口，字段叫 `external_controller`、`external_ui`、`external_ui_download_url` 和 `secret`，`external_ui_download_url` 默认下载的是 Yacd-meta。配置示例见 [流量用得快怎么查](/posts/traffic-usage/)，sing-box 本身的用法见 [Sing-box 使用指南](/posts/singbox-guide/)。

## 装到本地：external-ui

最省事的做法是让 mihomo 自己托管面板文件。面板和 API 在同一个地址、同一个端口，在线版的混合内容、跨域、浏览器权限这些麻烦，这里一个都没有。

### 最小配置

那么这里我们在 config.yaml 里加这几行：

```yaml
external-controller: 127.0.0.1:9090
secret: "换成一串足够长的随机字符"   # 只用英文字母、数字和符号
external-ui: ui
```

`external-controller` 写 `127.0.0.1:9090` 即可（只给本机用，别的设备要访问见后面安全一节）。

`secret` 一定要设，验证它有没有生效的命令见 [mihomo 配置文件逐段详解](/posts/mihomo-config-anatomy/)。

`external-ui` 是放面板文件的目录。写相对路径时，相对的是 mihomo 的工作目录（`-d` 指定的那个，没指定时默认是用户目录下的 `.config/mihomo`）。

写绝对路径也行，但目录必须在工作目录里面。放到别处的话，要用环境变量 `SAFE_PATHS` 把它加进安全路径，不然内核启动时会报 `path is not subpath of home directory or SAFE_PATHS`。

`external-ui-url` 不写，默认下载 metacubexd 的 gh-pages 分支。

保存以后重启内核，日志里会出现 `External UI downloading ...`。等它下完，浏览器打开 `http://127.0.0.1:9090/ui` 即可。

metacubexd 第一次打开会要求填后端。“后端地址”填 `http://127.0.0.1:9090`，“密钥”填刚才的 secret，然后点“连接”即可。

### 换成 zashboard 或 Yacd-meta

想用别的面板，加上 `external-ui-url` 指定下载地址即可：

```yaml
external-controller: 127.0.0.1:9090
secret: "换成一串足够长的随机字符"
external-ui: ui
external-ui-name: zashboard
external-ui-url: "https://github.com/Zephyruso/zashboard/releases/latest/download/dist.zip"
```

注意示例里写了 `external-ui-name`，文件会下到 `ui/zashboard` 这个子目录，访问地址也要变成 `http://127.0.0.1:9090/ui/zashboard/`（`/ui` 对应的还是 `external-ui` 那一层，直接开 `/ui` 只会看到一个文件夹列表）。

只放一个面板的话，这一行删掉即可，地址还是 `/ui`。

其他几个常用的下载地址：

```yaml
# zashboard 不带字体的版本，路由器上省空间
# external-ui-url: "https://github.com/Zephyruso/zashboard/releases/latest/download/dist-no-fonts.zip"
# Yacd-meta
# external-ui-url: "https://github.com/MetaCubeX/Yacd-meta/archive/refs/heads/gh-pages.zip"
# metacubexd（不写 external-ui-url 时用的就是这个）
# external-ui-url: "https://github.com/MetaCubeX/metacubexd/archive/refs/heads/gh-pages.zip"
```

zashboard 的说明里，示例填的是 gh-pages 分支，但它归在开发版下面。日常用，建议填上面 release 里的 `dist.zip`。

zashboard 也支持把 secret 写在网址后面，形如 `?secret=...`，但这样 secret 会留在浏览器历史里，还是在页面里填吧。

压缩包用 zip 和 tar.gz 都行。包里只有一个顶层文件夹的话，内核会自动把里面的内容提出来，所以 GitHub 的分支压缩包可以直接用。

### 下载时机和更新

内核在启动和每次重载配置时，都会看一眼面板目录：目录是空的才去下载，已经有文件就跳过，日志里是 `UI already exists, skip downloading`。

所以改了 `external-ui-url` 想换面板，光重启是不会换的。要么把目录清空，再重启内核或重载配置；要么直接调内核的更新接口：`curl -X POST -H "Authorization: Bearer 你的secret" http://127.0.0.1:9090/upgrade/ui`。

zashboard 设置里的“升级面板”调的就是这个接口。metacubexd 没有单独的按钮，要点页面上显示的面板版本号，而且只在它检测到自己出了新版时才会弹出“更新控制面板”的确认框（已经是最新版的话，点了没反应）。

更新时，内核会先清空整个目标目录，再放新文件，所以这个目录里别放别的东西。没写 `external-ui-name` 的话，清空的就是 `external-ui` 那一整层。

还有一个坑：面板的更新按钮是按 `external-ui-url` 去下载的。如果 zashboard 是你手动解压进去的，配置里又没写 `external-ui-url`，点更新就会被换成默认的 metacubexd。

下载是内核自己发的请求，会按配置里的规则走（命中代理规则就经过节点）。直连和节点都连不上 GitHub 时会失败，日志里报 `Error downloading UI`，面板目录还是空的，这时打开 `/ui` 一般是 404。

### 手动放文件

机器能连 GitHub、只是不想让内核自己下载的，可以用 git 拉 metacubexd 的 gh-pages 分支：

```bash
git clone https://github.com/metacubex/metacubexd.git -b gh-pages /etc/mihomo/ui
# 以后更新
git -C /etc/mihomo/ui pull -r
```

连不上 GitHub 的机器，就在自己电脑上下好压缩包，解压后用 scp 之类传到 `/etc/mihomo/ui`，以后更新也照这样重传一遍。

两种方式，配置里都写 `external-ui: /etc/mihomo/ui` 即可（工作目录要是 `/etc/mihomo`，否则又会碰到上面的安全路径报错）。

手动放的面板，更新也手动来。别在面板里点更新，它会清空目录，换成 `external-ui-url` 指向的那个面板。

## 用 Docker 单独跑面板

面板也可以和内核分开，用 Docker 单独跑，适合一台 NAS 上管好几个内核的情况（面板里能保存多个后端，随时切换）。

```bash
# metacubexd，只给本机访问
docker run -d --name metacubexd -p 127.0.0.1:8080:80 ghcr.io/metacubex/metacubexd:latest
# zashboard
docker run -d --name zashboard -p 127.0.0.1:8081:80 ghcr.io/zephyruso/zashboard:latest
```

放在 NAS 上给局域网里其他设备用的话，把 `127.0.0.1:8080` 换成 NAS 自己的局域网 IP 加端口，比如 `192.168.1.10:8080`。

后端也要填各台机器的局域网地址，别填 `127.0.0.1`。面板是在你的浏览器里跑的，这里的 `127.0.0.1` 指的是你正在用的这台设备，不是 NAS。

两个镜像都是在容器的 80 端口用 HTTP 提供面板。metacubexd 的 README 说用 HTTP 是故意的，免得连本地后端时被浏览器的混合内容拦截。

这种方式面板和 API 不在同一个源，要靠跨域放行。内核默认的 `allow-origins` 是 `*`，不用改；如果你收紧过，记得把面板地址加进去（写法见后面跨域一节）。

## 用在线版

博主一般建议用本地托管（面板和 API 同源，下面这些限制都碰不到，也不怕哪天在线版下线）。确实不想装，也可以直接打开别人托管好的面板，填后端地址和 secret。

metacubexd 官方列了三个地址：`https://d.metacubex.one`、`https://metacubex.github.io/metacubexd`、`https://metacubexd.pages.dev`。Yacd-meta 的是 `https://yacd.metacubex.one`。

zashboard 的 README 在“Online”下面只写了“即将下线”。Clash Verge Rev 列表里那个 zashboard 地址 `board.zash.run.place`，写这篇时打开已经是 GitHub Pages 的 404 页面。网上别的 zashboard 在线地址都不是作者给的，来源不明，别往里填 secret。

打开在线版以后，后端地址填 `http://127.0.0.1:9090`，secret 照填即可。

在线版的问题出在浏览器这一头：页面是 https 的，后端却是 http 的本机或局域网地址。

### 混合内容

https 页面里用脚本请求 http 地址，属于混合内容，浏览器会拦。

例外是本机。`http://127.0.0.1` 和 `http://localhost` 这类回环地址被浏览器当作安全来源，所以在线版连本机的内核，混合内容这一项一般不会被拦。

连局域网里的路由器，比如 `http://192.168.1.1:9090`，就不一样了。这种请求以前会被直接拦掉。Chrome 142 起，用户授权了本地网络访问以后，对私有 IP 这类一看就是局域网的地址会放行，其他浏览器不一定。

被拦的时候，metacubexd 会提示“连接被阻止”，并建议直接通过后端地址访问面板，比如 `http://127.0.0.1:9090/ui`。不过这条提示不只是混合内容会触发，见后面排障一节。

### Chrome 的本地网络权限

Chrome 142 起，公网上的网页想访问本机或局域网，要先弹窗问用户。这个机制叫 Local Network Access，管的是回环地址 `127.0.0.0/8`、`::1` 和局域网地址。

点了允许才连得上，点了拒绝就一直连不上。

Chrome 145 又把它拆成了两项权限：本地网络和本机回环。点错了的话，点地址栏左边的网站信息图标，进网站设置，把对应的权限改回允许即可（不同版本叫法可能不一样）。

这个权限只给 https 页面，http 的顶层页面会被自动拒绝。

所以 Yacd-meta 的 README 里说的那个办法（`yacd.metacubex.one` 故意用 HTTP 托管来躲开混合内容），在 Chrome 上反而走不通，用 `https://yacd.metacubex.one` 打开即可。

从 `http://127.0.0.1:9090/ui` 打开的本地面板不受影响。页面本身就在本机，访问的也是本机，不算“从公网进本地网络”。路由器上自己托管的面板同理。

Firefox 和 Safari 的规则和 Chrome 不一样，各版本的表现也可能不同。连不上时，直接换本地托管的面板最省事。

### 跨域

在线版和 API 不同源，浏览器还要看 API 返回的跨域头。mihomo 用 `external-controller-cors` 控制它，内核默认 `allow-origins` 是 `*`、`allow-private-network` 是 true，任何网页都能发起请求（设了 secret 的话，不知道 secret 的网页照样会被 401 挡住）。

如果你按 [mihomo 配置文件逐段详解](/posts/mihomo-config-anatomy/) 的建议收紧了来源，就要把实际用的在线版一个个列进去：

```yaml
external-controller-cors:
  allow-origins:
    - "https://d.metacubex.one"
    - "https://metacubex.github.io"
  allow-private-network: true
```

来源只写协议加域名，不带路径，所以 GitHub Pages 那个写 `https://metacubex.github.io` 即可。

另外，在线版的网页代码每次都从别人的服务器加载，你的 secret 也是交给这段代码在用，这一点要心里有数。

## Clash Verge Rev 打开外部面板

Clash Verge Rev 默认没开 HTTP 外部控制器（它的界面和内核之间走的是命名管道或 Unix socket），所以要先打开。

这里我们进“设置 > Clash 设置 > 外部控制”，打开“启用外部控制器”。

“外部控制器监听地址”保持默认的 `127.0.0.1:9097` 即可。

“API 访问密钥”改成自己的随机字符串（不能留空，默认的 `set-your-secret` 是公开的占位值），然后保存。

然后点同一页的“网页界面”。里面默认有三条：metacubexd 的 GitHub Pages、`yacd.metacubex.one`，以及 zashboard 的在线版。

点某一条的打开按钮，Clash Verge Rev 会把链接里的 `%host`、`%port`、`%secret` 换成 `127.0.0.1`、外部控制器的端口和密钥，再用系统浏览器打开。

用 Chrome 打开时会弹本地网络访问的权限窗口，点允许即可（点错了的改法见前面 Chrome 的本地网络权限一节）。

我们也可以自己加一条，用这三个占位符拼出地址即可。

Clash Verge Rev 默认的跨域来源，除了它自己界面用的那几个，只放行了这三个在线版的域名。zashboard 那条现在已经打不开了，可以删掉。

想加别的地址，比如 `https://d.metacubex.one`，除了在“网页界面”里加一条，还要点“外部控制”旁边的齿轮图标，在“外部控制跨域设置”的“允许的来源”里把它加上，不然会被跨域挡住。

注意，这样打开的网址里带着明文 secret，会留在浏览器的历史记录里。Yacd 那条把 secret 放在 `?` 后面的查询参数里，还会随请求发给 yacd.metacubex.one 的服务器。用完不需要了，回去把外部控制器关掉即可。

想用命令行调这个接口的话，例子见 [延迟测试数字的含义](/posts/latency-test-explained/)。

## 面板的几个页面

页面名称按 metacubexd 的叫法，zashboard 和 Yacd-meta 大同小异。

### 概览

概览页显示实时的上传、下载速度和累计流量，还有当前连接数和内核的内存占用。速度每秒刷新一次。

这里的累计流量是内核这次启动以来所有连接的流量，直连的也算在里面，和服务商后台的用量对不上很正常。想查流量都花在哪了，见 [流量用得快怎么查](/posts/traffic-usage/)。

### 代理

代理页列出所有策略组。select 类型的组，直接点节点就能切换。

点策略组上的测速按钮，会对组里所有节点测一次延迟。测速地址可以用每个策略组自己配置的 `url`，也可以在面板设置里统一指定一个（metacubexd 里叫“测速链接来源”）。延迟数字怎么看，之前写过，见 [延迟测试数字的含义](/posts/latency-test-explained/)。

url-test、fallback 这类自动组，在面板里手动点一个节点，它就会被“固定”住，不再自动切换。想恢复自动选择，对这个组测一次延迟即可（组测速会清除自动策略组的固定选择）。metacubexd 和 Yacd-meta 也能直接取消固定。

切换节点以后，已经建立的连接还挂在原来的节点上，要等它们自己断开，才会走新节点。

metacubexd 的“自动断开连接”默认是开的，切换时会顺手关掉经过这个策略组的连接，让新选择马上生效（代价是正在下载的东西会断一下）。

代理提供者对应配置里的 `proxy-providers`，也在这一页，可以手动更新、触发健康检查。

### 连接

连接页是排障最常用的一页。每条连接都能看到目标主机、命中的规则、走的链路，从策略组一直到最终的节点，以及上传下载的速度和总量。

内核开了 `find-process-mode`、能查到进程的话，这里还会显示是哪个程序发起的。在路由器上看源地址，就知道是局域网里哪台设备。

想知道某个网站到底走没走代理，打开它，在连接页搜一下域名，看“规则”和“链路”两列即可。命中的规则不对，就回去调规则顺序，写法见 [如何自定义规则](/posts/custom-rules/)。

单条连接可以手动关闭，也能一键全部关闭。改完规则或者切完节点，关一下旧连接，刷新网页就按新的走了。

注意，连接页能看到你访问的每一个网站。截图发出去求助之前，先把敏感的打个码吧。

### 规则与日志

规则页按配置里的顺序列出所有规则，可以搜索。规则集 `rule-providers` 也在这里，可以手动更新。

日志页实时显示内核日志。页面上选的日志等级，只决定面板向内核要哪些日志，不用改配置文件里的 `log-level`。

排障时可以临时切到 debug，看 DNS 和规则匹配的细节，看完切回 info 即可（debug 的日志量很大）。

### 配置

配置页能切换运行模式，规则、全局、直连三选一，也能改端口、局域网连接、TUN 这些开关。

注意，这些改动只改运行中的内核，不会写回 config.yaml。内核重启或者重载配置，就会变回配置文件里的值，想长期生效还是要改配置文件。

在面板里选的节点倒是能记住。`profile.store-selected` 默认开启，选择会存进内核的缓存文件，重启后还在。

页面上还有一排按钮：重载配置、重启核心、清空 Fake-IP、清空 DNS 缓存、更新 GEO 数据库。页面上也显示着面板和内核的版本号，检测到新版时点一下，就是更新控制面板、更新核心。

GEO 数据库是什么，见 [GeoIP / GeoSite 数据库](/posts/geoip-geosite/)。Fake-IP 相关的问题，见 [Fake-IP 模式下的 DNS 问题排查](/posts/fake-ip-dns-issues/)。

更新核心会下载新版内核，替换正在运行的程序再重启，所有连接都会断。

用 Docker、OpenWrt 插件或者系统包管理器装的内核，建议按原来的渠道升级，别在面板里点（不然包管理器记录的版本就对不上了，Docker 重建容器后也会变回镜像里的版本）。zashboard 可以在网址参数里加 `disableUpgradeCore=1`，把这个按钮藏起来。

## 安全

监听地址和 secret 的道理之前写过，这里不再重复，见 [mihomo 配置文件逐段详解](/posts/mihomo-config-anatomy/) 和 [代理客户端安全自查](/posts/client-safety-check/)。

**secret 一定要设，`external-controller` 不要监听 `0.0.0.0`，更不要直接暴露到公网。**

`/ui` 下的面板页面本身不校验 secret，谁能连上这个端口，谁就能打开面板页面。真正挡人的是 API 的 secret，没有它，页面打开了也调不动接口。

远程服务器上跑的内核，建议 external-controller 保持 `127.0.0.1:9090`，用 SSH 端口转发访问：

```bash
# 在自己电脑上执行，把服务器的 127.0.0.1:9090 转到本机的 9090
ssh -N -L 9090:127.0.0.1:9090 用户名@服务器IP
```

然后在本机浏览器打开 `http://127.0.0.1:9090/ui` 即可。流量走 SSH 加密，服务器的 9090 也不用对外开放（本机 9090 被占了的话，左边那个端口随意换一个）。

路由器这类要给局域网用的，可以把监听地址写成路由器自己的局域网 IP，比如 `192.168.1.1:9090`，别写 `0.0.0.0`（它会监听所有网卡，包括 WAN 口，能不能挡住全看防火墙）。OpenClash 有“仅允许内网”的选项，默认是开的，别关。

用 HTTP 访问时，secret 是明文传的：普通请求放在请求头里，实时数据走的 WebSocket 还会把它放在网址参数里。家里的局域网一般问题不大；要经过公网或不可信的网络访问，就用 SSH 转发，或者配 `external-controller-tls` 开 HTTPS 接口（要在配置的 `tls` 部分填好证书和私钥）。

给手机、电视共享代理端口，开的是 `allow-lan`，和面板的监听地址分开设置，见 [局域网共享代理](/posts/lan-proxy-sharing/)。

## 排障

### 打不开 /ui

浏览器提示连接被拒绝，说明这个端口上没有服务。看看配置里有没有写 `external-controller`，端口是不是 9090（Clash Verge Rev 打开外部控制后默认是 9097），内核是不是真的在跑。

能连上但返回 404，多半是面板文件没就位。检查有没有写 `external-ui`，目录里有没有文件，日志里有没有 `Error downloading UI`。写了 `external-ui-name` 的，地址要带上子目录，比如 `/ui/zashboard/`。

内核起不来，报 `path is not subpath of home directory or SAFE_PATHS`，是 `external-ui` 指到了工作目录外面，按前面说的改路径或者设 `SAFE_PATHS` 即可。

### 实时数据不刷新

页面能打开，节点也能切，但速度、连接、日志一直不动，一般是 WebSocket 没通（这几个实时接口都走 WebSocket）。

用 Nginx 之类反向代理面板和 API 的，要记得放行 WebSocket 的 `Upgrade` 和 `Connection` 头。直接访问内核端口，一般不会遇到这个问题。

### 页面开了，连不上后端

先看后端地址填对没有。metacubexd 默认去连 `http://127.0.0.1:9090`，从别的设备访问路由器上的面板时，要改成路由器的地址，比如 `http://192.168.1.1:9090`。端口要和 `external-controller` 一致。

metacubexd 会把原因写在状态里。“secret 被拒绝”就是密钥不对（接口返回 401），注意别多复制了空格。

“连接被阻止”只出现在 https 页面连 http 后端的时候。这种情况下不管因为什么连不上，metacubexd 都归到这一项：可能是混合内容，也可能是本地网络权限被拒、跨域被挡、端口不对或者内核没开。

从 http 页面打开时（比如本地的 `/ui`、Docker 跑的面板），显示的是“后端无法连接”，可能是地址、端口不对，也可能是跨域被挡。

跨域被挡时，按 F12 打开开发者工具，控制台里会有 CORS 相关的报错。把面板的来源加进 `allow-origins` 即可。

用 Chrome 打开在线版，之前在本地网络权限的弹窗里点了拒绝，也会一直连不上，去网站设置里改回允许。

在线版怎么都连不上时，先换成本地托管的 `http://127.0.0.1:9090/ui` 试一下。能连上就说明问题出在在线版和浏览器之间，内核这边没事。

本地面板也不行的话，绕开面板，用 curl 直接请求 API 看返回码，命令见 [mihomo 配置文件逐段详解](/posts/mihomo-config-anatomy/)。返回 401 是密钥的问题，连不上是监听地址的问题，都正常就说明问题在浏览器这一侧。

> 参考自：[mihomo 文档：通用配置](https://wiki.metacubex.one/config/general/)、[mihomo 文档：API](https://wiki.metacubex.one/api/)、[mihomo 源码：面板下载 update_ui.go](https://github.com/MetaCubeX/mihomo/blob/Meta/component/updater/update_ui.go)、[mihomo Releases](https://github.com/MetaCubeX/mihomo/releases)、[metacubexd](https://github.com/MetaCubeX/metacubexd)、[zashboard](https://github.com/Zephyruso/zashboard)、[zashboard v3.30.0](https://github.com/Zephyruso/zashboard/releases/tag/v3.30.0)、[zashboard：结束对 sing-box 的支持](https://github.com/Zephyruso/zashboard/blob/main/docs/sing-box-deprecation.md)、[Yacd-meta](https://github.com/MetaCubeX/Yacd-meta)、[Yacd](https://github.com/haishanh/yacd)、[sing-box 文档：Clash API](https://sing-box.sagernet.org/zh/configuration/experimental/clash-api/)、[Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev)、[Clash Verge Rev v2.5.10](https://github.com/clash-verge-rev/clash-verge-rev/releases/tag/v2.5.10)、[OpenClash](https://github.com/vernesong/OpenClash)、[Chrome：Local Network Access](https://developer.chrome.com/blog/local-network-access)、[Chrome：Local Network Access 开发指南](https://developer.chrome.com/docs/modern-web-guidance/guides/security/local-network-access)、[Intent to Ship: Local Network Access split permissions](https://groups.google.com/a/chromium.org/g/blink-dev/c/Zl3P6NHhMBw)、[MDN：混合内容](https://developer.mozilla.org/en-US/docs/Web/Security/Mixed_content)、[OpenSSH ssh(1)](https://man.openbsd.org/ssh)
