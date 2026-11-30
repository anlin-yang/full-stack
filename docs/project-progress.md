# 项目进度与恢复指南

> 最后整理日期：2026-11-30
> 最近一次已验证的 CI：2026-07-30
> 目标：建立 Java + React 的完整研发流程，并发布一个可通过公网访问的网站 Demo。

## 1. 当前结论

| 链路 | 状态 | 说明 |
| --- | --- | --- |
| 本地开发环境 | 已跑通 | 2026-11-30 重新启动 React/Vite、Spring Boot 和 Docker MySQL，前端代理接口返回 `UP` 和 `databaseReady: true`。 |
| 最小全栈功能 | 已完成 | 页面可读取系统状态，支持注册、登录、退出和读取当前用户。 |
| 本地数据库迁移 | 已跑通 | Spring Boot 启动时由 Flyway 管理 MySQL 表结构。 |
| 自动化测试与构建 | 已跑通 | 前端检查、后端 Testcontainers 集成测试和 Docker 镜像构建均成功。 |
| GitHub CI | 已跑通 | PR 和合并到 `main` 后的 CI 都曾完整成功。 |
| 生产发布配置 | 已准备模板 | ACR、ECS、生产 Compose、发布、回滚和冒烟测试脚本已经存在。 |
| GitHub CD 实际运行 | 尚未跑通 | `Release production` 没有运行记录。 |
| 公网 Demo | 尚未完成 | 尚未验证公网地址、域名、HTTPS 和生产数据库。 |

“已跑通”表示过去曾实际验证成功，不代表服务现在仍在运行。电脑重启或较长时间未开发后，需要按本文的恢复步骤重新检查。

## 2. 已确定的技术方案

### 前端

- React 19、TypeScript、Vite；
- pnpm 管理依赖；
- Vitest 和 Testing Library 负责当前单元测试；
- Playwright 已有基础测试文件，但尚未接入 GitHub CI；
- 本地开发端口为 `5173`；
- 生产镜像由 Node 构建，再由 Nginx 提供静态页面和反向代理。

### 后端

- Eclipse Temurin JDK 21；
- Spring Boot 4 模块化单体；
- MyBatis 访问数据库；
- Flyway 管理数据库结构；
- Cookie Session、Spring Security 和 CSRF；
- OpenAPI / Swagger UI；
- 本地开发端口为 `8080`。

### 数据库与容器

- 本地 MySQL 8.4 运行在 Docker Desktop 中；
- 本地前端和后端直接运行在 macOS 中；
- Testcontainers 仅在后端集成测试时创建临时 MySQL，测试结束后自动销毁；
- 前后端都已有多阶段 Dockerfile。

## 3. 本地请求链路

```text
浏览器 http://localhost:5173
        ↓
Vite 开发服务器
        ↓ /api 代理到 localhost:8080
Spring Boot API
        ↓ MyBatis / JDBC
Docker 中的 MySQL 8.4
```

Flyway 不是独立服务。它随 Spring Boot 启动，连接 MySQL，检查并执行尚未应用的数据库迁移。

## 4. 已完成的最小业务闭环

仓库目前包含以下纵向链路：

- 前端读取 `/api/system/status`；
- 后端确认应用和数据库状态；
- 用户注册；
- 用户登录和退出；
- Session 持久化；
- 读取当前登录用户；
- Flyway 创建业务表和 Session 表；
- MyBatis 读写 MySQL。

本地曾验证前端页面显示“系统与数据库已连接”，后端返回：

```json
{
  "status": "UP",
  "databaseReady": true,
  "version": "dev"
}
```

## 5. CI 当前流程

CI 是 **Continuous Integration（持续集成）**。配置文件是 `.github/workflows/ci.yml`。

触发条件：

- 创建或更新 Pull Request；
- 提交进入 `main` 分支。

一轮 CI 包含三个 Job：

```text
                 ┌─ web ──────────────────────────┐
代码提交或 PR ───┤                                 ├─ images ── CI 成功
                 └─ api ──────────────────────────┘
```

### `web`

1. 检出代码；
2. 安装 pnpm 11.9 和 Node.js 24；
3. 使用锁文件安装依赖；
4. 执行 TypeScript 类型检查；
5. 执行 Vitest 单元测试；
6. 执行 Vite 生产构建。

