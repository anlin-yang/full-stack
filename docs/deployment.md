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
- RDS MySQL 8.4，与 ECS 同 VPC，白名单只允许应用内网地址；
- 两个 OSS Bucket：私有用户文件、公开前端资源（第一阶段可暂不创建后者）；
- ACR 个人版仓库 `fullstack-api`、`fullstack-web`；
- 域名、备案、DNS 与 TLS 证书。

RDS 应用账号只授予目标库所需权限，不使用 root。生产首次迁移前先创建空数据库并确认字符集 `utf8mb4`。

## 2. ECS 初始化

只安装 Docker Engine、Compose Plugin、Git、curl 和必要安全更新。将当前仓库的部署目录放到：

```text
/opt/fullstack/deploy
```

创建仅允许部署所需操作的用户，把 `.env.production.example` 复制为 `.env.production` 并填入真实 RDS 配置：

```bash
cp /opt/fullstack/deploy/compose/.env.production.example \
   /opt/fullstack/deploy/compose/.env.production
chmod 600 /opt/fullstack/deploy/compose/.env.production
```

该文件只存在于 ECS，不提交 Git。登录 ACR后可手动验证：

```bash
docker login registry.cn-beijing.aliyuncs.com
```

## 3. GitHub 配置

建立 `production` Environment，启用 Required reviewers，并添加 Secrets：

| Secret | 内容 |
| --- | --- |
| `ACR_REGISTRY` | 如 `registry.cn-beijing.aliyuncs.com` |
| `ACR_NAMESPACE` | ACR 命名空间 |
| `ACR_USERNAME` | 最小权限镜像推送账号 |
| `ACR_PASSWORD` | ACR 登录凭证 |
| `ECS_HOST` | ECS 公网地址 |
| `ECS_USER` | 部署用户 |
| `ECS_SSH_KEY` | 专用部署私钥 |

RDS 密码不需要进入 GitHub；它只保存在 ECS 的 `.env.production` 中。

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
