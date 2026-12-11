# 核心概念与问题排查

这份文档记录项目实施过程中最容易混淆的概念和实际遇到的问题。操作步骤以 [`deployment.md`](deployment.md) 为准，CI/CD 实现分别见 [`ci-guide.md`](ci-guide.md) 和 [`cd-guide.md`](cd-guide.md)。

## 1. Docker 基本对象

### Image 与 Container

- Image（镜像）是只读模板，包含应用、运行时和文件系统；
- Container（容器）是镜像的一次运行实例；
- 一个镜像可以启动多个容器；
- 删除容器不会删除镜像，删除镜像也不等于删除仓库中的远程版本。

可以把镜像理解为安装包/快照，把容器理解为正在运行的进程及其隔离环境。

### Dockerfile

Dockerfile 是构建镜像的说明书。多阶段构建可以在较大的构建镜像中编译，再只把最终产物复制到较小的运行镜像。

### Build context 与最后的 `.`

```bash
docker buildx build --file clients/apps/admin/Dockerfile .
```

- `--file clients/apps/admin/Dockerfile`：选择构建说明书；
- 最后的 `.`：把当前目录作为构建上下文；
- Dockerfile 的 `COPY` 只能读取构建上下文内的文件。

本项目 Web 镜像需要 `clients/` workspace 和 `deploy/nginx/`，因此使用仓库根目录；API 只需要 `server/`，因此可以把上下文限制为 `server`。

### Docker Compose

Compose 用 YAML 描述一组容器应该如何协作，包括：

- 使用什么镜像；
- 环境变量；
- 端口；
- 网络；
- Volume；
- 健康检查；
- 重启策略和依赖顺序。

它最终仍调用 Docker Engine 创建网络和容器。Docker 是底层运行能力，Compose 是多容器应用的声明和批量管理工具。

## 2. Registry、Namespace 与 Repository

ACR 是 Container Registry，即远程镜像仓库服务：

```text
ACR 实例地址
└── namespace: anlin-fullstack
    ├── repository: fullstack-api
    │   ├── tag: manual-74bbb8e
    │   └── tag: <commit-sha>
    └── repository: fullstack-web
        ├── tag: manual-74bbb8e
        └── tag: <commit-sha>
```

- Namespace 用于组织、隔离仓库名称；
- Repository 保存同一个应用/组件的不同镜像版本；
- Tag 是易读版本标签；
- Digest 是镜像内容的不可变哈希标识。

Docker Desktop 的 Images 是本机缓存；ACR 是远程存储。`docker push` 上传本地镜像，`docker pull` 把远程镜像下载到当前 Docker Engine。Containers 只存在于运行它们的 Docker 主机上，不会被“推送到 ACR”。

ACR 控制台中的“本地仓库”不是指开发者本地电脑，而是指镜像内容直接存储在当前 ACR 实例中；它区别于从其他 Registry 自动同步的远程/加速类仓库。本项目由 GitHub Actions 主动 push，所以选择本地仓库类型。

## 3. ECS、RDS 与 VPC

- ECS 是运行 Docker 容器的云服务器；
- RDS 是托管 MySQL 服务，其计算、存储、备份和维护独立于 ECS；
- VPC 是云上的私有网络；
- 公网地址供互联网客户端访问，VPC 地址只在相应云网络内使用。

生产 API 通过 RDS 内网域名连接数据库。即使 ECS 损坏，RDS 数据仍独立存在；新 ECS 只需恢复网络权限、配置和容器。

RDS 的 CPU/内存配置指承载 MySQL 的数据库计算资源，不是数据条数。费用通常由实例规格、存储、购买方式、地域、备份或网络等因素共同决定，而不是简单按一条数据收费。实际价格应以购买页实时结果为准。

RDS 实例本身不是天然同时包含“测试环境”和“生产环境”。环境隔离需要自行设计：可以在同一学习实例创建不同数据库/账号，但真实项目更适合使用独立实例或至少独立数据库、账号和配置。本地开发是否连接 RDS 取决于公网地址和白名单；方便学习不等于适合正式生产。

### 阿里云 CLI

阿里云 CLI 是从终端调用阿里云 OpenAPI 的客户端，可查询和管理 ECS、RDS、VPC 等云资源，适合脚本化和自动化。它不是 SSH 客户端，也不是部署本项目的必需运行时：

