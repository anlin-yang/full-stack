# 系统架构与技术方案

## 1. 当前定位

这是一个用于学习并验证完整研发链路的全栈 Demo 基线。当前已经实现身份、博客和系统状态纵向切片；未来可以按真实产品需求加入订单、文件、支付等模块，但当前不为假设需求提前建设复杂基础设施。

核心原则：

- 模块化单体优先，不使用微服务；
- MySQL 是唯一可信业务数据源；
- 本地、CI、生产使用相同迁移和可重复构建方式；
- 构建发生在开发机或 GitHub Runner，ECS 只运行镜像；
- 生产数据放 RDS，不依赖 ECS 本地磁盘；
- 秘密和源码分离；
- 使用 Commit SHA 贯穿代码、镜像和运行版本。

## 2. 生产架构

```text
互联网浏览器
    │ HTTPS 443（HTTP 80 跳转；ACME 验证路径例外）
    ▼
阿里云 ECS / Docker Engine
└── Docker Compose 项目 fullstack-production
    ├── web 容器（Nginx）
    │   ├── /          React SPA 静态文件
    │   ├── /api/*     反向代理到 api:8080
    │   └── /actuator  反向代理健康检查
    │
    └── api 容器（Spring Boot）
        ├── identity 模块
        ├── blog 模块
        ├── system 状态接口
        ├── MyBatis
        ├── Flyway
        └── Spring Session JDBC
              │ VPC 内网 / JDBC
              ▼
        阿里云 RDS MySQL 8.0
```

只有 Web 容器映射宿主机 80、443 端口。80 端口保留 Certbot HTTP-01 验证路径，其余请求以 308 跳转到 `https://anlinyang.com`；443 端口由 Nginx 使用 Let's Encrypt 证书提供站点和 API。生产 Session Cookie 启用 `Secure`。API 的 8080 只暴露给 Docker 内部 `app` 网络，RDS 的 3306 也不通过 ECS 对公网转发。

## 3. 交付架构

```text
开发者
  │ push / PR
  ▼
GitHub Repository
  ├── CI：测试和镜像构建验证
  └── Release environment（手动选择目标）
          │
          ▼
   GitHub-hosted Runner
     ├── 构建 linux/amd64 镜像
     ├── 公网推送 ACR
     ├── SCP deploy/ 到 ECS
     └── SSH 运行 release.sh
          │
          ▼
   ECS 通过 VPC 地址拉取 ACR 镜像并更新容器
```

ACR 保存构建产物，GitHub 保存源码和配置来源，ECS 保存运行状态，RDS 保存持久业务数据。四者职责分离。

## 4. 本地架构

```text
浏览器 http://localhost:5173
    ↓
Vite 开发服务器
    ├── React HMR
    └── /api、/actuator、/v3/api-docs 代理
             ↓
Spring Boot http://localhost:8080
             ↓ JDBC
Docker Desktop 中的 MySQL 8.4
             ↑
Navicat（可选）
```

前端和后端直接在 macOS 运行，便于断点和热更新；只有 MySQL 使用本地 Compose。生产环境则把 Web 和 API 都做成镜像，数据库使用 RDS。

## 5. CI 架构

CI 不连接生产 RDS，也不使用生产密码：

```text
web Runner：Node 24 + pnpm → check
api Runner：Java 21 + Maven → Testcontainers MySQL → verify
images Runner：Buildx → API/Web 镜像构建验证（不推送）
```

Testcontainers 中的 MySQL 是短生命周期测试数据库。测试结束后删除，与开发 MySQL 和生产 RDS 都不共享数据。

## 6. 请求链路

### 系统状态

```text
Browser
→ GET /api/system/status
→ Nginx
→ SystemController
→ SystemMapper 执行数据库探测
→ RDS
→ 返回 status、databaseReady、version、timestamp
```

其中 `version` 来自 CD 写入的 `APP_VERSION`，用于确认线上实际 Commit。

### 注册和登录

```text
Browser 获取 CSRF token
→ 提交注册/登录请求
→ Spring Security / AuthController
→ IdentityService
→ UserAccountMapper
→ app_user

登录成功
→ Spring Session
→ SPRING_SESSION / SPRING_SESSION_ATTRIBUTES
→ 浏览器收到 HttpOnly SESSION Cookie
```

本项目采用同域 Cookie Session，不使用 JWT。Nginx 将页面和 API 放在同一个 Origin 下，减少 CORS、Cookie 和 CSRF 的额外复杂度。

### 创建博客

```text
已登录浏览器获取 CSRF token
→ POST /api/blog/posts
→ Spring Security 校验 Session 与 CSRF
→ BlogController / BlogService
→ 根据登录邮箱查找 author_id
→ BlogPostMapper
→ blog_post
→ 返回创建后的文章并更新“我的文章”列表
```

未登录用户不能创建或查询自己的博客文章。

## 7. 后端模块边界

当前模块：

```text
com.example.fullstack
├── identity
│   ├── api             AuthController、传输对象
│   ├── application     IdentityService、用例和事务
│   ├── domain          UserAccount
│   └── infrastructure  UserAccountMapper
├── blog
│   ├── api             BlogController、请求/响应对象
│   ├── application     BlogService
│   ├── domain          BlogPost
│   └── infrastructure  BlogPostMapper
└── shared
    ├── config          SecurityConfig
    ├── infrastructure  SystemMapper
    └── web             SystemController、异常处理
```

