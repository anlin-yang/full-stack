# CD 设计与实现详解

## 1. CD 模式

本项目采用 Continuous Delivery（持续交付），不是每次 master 更新都自动上线的 Continuous Deployment。

```text
master CI 成功
→ 人工在 GitHub Actions 运行 Release environment 并选择目标
→ 后续构建、上传、发布和健康检查自动完成
```

手动入口由 `workflow_dispatch` 提供。触发时可选择 `production` 或 `migration-test` GitHub Environment：前者发布当前生产 ECS，后者用于在不覆盖旧主机配置的情况下验证新 ECS。它让学习和 Demo 阶段保留明确的确认点，又避免登录服务器逐条执行发布命令。

配置文件：[`../.github/workflows/release.yml`](../.github/workflows/release.yml)

## 2. 一次发布的完整路径

```text
GitHub master Commit
  ↓ checkout
临时 GitHub Runner
  ├─ Buildx 构建 linux/amd64 API 镜像
  ├─ Buildx 构建 linux/amd64 Web 镜像
  ├─ 公网推送 ACR，标签为 Commit SHA
  ├─ SCP：deploy/ → ECS:/opt/fullstack/deploy
  └─ SSH：调用 release.sh
       ↓
ECS
  ├─ 用 GitHub 配置生成 .env.production
  ├─ 从 ACR VPC 地址拉取两个镜像
  ├─ Compose 更新 API，等待 healthy
  ├─ Compose 更新 Web
  └─ 通过 Nginx 入口执行健康检查
       ↓
RDS MySQL（VPC 内网）
```

## 3. 为什么有两个 ACR 地址

| 变量 | 使用方 | 网络位置 | 用途 |
| --- | --- | --- | --- |
| `ACR_REGISTRY` | GitHub Runner | 阿里云 VPC 外 | 登录并推送镜像 |
| `ACR_PULL_REGISTRY` | ECS | 阿里云 VPC 内 | 拉取相同仓库中的镜像 |

二者不是两个镜像仓库，而是同一个 ACR 实例的两个网络入口。GitHub Runner 无法使用 VPC 私网 DNS；ECS 使用 VPC 地址可以避免绕公网并获得更稳定的云内访问。

## 4. 镜像构建和版本

API 构建上下文为 `server`。Web 构建上下文是仓库根目录，因为 `clients/apps/admin/Dockerfile` 需要同时读取 pnpm workspace 和 `deploy/nginx/default.conf`。

发布工作流明确设置：

- `platforms: linux/amd64`：匹配当前 ECS 架构；
- `push: true`：生成正式 ACR 产物；
- Commit SHA 标签：每个镜像精确对应一份源码；
- `provenance: false`、`sbom: false`：当前先发布传统单平台镜像，避免附加证明清单影响个人版仓库/手工验证；
- 不使用 `latest`：避免无法判断服务器实际运行了什么。

关闭 provenance/SBOM 是当前兼容性和学习阶段的取舍，不代表供应链元数据没有价值。后续升级仓库能力时应重新评估签名、来源证明、SBOM 和漏洞扫描。

`APP_VERSION` 使用相同 SHA，并由 `/api/system/status` 返回。因此可以比较 GitHub Commit、ACR 标签、Compose 镜像和线上接口是否一致。

## 5. SCP 和 SSH

### 5.1 上传源端是谁

工作流先通过 `actions/checkout` 把代码放入临时 Runner，再由 `appleboy/scp-action` 上传：

```text
Runner 工作目录中的 deploy/
    ↓ SSH/SCP
ECS /opt/fullstack/deploy/
```

它不是从开发者的 Mac 上传，也不依赖开发者电脑是否开机。Runner 上传的脚本、Compose 和 Nginx 配置与本次发布 Commit 完全一致。

### 5.2 SCP 是什么

SCP 通常解释为 Secure Copy。它通过 SSH 认证和加密通道复制文件。这里和后续远程执行命令使用同一组：

- ECS 公网地址；
- 部署用户名；
- `ECS_SSH_KEY` 私钥；
- SSH 服务与安全组端口。

### 5.3 为什么 ECS 不需要 Git 仓库

ECS 只需要运行部署文件和镜像。长期保留 Git 工作副本会引入分支、未提交修改、`git pull` 冲突和凭证管理。SCP 每次同步确定 Commit 的部署文件，状态更简单。

## 6. Variables、Secrets 与 `.env.production`

### 6.1 GitHub production Environment

普通配置放 Variables：

- `ACR_REGISTRY`
- `ACR_PULL_REGISTRY`
- `ACR_NAMESPACE`
- `ACR_USERNAME`
- `ECS_HOST`
- `ECS_USER`
- `DB_URL`
- `DB_USERNAME`
- `SESSION_COOKIE_SECURE`（当前 HTTP Demo 为 `false`，HTTPS 后为 `true`）

敏感配置放 Secrets：

- `ACR_PASSWORD`
- `ECS_SSH_KEY`
- `DB_PASSWORD`

“环境变量”是程序读取配置的机制；GitHub Variables/Secrets 是这些值的存储来源。Secret 会被遮罩并限制展示，但仍应避免在脚本中主动输出。

### 6.2 `.env.production` 如何产生