- 登录 ECS 使用 `ssh`；
- 管理容器使用 Docker/Compose；
- 当前 CD 使用 GitHub Actions、SSH 和 SCP；
- 只有准备把资源创建、白名单或实例查询自动化时，才需要安装并配置阿里云 CLI。

CLI 使用 AccessKey 或更安全的临时身份访问云 API。不要为了“可能以后会用”就在开发机长期保存高权限 AccessKey。

## 4. MySQL 中看到的 Schema 和表

### `fullstack`

这是项目业务数据库。当前表包括用户、Spring Session，以及 Flyway 自动维护的迁移历史。

### `information_schema`

MySQL 提供的元数据视图，例如数据库、表、列、索引和权限信息。它不是项目业务数据。

### `performance_schema`

MySQL 的性能观测系统，记录线程、语句、等待和锁等运行指标。普通应用账号通常不需要访问。

### 1044 Access denied

Navicat 双击 `performance_schema` 时出现：

```text
1044 - Access denied for user ... to database 'performance_schema'
```

说明当前账号能连接 MySQL，但没有该系统 Schema 的权限。只要 `fullstack` 业务库可正常读写，这不是应用故障，也不应为了消除提示给应用账号过大的系统权限。

## 5. Flyway 与业务数据

Flyway 随 Spring Boot 启动，不是独立常驻服务。它会：

1. 读取 migration 文件；
2. 查询 `flyway_schema_history`；
3. 按版本执行尚未应用的 SQL；
4. 记录执行结果；
5. 然后应用继续启动。

Flyway 管结构，不负责把本地业务数据自动同步到 RDS。本地和生产可以执行相同建表脚本，但两边用户数据彼此独立。

## 6. Runner、SSH 与 SCP

### Runner

GitHub-hosted Runner 可以理解为临时虚拟机。它运行一次 Job，完成后被回收。Actions 中的 checkout、测试、构建、SCP 都是在 Runner 上执行。

### SSH

SSH 提供加密远程登录和命令执行。客户端使用私钥证明身份，服务器保存对应公钥。ECS 安全组和系统 SSH 服务都必须允许连接。

### SCP

SCP 是 Secure Copy，不是 Super Copy。它借助 SSH 的认证和加密通道传文件。本项目中是 Runner 把 `deploy` 目录上传到 ECS，而不是从开发者本机上传。

## 7. curl、CA 证书和 SSL/TLS

### curl

curl 是命令行 HTTP 客户端。本项目用它：

- 下载 Docker 仓库签名公钥；
- 调用健康检查；
- 执行发布后的冒烟测试。

### CA 证书

HTTPS 服务器会提供证书证明“我是这个域名”。客户端系统中的 CA 根证书集合是一份可信签发者名单，用来验证服务器证书是否由可信机构签发、是否过期、域名是否匹配。

没有 CA 证书时，curl、Docker 或 apt 可能可以建立网络连接，却无法可信地确认对方身份。`ca-certificates` 安装的是信任根集合，不是项目自己的 HTTPS 证书。

### `/etc/apt/keyrings/docker.asc`

下面的命令下载的是 Docker apt 仓库的 GPG 公钥：

```bash
curl -fsSL https://download.docker.com/linux/ubuntu/gpg \
  -o /etc/apt/keyrings/docker.asc
```

它没有把 Docker 安装到该目录。apt 后续使用这个公钥验证从 Docker 软件源下载的软件包确实由 Docker 发布且未被篡改。

`install -m 0755 -d /etc/apt/keyrings` 的作用是以 `0755` 权限创建目录，不是安装软件包。

### RDS SSL 错误

实际遇到：

```text
ERROR 2026 (HY000): SSL connection error:
SSL is required but the server doesn't support it
```

客户端使用了 `--ssl-mode=REQUIRED`，但当时的 RDS 实例没有启用 SSL。内网学习环境改用 `DISABLED` 后连接成功。含义不是用户名或密码错误，而是双方对是否必须使用 TLS 的要求不一致。

长期方案应启用 RDS SSL，并在公网连接时验证 CA 和主机名；当前内网配置不能照搬为高安全生产标准。

