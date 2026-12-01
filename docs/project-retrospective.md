# 项目全流程复盘

> 整理日期：2026-12-01
>
> 当前里程碑：本地开发、CI、ACR 镜像交付、ECS 部署和 RDS 连接已经形成可重复的完整闭环。

## 1. 项目目标

这个仓库不是某个具体产品的最终形态，而是一套可以继续生长的全栈基线。当前业务闭环刻意保持很小：

- React 页面读取系统与数据库状态；
- 用户可以注册、登录、退出并读取当前身份；
- Spring Boot 使用 MyBatis 访问 MySQL；
- Flyway 管理表结构；
- Session 持久化到 MySQL；
- 同一份代码能够在本地、CI 和阿里云生产环境运行。

学习目标不是“把工具装起来”，而是理解一段代码如何经过测试、构建、交付和运行，最终变成公网可访问的服务。

## 2. 最终形成的完整链路

```text
开发者本机
  └─ Git push / Pull Request
       ↓
GitHub 仓库
  ├─ CI：web、api、images
  └─ 手动触发 Release production
       ↓
GitHub-hosted Runner
  ├─ 构建 API/Web 镜像
  ├─ 通过公网地址推送 ACR
  ├─ 通过 SCP 上传 deploy 目录
  └─ 通过 SSH 调用 ECS 发布脚本
       ↓
阿里云 ECS
  ├─ 通过 ACR VPC 地址拉取镜像
  ├─ Docker Compose 管理 api/web 容器
  └─ 通过 VPC 内网连接 RDS MySQL
```

这条链路已经在提交 `8f47cba7a8ecafbd9a88dc2dbcf8ab4bfe8bb7e9` 上完成首次自动生产发布：

