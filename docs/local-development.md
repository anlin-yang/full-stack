# 本地开发环境

## 推荐版本

| 工具 | 版本 | 用途 |
| --- | --- | --- |
| Eclipse Temurin | JDK 21 | 编译与运行 Spring Boot |
| Node.js | 24 LTS | React/Vite 工具链 |
| pnpm | 11.x | 前端依赖管理 |
| Docker Desktop | 当前稳定版 | MySQL、Testcontainers、镜像构建 |
| IntelliJ IDEA | 当前稳定版 | 后端开发与调试 |
| VS Code / WebStorm | 当前稳定版 | 前端开发与调试 |

仓库用 Maven Wrapper 固定 Maven，用 `packageManager` 固定 pnpm 主版本，用镜像标签固定 MySQL 补丁版本。

## macOS 安装

如果使用 Homebrew：

```bash
brew install --cask temurin@21
brew install --cask docker
nvm install 24
nvm alias default 24
corepack enable
```

安装 Docker Desktop 后需手动启动一次并完成授权。验证：

```bash
java -version
node --version
docker version
docker compose version
./deploy/scripts/check-prerequisites.sh
```

如果系统已安装其他 JDK，可在当前 shell 指定 Temurin 21：

```bash
export JAVA_HOME=$(/usr/libexec/java_home -v 21)
```

## 首次启动

```bash
cp .env.example .env
corepack enable
cd clients && pnpm install --frozen-lockfile && cd ..
docker compose up -d --wait mysql
```

后端：

```bash
cd server
./mvnw spring-boot:run
```

前端：

```bash
cd clients
pnpm dev
```

## IntelliJ 调试

1. 打开仓库根目录，导入 `server/pom.xml`；
2. Project SDK 选择 Temurin 21；
3. 运行 `FullStackApplication`；
4. 使用默认 `local` Profile；
5. 断点调试 Controller、应用服务与 Mapper；
6. 数据库必须先由 `docker compose up -d mysql` 启动。

## 前端调试

Vite 默认监听 `5173`，并代理 API 到 `8080`。Chrome DevTools 可直接调试 TypeScript source map。前端测试：

```bash
cd clients
pnpm test:watch
pnpm test:e2e
```

Playwright 首次运行浏览器测试前执行：

```bash
pnpm exec playwright install chromium
```

## 常见问题

- `Unable to locate a Java Runtime`：尚未安装 JDK，或 `JAVA_HOME` 未指向 21。
- `Cannot connect to Docker daemon`：Docker Desktop 未启动。
- `3306 already in use`：本机已有 MySQL；停止它，或修改 `compose.yaml` 的宿主机端口并同步 `DB_URL`。
- 登录的 POST 返回 403：先调用 `/api/auth/csrf`，并将返回的 header 名称/token 带入请求；仓库内 `clients/packages/api-client/src/transport.ts` 已实现统一底盘。
- Testcontainers 跳过或失败：它需要可用的 Docker daemon。
