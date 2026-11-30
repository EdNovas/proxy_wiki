---
title: 节点部署自动化：从手动到批量管理
date: 2026-05-10
updated: 2026-11-29
categories:
  - 运营与架构
tags:
  - 部署
  - 自动化
  - Ansible
  - Docker
  - 运维
index_img: /images/posts/node-deployment-automation.png
excerpt: "换 IP 后手动 SSH 重装一台节点要 30 分钟到一个小时，几十台根本忙不过来。1-5 台用 Shell 脚本，5-20 台加 Docker，20 台以上上 Ansible，云厂商的 User-Data 还能让 VPS 一开机就跑起后端（示例里的 XrayR 已废弃）。"
---

## 前言

这篇写给自己管节点的运营者。

节点从 3 台涨到 30 台以后，再一台台 SSH 上去装后端、改配置，就行不通了。这时候需要换成脚本或工具来批量部署，省时间，也能保证每台机器的配置一样，节点被封了还能很快重新拉起来。

## 手动部署的问题

只有两三个节点的时候，手动部署还说得过去：SSH 登录服务器，敲一串命令装后端，改配置文件，然后启动服务。节点一多，问题就一个个冒出来了。

一致性没法保证。手动弄 20 台服务器，几乎不可能让每一台的配置完全相同。漏掉一个参数，或者版本不一样，都可能让某个节点行为异常。更麻烦的是，这种细小差异往往出了问题才被发现，排查起来很费时间。

恢复速度慢。节点被封是常态，IP 被 GFW 封了以后，需要换 IP 再重新部署服务。如果每次恢复都要手动弄 30 分钟到一个小时，碰上大规模封锁，服务恢复的速度就会严重跟不上。

容易出人为错误。重复操作很容易出错，深夜维护的时候打错一个配置参数，可能整批节点都用不了，甚至留下安全隐患。

扩容困难。手动部署每多一台节点，就要多花同样的时间，想快速扩容就不现实了。比如特殊时期要临时加 50 个节点来分散风险，手动一台台弄就很难做到。特殊时期的规律之前写过，见[敏感时期封锁加强的规律与应对](/posts/sensitive-periods/)。

换成自动化以后，同一套脚本或配置不管执行多少次、在多少台机器上执行，结果都完全一样。批量部署 50 台节点，可以从一整天缩短到几分钟。所有配置变更都有记录，出了问题能很快定位原因。节点被封了，换个 IP 再跑一遍部署脚本即可，恢复时间从小时级降到分钟级。

## Shell 脚本：最简单的起步

Shell 脚本是门槛最低的方案。不用额外学任何工具，把平时手动敲的命令串成一个脚本就行。

思路是把部署步骤写成一个 Bash 脚本，再通过 SSH 放到远程服务器上执行。这里我们准备一个服务器 IP 列表，用循环一台台连上去跑脚本即可。

### 示例：一键部署 Xray + XrayR

