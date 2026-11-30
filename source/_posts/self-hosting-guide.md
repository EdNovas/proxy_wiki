---
title: 自建代理完整指南：从购买 VPS 到配置 VLESS+Reality
date: 2026-05-10
updated: 2026-11-29
categories:
  - 入门指南
tags:
  - 自建
  - VPS
  - VLESS
  - Reality
  - Xray
  - 教程
index_img: /images/posts/self-hosting-guide.png
excerpt: "一台日本 VPS 装上 Xray、配好 VLESS+Reality，就有了只给自己用的节点。新版 Xray 会警告 apple、microsoft 这类目标站容易招来封锁，最好换掉；mihomo 不再兼容 Xray v26.7.11 起的 Reality，Clash Verge Rev 连不上就换 v2rayN。"
---

## 前言

这篇从买 VPS 开始，一直讲到客户端连上自己搭的 VLESS+Reality 节点。

适合有一点 Linux 基础、不想再依赖机场、想把代理完全握在自己手里的人。

## 自建 vs 机场

动手之前，先确认自建真的适合你。

自建最大的好处是完全自己控制，隐私也最好：服务器只有你一个人用，没有任何第三方能看到你的流量元数据。

代价也很明确。只有一台机器，挂了就全挂（单点故障）；IP 被封了得自己处理；没有多地区覆盖；平时的运维也要花不少时间和精力。

拿不准的话，可以先看看[月付 vs 年付、自建 vs 机场：决策框架](/posts/decision-framework/)，那篇有一套比较系统的评估方法。

如果你会基本的 Linux 操作、只需要一个地区的节点、对隐私要求比较高，也愿意花时间维护，那自建值得一试。反过来，机场可能更适合你。

这里默认你已经决定自建了，那就直接开始吧。

## 选购 VPS

VPS（Virtual Private Server，虚拟专用服务器）就是用来跑代理的那台服务器。

### 地理位置

VPS 放在哪，直接影响延迟和使用体验。常见的几个地区：

| 地区 | 典型延迟（大陆直连） | 适合场景 | 备注 |
|------|----------------------|----------|------|
| 香港（HK） | 30-60ms | 低延迟需求、游戏 | 价格较贵，带宽常受限 |
| 日本（JP） | 50-80ms | 日常使用、流媒体 | 线路成熟，选择多 |
| 新加坡（SG） | 60-100ms | 东南亚服务、通用 | 部分线路绕美国 |
| 美国（US） | 150-200ms | 大带宽需求、低价 | 延迟高但带宽便宜 |

如果只买一台，建议选日本，综合性价比最高：延迟能接受，线路稳定，价格也不算太贵。

### VPS 提供商

适合自建代理的提供商不少，各有侧重。

搬瓦工（BandwagonHost）是老牌商家，中国用户最多。CN2 GIA 线路质量优秀，但价格相对较高（年付 $49.99 起）。官网有中文界面，支持支付宝，适合对线路质量有要求的人。

RackNerd 以便宜出名，美国节点年付低至 $10 左右，促销的时候经常有超低价套餐。缺点是线路质量一般，走的是普通线路。预算有限、对延迟要求不高的话可以选它。

DMIT 主打优质的香港和日本 CN2 GIA 线路，价格比搬瓦工略低。Premium 线路质量非常好，但基础套餐的带宽比较小，适合追求线路质量、预算也充足的人。

AWS Lightsail 是亚马逊云的轻量 VPS，$3.5/月起（注意这个价是纯 IPv6 的套餐，带公网 IPv4 的最低是 $5/月）。好处是 IP 被封了可以免费换（释放旧 IP、绑定新 IP），缺点是到大陆的线路质量一般。怕折腾 IP 问题的可以选它。

DigitalOcean 界面简洁，操作友好，$4/月起。新加坡和旧金山节点到大陆的线路还行。IP 被封了也可以销毁重建 Droplet 来换 IP，适合有一定英文基础的人。

