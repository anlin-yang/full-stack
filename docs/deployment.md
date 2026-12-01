# 阿里云生产部署与运维手册

> 当前状态：2026-12-01 已完成首次 GitHub Actions 自动生产发布。
>
> 本文侧重“如何操作和恢复”；实现原理见 [`cd-guide.md`](cd-guide.md)。

## 1. 当前交付链路

```text
Pull Request / master
→ GitHub Actions CI 完整检查
→ Actions 中手动运行 Release production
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
- [Release production](https://github.com/anlin-yang/full-stack/actions/runs/46607666535)。

## 2. 云资源和职责

| 资源 | 当前用途 | 关键约束 |
| --- | --- | --- |
| ECS Ubuntu 24.04 | 运行 Web/API 容器 | `linux/amd64`、Docker、Compose、2 核 2GB |
| ACR | 保存 `fullstack-api`、`fullstack-web` 镜像 | 命名空间 `anlin-fullstack`，标签使用 Commit SHA |
| RDS MySQL 8.0 | 保存生产业务和 Session 数据 | 与 ECS 同地域/VPC，应用使用独立账号 |
| GitHub production Environment | 保存部署配置来源 | 普通值用 Variables，密码/私钥用 Secrets |

当前未完成：域名、备案、HTTPS、OSS、正式监控告警和备份恢复演练。

## 3. 新 ECS 的前置条件

当前 CD 会上传部署目录并生成 `.env.production`，但还不会自动创建和初始化服务器。新 ECS 需要提前满足：

1. Ubuntu 24.04、`linux/amd64`；
2. 安装并启动 Docker Engine 与 Docker Compose Plugin；
3. 安装 curl 和 CA 根证书；
4. Docker 设置为开机启动；
5. 与 RDS、ACR VPC 地址处在兼容地域/VPC；
6. 有 GitHub-hosted Runner 能访问的 SSH 地址；
7. 部署用户配置与 `ECS_SSH_KEY` 对应的公钥；
8. 部署用户可以创建 `/opt/fullstack` 并运行 Docker；
9. 部署用户已登录 ACR VPC Registry，能够拉取私有镜像；
10. RDS 白名单允许新 ECS 内网 IP；
11. 安全组开放应用端口 80（未来 443），端口没有被占用；
12. GitHub `ECS_HOST`、`ECS_USER` 已更新为新机器。

安装结果检查：

```bash
docker version
docker compose version
systemctl is-active docker
curl --version
```

ACR 拉取能力应使用一个已存在的 SHA 标签验证：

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
| `SESSION_COOKIE_SECURE` | 当前 HTTP Demo 为 `false`；启用 HTTPS 后改为 `true` |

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
4. 选择 `Release production`；
5. 点击 `Run workflow`，分支选择 `master`；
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

## 7. 发布后验收

### 公网状态

```bash
curl --fail --silent --show-error \
  http://<ECS 公网地址>/api/system/status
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
- Web 映射宿主机 80；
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
/opt/fullstack/deploy/scripts/smoke-test.sh http://127.0.0.1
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

确认登录的是 VPC Registry 地址、登录用户与执行 Compose 的 Linux 用户相同、镜像 SHA 标签确实存在。

### API 不健康

查看 API 日志，并分别检查：RDS DNS/3306、白名单、账号密码、目标数据库、SSL 模式、Flyway 迁移。

### Web 启动后连接重置

容器 `Up` 不等于 Nginx 已立即就绪。当前发布脚本已提供有限重试；仍失败时查看 Web 日志和 80 端口占用。

### `.env.production` 不存在

正常 CD 会自动生成。检查 GitHub production 的 Variables/Secrets 是否齐全，以及 SSH Action 是否成功传递六个运行变量。不要通过提交真实文件解决。

## 11. HTTPS

当前只监听 HTTP 80。正式生产设计要求 Session Cookie 为 `Secure`，但在没有 HTTPS 时浏览器无法正常维持这种 Cookie，因此真实登录流程不能使用该设置。

为验证当前 HTTP Demo，CD 会读取 `SESSION_COOKIE_SECURE`。当前应设为 `false`；HTTPS 完成后必须改回 `true` 并重新发布。

可选路径：

- ALB/SLB 终止 TLS，再转发 ECS 80；
- Nginx 容器挂载证书并监听 443；
- 独立证书续期组件。

完成后：

- HTTP 重定向 HTTPS；
- 只使用域名访问；
- 验证证书链和自动续期；
- 重新验收注册、登录、退出和 Session；
- 冒烟测试改用 `https://`。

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