- [CI 运行记录](https://github.com/anlin-yang/full-stack/actions/runs/46607380769)；
- [CD 运行记录](https://github.com/anlin-yang/full-stack/actions/runs/46607666535)；
- 发布后 `/api/system/status` 返回 `UP`、`databaseReady: true` 和上述 Commit SHA；
- API 容器健康，Web 容器通过 80 端口提供服务；
- ECS 上自动生成的 `.env.production` 权限为 `600`。

## 3. 实施过程

### 3.1 确定技术基线

项目首先确定了 React + TypeScript 前端、Java 21 + Spring Boot 模块化单体、MyBatis、Flyway 和 MySQL 的组合。第一阶段没有引入微服务、Kubernetes、Redis、消息队列等设施，因为它们并不解决当前 Demo 的真实问题。

本地运行方式也有意保持清晰：React 和 Spring Boot 直接在开发机运行，MySQL 由 Docker Compose 提供。这样既方便 IDE 调试，又能学习容器和数据库，而不是把所有东西过早装进容器。

### 3.2 完成最小业务闭环

后端实现了 `identity` 模块和系统状态接口，前端实现了注册、登录、退出和状态展示。数据库目前只有首个业务表和 Session 相关表：

| 表 | 所有者 | 用途 |
| --- | --- | --- |
| `app_user` | 应用业务 | 用户邮箱、显示名称、密码摘要、启用状态和时间字段 |
| `blog_post` | 应用业务 | 登录用户创建的博客标题、摘要、正文和作者关联 |
| `SPRING_SESSION` | Spring Session | 登录 Session 主记录、过期时间和用户标识 |
| `SPRING_SESSION_ATTRIBUTES` | Spring Session | Session 中序列化的属性，与主记录级联删除 |
| `flyway_schema_history` | Flyway | 记录已执行的迁移版本、校验和与执行结果 |

`information_schema` 和 `performance_schema` 是 MySQL 的系统 Schema，不属于本项目业务表。应用账号看得到它们的名字，并不代表拥有浏览其中所有内容的权限。

### 3.3 建立 CI

CI 分成 `web`、`api` 和 `images` 三个 Job：

- `web` 安装锁定依赖并执行前端检查、测试和生产构建；
- `api` 执行 Maven `verify`，包含基于 Testcontainers MySQL 的集成测试；
- `images` 在前两项成功后验证两个生产 Dockerfile 都能构建。

Pull Request 阶段用 CI 在合并前发现问题；提交进入 `master` 后再次运行同一套检查，验证主分支最终状态。CI 中的镜像只构建、不推送，因此不会改变生产环境。

### 3.4 准备阿里云运行环境

阿里云侧逐步建立了：

- ACR 命名空间及 `fullstack-api`、`fullstack-web` 两个私有镜像仓库；
- Ubuntu ECS，并安装 Docker Engine、Compose Plugin、curl 和 CA 证书；
- RDS MySQL、`fullstack` 数据库和独立应用账号；
- ECS 到 ACR、RDS 的 VPC 内网链路；
- GitHub `production` Environment 的 Variables 与 Secrets。

在自动化之前，两个 `linux/amd64` 镜像先由本机手动构建并推送 ACR，再从 ECS 拉取，证明了架构、凭证、网络和镜像本身都可用。随后又手动运行生产 Compose 和发布脚本，先把运行链路跑通，再自动化它。

### 3.5 建立 CD

CD 采用 Continuous Delivery：合并代码不会直接上线，生产发布由 `workflow_dispatch` 手动触发。这样保留了明确的生产操作边界，同时把触发之后的重复操作全部自动化。

自动 CD 做了以下事情：

1. 临时 Runner checkout 指定提交；
2. 构建 `linux/amd64` API/Web 镜像；
3. 使用 Commit SHA 标记并推送 ACR；
4. 通过 SSH 在 ECS 准备 `/opt/fullstack`；
5. 通过 SCP 将本次提交中的 `deploy` 目录上传到 ECS；
6. 通过环境变量把镜像地址、版本和数据库配置交给发布脚本；
7. 发布脚本在 ECS 原子生成权限为 `600` 的 `.env.production`；
8. 拉取镜像，先启动 API 并等待健康，再启动 Web；
9. 通过 Nginx 入口执行健康检查，失败时输出日志并停止发布。

## 4. 重要方案决策

### 4.1 构建与运行分离

Maven、Node.js 和 Buildx 在 GitHub Runner 上工作；ECS 只负责拉取并运行已经构建好的镜像。这样 ECS 不需要源码和完整构建工具，服务器负担更小，产物也更容易追踪。

### 4.2 公网推送、内网拉取

GitHub Runner 位于阿里云 VPC 外部，所以使用 `ACR_REGISTRY` 公网地址推送。ECS 位于 VPC 内部，所以使用 `ACR_PULL_REGISTRY` 专有网络地址拉取。同一镜像仓库通过两个网络入口服务不同位置的客户端。

### 4.3 配置模板与秘密分离

仓库保存 Compose、脚本和 `.env.production.example`，但不保存实际密码。普通配置放 GitHub Environment Variables，密码和 SSH 私钥放 Secrets。发布时 Runner 将它们作为进程环境变量传给 ECS，由脚本生成实际 `.env.production`。

因此新 ECS 不需要人工从旧服务器复制该文件；只要完成机器前置条件，CD 能重新生成它。这个设计同时解决了秘密泄露和机器配置漂移问题。

### 4.4 使用不可变版本

生产镜像使用完整 Commit SHA，而不是 `latest`。线上状态接口也返回同一个版本。由此可以从运行中的容器反查代码，也可以使用上一版镜像回滚。

### 4.5 单实例替换

当前 ECS 资源有限，不适合新旧 API 长时间并存。发布脚本先替换 API、等待健康，再替换 Web，接受很短的发布窗口。未来需要无中断发布时，应升级资源或使用负载均衡、SAE 等平台能力。

## 5. 关键问题及解决

| 问题 | 原因 | 解决或结论 |
| --- | --- | --- |
| Navicat 打开 `performance_schema` 返回 1044 | `fullstack` 应用账号没有系统性能 Schema 权限 | 属于最小权限的正常表现；业务只使用 `fullstack` Schema |
| 不理解 `docker buildx build` 最后的 `.` | `.` 是构建上下文，不是 Dockerfile 文件名 | API 使用 `api` 上下文；Web Dockerfile 需要同时读取 `web` 和 `deploy/nginx`，所以使用仓库根目录 `.` |
| ECS 下载 Docker GPG key 时连接被重置 | 到 Docker 下载站点的临时网络问题 | 重试后成功；下载的是仓库签名公钥，不是把 Docker 安装到 keyrings |
| RDS 使用 `--ssl-mode=REQUIRED` 失败 | 当前 RDS 实例没有启用 SSL，而客户端强制要求 | 内网验证阶段改为 `DISABLED`；真正公网生产连接应启用并验证 TLS |
| 首次发布出现 `curl: (56) Connection reset by peer` | Web/Nginx 容器刚启动，端口已建立但服务尚未完全就绪 | 发布脚本增加重试，并在超时后输出 Web 日志 |
| 担心 `.env.production` 不在 Git 导致换机困难 | 早期方案要求服务器预先存在文件 | CD 改为由 GitHub Variables/Secrets 自动生成，旧文件只用于当前机器回滚 |
| 误以为 SCP 从本机上传 | Actions 中 SCP 的源端容易混淆 | 源端是 checkout 代码后的临时 Runner，上传内容与本次 Commit 一致 |

## 6. 当前已完成与未完成

已完成：

- 本地开发、数据库迁移和最小身份业务；
- PR/master CI；
- ACR 镜像构建、推送和 ECS 内网拉取；
- ECS Docker Compose 生产运行；
- RDS 内网连接和 Flyway 迁移；
- GitHub Actions 自动生产发布；
- 版本追踪、健康检查和上一版配置保留。

仍需后续完成：

- 域名、备案与 HTTPS；
- 在 HTTPS 下验证生产登录 Cookie；
- 收紧 RDS 公网白名单和 SSH 暴露面；
- 监控、告警、RDS 备份恢复演练；
- 自动化创建和迁移 ECS；
- 验证真实的应用回滚演练；
- 根据实际产品需求增加业务模块、OSS、短信或支付。

## 7. 文档导航

- 系统组成和请求链路：[`architecture.md`](architecture.md)
- CI 原理和实现：[`ci-guide.md`](ci-guide.md)
- CD 原理和实现：[`cd-guide.md`](cd-guide.md)
- 生产操作手册：[`deployment.md`](deployment.md)
- 概念和排错：[`concepts-and-troubleshooting.md`](concepts-and-troubleshooting.md)
- 本地开发：[`local-development.md`](local-development.md)
