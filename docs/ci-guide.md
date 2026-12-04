# CI 设计与实现详解

## 1. CI 在本项目中的职责

CI（Continuous Integration，持续集成）的目标是：每次准备合并代码时，都用一台干净的临时机器重新证明代码能够安装依赖、编译、测试并构建生产镜像。

CI 不负责部署生产环境，也不把镜像推送到 ACR。它回答的是：**这个 Commit 是否具备成为可交付版本的基本质量？**

配置文件：[`../.github/workflows/ci.yml`](../.github/workflows/ci.yml)

## 2. 触发条件

```yaml
on:
  pull_request:
  push:
    branches: [master]
```

- 创建 PR、向 PR 分支继续推送、目标分支更新时，GitHub 会运行 PR CI；
- Commit 进入 `master` 后再次运行 push CI；
- 普通功能分支仅 `git push`、但没有 PR 时，当前配置不会触发。

PR CI 检查“准备合并的组合”；master CI 检查“最终进入主分支的结果”。两次看似相似，但检查的 Git 引用和时机不同，不能简单视为无意义重复。

## 3. GitHub-hosted Runner

`runs-on: ubuntu-24.04` 表示 GitHub 为每个 Job 提供一个临时 Ubuntu Runner。可以把它理解为一台按任务创建的临时虚拟机：

1. Job 开始时得到干净环境；
2. Action 安装或选择所需工具；
3. checkout 仓库代码；
4. 执行命令；
5. Job 结束后环境被回收。

不同 Job 默认不共享本地文件系统，因此 `web` 构建出的文件不会自动出现在 `api` 或 `images` 中。需要跨 Job 传递文件时应使用 Artifact；本项目的 `images` 会自行 checkout 和重新构建，所以不需要 Artifact。

## 4. 三个 Job

```text
                   ┌─ web ──┐
Pull Request/master ─┤        ├─ images ── CI 成功
                   └─ api ──┘
```

### 4.1 `web`

主要步骤：

1. `actions/checkout`：把目标 Commit 下载到 Runner；
2. `pnpm/action-setup`：安装指定 pnpm；
3. `actions/setup-node`：使用 Node.js 24，并启用 pnpm 缓存；
4. `pnpm install --frozen-lockfile`：严格按锁文件安装依赖；
5. `pnpm check`：执行前端定义的类型检查、测试和生产构建。

`--frozen-lockfile` 防止 CI 悄悄修改依赖解析结果。若 `package.json` 与锁文件不一致，CI 应失败并要求开发者在本地明确更新锁文件。

### 4.2 `api`

主要步骤：

1. checkout；
2. `actions/setup-java` 配置 Temurin JDK 21 和 Maven 缓存；
3. `./server/mvnw -B -ntp verify`。

Maven `verify` 不只是编译。它会运行 JUnit 和集成测试。数据库集成测试使用 Testcontainers 创建临时 MySQL，并验证：

- Flyway 能从空库完整迁移；
- MyBatis SQL 与 MySQL 真实行为兼容；
- 系统状态、注册、登录和 Session 链路可用；
- 测试结束后数据库容器销毁，不保留 CI 数据。

### 4.3 `images`

`needs: [web, api]` 表示只有前两项全部成功才运行。它会：

- 配置 Docker Buildx；
- 以 `server` 为上下文构建 API 镜像；
- 以仓库根目录为上下文、指定 `clients/apps/admin/Dockerfile` 构建 Web 镜像；
- 使用 GitHub Actions Cache 加速后续构建；
- 设置 `push: false`，只验证、不发布。

这个 Job 很重要，因为“源码测试通过”不等于“Dockerfile 一定能构建”。COPY 路径、基础镜像、构建上下文或 Nginx 配置错误，只有真实构建镜像才能发现。

## 5. 构建上下文为什么不同

API：

```yaml
context: server
```

`server/Dockerfile` 只需要后端 Maven 工程，所以构建上下文可以限制在 `server`。

Web：

```yaml
context: .
file: clients/apps/admin/Dockerfile
```

这里 `file` 指定要执行的 Dockerfile，最后的 `.`/`context` 指 Docker 构建期间可以读取的文件范围。Web 镜像既需要 `clients` workspace，也需要 `deploy/nginx/default.conf`，因此必须使用同时包含二者的仓库根目录。

构建上下文不是“要执行的文件”，而是发送给 BuildKit 的输入目录。

## 6. CI 与 CD 的边界

| 能力 | CI | CD |
| --- | --- | --- |
| 前后端检查与测试 | 是 | 不重复执行完整测试 |
| 验证 Dockerfile | 是 | 是，构建正式产物 |
| 推送 ACR | 否 | 是 |
| 连接 ECS | 否 | 是 |
| 修改生产容器 | 否 | 是 |
| 使用生产 Secrets | 否 | 是 |

CI 失败时不应进入生产发布。当前 CD 是手动触发，因此操作者应选择已经通过 master CI 的 Commit。

## 7. 如何查看结果

在 GitHub 仓库的 Actions → CI 中：

- Summary 显示 Job 依赖图和总体结论；
- 点击 `web`、`api`、`images` 查看每一步日志；
- Job Summary 中会展示 Vitest 报告；
- Annotations 会展示 warning 和代码定位。

首次 CD 自动化提交对应的 CI 证据：

- Commit：`8f47cba7a8ecafbd9a88dc2dbcf8ab4bfe8bb7e9`；
- [Actions 运行记录](https://github.com/anlin-yang/full-stack/actions/runs/46607380769)；
- `web`、`api`、`images` 均成功。

## 8. 常见失败

### 锁文件失败

原因通常是修改了 `package.json`，但没有提交同步更新的 `pnpm-lock.yaml`。在 `web` 目录重新安装依赖并检查 diff。

### Testcontainers 无法启动

先区分本地还是 GitHub Runner。本地需要 Docker Desktop 正常运行；GitHub-hosted Runner 已提供 Docker。查看失败日志中是镜像拉取、容器启动还是测试本身失败。

### Dockerfile COPY 找不到文件

检查 `context`。Dockerfile 只能 COPY 构建上下文以内的文件，不能通过 `../` 读取上下文外部内容。

### GitHub Actions Node.js 弃用警告

这通常来自某个 Action 自身打包使用的 Node runtime，并不等同于项目的 Node 版本错误。先检查 Action 是否有支持新 runtime 的版本；只有 warning 时不会导致当前 Job 失败，但应在上游发布新版后升级。

### `images` 没有运行

查看 `web` 和 `api` 是否全部成功。由于 `needs` 依赖，任一前置 Job 失败，`images` 会被跳过。

## 9. 后续改进

- 将 Playwright 关键路径接入 CI；
- 为 master 设置 Branch protection，要求 CI 必须通过才能合并；
- 增加依赖漏洞和容器镜像扫描；
- 对 Action 使用固定 Commit SHA，降低供应链风险；
- 根据测试规模决定是否上传覆盖率或测试报告 Artifact；
- 评估让 CD 只发布明确选择且已通过 CI 的 Commit。