## 8. Variables、Secrets 与环境变量

环境变量是进程读取配置的一种方式，例如 `DB_URL`。GitHub Environment 提供两种保存来源：

- Variable：地址、用户名、命名空间等非敏感配置；
- Secret：密码、私钥、Token 等敏感数据。

变量名不是越贴近底层产品越好，而应表达应用语义。本项目使用 `DB_PASSWORD`，因为 Spring Boot 需要的是“数据源密码”；本地 MySQL 容器使用 `MYSQL_PASSWORD`，因为这是官方 MySQL 镜像定义的初始化变量。两者处于不同边界，不需要强行同名。

`.env.production.example` 可以提交，因为只有字段和示例；真实 `.env.production` 不能提交，因为它包含生产值。CD 从 GitHub Environment 重新生成真实文件，避免依赖人工同步。

## 9. 常见命令说明

```bash
apt install -y ca-certificates curl
```

安装/确认系统信任根证书包和 curl；`-y` 自动确认 apt 提示。

```bash
install -m 0755 -d /etc/apt/keyrings
```

创建 keyrings 目录并设置权限。`install` 在这里是 Unix 文件工具，不是包管理器。

```bash
docker login <registry>
```

向指定 Registry 认证，并将凭证信息保存到当前用户的 Docker 配置。默认文件存储可能未加密，因此服务器上应限制用户和文件权限，并计划迁移到更安全的短期凭证。

```bash
docker image inspect <image> --format '{{.Os}}/{{.Architecture}}'
```

检查镜像平台是否匹配 ECS，例如 `linux/amd64`。

```bash
docker compose --env-file .env.production -f compose.production.yaml ps
```

使用生产环境文件解析 Compose，查看该应用的容器状态。

## 10. 本次故障排查经验

### Docker GPG 下载 `Recv failure: Connection reset by peer`

这表示远端或中间网络重置连接，不代表目标路径含义错误，也不能单凭这一条判断 Docker 安装失败。先重试、确认 DNS/HTTPS，再验证下载文件和后续 apt 操作。

### 发布后立即 curl 出现 `Connection reset by peer`

容器状态为 `Up` 只说明主进程已启动，不保证 Nginx 已完成初始化并能稳定响应。解决方式是使用健康检查和有上限的重试，而不是固定猜测一个 sleep 时间。

### 注册后页面提示“请先登录”

注册接口已经成功写入 `app_user`，随后登录也在服务端创建了 Session；但生产 Profile 把 Session Cookie 标记为 `Secure`，浏览器通过纯 HTTP 访问时不会正常保存/发送该 Cookie。紧接着调用 `/api/auth/me` 得到 401，页面最终显示“请先登录”，看起来像注册失败。

本地没有问题，是因为 local Profile 的 Cookie `secure=false`。当时的 HTTP Demo 曾以 `SESSION_COOKIE_SECURE=false` 临时兼容；现在生产已经启用 HTTPS 和 `SESSION_COOKIE_SECURE=true`，HTTP 业务请求会跳转到 HTTPS。这类问题说明“数据库写入成功”“服务端登录成功”和“浏览器持有登录状态”是三段不同链路，应分别验证。

### 网络可达不等于数据库可登录

`/dev/tcp/host/3306` 成功只证明 DNS、路由、白名单和端口基本可达。还需要 MySQL 客户端验证账号、密码、目标数据库、授权和 SSL 模式。

### 数据库登录成功不等于应用完全可用

还应验证 Flyway、连接池、API 健康、真实业务接口以及 Web 反向代理。分层验证更容易定位故障在哪一段。

## 11. 排错顺序

遇到问题时从外到内逐层检查：

```text
GitHub Workflow 是否触发
→ Runner 某一步是否失败
→ ACR 是否存在目标 SHA 镜像
→ SSH/SCP 是否可达
→ ECS 是否能拉取镜像
→ Compose 容器是否 Up/healthy
→ Web/Nginx 是否响应
→ API 是否健康
→ RDS 端口是否可达
→ 数据库认证和授权是否正确
→ 具体业务接口和数据是否正确
```

每次只验证一层，并保留原始错误信息。不要在尚未确定网络、认证还是应用问题时同时修改多个配置。
