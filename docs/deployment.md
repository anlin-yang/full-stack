# 阿里云生产部署

## 交付链路

```text
Pull Request
→ GitHub Actions 完整测试
→ main 上手动触发 Release production
→ 构建 api/web 镜像并以 Commit SHA 推送 ACR
→ GitHub production Environment 人工审批
→ SSH 到 ECS 执行单实例替换
→ 就绪检查与冒烟测试
→ 保留上一版环境文件用于回滚
```

## 1. 阿里云资源

创建：

- ECS Ubuntu 24.04 LTS，安全组仅开放 22（可信 IP）、80、443；
- RDS MySQL 8.0，与 ECS 同 VPC，白名单只允许应用内网地址；
- 两个 OSS Bucket：私有用户文件、公开前端资源（第一阶段可暂不创建后者）；
- ACR 个人版仓库 `fullstack-api`、`fullstack-web`；
- 域名、备案、DNS 与 TLS 证书。

RDS 应用账号只授予目标库所需权限，不使用 root。生产首次迁移前先创建空数据库并确认字符集 `utf8mb4`。

## 2. ECS 初始化

只安装 Docker Engine、Compose Plugin、curl 和必要安全更新。ECS 不需要克隆或维护 Git 仓库：GitHub Actions Runner 会先 checkout 触发工作流的提交，再通过 SCP 把该提交中的 `deploy` 目录同步到：

```text
/opt/fullstack/deploy
```

```text
GitHub 仓库
    ↓ actions/checkout
GitHub-hosted Runner 临时工作目录
    ↓ appleboy/scp-action（SSH/SCP）
ECS /opt/fullstack/deploy
```

SCP 的源端是 GitHub-hosted Runner，不是开发者的本地电脑。这样上传的部署脚本和 Compose 文件与本次构建使用同一个 Commit，ECS 上也不会出现需要手工 `git pull` 的长期工作副本。

创建仅允许部署所需操作的用户。发布工作流会使用 production Environment 的 Variables 和 Secrets，在 ECS 自动生成权限为 `600` 的 `.env.production`；新机器不需要手工上传该文件。

该文件只存在于 ECS，不提交 Git。登录 ACR后可手动验证：

```bash
docker login registry.cn-beijing.aliyuncs.com
```

### 新 ECS 当前前置条件

在现阶段的 SSH/SCP 发布方案中，新 ECS 需要提前满足：

- 使用 `linux/amd64`，并安装、启动 Docker Engine 与 Docker Compose Plugin；
- 安装 `curl` 和 CA 证书，Docker 服务设置为开机启动；
- 与 RDS、ACR VPC 地址位于兼容的地域和 VPC 网络中；
- 拥有可供 GitHub Actions 访问的公网地址，安全组允许发布阶段的 SSH 连接；
- 部署用户已经配置与 `ECS_SSH_KEY` 对应的 SSH 公钥，并有权运行 Docker、创建 `/opt/fullstack`；
- 部署用户已经登录 ACR VPC Registry，能够拉取私有镜像；
- RDS 白名单已经加入新 ECS 的内网 IP；
- 安全组按需开放应用端口（当前为 `80`，后续 HTTPS 为 `443`），且服务器端口未被其他进程占用；
- GitHub production Environment 中的 `ECS_HOST`、`ECS_USER` 与新机器一致；
- GitHub production Environment 的其他 Variables 与 Secrets 已配置完整。

RDS 数据独立保存在 RDS 实例中，不随 ECS 迁移；应用容器、部署文件和 `.env.production` 均可由 CD 重新生成。

### 自动化机器迁移目标（待办）

最终目标是只选择目标环境或触发迁移工作流，无需手工准备新 ECS。后续需要补齐：

- 使用 Terraform、阿里云 ROS 或同类 IaC 创建 ECS、网络、安全组和公网入口；
- 使用 cloud-init 或阿里云运维编排自动安装 Docker、Compose、curl，并创建最小权限部署用户；
- 自动配置 ACR 拉取凭证，或改用 RAM 角色和短期凭证，避免新机器手工 `docker login`；
- 自动把新 ECS 加入 RDS 白名单，或使用可随实例迁移的安全组访问方式；
- 使用固定 EIP、负载均衡或 DNS，避免迁移后人工修改 `ECS_HOST` 和客户端访问地址；
- 评估使用阿里云云助手、私有 Runner 或 OIDC/RAM，减少公网开放 SSH 和长期 SSH 私钥；
- 自动执行健康检查、流量切换、失败回滚及旧机器下线；
- 对迁移流程进行幂等设计和定期演练，并记录恢复时间与验证结果。

## 3. GitHub 配置

建立 `production` Environment，启用 Required reviewers，并添加 Variables 与 Secrets：

| 类型与名称 | 内容 |
| --- | --- |
| Variable `ACR_REGISTRY` | GitHub Actions 推送镜像使用的 ACR 公网地址 |
| Variable `ACR_PULL_REGISTRY` | ECS 拉取镜像使用的 ACR VPC 地址 |
| Variable `ACR_NAMESPACE` | ACR 命名空间 |
| Variable `ACR_USERNAME` | 最小权限镜像推送账号 |
| `ACR_PASSWORD` | ACR 登录凭证 |
| Variable `ECS_HOST` | ECS 公网地址 |
| Variable `ECS_USER` | 部署用户 |
| `ECS_SSH_KEY` | 专用部署私钥 |
| Variable `DB_URL` | RDS JDBC 内网地址 |
| Variable `DB_USERNAME` | RDS 应用账号 |
| `DB_PASSWORD` | RDS 应用账号密码 |

RDS 密码保存在 production Environment Secret 中，发布时写入 ECS 的 `.env.production`，不会进入 Git 仓库或工作流源码。

## 4. 发布

在 GitHub Actions 手动运行 `Release production`，批准 production Environment。镜像只使用 Commit SHA，不使用 `latest`。

服务器端也可手动发布：

```bash
API_IMAGE=registry.example/fullstack-api:sha \
WEB_IMAGE=registry.example/fullstack-web:sha \
APP_VERSION=sha \
PROJECT_DIR=/opt/fullstack \
/opt/fullstack/deploy/scripts/release.sh
```

脚本先保存旧配置，拉取镜像，替换 API，等待 readiness 通过，再替换 Web 并执行冒烟检查。

## 5. 回滚

```bash
PROJECT_DIR=/opt/fullstack /opt/fullstack/deploy/scripts/rollback.sh
```

这只回滚应用镜像。Flyway 迁移必须使用扩展—收缩策略保持向后兼容；数据库问题使用向前修复或 RDS 备份恢复，不依赖应用脚本自动撤销 SQL。

## 6. HTTPS

当前 Nginx 模板只监听 80，便于本地镜像验证。真实上线前必须在以下方式中选择一种：

- 阿里云 ALB/SLB 终止 TLS，再转发到 ECS 80；
- 在 Nginx 容器挂载证书并增加 443 server；
- 使用独立的证书自动续期 sidecar。

未配置 HTTPS 前，不得对真实用户开放登录，因为生产 Session Cookie 强制 `Secure`。

## 7. 上线检查

- RDS 自动备份、慢查询与连接告警已开启；
- ECS CPU、内存、磁盘和 5xx 告警已开启；
- Docker 日志轮转生效；
- `/actuator/health` 只暴露总体状态，不泄漏组件详情；
- 恢复演练已执行并记录；
- OSS、RAM、ACR 使用最小权限凭证；
- 域名备案、隐私政策、用户协议和注销流程已完成；
- 发布后运行 `deploy/scripts/smoke-test.sh https://your-domain`。