未来业务模块继续使用：

```text
module/
├── api
├── application
├── domain
└── infrastructure
```

只有出现真实能力时才创建模块。模块之间通过公开应用服务协作，不直接访问对方 Mapper。

## 8. 数据模型

### 业务表 `app_user`

| 字段 | 含义 |
| --- | --- |
| `id` | 自增用户主键 |
| `email` | 登录邮箱，唯一索引 |
| `display_name` | 展示名称 |
| `password_hash` | 单向密码摘要，不保存明文 |
| `enabled` | 账号是否可用 |
| `created_at` / `updated_at` | 创建和更新时间 |

### 框架表

- `SPRING_SESSION`：Session 主记录、创建/访问/过期时间和用户名；
- `SPRING_SESSION_ATTRIBUTES`：Session 属性，以外键关联主表；
- `flyway_schema_history`：Flyway 已执行迁移的审计记录。

### 业务表 `blog_post`

| 字段 | 含义 |
| --- | --- |
| `id` | 博客主键 |
| `author_id` | 作者，外键关联 `app_user.id` |
| `title` | 标题，最长 200 字符 |
| `summary` | 摘要，最长 500 字符 |
| `content` | 正文，使用 `LONGTEXT` |
| `created_at` / `updated_at` | 创建和更新时间 |

`(author_id, created_at)` 索引用于按作者倒序查询文章。

为什么需要分表：用户是长期业务实体；Session 是短期登录状态，一个用户可在不同设备产生多条 Session；Session 属性具有一对多结构；迁移历史属于数据库结构管理，生命周期和含义都不同。

## 9. 环境与配置

| 环境 | 应用位置 | 数据库 | 配置来源 |
| --- | --- | --- | --- |
| local | macOS 上的 Vite/Spring Boot | Docker MySQL 8.4 | `.env`、默认值、IDE 环境变量 |
| CI | GitHub 临时 Runner | Testcontainers MySQL 8.4 | Workflow 和测试配置 |
| production | ECS Docker 容器 | RDS MySQL 8.0 | GitHub production Variables/Secrets → `.env.production` |

代码仓库保存配置结构和默认开发值，不保存生产密码。Vite 环境变量会进入浏览器产物，因此不得放服务端 Secret。

## 10. 网络边界

| 通信 | 地址类型 | 原因 |
| --- | --- | --- |
| 浏览器 → ECS | 公网 | 用户位于云外 |
| GitHub Runner → ACR | ACR 公网地址 | Runner 不在阿里云 VPC |
| GitHub Runner → ECS | ECS 公网 SSH | 当前 CD 通过 SSH/SCP |
| ECS → ACR | ACR VPC 地址 | 云内拉取镜像 |
| ECS → RDS | RDS 内网地址 | 数据库不经公网 |
| web → api | Docker 服务名 `api` | 同一个 Compose 私有网络 |

## 11. Docker 和 Compose 的关系

Docker Engine 管理单个镜像、容器和网络。Compose 读取 [`../deploy/compose/compose.production.yaml`](../deploy/compose/compose.production.yaml)，一次性描述并管理整个应用：

- `api`、`web` 两个服务；
- `app` 网络；
- 环境变量；
- 80 端口；
- API 健康检查；
- 内存限制；
- 日志轮转；
- 重启策略。

Compose 没有取代 Docker，它通过 Docker API 创建这些对象。

## 12. 安全边界

- 数据库使用独立应用账号，不使用 RDS 高权限管理员；
- RDS 密码、ACR 密码和 SSH 私钥保存在 GitHub Secrets；
- `.env.production` 权限为 `600`；
- API 8080 不映射公网；
- 密码只保存摘要；
- Session Cookie 为 HttpOnly、SameSite=Lax，生产配置要求 Secure；
- 生产禁用 Swagger 和 OpenAPI 文档；
- 健康接口不展示内部组件详情。

当前仍是学习环境：HTTP、RDS 公网白名单和公网 SSH 策略需要在真实产品上线前收紧。

## 13. 数据库演进

- 所有结构变化新增 Flyway migration；
- 已在共享环境执行的 migration 不再修改；
- 生产禁用 `flyway clean`；
- 应用回滚不自动回滚 SQL；
- 删除列/表采用扩展—兼容—收缩；
- RDS 自动备份不能替代 migration 的向后兼容设计。

## 14. 当前没有引入的能力

OSS、短信、支付和真实业务模块尚未实现。Redis、消息队列、搜索、微服务和 Kubernetes 也未引入。它们应在出现明确需求后通过适配器或独立模块加入，而不是作为“全栈项目标配”提前增加成本。

## 15. 演进方向

1. 完成域名、HTTPS 和生产登录验收；
2. 增加日志、监控、告警和备份恢复演练；
3. 使用 IaC、cloud-init、RAM 角色实现自动化换机；
4. 资源允许时引入负载均衡和无中断发布；
5. 有真实需求后扩展首个业务模块；
6. 运维负担增加时评估 SAE，而不是直接跳到 Kubernetes。