下面是一个在全新 Debian/Ubuntu 服务器上部署 Xray 和 [XrayR](https://github.com/XrayR-project/XrayR) 后端的脚本框架，面板地址、密钥和节点 ID 从环境变量里读：

```bash
#!/bin/bash
# deploy.sh - 单台服务器部署脚本

set -e

# 基础环境
apt update && apt install -y curl wget unzip socat

# 安装 Xray-core
bash -c "$(curl -L https://github.com/XTLS/Xray-install/raw/main/install-release.sh)" @ install

# 安装 XrayR
wget -N https://github.com/XrayR-project/XrayR/releases/latest/download/XrayR-linux-64.zip
unzip -o XrayR-linux-64.zip -d /usr/local/XrayR
chmod +x /usr/local/XrayR/XrayR

# 写入配置文件（从环境变量或参数获取面板地址和密钥）
cat > /usr/local/XrayR/config.yml <<EOF
Log:
  Level: warning
Nodes:
  - PanelType: "V2board"
    ApiHost: "${PANEL_URL}"
    ApiKey: "${API_KEY}"
    NodeID: ${NODE_ID}
    NodeType: V2ray
EOF

# 创建 systemd 服务
cat > /etc/systemd/system/xrayr.service <<EOF
[Unit]
Description=XrayR Service
After=network.target

[Service]
Type=simple
ExecStart=/usr/local/XrayR/XrayR -config /usr/local/XrayR/config.yml
Restart=on-failure
RestartSec=5s

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable xrayr
systemctl start xrayr

echo "部署完成，XrayR 已启动"
```

注意，XrayR 现在已经废弃了：2026 年 7 月仓库里的文件被全部清空，项目简介也改成了“项目已废弃”。这个脚本拿来理解思路没问题，新搭的节点建议换成还在维护的后端，各家后端现在的情况见[机场面板系统对比](/posts/panel-comparison/)。

另外这份 config.yml 是精简过的。XrayR 原本的配置里，`ApiHost`、`ApiKey`、`NodeID`、`NodeType` 这几项要放在 `ApiConfig` 下面一层，直接照抄可能跑不起来。完整格式以 XrayR 发布包里自带的 config.yml 为准（解压后就在 /usr/local/XrayR 里，脚本里的 cat 会把它覆盖掉，可以先备份一份对照着改）。

### 批量执行

单台的脚本有了，然后我们配一个 IP 列表文件，用一个简单的循环批量部署：

```bash
#!/bin/bash
# batch_deploy.sh

SERVER_LIST="servers.txt"

while IFS=',' read -r ip node_id; do
    echo "=== 正在部署 $ip (节点 $node_id) ==="
    scp deploy.sh root@$ip:/tmp/
    ssh root@$ip "PANEL_URL='https://panel.example.com' \
                   API_KEY='your_api_key' \
                   NODE_ID=$node_id \
                   bash /tmp/deploy.sh"
done < "$SERVER_LIST"
```

`servers.txt` 一行一台，格式是“IP,节点 ID”：

```
1.2.3.4,1
5.6.7.8,2
9.10.11.12,3
```

### Shell 脚本的优缺点

好处是零学习成本，做 Linux 运维的人都能看懂，也都能改。

缺点也不少。它没有幂等性保证（幂等就是同一个操作执行一次和执行多次，结果一样），重复执行可能出错；错误处理很粗糙；不适合管理复杂的多环境配置；逻辑一多，脚本就越来越难维护。

## Docker 容器化部署

Docker 把应用和它的依赖打包成一个容器镜像，放到哪台服务器上跑，结果都一样。对代理后端来说，它的好处是环境隔离、版本管理清楚、更新和回滚方便。

### 用 Docker Compose 部署后端

用 [Docker](https://www.docker.com/) 部署，主要就是写一个 `docker-compose.yml` 文件。下面是一个 [V2bX](https://github.com/InazumaV/V2bX) 后端的 Docker Compose 示例：

```yaml
version: '3.8'
services:
  v2bx:
    image: ghcr.io/inazumav/v2bx:latest
    container_name: v2bx
    restart: always
    network_mode: host
    volumes:
      - ./config.json:/etc/V2bX/config.json
      - ./cert:/etc/V2bX/cert
    logging:
      driver: json-file
      options:
        max-size: "10m"
        max-file: "3"
```

开头的 `version: '3.8'` 在现在的 Docker Compose 里已经是过时字段了。[官方文档](https://docs.docker.com/reference/compose-file/version-and-name/)说它只起提示作用，写上只会多一条 warning，删掉也没关系哦。

V2bX 的原仓库也在 2024 年 11 月归档成只读了，之后不再更新。换成别的后端的话，需要把镜像名、配置文件路径改成对应项目的。

### 更新流程

用上 Docker 以后，更新节点就很简单了。拉新镜像，再 up 一下即可。新版本有问题的话，把 image tag 改成指定的版本号再起一遍：

```bash
# 拉取最新镜像
docker compose pull

# 重启服务（自动使用新镜像）
docker compose up -d

# 如果新版本有问题，回滚到指定版本
docker compose down
# 修改 docker-compose.yml 中的 image tag
docker compose up -d
```

### Docker 的优缺点

好处是环境隔离得彻底，不同后端互不干扰；镜像 tag 就是版本号，版本管理很清楚；更新和回滚都只是几条命令；换个操作系统也能保持一致。

代价是每台服务器上得先装好 Docker（多出来一步）；对网络模式有要求，代理后端通常需要 `network_mode: host`；调试的时候，还得会看 Docker 的日志、会进容器。

## Ansible：基础设施即代码

节点到了几十台以上，最推荐的是 Ansible。

它是一个无代理（agentless）的 IT 自动化工具，通过 SSH 连到远程服务器执行操作，目标服务器上不用预装专门的客户端软件。

### 几个概念

Inventory（清单）定义你所有的服务器和它们的分组。Playbook（剧本）用 YAML 描述要在服务器上执行哪些步骤。Role（角色）是可以复用的一组任务，比如“安装 Docker”“部署 XrayR”各算一个角色。Handler（处理器）是配置变了才自动触发的动作，比如重启服务。

### Playbook 示例

下面这个 Playbook 在 `proxy_nodes` 这组机器上更新系统、装 Docker、建配置目录，再用模板生成配置文件和 compose 文件。这两个文件有变化的时候，才会触发 handler 执行 `docker compose up -d`：

```yaml
# deploy_node.yml
---
- name: 部署代理节点
  hosts: proxy_nodes
  become: yes
  vars:
    panel_url: "https://panel.example.com"
    api_key: "your_api_key"

  tasks:
    - name: 更新系统包
      apt:
        update_cache: yes
        upgrade: safe

    - name: 安装 Docker
      apt:
        name:
          - docker.io
          - docker-compose-plugin
        state: present

    - name: 启动 Docker 服务
      systemd:
        name: docker
        state: started
        enabled: yes

    - name: 创建后端配置目录
      file:
        path: /opt/proxy-backend
        state: directory
        mode: '0755'

    - name: 部署配置文件
      template:
        src: templates/config.json.j2
        dest: /opt/proxy-backend/config.json
      notify: 重启后端服务

    - name: 部署 docker-compose 文件
      template:
        src: templates/docker-compose.yml.j2
        dest: /opt/proxy-backend/docker-compose.yml
      notify: 重启后端服务

  handlers:
    - name: 重启后端服务
      shell: cd /opt/proxy-backend && docker compose up -d
```

注意装 Docker 这一步。`docker-compose-plugin` 这个包来自 Docker 官方的 apt 源，Debian 和 Ubuntu 自带的源里没有（Ubuntu 22.04 起自带源里对应的包叫 `docker-compose-v2`），全新的机器直接跑会报找不到包。

所以要么先加上 Docker 官方源，按[官方文档](https://docs.docker.com/engine/install/ubuntu/)装 `docker-ce` 和 `docker-compose-plugin`（官方文档把 `docker.io` 列为冲突的包，要先卸掉）；要么在 Ubuntu 上直接用自带的 `docker.io` 加 `docker-compose-v2`。后面 cloud-init 的例子也是同样的情况。

还有 handler 这里。`docker compose up -d` 只在 compose 文件或镜像变了的时候才会重建容器，只改了 config.json 的话，容器不会重启（除非后端自己会监听配置变化）。需要的话，可以给 handler 里这条命令加上 `--force-recreate`。

### Inventory 文件

Inventory 按组列出服务器，每台可以带自己的变量（比如这里的 `node_id`），整组共用的变量放在 `[proxy_nodes:vars]` 下面：

```ini
# inventory.ini
[proxy_nodes]
node-hk-1 ansible_host=1.2.3.4 node_id=1
node-hk-2 ansible_host=5.6.7.8 node_id=2
node-jp-1 ansible_host=9.10.11.12 node_id=3
node-sg-1 ansible_host=13.14.15.16 node_id=4

[proxy_nodes:vars]
ansible_user=root
ansible_python_interpreter=/usr/bin/python3
```

两个文件都写好以后（Playbook 里引用的两个 .j2 模板也要自己准备），用 `ansible-playbook -i inventory.ini deploy_node.yml` 执行即可。

### Ansible 的优缺点

好处是幂等，重复执行不会产生副作用；声明式配置，可读性高；支持变量、模板、条件判断这些复杂逻辑；天生适合批量操作；所有配置都是纯文本，放进版本控制很方便。

缺点是有学习曲线，得先理解 Ansible 那一套概念；只有几台节点的小规模场景，用它可能显得太重了。

## Cloud-Init 与 User-Data

不少云服务商支持在创建 VPS 的时候填一段 User-Data 脚本，开机自动执行初始化，比如 DigitalOcean、Vultr、AWS。这样 VPS 创建好的时候，代理后端就已经部署好、跑起来了。

### User-Data 脚本示例

下面这段用的是 cloud-config 格式，装 Docker、写入 compose 文件，再把后端启动起来：

```yaml
#cloud-config
package_update: true
packages:
  - docker.io
  - docker-compose-plugin

runcmd:
  - systemctl enable docker
  - systemctl start docker
  - mkdir -p /opt/proxy-backend
  - |
    cat > /opt/proxy-backend/docker-compose.yml <<'COMPOSE'
    version: '3.8'
    services:
      v2bx:
        image: ghcr.io/inazumav/v2bx:latest
        restart: always
        network_mode: host
        volumes:
          - ./config.json:/etc/V2bX/config.json
    COMPOSE
  - cd /opt/proxy-backend && docker compose up -d
```

这个例子省略了 `config.json`，真用的时候要一起写进去（不然 Compose 会在那个路径建一个同名的空目录，后端读不到配置）。

这种方式特别适合和云服务商的 API 搭配：通过 API 批量创建 VPS 时带上 User-Data，就能做到开机即可用。

## 监控与运维

自动化部署只是第一步，部署完以后还得持续盯着。

### 存活检测

最基本的监控是看节点在不在线。可以做 TCP 端口检测（定期连一下节点的服务端口，看能不能连上）；后端提供了 API 的话，可以做 HTTP 健康检查，定期调一下拿状态；也可以用 UptimeRobot 这类第三方服务，从多个地理位置检测节点能不能访问。

故障检测和自动切换之前单独写过，这里不展开了，见[故障检测与自动切换策略](/posts/failover-strategies/)。

### 流量监控

V2Board、AirGo 这些面板自带流量统计功能，可以看每个节点的流量趋势。流量突然掉下来，可能是节点被封了，也可能是线路出了问题，要及时排查。

### 自动告警

监控再接上 Telegram Bot，节点离线或者流量异常时自动发告警，能大大缩短发现问题的时间。简单点的做法是写个脚本每分钟检查一次节点状态，有异常就通过 Telegram API 发消息。

## 按规模选方案

不同规模的运营场景，适合的方案也不一样：

| 节点规模 | 推荐方案 | 理由 |
|---------|---------|------|
| 1-5 台 | Shell 脚本 | 简单直接，足够应对 |
| 5-20 台 | Docker + Shell 脚本 | Docker 确保一致性，脚本批量操作 |
| 20-100 台 | Ansible + Docker | 专业的配置管理，可维护性高 |
| 100+ 台 | Ansible + Docker + CI/CD | 加入持续集成流水线，全面自动化 |

## 常见问题

用了自动化，还需要会手动部署吗？需要。自动化就是把手动流程封装起来，写脚本之前，你得先把手动部署的每一步都弄明白，包括装哪些依赖、配置文件里的参数、服务怎么管理。手动部署熟练了，才写得出靠谱的自动化脚本。手动搭一遍的完整过程，可以看[自建代理完整指南](/posts/self-hosting-guide/)。

Docker 部署和直接装在系统上，性能有差别吗？Docker 用的是宿主机的内核，网络用 host 模式时几乎没有额外开销。对代理后端来说，两种方式的性能差距在实际使用中基本感觉不到。

Ansible 要在目标服务器上装什么？几乎不用装。Ansible 通过 SSH 连到目标服务器，唯一的要求是上面有 Python 环境（大多数 Linux 发行版默认自带）。这也是它被叫作“无代理”（agentless）工具的原因。

几种方案能组合着用吗？可以，而且推荐组合使用。比较典型的搭配是用 Ansible 管服务器的基础环境和 Docker 安装，用 Docker Compose 管后端应用的容器化部署。Ansible 负责把服务器准备好，Docker 负责把应用跑起来。

不同云服务商的差异怎么处理呢？Ansible 的 Inventory 文件可以按云服务商分组，不同组用不同的变量。比如有的云服务商 VPS 默认是 Ubuntu，有的是 Debian，用条件判断分别适配即可。

部署脚本里的密钥和密码怎么管？**不要把 API Key、面板密码这些敏感信息直接写死在脚本里。** 推荐用环境变量传进去，或者用 Ansible Vault 加密保存，也可以交给独立的密钥管理服务。

## 外部参考

- [XrayR：开源代理后端，已废弃](https://github.com/XrayR-project/XrayR)
- [V2bX：多协议代理后端，已归档](https://github.com/InazumaV/V2bX)
- [Docker 官方文档](https://www.docker.com/)
- [Ansible 官方文档](https://docs.ansible.com/)
- [Xray-core 项目](https://github.com/XTLS/Xray-core)