### 硬件规格

跑 Xray 代理不需要多好的配置。CPU 1 核即可；内存 512MB 够用，1GB 更稳；硬盘 10GB SSD；带宽每月 500GB 以上（日常使用足够）。

系统选 Debian 12 或 Ubuntu 22.04 LTS，推荐 Debian（更轻量）。

### 注意事项

别买严重超售的。一台 VPS 如果便宜得不合理（比如 1GB 内存年付 $5），大概率是严重超售。一大堆用户挤在同一台物理服务器上，高峰期 CPU 和网络都要抢，代理体验会很差。

买之前先测 IP 能不能用。很多提供商的 IP 段已经被 GFW 封过，买完才发现 IP 不通会非常麻烦。部分提供商支持购买前测试 IP，或者提供 IP 更换服务，优先选这类。

测 IP 有没有被封，可以在大陆环境下用浏览器打开 `https://ping.pe/<你的IP>`，看各地区的连通性。

## 服务器基础配置

拿到 VPS 以后，先做一些基础配置，保障安全和性能。

### 连接服务器

提供商会给你一个 IP 地址和 root 密码（或者 SSH 密钥），用 SSH 连上去：

```bash
ssh root@你的服务器IP
```

Windows 用户可以用 PowerShell 自带的 SSH，或者 PuTTY、FinalShell 这些工具。

### 更新系统

连上服务器后，第一件事是更新系统包：

```bash
apt update && apt upgrade -y
```

### 安装常用工具

再装几个后面会用到的常用工具：

```bash
apt install -y curl wget vim unzip
```

### 开启 BBR

BBR（Bottleneck Bandwidth and Round-trip propagation time）是 Google 开发的 TCP 拥塞控制算法，能明显提升代理连接的速度和稳定性。

Debian 12 和 Ubuntu 22.04 的内核已经自带 BBR，只需要启用即可：

```bash
# 写入配置
echo "net.core.default_qdisc=fq" >> /etc/sysctl.conf
echo "net.ipv4.tcp_congestion_control=bbr" >> /etc/sysctl.conf

# 使配置生效
sysctl -p

# 验证 BBR 是否启用
sysctl net.ipv4.tcp_congestion_control
# 输出应为：net.ipv4.tcp_congestion_control = bbr

lsmod | grep bbr
# 输出应包含 tcp_bbr
```

### 配置防火墙

这里我们用 `ufw`（Uncomplicated Firewall）配基础的防火墙规则，只放行必要的端口：

```bash
# 安装 ufw
apt install -y ufw

# 默认策略：拒绝所有入站，允许所有出站
ufw default deny incoming
ufw default allow outgoing

# 放行 SSH（重要！先放行再启用，否则会把自己锁在外面）
ufw allow 22/tcp

# 放行你打算给 Xray 使用的端口（这里以 443 为例）
ufw allow 443/tcp

# 启用防火墙
ufw enable

# 查看规则
ufw status verbose
```

**务必先放行 SSH 端口，再启用 ufw。**

不然你会被锁在服务器外面，只能通过 VPS 提供商控制台的 VNC 才能重新登录。

### （可选）创建普通用户

出于安全考虑，不建议一直用 root 账户。可以建一个普通用户，给它 sudo 权限：

```bash
adduser proxyuser
usermod -aG sudo proxyuser
```

之后用 `proxyuser` 登录，需要管理员权限时在命令前面加 `sudo`。为了演示方便，后面的步骤还是用 root 执行。

## 安装 Xray

