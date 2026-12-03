# Full Stack Starter

这是依据 [`全栈技术方案.md`](./全栈技术方案.md) 落地的全栈基线：React + Vite + TypeScript、Java 21 + Spring Boot 4.0、MyBatis、Flyway、MySQL 8.4、Cookie Session、OpenAPI、Docker、Nginx 和 GitHub Actions。

仓库内已经包含两个纵向切片：页面读取后端健康状态、注册/登录/退出、读取当前用户，以及登录后创建并查看自己的博客文章。数据由 Flyway 建表并经 MyBatis 写入 MySQL。它不是业务产品模板，而是后续按业务模块扩展的可靠起点。

本地开发、GitHub CI、阿里云 ACR、ECS、RDS 和手动触发的自动 CD 已经形成完整闭环。当前公网 HTTP 页面和 API 可用；域名、HTTPS、正式监控告警及恢复演练仍待完成。实际验证记录和恢复入口见 [`docs/project-progress.md`](docs/project-progress.md)。

## 文档导航

| 文档 | 适合解决的问题 |
| --- | --- |
| [`docs/project-retrospective.md`](docs/project-retrospective.md) | 项目从技术选型到 CI/CD 跑通的全过程、决策和问题复盘 |
| [`docs/architecture.md`](docs/architecture.md) | 本地、CI、ACR、ECS、RDS 如何组成完整系统 |
| [`docs/ci-guide.md`](docs/ci-guide.md) | PR/master 的 `web`、`api`、`images` Job 为什么这样设计 |
| [`docs/cd-guide.md`](docs/cd-guide.md) | 镜像如何从 Runner 到 ACR，再部署到 ECS |
| [`docs/deployment.md`](docs/deployment.md) | 发布、验收、日志、回滚、换机和生产检查命令 |
| [`docs/concepts-and-troubleshooting.md`](docs/concepts-and-troubleshooting.md) | Docker、Compose、SCP、CA、RDS SSL、MySQL Schema 等概念与排错 |
| [`docs/todo.md`](docs/todo.md) | HTTPS、域名、机器迁移、目录标准化、安全和工程优化待办 |
| [`docs/local-development.md`](docs/local-development.md) | 在开发机安装、启动和调试项目 |
| [`全栈技术方案.md`](./全栈技术方案.md) | 项目长期技术边界、取舍和演进方向 |

## 1. 本机要求

- Git
- Eclipse Temurin JDK 21
- Node.js 24 LTS（Node.js 22 LTS 也可）
- Corepack / pnpm 11
- Docker Desktop（含 Docker Compose）

先运行：

```bash
cp .env.example .env
make bootstrap
```

`make bootstrap` 会检查版本并安装前端依赖，不会自动安装系统软件。macOS 的推荐安装方式见 [`docs/local-development.md`](docs/local-development.md)。

## 2. 日常开发

打开三个终端：

```bash
make infra-up
make dev-api
make dev-web
```

访问：

- 前端：http://localhost:5173
- API：http://localhost:8080/api/system/status
- Swagger UI：http://localhost:8080/swagger-ui.html
- Actuator：http://localhost:8080/actuator/health

本地前端由 Vite 将 `/api`、`/actuator` 和 `/v3/api-docs` 代理到后端，因此 Cookie、CSRF 与生产同域模型一致。

默认本地数据库：

```text
host: 127.0.0.1
port: 3306
database: fullstack
username: fullstack
password: local_dev_only
```

## 3. 验证与构建

```bash
make test
make build
make compose-build
```

- 后端单元测试使用 JUnit Jupiter；
- 数据库集成测试使用 Testcontainers + MySQL 8.4.10，并从空库执行 Flyway；
- 前端使用 Vitest、Testing Library 和 Playwright；
- `web` 与 `api` 的 Dockerfile 都是多阶段构建；
- GitHub Actions 对 PR/master 执行完整检查和镜像构建验证。

## 4. 部署

生产配置位于 [`deploy/compose/compose.production.yaml`](deploy/compose/compose.production.yaml)。合并进入 `master` 不会自动上线；master CI 通过后，在 GitHub Actions 中手动运行 `Release environment` 并选择目标环境，其余构建、推送、SCP、SSH、配置生成、容器更新和健康检查由工作流完成。具体步骤见 [`docs/deployment.md`](docs/deployment.md)。

面向真实用户前，必须补齐域名备案、TLS 证书、监控、告警和备份恢复演练，并收紧当前学习环境的网络和凭证策略。仓库不会包含任何真实密钥。

## 5. 常用命令

```bash
make help
make infra-up
make infra-down
make dev-api
make dev-web
make test
make build
make compose-build
```
