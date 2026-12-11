# 阿里云生产部署与运维手册

> 当前状态：已完成 GitHub Actions 自动发布、正式域名 HTTPS、HTTP 跳转和证书续期 dry-run。
>
> 本文侧重“如何操作和恢复”；实现原理见 [`cd-guide.md`](cd-guide.md)。

## 1. 当前交付链路

```text
Pull Request / master
→ GitHub Actions CI 完整检查
→ Actions 中手动运行 Release environment 并选择目标
→ Runner 构建 api/web linux/amd64 镜像
→ 以 Commit SHA 推送 ACR
→ Runner 通过 SCP 上传 deploy 目录
→ Runner 通过 SSH 调用 ECS release.sh
→ ECS 自动生成 .env.production
→ ECS 从 ACR VPC 地址拉取镜像
→ 先更新 API 并等待健康，再更新 Web
→ 通过 Nginx 入口健康检查
```

首次成功记录：

- Commit：`8f47cba7a8ecafbd9a88dc2dbcf8ab4bfe8bb7e9`；
- [CI](https://github.com/anlin-yang/full-stack/actions/runs/46607380769)；
- [Release environment（当时名为 Release production）](https://github.com/anlin-yang/full-stack/actions/runs/46607666535)。

## 2. 云资源和职责

| 资源 | 当前用途 | 关键约束 |
| --- | --- | --- |
| ECS Ubuntu 24.04 | 运行 Web/API 容器 | `linux/amd64`、Docker、Compose、2 核 2GB |
| ACR | 保存 `fullstack-api`、`fullstack-web` 镜像 | 命名空间 `anlin-fullstack`，标签使用 Commit SHA |
| RDS MySQL 8.0 | 保存生产业务和 Session 数据 | 与 ECS 同地域/VPC，应用使用独立账号 |
| GitHub production Environment | 保存部署配置来源 | 普通值用 Variables，密码/私钥用 Secrets |

当前未完成：正式监控告警和备份恢复演练。OSS 暂无真实需求，不是当前上线前提。

## 3. 新 ECS 的初始化

### 3.1 迁移演练实例

短期迁移演练建议购买按量付费 ECS：与当前生产实例选择相同地域、VPC、交换机、Ubuntu 24.04 和 `linux/amd64` 架构，完成测试后立即释放。停止或关机不等于释放；释放后还要检查独立云盘、EIP 和快照是否残留并继续计费。

测试期间不要立即切换现有生产流量，也不要释放旧 ECS。新机器验证成功后先保留观察窗口，再决定是否切换和下线。

建议的首次演练规格：

| 配置项 | 建议值 | 原因 |
| --- | --- | --- |
| 付费类型 | 按量付费 | 测试结束后可立即释放 |
| 地域/VPC | 与现有 ECS、RDS、ACR 相同 | 复用 VPC 内网连接 |
| 镜像 | Ubuntu 24.04 64 位 | 与初始化脚本和现有环境一致 |
| 架构 | x86_64 / amd64 | 与当前 CI 镜像构建目标一致 |
| 实例规格 | 至少 2 vCPU、2 GiB | API 当前内存上限为 1100 MiB，仍需给系统和 Web 留空间 |
| 系统盘 | 40 GiB ESSD Entry 或同级 | 足够短期拉取镜像和运行容器 |
| 公网带宽 | 按使用流量计费，设置较小峰值 | SSH/SCP 需要公网入口，ACR/RDS 走 VPC |
| 登录方式 | SSH 密钥 | 禁止把密码写入自动化流程 |
| 自动释放 | 设置预计测试结束时间 | 防止忘记释放导致持续计费 |

首次演练不建议选择抢占式实例；虽然价格可能更低，但可能被系统回收，会把“自动化脚本问题”和“资源被回收问题”混在一起。流程稳定后再用抢占式实例做低成本重复演练。

### 3.2 自动初始化脚本

仓库中的 [`../deploy/scripts/bootstrap-ecs.sh`](../deploy/scripts/bootstrap-ecs.sh) 用于初始化全新的 Ubuntu 24.04 ECS。它会：

- 安装 CA 根证书、curl、Docker Engine、Buildx 和 Compose Plugin；
- 启用 Docker 开机启动；
- 创建默认部署用户 `fullstack-deploy`；
- 安装与 GitHub `ECS_SSH_KEY` 私钥配对的 SSH 公钥；
- 创建并授权 `/opt/fullstack`；
- 写入不含密码的初始化标记 `/etc/fullstack/bootstrap.env`。

先把脚本传到新 ECS，再以 root 执行。`DEPLOY_PUBLIC_KEY` 是公钥，不是 GitHub 中的私钥 Secret：

```bash
scp deploy/scripts/bootstrap-ecs.sh root@<新 ECS 公网地址>:/tmp/

ssh root@<新 ECS 公网地址> \
  "DEPLOY_PUBLIC_KEY='ssh-rsa AAAA...部署公钥...' \
   bash /tmp/bootstrap-ecs.sh"
```

脚本不接收 ACR、RDS 或 GitHub 密码。发布工作流会在每次发布时使用 GitHub Secret，通过 `docker login --password-stdin` 自动完成 ECS 侧 ACR 登录。

当前部署用户属于 `docker` 组，因此能够执行 Compose，但 Docker 组本质上具有 root 等价能力。它实现了账号隔离和禁用密码登录，还不是完整的最小权限边界；后续可继续演进到 rootless Docker、受限 sudo 命令或由系统服务接管部署。

### 3.3 仍需完成的云资源连接

初始化脚本不会修改阿里云控制面。新 ECS 仍需满足：

1. 与 RDS、ACR VPC 地址处在兼容地域/VPC；
2. 有 GitHub-hosted Runner 能访问的 SSH 地址和安全组规则；
3. RDS 白名单允许新 ECS 内网 IP；
4. 安全组开放测试所需的 80、443 端口，且端口未被占用；迁移时还需为新 ECS 签发或安全迁移证书；
5. 创建 GitHub `migration-test` Environment，复制 production 的业务配置和 Secret，但将 `ECS_HOST`、`ECS_USER` 指向新机器和 `fullstack-deploy`；
6. 运行发布工作流时选择 `migration-test`，不要覆盖 `production` 的旧 ECS 地址；
7. 新机器验收成功并决定正式迁移后，再修改 `production`，确保测试失败时旧 ECS 始终可用。

安装结果检查：

```bash
docker version
docker compose version
systemctl is-active docker
curl --version
```

首次发布后，可使用一个已存在的 SHA 标签复核 ACR 拉取能力：

```bash
docker pull <ACR_VPC>/<namespace>/fullstack-api:<commit-sha>
docker image inspect <image> --format '{{.Os}}/{{.Architecture}}'
```

预期平台为 `linux/amd64`。

## 4. RDS 准备和检查

### 数据库与账号

- 创建数据库 `fullstack`；
- 创建独立应用账号，例如 `fullstack_app`；
- 只授予目标数据库所需权限；
- 不在应用中使用高权限管理员账号；
- 字符集使用 `utf8mb4`。

### 网络检查

RDS 白名单至少允许 ECS 内网 IP。先只验证 DNS 和端口：

```bash
rds_host='<RDS 内网域名>'
getent hosts "$rds_host"
timeout 5 bash -c "</dev/tcp/$rds_host/3306" \
  && echo 'RDS 3306 reachable' \
  || echo 'RDS 3306 unreachable'
```

端口可达后再验证认证、授权和目标库。SSL 模式必须与 RDS 实例实际配置一致。当前学习实例未开启 SSL，因此应用 JDBC URL 使用 `sslMode=DISABLED`；真实生产应启用 TLS 并验证证书。

```bash
mysql \
  --connect-timeout=5 \
  --ssl-mode=DISABLED \
  -h "$rds_host" \
  -P 3306 \
  -u fullstack_app \
  -p \
  fullstack \
  -e 'SELECT CURRENT_USER(), DATABASE(), VERSION(); SHOW GRANTS FOR CURRENT_USER(); SHOW TABLES;'
```

不要把密码直接写进 shell 命令或文档。

## 5. GitHub production Environment

Repository Settings → Environments → `production`。

### Variables

| 名称 | 内容 |
| --- | --- |
| `ACR_REGISTRY` | GitHub Runner 推送使用的 ACR 公网地址 |
| `ACR_PULL_REGISTRY` | ECS 拉取使用的 ACR VPC 地址 |
| `ACR_NAMESPACE` | `anlin-fullstack` |
| `ACR_USERNAME` | ACR 登录用户名 |
| `ECS_HOST` | ECS 可供 Runner SSH 访问的地址 |
| `ECS_USER` | 部署用户；当前为 root，后续应改最小权限用户 |
| `DB_URL` | RDS JDBC 内网 URL |
| `DB_USERNAME` | RDS 应用账号 |
| `SESSION_COOKIE_SECURE` | 生产 HTTPS 为 `true`；禁止在生产关闭 Secure Cookie |

### Secrets

| 名称 | 内容 |
| --- | --- |
| `ACR_PASSWORD` | ACR 登录密码 |
| `ECS_SSH_KEY` | 与 ECS 公钥匹配的完整部署私钥 |
| `DB_PASSWORD` | RDS 应用账号密码 |

可以按需要为 production 开启 Required reviewers。Secrets 无法读取原值，只能更新；这属于预期安全行为。

## 6. 正常发布

1. 确认目标 Commit 已进入 `master`；
2. 确认对应 master CI 的 `web`、`api`、`images` 全部成功；
3. 打开 GitHub Actions；
4. 选择 `Release environment`；
5. 点击 `Run workflow`，分支选择 `master`，部署目标选择 `production`；
6. 如配置审批，完成 production Environment 审批；
7. 等待 `publish` Job 完成。

关键步骤应依次成功：

```text
checkout
→ setup buildx
→ login ACR
→ build/push API
→ build/push Web
→ prepare ECS directory
→ upload deployment files
→ update and deploy
```

发布不是从本地电脑执行。关闭开发机不会影响正在运行的 GitHub Workflow。

迁移演练时部署目标选择 `migration-test`。两个 GitHub Environment 使用独立的 `ECS_HOST` 和 `ECS_USER`，因此测试新 ECS 不会覆盖或停止旧 ECS；镜像、数据库和其他业务配置可以按演练目标决定是否复用。

## 7. 发布后验收

### 公网状态

```bash
curl --fail --silent --show-error \
  https://anlinyang.com/api/system/status
```

检查：

- `status` 为 `UP`；
- `databaseReady` 为 `true`；
- `version` 等于本次完整 Commit SHA。

### ECS 容器

```bash
cd /opt/fullstack/deploy/compose

docker compose \
  --env-file .env.production \
  -f compose.production.yaml \
  ps
```

预期：

- `fullstack-production-api-1` 为 `Up ... (healthy)`；
- `fullstack-production-web-1` 为 `Up`；
- Web 映射宿主机 80 和 443；
- API 只显示容器端口 8080，不映射宿主机公网。

### 配置文件

不要 `cat` 整个生产文件。只查看版本和权限：

```bash
grep '^APP_VERSION=' .env.production
stat -c 'mode=%a owner=%U:%G' .env.production
```

预期权限为 `600`。

### 完整冒烟测试

```bash
SMOKE_RESOLVE_IP=127.0.0.1 \
  /opt/fullstack/deploy/scripts/smoke-test.sh https://anlinyang.com
```

它会验证 Actuator、系统状态接口和 React 页面入口。

## 8. 查看日志

```bash
cd /opt/fullstack/deploy/compose

docker compose \
  --env-file .env.production \
  -f compose.production.yaml \
  logs --tail=200 api web
```

持续跟踪：

```bash
docker compose \
  --env-file .env.production \
  -f compose.production.yaml \
  logs -f api web
```

日志不得复制到公开渠道前不加检查，因为异常栈可能包含地址或业务数据。

## 9. 回滚

发布脚本会在覆盖配置前保存 `.env.previous`。确认新版本有问题后：

```bash
PROJECT_DIR=/opt/fullstack \
  /opt/fullstack/deploy/scripts/rollback.sh
```

然后重新执行第 7 节验收。

回滚限制：

- 只恢复上一份镜像和配置；
- 不撤销 Flyway SQL；
- 连续多次发布只保留最近一份 `.env.previous`；
- 数据库破坏性变更必须依赖扩展—收缩策略，而不是寄希望于脚本回滚。

## 10. 常见故障

### SSH/SCP 无法连接

检查 ECS 地址、安全组 22、sshd、用户名、公钥、私钥格式。GitHub-hosted Runner 的出口地址可能变化，不能只按开发者本机 IP 放行。

### ACR 登录成功但 ECS 拉取失败

确认 GitHub 中 `ACR_PULL_REGISTRY` 是 VPC Registry 地址，`ACR_USERNAME`/`ACR_PASSWORD` 有拉取权限，登录用户与执行 Compose 的 Linux 用户相同，并确认镜像 SHA 标签确实存在。

### API 不健康

查看 API 日志，并分别检查：RDS DNS/3306、白名单、账号密码、目标数据库、SSL 模式、Flyway 迁移。

### Web 启动后连接重置

容器 `Up` 不等于 Nginx 已立即就绪。当前发布脚本已提供有限重试，并通过 HTTPS 域名检查完整入口；仍失败时查看 Web 日志和 80/443 端口占用。

### `.env.production` 不存在

正常 CD 会自动生成。检查 GitHub production 的 Variables/Secrets 是否齐全，以及 SSH Action 是否成功传递六个运行变量。不要通过提交真实文件解决。

## 11. HTTPS

Nginx 同时监听 80 和 443：80 仅为 `/.well-known/acme-challenge/` 提供 Certbot HTTP-01 验证，其余请求返回 308 到 `https://anlinyang.com`，保留路径和查询参数；443 提供站点与 API。生产 `SESSION_COOKIE_SECURE=true`，浏览器只会通过 HTTPS 发送 Session Cookie。

网站使用的 ICP 备案号为 `京ICP备2026087399号-1`；前端页脚链接到工信部备案查询系统。`yanglinn.com` 的备案和 NAS 解析属于另一站点，不应把其备案号用于本项目。

当前选定 `anlinyang.com`（含 `www.anlinyang.com`）作为本项目入口。证书方案为 Let's Encrypt + ECS 上的 Certbot `webroot`，保留容器内 Nginx。`yanglinn.com` 留给 NAS，不纳入本项目证书。

第一阶段已准备 HTTP-01 验证通道：`release.sh` 创建 ECS 上的 `/opt/fullstack/acme-webroot/.well-known/acme-challenge`；Compose 将整个 webroot 只读挂载到 Web 容器的 `/var/www/certbot`；Nginx 对 `/.well-known/acme-challenge/` 从此目录提供静态文件。此目录是 ECS 运行时数据，不进 Git，也不会被部署文件上传覆盖。Certbot 的 `--webroot-path` 指向 ECS 上同一个 `/opt/fullstack/acme-webroot`。

已在 ECS 上通过 Certbot 为两个域名签发证书，证书位于 `/etc/letsencrypt/live/anlinyang.com/`。Compose 将整个 `/etc/letsencrypt` 只读挂载到 Web 容器，供 Nginx 加载证书及私钥；此目录不进 Git。发布脚本会在更新 Web 前检查证书存在，并在 API 健康后使用新 Web 镜像运行 `nginx -t`。新 ECS 必须先具备有效证书，否则发布会在替换 Web 前停止。

HTTPS 和跳转的验收：

```bash
curl --fail --silent --show-error https://anlinyang.com/api/system/status
curl --fail --silent --show-error https://www.anlinyang.com/api/system/status
curl --head http://anlinyang.com/api/system/status
```

前两条应通过可信证书校验并返回 `status=UP`、`databaseReady=true`；第三条应返回 308，`Location` 指向 `https://anlinyang.com/api/system/status`。不要使用 `-k` 掩盖证书问题。ECS 安全组需允许 TCP 80（证书续期）和 443。

Certbot 续期定时器已启用。证书续期成功后，Certbot 会执行 `/etc/letsencrypt/renewal-hooks/deploy/` 中的可执行脚本。仓库中的 [`../deploy/scripts/reload-nginx-after-cert-renewal.sh`](../deploy/scripts/reload-nginx-after-cert-renewal.sh) 仅在本项目证书更新后检查 Nginx 配置，再向运行中的 Web 容器发送 reload；无需重启容器。以 root 在 ECS 上安装 root 所有的副本：

```bash
install -o root -g root -m 0755 \
  /opt/fullstack/deploy/scripts/reload-nginx-after-cert-renewal.sh \
  /etc/letsencrypt/renewal-hooks/deploy/fullstack-nginx.sh

/snap/bin/certbot renew \
  --cert-name anlinyang.com \
  --dry-run --run-deploy-hooks \
  --no-random-sleep-on-renew --non-interactive
```

Dry-run 应显示续期模拟成功，hook 的输出应包含 `已为更新后的 anlinyang.com 证书重载 Nginx`。此测试重载的是当前有效证书，不会替换为测试证书。迁移至新 ECS 时，除了签发证书，也要安装此 hook 并重复测试；仅安装 Certbot 不足以让已运行的 Nginx 读取续期后的证书。

仓库的 [`../.github/workflows/monitor-https.yml`](../.github/workflows/monitor-https.yml) 是独立的公网侧检查：每天从 GitHub Runner 访问两个域名，验证 HTTPS 连接和证书在未来 21 天内不会过期；失败时尝试创建一个去重的 GitHub Issue，指派给仓库所有者，并保留失败的 Workflow 记录。这不是 Certbot 日志监控：早期某一次续期失败但证书尚有超过 21 天有效期时，不会立即报警。首次合并到默认分支后，应在 Actions 手动运行一次正常检查；再选择 `simulate_failure` 手动运行一次，确认生成 `TEST: Production HTTPS monitor alert` Issue 并在核验后关闭。测试仅让该次工作流故意失败，不会修改生产证书。还需确认相关人员能收到 Issue 或失败 Workflow 通知，否则不能视为告警链路已完全验收。检查不需要 ECS 密钥，也不会修改证书或线上服务。

其他未采用的路径：

- ALB/SLB 终止 TLS，再转发 ECS 80；
- 独立证书续期组件。

后续持续回归：在正式域名下验证注册、登录、退出、Session、CSRF 和博客写入；公网证书检查需完成首次手动运行与通知验收，ECS 侧 Certbot 续期失败的直接告警仍需补齐。

## 12. 自动化迁移目标

当前换 ECS 仍需完成第 3 节前置条件。最终目标是只选择目标环境或触发迁移 Workflow，即可完成：

- Terraform/阿里云 ROS 创建 ECS、网络、安全组和公网入口；
- cloud-init 或运维编排安装 Docker、Compose、curl、CA 并创建部署用户；
- RAM 角色或短期凭证代替人工 ACR login；
- 自动维护 RDS 白名单/安全组；
- EIP、负载均衡或 DNS 避免硬编码 ECS 地址；
- 云助手、私有 Runner 或 OIDC/RAM 减少公网 SSH 和长期私钥；
- 自动健康检查、流量切换、失败回滚和旧机器下线；
- 定期执行可重复的恢复演练。

RDS 数据不随 ECS 迁移；镜像在 ACR，部署文件在 Git，运行配置来自 GitHub Environment，这些分离已经为自动迁移打下基础。

## 13. 上线前检查

- 域名备案、DNS、HTTPS；
- 收紧 RDS 公网白名单，不使用 `0.0.0.0/0`；
- SSH 采用最小权限用户和更安全的入口；
- ACR、RDS、RAM 使用最小权限和可轮换凭证；
- RDS 自动备份、慢查询、连接数与存储告警；
- ECS CPU、内存、磁盘、带宽和 5xx 告警；
- Docker 日志轮转；
- 备份恢复和应用回滚演练；
- 隐私政策、用户协议、注销和数据删除流程。
