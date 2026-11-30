# Full Stack Starter

这是依据 [`全栈技术方案.md`](./全栈技术方案.md) 落地的全栈基线：React + Vite + TypeScript、Java 21 + Spring Boot 4.0、MyBatis、Flyway、MySQL 8.4、Cookie Session、OpenAPI、Docker、Nginx 和 GitHub Actions。

仓库内已经包含一个最小纵向切片：页面读取后端健康状态、注册/登录/退出、读取当前用户，数据由 Flyway 建表并经 MyBatis 写入 MySQL。它不是业务产品模板，而是后续按业务模块扩展的可靠起点。

当前已完成内容、实际验证记录、尚未跑通的环节以及下次恢复工作的入口，见 [`docs/project-progress.md`](docs/project-progress.md)。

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
- GitHub Actions 对 PR/main 执行完整检查和镜像构建验证。

## 4. 部署

生产配置模板位于 [`deploy/compose/compose.production.yaml`](deploy/compose/compose.production.yaml)，部署步骤、ACR Secrets、首次 ECS 初始化、发布和回滚见 [`docs/deployment.md`](docs/deployment.md)。

首次真实上线前，必须补齐域名备案、TLS 证书、RDS、OSS、ACR、GitHub Environment 审批、监控、告警和备份恢复演练。仓库不会包含任何真实密钥。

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