[Xray-core](https://github.com/XTLS/Xray-core) 是实现 VLESS+Reality 协议的核心，直接用官方的一键安装脚本：

```bash
bash -c "$(curl -L https://github.com/XTLS/Xray-install/raw/main/install-release.sh)" @ install
```

装好以后看一下版本：

```bash
xray version
```

能输出当前安装的 Xray 版本号就行，类似 `Xray 24.12.31 (Xray, Pair of Conditions) ...`（版本号以你实际装到的为准）。

然后我们生成配置要用的 UUID 和密钥：

```bash
# 生成 UUID（用于客户端认证）
xray uuid
# 输出示例：a1b2c3d4-e5f6-7890-abcd-ef1234567890

# 生成 x25519 密钥对（用于 Reality）
xray x25519
# 输出示例：
# Private key: AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=
# Public key:  BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB=
```

把这三个值记下来：UUID、Private key（私钥）、Public key（公钥）。私钥填在服务端，公钥填在客户端（名字虽然叫公钥，它在 Reality 里是客户端持有的，也别随便公开）。

注意新版 Xray 的 `xray x25519` 输出格式变了，现在打印的是 `PrivateKey`、`Password (PublicKey)`、`Hash32` 三行（v26.3.27 之前有一段时间只写 `Password`）。`PrivateKey` 就是私钥，`Password (PublicKey)` 就是公钥，Reality 用不到 `Hash32`。

后面配置文件注释里写的“第三步生成的”，指的就是这里生成的值。

## 配置 VLESS+Reality

编辑 Xray 的主配置文件：

```bash
vim /usr/local/etc/xray/config.json
```

写入下面的内容，注释标出来的地方换成你自己生成的值：

```json
{
    // 日志设置
    "log": {
        "loglevel": "warning"  // 日志级别：debug/info/warning/error/none
    },

    // 入站配置（监听来自客户端的连接）
    "inbounds": [
        {
            "listen": "0.0.0.0",           // 监听所有网卡
            "port": 443,                    // 监听端口，建议 443
            "protocol": "vless",            // 协议：VLESS
            "settings": {
                "clients": [
                    {
                        "id": "你生成的UUID",           // 第三步生成的 UUID
                        "flow": "xtls-rprx-vision"      // 流控模式，必须为 vision
                    }
                ],
                "decryption": "none"        // VLESS 不需要额外加密
            },
            "streamSettings": {
                "network": "tcp",           // 传输层：TCP
                "security": "reality",      // 安全层：Reality
                "realitySettings": {
                    "dest": "www.apple.com:443",     // 伪装目标网站（见下方说明）
                    "serverNames": [                  // 允许的 SNI 列表
                        "www.apple.com",
                        "apple.com"
                    ],
                    "privateKey": "你生成的私钥",       // 第三步生成的 Private key
                    "shortIds": [                      // 短 ID，可自定义（0-16位十六进制）
                        "",
                        "abcd1234"
                    ]
                }
            }
        }
    ],

    // 出站配置（代理服务器如何访问目标网站）
    "outbounds": [
        {
            "protocol": "freedom",          // 直连出站：直接访问目标
            "tag": "direct"
        },
        {
            "protocol": "blackhole",        // 黑洞出站：丢弃流量
            "tag": "block"
        }
    ]
}
```

Xray 的 JSON 配置支持 `//` 注释。JSON 标准本身没有注释，这是 Xray 自己的特性，所以拿别的工具解析这个文件可能会报错。

### 几个关键参数

`dest` 是 Reality 的核心参数之一，指定客户端伪装访问的目标网站。GFW 或者任何第三方来探测你的服务器时，服务器会把请求转发给这个真实网站，并返回它真实的 TLS 证书。在探测者看来，你的服务器就只是一个普通的反向代理。

目标网站必须是境外网站（不在 GFW 的封锁名单上），还必须支持 TLS 1.3 和 HTTP/2。域名不能有重定向（访问时不能自动跳到别的域名）。目标站的 IP 和你的 VPS IP 也不能相差太远，最好在同一地区。

常用的 `dest` 目标有 `www.apple.com:443`、`www.microsoft.com:443`、`www.samsung.com:443`、`www.lovelive-anime.jp:443`。也可以自己找，用浏览器的开发者工具看看目标站支不支持 TLS 1.3 和 HTTP/2 即可。

注意，从 v26.3.27 开始，Xray 启动时如果发现 `serverNames` 里有 apple、icloud 这类域名，会打印一条警告，说选它们当目标可能让 IP 被 GFW 封锁。后来的版本又把 microsoft，以及 .cn、.ru、.ir 结尾的域名也加了进去。配置示例里的 `www.apple.com`、上面列的 `www.microsoft.com` 都在其中。示例照旧保留，实际部署时建议换一个别的目标站，`serverNames` 和客户端的 SNI 也要跟着改。

`serverNames` 是允许客户端使用的 SNI（Server Name Indication）列表，必须和 `dest` 目标的域名一致。一般填 `dest` 里的域名和它的主域名即可。

`privateKey` 是服务端用的 x25519 私钥，用来和客户端完成 Reality 的密钥协商。这个值必须保密，只放在服务端配置里，对应的公钥填到客户端。

`shortIds` 是额外的认证字段，可以当成一个简单的密码。空字符串 `""` 表示允许不带 shortId 的连接。你也可以生成随机的十六进制字符串当 shortId（最长 16 位，而且位数必须是偶数），客户端连接时必须带上匹配的那个。

`flow` 设置为 `xtls-rprx-vision`。Vision 模式会给内层的 TLS 握手包做填充，抹掉 TLS-in-TLS 的流量特征，隐蔽性更好。这套 TCP + Reality 的配置里 flow 就填它，客户端也要填同样的值。服务端这里设了 vision 以后，客户端不填 flow 的 TCP 连接会被服务端直接拒绝。Reality 也可以不配 Vision，搭配别的传输方式用，那是另一套配置，这里不展开。

另外，新版 Xray 文档里有几个字段改了名：`dest` 改叫 `target`，`network` 改叫 `method`，传输方式 `tcp` 改叫 `raw`，客户端那边的 `publicKey` 改叫 `password`。旧名字现在都还认，上面的配置不用跟着改（对照官方文档的时候别被绕晕了）。

Reality 的原理之前写过，这里不再重复，见 [VLESS+Reality 深度解析](/posts/vless-reality-deep-dive/)。各协议的横向对比可以看 [主流代理协议横向对比](/posts/protocol-comparison/)。

## 启动与验证

配置写完，启动 Xray，顺便设成开机自启：

```bash
# 启用开机自启
systemctl enable xray

# 启动 Xray
systemctl start xray

# 查看运行状态
systemctl status xray
```

状态显示 `active (running)` 就是启动成功了。如果显示 `failed`，需要看日志排查：

```bash
# 查看 Xray 日志（实时跟踪）
journalctl -u xray -f

# 查看最近 50 行日志
journalctl -u xray -n 50
```

常见的启动失败原因有这么几种。

JSON 格式错误，比如多了或少了逗号、引号没配对。可以先用 `xray run -test -c /usr/local/etc/xray/config.json` 测一下配置文件的语法。

端口被占用。443 端口可能已经被 Nginx 或者别的服务占了，用 `ss -tlnp | grep 443` 查一下。

密钥格式错误。确认 UUID 和 x25519 密钥是完整复制过来的，没有多余的空格或换行。

## 客户端配置

服务端跑起来以后，在本地设备上配好客户端连上去。

### Clash Verge Rev（推荐）

[Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev) 支持 VLESS+Reality，这里需要自己建一个本地配置文件。

在 Clash Verge 的“订阅”（Profiles）页面点“新建”，类型选“Local”，建一个 YAML 配置文件，填入下面的内容：

```yaml
proxies:
  - name: "我的VPS"
    type: vless
    server: 你的服务器IP           # VPS 的 IP 地址
    port: 443                       # 与服务端配置一致
    uuid: 你生成的UUID              # 与服务端配置一致
    network: tcp
    udp: true
    tls: true
    flow: xtls-rprx-vision          # 与服务端配置一致
    servername: www.apple.com       # 与服务端 serverNames 一致
    reality-opts:
      public-key: 你生成的公钥      # 第三步生成的 Public key（不是私钥！）
      short-id: "abcd1234"          # 与服务端 shortIds 中的某一个一致

proxy-groups:
  - name: "Proxy"
    type: select
    proxies:
      - "我的VPS"

rules:
  - GEOIP,CN,DIRECT
  - MATCH,Proxy
```

保存后在 Clash Verge 里选中这个配置，代理模式切到“规则”（Rule），然后打开系统代理或者 TUN 模式。浏览器访问 `https://www.google.com`，能正常加载就说明一切配置正确。

上面的 rules 只是最简化的示例：大陆 IP 直连，其余走代理。需要更精细的分流规则，可以看[规则入门](/posts/what-are-rules/)和[自定义规则](/posts/custom-rules/)。

还有一点要留意。Clash Verge Rev 用的是 mihomo 内核，mihomo 官方文档里写明：因为 Xray 刻意做了不兼容的改动，mihomo 不再考虑 Xray v26.7.11 及以后版本的 Reality 兼容性。安装脚本默认装的是最新的正式版 Xray，所以如果参数都核对过了还是连不上，可以先换用 Xray 内核的客户端（比如下面的 v2rayN）试试。mihomo 给的办法是把服务端换成 mihomo 原生 listener、sing-box 或者旧版 Xray，或者干脆换别的协议。

### v2rayN

v2rayN 同样支持 VLESS+Reality（现在 Windows、Linux、macOS 都有）。添加服务器时选 VLESS 协议，然后填对应的参数。

地址填你的服务器 IP，端口 443，UUID 和服务端一致。流控（Flow）选 xtls-rprx-vision，传输方式选 tcp，TLS 选 reality，SNI 填 www.apple.com。

公钥（Public Key）填前面生成的公钥，短 ID（Short Id）和服务端一致。

v2rayN 的界面会一项一项引导你填，照着服务端配置对应填进去即可。

## 进阶优化

### 确认 BBR 生效

前面服务器基础配置里我们已经开过 BBR 了。如果你跳过了那一步，或者想确认它是不是真的生效了，跑一下：

```bash
sysctl net.ipv4.tcp_congestion_control
```

输出是 `bbr` 就对了。如果显示 `cubic` 或者别的值，回到前面开启 BBR 那一步重新配置。BBR 对代理速度的提升非常明显，尤其是在丢包率比较高的国际线路上。

### 用 warp-cli 获取 IPv6 和解锁能力

很多 VPS 默认只有 IPv4，而部分流媒体服务（比如 Netflix）和 AI 服务可能需要特定地区的 IP 才能解锁。Cloudflare WARP 可以给你的 VPS 提供一个 Cloudflare 的出口 IP，有时能绕过一些 IP 限制。

安装 WARP CLI：

```bash
# 添加 Cloudflare 的 APT 仓库（以 Debian 为例）
curl -fsSL https://pkg.cloudflareclient.com/pubkey.gpg \
  | gpg --dearmor -o /usr/share/keyrings/cloudflare-warp-archive-keyring.gpg
echo "deb [signed-by=/usr/share/keyrings/cloudflare-warp-archive-keyring.gpg] https://pkg.cloudflareclient.com/ $(lsb_release -cs) main" \
  | tee /etc/apt/sources.list.d/cloudflare-client.list

apt update && apt install -y cloudflare-warp

# 注册并启用代理模式
warp-cli registration new
warp-cli mode proxy
warp-cli connect

# 验证（通过 WARP 的 socks5 代理访问）
curl --proxy socks5://127.0.0.1:40000 https://cloudflare.com/cdn-cgi/trace
```

然后在 Xray 的出站配置里加一条走 WARP 的出站，再配合路由，把特定流量转给 WARP。这属于更进阶的配置，有具体的解锁需求再折腾吧。

### IP 监控与告警

自建节点最怕 IP 被封。可以写个简单的定时脚本，监控 VPS 还能不能连上。在大陆的一台设备上（或者用国内的云函数服务）设一个 cron 任务：

```bash
# 每 30 分钟检测一次 VPS 端口是否可达
*/30 * * * * nc -z -w5 你的服务器IP 443 || curl -s "你的告警Webhook"
```

端口不通的时候，通过 Webhook 发通知到 Telegram 或者微信。这样 IP 一被封你就能第一时间知道，赶紧着手换 IP。

## 常见问题

配置完了客户端连不上怎么办？按这个顺序排查。

先确认服务端运行正常，`systemctl status xray` 应该显示 `active (running)`。

然后确认端口放行了。`ufw status` 里要有你配置的端口（比如 443）的 ALLOW 规则。VPS 控制面板里如果还有安全组或防火墙，也得放行对应端口。

再确认 IP 没被封。在大陆网络下打开 `https://ping.pe/你的IP`，看是不是全国范围都不通。如果大陆全部 timeout 而海外正常，说明 IP 已经被 GFW 封了，需要换 IP。

最后核对客户端参数：UUID、公钥（注意填公钥，别填成私钥）、shortId、SNI、服务器 IP 和端口，都要和服务端配置完全一致。用的是 Clash Verge Rev 的话，再看一眼前面说的 mihomo 兼容问题。

IP 被封了怎么办？看你的 VPS 是哪家的。AWS Lightsail 和 DigitalOcean 可以释放当前 IP，重新分配一个弹性 IP（或者销毁重建实例），不需要额外付费。搬瓦工部分套餐支持在控制面板里免费换 IP（每 10 周一次），也可以付费更换。其他提供商就提工单问问支不支持换 IP，不支持的话，可能只能新买一台了。

换完 IP 只需要改客户端配置里的服务器地址，服务端配置不用动。

Reality 的 dest 目标站怎么选？好的 `dest` 目标要支持 TLS 1.3，不做 301/302 重定向，在你 VPS 所在的地区有 CDN 节点（这样 IP 的地理位置看起来合理）。常用的有 `www.apple.com`、`www.microsoft.com`、`www.samsung.com`、`www.lovelive-anime.jp`、`www.swift.org`，其中前两个新版 Xray 启动时会报警告，见前面的说明。冷门小站别用（可能宕机），已经被大量自建用户用到被标记的目标也别用，国内的网站同样不行（目标站得是国外网站）。

Xray 需要手动更新吗？需要。Xray 不会自动更新，你得定期手动升级，才能拿到安全补丁和性能优化。更新方法很简单，重新跑一遍安装脚本即可：

```bash
bash -c "$(curl -L https://github.com/XTLS/Xray-install/raw/main/install-release.sh)" @ install
systemctl restart xray
```

建议每 1-2 个月去 [Xray-core Releases](https://github.com/XTLS/Xray-core/releases) 页面看一眼，有没有重要更新（客户端用的是 Clash Verge Rev 的话，升级前留意一下上面说的兼容问题）。

## 相关资源

- [Xray-core](https://github.com/XTLS/Xray-core)：VLESS/Reality 协议的核心实现
- [Xray-install](https://github.com/XTLS/Xray-install)：官方安装脚本
- [REALITY](https://github.com/XTLS/REALITY)：Reality 协议的设计文档
- [Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev)：跨平台代理客户端

站内相关文章：
- [VLESS+Reality 深度解析](/posts/vless-reality-deep-dive/)：理解 Reality 的工作原理
- [月付 vs 年付、自建 vs 机场：决策框架](/posts/decision-framework/)：判断自建是否适合你
- [第一次使用代理：从零开始的配置指南](/posts/first-time-setup/)：如果你最终选择了机场方案
- [速度优化指南](/posts/speed-optimization/)：进一步提升代理性能