工作流把镜像地址、版本、数据库配置和 Cookie 安全开关作为环境变量交给 SSH Action。远程 `release.sh`：

1. 检查必需值，并校验 Cookie 开关只能是 `true` 或 `false`；
2. 拒绝包含换行的值；
3. 对 dotenv 特殊字符进行引用；
4. 在同目录创建权限为 `600` 的临时文件；
5. 写完后原子移动为 `.env.production`。

真实文件只存在于 ECS，仓库只保存字段模板。新机器也无需从旧机器拷贝它：配置来源仍在 GitHub Environment，第一次 CD 会重新生成。

### 6.3 为什么不能提交真实文件

即使当前只包含数据库密码一个秘密，也不能提交：

- Git 历史很难真正清除泄露值；
- 仓库访问者和自动化工具都会得到它；
- 开发、测试、生产配置容易混淆；
- 密码轮换会变成代码提交；
- 将来增加更多密钥后风险继续扩大。

代码仓库应保存“需要哪些配置”，秘密管理系统保存“生产值是什么”。

## 7. ECS 发布脚本

脚本：[`../deploy/scripts/release.sh`](../deploy/scripts/release.sh)

### 7.1 保存上一版

如果已有 `.env.production`，发布前复制为 `.env.previous`。其中包含上一版本镜像地址和配置，用于单步回滚。两个文件都应保持 `600` 权限。

### 7.2 拉取镜像

Compose 读取 `.env.production`，解析 `API_IMAGE` 和 `WEB_IMAGE`，从 ACR VPC 地址拉取不可变 SHA 镜像。

发布工作流在调用 `release.sh` 前，会使用 GitHub production 中的 `ACR_USERNAME` 和 `ACR_PASSWORD`，通过 `docker login --password-stdin` 自动登录 ECS 所使用的 VPC Registry。新 ECS 不再需要手工登录 ACR。Docker 默认仍会把长期凭证保存在部署用户的 Docker 配置中；未来应改进为 RAM 角色或短期凭证。

### 7.3 API 优先

脚本先 `up -d --no-deps api`，循环读取 Docker Health 状态。Compose 健康检查请求 `/actuator/health/readiness`。只有 API `healthy` 后才启动 Web。

这避免 Nginx 已经对外提供新页面、但后端尚不可用的明显不一致。

### 7.4 Web 和入口检查

Web 启动后，脚本通过 `http://127.0.0.1/actuator/health` 检查完整入口链路：

```text
curl → ECS:80 → Nginx web 容器 → api:8080 → Actuator
```

Nginx 启动存在很短的就绪窗口，因此脚本使用重试，而不是第一次连接重置就判定发布失败。超时会输出 Web 日志并以非零状态结束，使 GitHub Actions 标红。

## 8. Docker Compose 的作用

Docker Engine 提供镜像、容器、网络和运行时；Compose 读取一个声明文件，把多个 Docker 对象作为同一个应用管理。

生产 Compose 声明了：

- `api` 服务使用哪个镜像、环境变量、内存、健康检查、日志轮转；
- `web` 服务使用哪个镜像、映射 `80:80`、依赖健康 API；
- 两个服务加入私有 `app` 网络；
- API 只 `expose 8080` 给容器网络，不直接开放公网；
- Web/Nginx 是唯一公网入口。

Compose 不是 Docker 的替代品，也不是另一套容器。它是调用 Docker Engine 管理一组相关容器的编排层。

## 9. 失败与回滚

发布失败时先查看 Actions 中 `Update and deploy on ECS` 日志，再在 ECS 检查：

```bash
cd /opt/fullstack/deploy/compose
docker compose --env-file .env.production -f compose.production.yaml ps
docker compose --env-file .env.production -f compose.production.yaml logs --tail=200 api web
```

回滚：

```bash
PROJECT_DIR=/opt/fullstack /opt/fullstack/deploy/scripts/rollback.sh
```

回滚脚本恢复 `.env.previous` 并重建容器。它只回滚应用镜像，不能自动撤销数据库结构。Flyway 迁移必须保持新旧应用兼容，破坏性删除应放到后续版本。

## 10. 首次自动发布证据

- Commit：`8f47cba7a8ecafbd9a88dc2dbcf8ab4bfe8bb7e9`；
- [Release environment（当时名为 Release production）](https://github.com/anlin-yang/full-stack/actions/runs/46607666535)；
- `publish` Job 用时约 2 分 27 秒并成功；
- 公网状态接口返回该 Commit、`UP`、`databaseReady: true`；
- ECS API 容器状态为 `healthy`；
- `.env.production` 为 `root:root`、权限 `600`。

## 11. 当前限制和下一步

- 当前仅 HTTP，而生产 Cookie 设置 `Secure`；完成域名和 HTTPS 后再验收真实登录；
- GitHub-hosted Runner 出口 IP 会变化，公网 SSH 放行策略仍需改进；
- ECS 侧 ACR 登录已自动化，但仍使用长期凭证；应评估 RAM 角色、OIDC 或短期凭证；
- 单 ECS 发布有短暂中断且没有自动流量切换；
- 自动回滚尚未根据失败直接触发，当前由操作者确认后运行；
- 机器创建、Docker 安装、RDS 白名单和 ACR 登录尚未 IaC 化；
- 应增加监控、告警、备份恢复和回滚演练。
