# Full Stack Starter

依据 [`全栈技术方案.md`](./全栈技术方案.md) 与 [`docs/engineering-standard.md`](docs/engineering-standard.md) 落地的全栈项目模板：React + Vite + TypeScript、Java 21 + Spring Boot 4.0、MyBatis、Flyway、MySQL 8.4、Cookie Session、Docker、Nginx 和 GitHub Actions。OpenAPI 客户端生成链路已完成方案设计，列入下一阶段计划。

仓库内包含两个纵向切片：页面读取后端健康状态、注册/登录/退出、读取当前用户，以及登录后创建并查看自己的博客文章。数据由 Flyway 建表并经 MyBatis 写入 MySQL。

本地开发、GitHub CI、阿里云 ACR、ECS、RDS 和手动触发的自动 CD 已形成完整闭环。实际验证记录见 [`docs/project-progress.md`](docs/project-progress.md)。

## 目录结构

```text
.
├── server/                 后端：Spring Boot 模块化单体
├── clients/                前端：pnpm workspace
│   ├── apps/admin/         管理端（app / modules / shared）
│   └── packages/           shared-types / api-client / utils / config
├── contracts/              OpenAPI 契约与错误码字典
├── deploy/                 Compose、Nginx、发布回滚脚本
├── docs/                   架构、规范、部署与排错
├── scripts/                边界校验、OpenAPI 导出
├── AGENTS.md               AI 编码规约
└── Makefile                统一命令入口
```

前端按业务域组织：`modules/<域>/{routes,pages,components,hooks,api,index}`，跨端类型与请求底盘放在 `clients/packages/`。

## 文档导航

| 文档 | 适合解决的问题 |
| --- | --- |
| [`docs/engineering-standard.md`](docs/engineering-standard.md) | 目录规范、边界规则、命名与演进路线（**新人先读**） |
| [`AGENTS.md`](AGENTS.md) | 给 AI 编码助手的可执行规约 |
| [`docs/project-retrospective.md`](docs/project-retrospective.md) | 从技术选型到 CI/CD 跑通的全过程与复盘 |
| [`docs/architecture.md`](docs/architecture.md) | 本地、CI、ACR、ECS、RDS 如何组成完整系统 |
| [`docs/ci-guide.md`](docs/ci-guide.md) | CI 中 `web`、`api`、`images` Job 的设计 |
| [`docs/cd-guide.md`](docs/cd-guide.md) | 镜像如何从 Runner 到 ACR，再部署到 ECS |
| [`docs/deployment.md`](docs/deployment.md) | 发布、验收、日志、回滚、换机和生产检查 |
| [`docs/concepts-and-troubleshooting.md`](docs/concepts-and-troubleshooting.md) | Docker、Compose、SCP、CA、RDS SSL 等概念与排错 |
| [`docs/todo.md`](docs/todo.md) | HTTPS、域名、迁移、安全与工程优化待办 |
| [`docs/local-development.md`](docs/local-development.md) | 在开发机安装、启动和调试项目 |
| [`全栈技术方案.md`](./全栈技术方案.md) | 长期技术边界、取舍与演进方向 |

## 1. 本机要求

- Git
- Eclipse Temurin JDK 21
- Node.js 24 LTS（Node.js 22 LTS 也可）
- Corepack / pnpm 11
- Docker Desktop（含 Docker Compose）

```bash
cp .env.example .env
make bootstrap
```

`make bootstrap` 会检查版本并安装前端依赖，不会自动安装系统软件。macOS 的推荐安装方式见 [`docs/local-development.md`](docs/local-development.md)。

## 2. 日常开发

```bash
make infra-up   # 启动 MySQL
make dev-api    # 后端 8080
make dev-web    # 前端 5173
```

访问：

- 前端：http://localhost:5173
- API：http://localhost:8080/api/system/status
- Swagger UI：http://localhost:8080/swagger-ui.html
- Actuator：http://localhost:8080/actuator/health

前端由 Vite 将 `/api`、`/actuator`、`/v3/api-docs` 代理到后端，Cookie、CSRF 与生产同域模型一致。

## 3. 验证与构建

```bash
make test              # 边界校验 + 后端 verify + 前端 check
make check-boundaries  # 模块边界校验
make build             # 前后端生产产物
make compose-build     # 验证生产镜像
```

- 后端单元测试 JUnit Jupiter，集成测试 Testcontainers + MySQL 8.4.10，从空库执行 Flyway；
- 前端 Vitest + Testing Library，E2E 使用 Playwright；
- `server` 与 `clients/apps/admin` 的 Dockerfile 均为多阶段构建。

## 4. 部署

生产配置位于 [`deploy/compose/compose.production.yaml`](deploy/compose/compose.production.yaml)。合并进 `master` 不会自动上线；master CI 通过后，在 GitHub Actions 手动运行 `Release environment` 并选择目标环境，其余构建、推送、SCP、SSH、容器更新与健康检查由工作流完成。详见 [`docs/deployment.md`](docs/deployment.md)。

面向真实用户前，必须补齐域名备案、TLS、监控告警与备份恢复演练，并收紧网络和凭证策略。仓库不包含任何真实密钥。

## 5. 常用命令

```bash
make help
make infra-up
make infra-down
make dev-api
make dev-web
make test
make check-boundaries
make build
make compose-build
```