### `api`

1. 检出代码；
2. 安装 Temurin JDK 21；
3. 执行 Maven `verify`；
4. Testcontainers 创建临时 MySQL 8.4；
5. Flyway 从空库执行迁移；
6. 测试数据库状态、注册、登录和 Session；
7. 测试结束后销毁临时数据库。

### `images`

`web` 和 `api` 都成功后才执行：

1. 构建后端 Docker 镜像；
2. 构建前端 Nginx Docker 镜像；
3. 只验证镜像能够构建，`push: false`，不会发布或部署。

已经实际成功的记录：

- 初始化代码推送到 `main`：CI 成功；
- PR #1：CI 成功；
- PR #1 合并到 `main`：CI 成功；
- 最近一次已验证提交：`8645b22e4657e8fc301326b1c7b10faef056a6db`；
- 运行记录：https://github.com/anlin-yang/full-stack/actions/runs/30555164994

## 6. CD 当前状态

CD 在本项目中采用 **Continuous Delivery（持续交付）** 模式。生产发布需要在 GitHub Actions 中手动触发 `Release production`，不会在 CI 成功后自动上线。

已经准备的内容：

- `.github/workflows/release.yml`；
- 前后端生产 Dockerfile；
- 阿里云 ACR 登录和镜像推送步骤；
- ECS 上的生产 Docker Compose；
- ECS 发布脚本；
- 健康检查和冒烟测试；
- 回滚脚本；
- GitHub `production` Environment 设计。

尚未实际验证的内容：

- `Release production` 尚无 GitHub Actions 运行记录；
- ACR 登录和镜像推送；
- ECS SSH 连接和容器部署；
- 生产 MySQL / RDS 连接；
- 公网访问；
- 域名、DNS 和 HTTPS；
- 真实环境的发布后检查与回滚。

因此当前状态是：**CI 已通，CD 只有配置模板，公网 Demo 尚未上线。**

## 7. 下次恢复工作的起点

### 7.1 先同步代码状态

2026-11-30 已从最新 `origin/main` 创建验证分支：

```text
codex/verify-ci-and-progress
```

下次开始开发前先检查当前分支和工作区，再同步 `main`：

```bash
git status
git fetch origin
git switch main
git pull --ff-only origin main
```

切换前必须确认工作区没有尚未提交的个人修改。

### 7.2 恢复本地环境

首次或依赖发生变化时：

```bash
cp .env.example .env
make bootstrap
```

日常启动使用三个终端：

```bash
make infra-up
make dev-api
make dev-web
```

然后检查：

- 前端：http://localhost:5173
- API：http://localhost:8080/api/system/status
- Swagger：http://localhost:8080/swagger-ui.html
- 健康检查：http://localhost:8080/actuator/health

### 7.3 重新验证本地基线

```bash
make test
make build
make compose-build
```

完成后，在浏览器中验证页面、注册、退出和重新登录。

### 7.4 继续完成公网 Demo

需要先明确或准备以下资源：

- 可用的云服务器，现有方案为阿里云 ECS；
- 生产数据库，现有正式方案为阿里云 RDS MySQL；
- 阿里云 ACR 镜像仓库；
- 域名、DNS 和 TLS 证书；
- GitHub `production` Environment；
- ACR 与 ECS 所需 GitHub Secrets。

首次公网验收应完成：

```text
手动触发 Release production
→ 镜像推送 ACR
→ ECS 拉取并启动前后端容器
→ 后端连接生产数据库并执行 Flyway
→ 健康检查和冒烟测试通过
→ 通过 HTTPS 公网地址打开页面
→ 注册、退出、重新登录成功
```

之后再修改一处可见页面文案，通过“功能分支 → PR → CI → 合并 main → 手动发布”完成第二次发布，证明研发流程可以重复使用。

## 8. 关键文档

- 技术方案：`全栈技术方案.md`；
- 本地环境：`docs/local-development.md`；
- 架构约定：`docs/architecture.md`；
- 生产部署：`docs/deployment.md`；
- CI：`.github/workflows/ci.yml`；
- CD：`.github/workflows/release.yml`。
