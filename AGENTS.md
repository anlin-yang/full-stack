# AGENTS.md

本文件是本仓库的工程与目录规范，**面向在此仓库工作的 AI 编码助手**，也是新成员的第一份说明书。
人类可读的完整版见 `docs/engineering-standard.md`，两者冲突时以本文件的可执行规则为准。

---

## 1. 仓库地图

```text
.
├── server/                 Spring Boot 4 模块化单体（Java 21，Maven）
├── clients/                pnpm workspace 根（node_modules 关在此内）
│   ├── apps/               可独立构建、独立部署的终端应用
│   └── packages/           跨端共享包（禁止浏览器 API）
├── contracts/              跨端契约（错误码已落地，OpenAPI 生成链路待办）
├── deploy/                 Compose、Nginx、发布/回滚/冒烟脚本
├── docs/                   架构、ADR、Runbook
├── scripts/                仓库级脚本（边界校验、OpenAPI 导出）
├── AGENTS.md               本文件
├── Makefile                统一命令入口
└── compose.yaml            本地依赖（MySQL）
```

## 2. 前端目录职责（`clients/apps/<app>/src`）

| 目录 | 职责 | 允许依赖 |
| --- | --- | --- |
| `app/` | 应用装配：入口、路由聚合、布局、全局样式与设计 token | `modules/`、`shared/` |
| `modules/<域>/` | 一个业务域的全部代码（与后端包名对齐） | `shared/`、其他模块的 `index.ts` |
| `shared/` | 本端内跨模块复用，不含业务域语义 | 不依赖 `modules/`、`app/` |
| `assets/` | 图片、字体、图标 | — |

模块内部固定结构：

```text
modules/<domain>/
├── routes.ts        # 本域路由片段 + 菜单/面包屑元信息（handle）
├── pages/           # 路由终点页面，一个目录一个页面
├── components/      # 仅本域私用组件（不得再嵌套 components/）
├── hooks/           # 本域私用业务 hooks
├── store/           # 非 hook 状态（需要时才建）
├── api.ts           # 本域接口封装（超过 15 个拆成 api/）
├── types.ts         # 仅本域使用的类型（跨端类型放 packages/shared-types）
└── index.ts         # 唯一对外出口
```

后端 `server/src/main/java/.../<domain>/{api,application,domain,infrastructure}` 与前端模块一一对应。

## 3. 硬规则（违反即失败）

以下规则由 `node scripts/check-boundaries.mjs` 与 code review 强制：

1. **跨模块只能从 `@modules/<域>`（即 `index.ts`）导入**，禁止深层路径与跨模块相对路径。
2. **依赖方向单向**：`app → modules → shared`。`shared/` 不得 import `modules/` 或 `app/`。
3. **`packages/{shared-types,utils,api-client}` 内禁止** `window`、`document`、`localStorage`、`sessionStorage`。
4. **禁止散落的 `url.ts`**。请求一律走 `@fullstack/api-client` 的 `request` / `csrfHeaders`。
5. **`components/` 内不得再嵌套 `components/`**（禁止套娃）。
6. **组件三级晋升**：页面内联 → 模块 `components/` → 被第 2 个模块复用时才提到 `shared/`（纯视觉无业务才提到 `packages/ui-web`）。禁止提前抽象。
7. **`pages/` 只做组装**：取数 + 布局 + 组合。可复用逻辑下沉到 `hooks/`、`store/` 或 `api.ts`。
8. **`packages/api-client/src/generated/` 禁止手改**；OpenAPI 生成链路接入前仅保留占位说明。

## 4. 新增一个业务模块的步骤

后端：

1. 在 `server/src/main/java/com/example/fullstack/` 下建 `<domain>/`，内含 `api/ application/ domain/ infrastructure/`。
2. Controller 只做 DTO 转换与校验；跨域调用只允许通过对方 `application`。
3. 数据库变更一律新增 `V<n>__<动宾>.sql`，禁止改历史迁移。

前端：

1. 建 `clients/apps/admin/src/modules/<domain>/`，按第 2 节结构落地。
2. 写 `routes.ts` 并导出；不要往 `app/router/index.tsx` 里写具体路由。
3. 接口写进本模块 `api.ts`，复用 `@fullstack/api-client`。
4. 在 `index.ts` 中只导出需要被外部使用的东西。
5. 跑 `node scripts/check-boundaries.mjs`。

## 5. 命名规范

| 对象 | 风格 | 示例 |
| --- | --- | --- |
| 目录 / 文件 / 脚本 | kebab-case，禁止中文与空格 | `local-development.md` |
| Java 包 | 全小写 | `com.example.fullstack.blog` |
| Java 类 / React 组件 | PascalCase | `BlogService.java`、`PostList.tsx` |
| TS 函数 / hooks / 变量 | camelCase | `useMyPosts.ts`、`formatDateTime.ts` |
| 数据库表与字段 | snake_case | `blog_post`、`created_at` |
| Flyway 脚本 | `V<序号>__<动宾>.sql` | `V2__create_blog_post.sql` |
| REST 路径 | 复数 + kebab-case + `/api` 前缀；版本化待真正需要时引入 | `POST /api/blog/posts` |
| Git 分支 / 提交 | Conventional Commits | `feat/blog-editor`、`fix(server): ...` |

## 6. 常用命令

```bash
make bootstrap        # 检查工具链并安装依赖
make infra-up         # 启动本地 MySQL
make dev-api          # 启动后端  (server/)
make dev-web          # 启动前端  (clients/, 5173)
make test             # 后端 verify + 前端 check
make check-boundaries # 模块边界校验
make build            # 前后端生产产物
make compose-build    # 验证生产镜像
```

## 7. 禁止事项

- 不要新增 `api/`、`web/` 这类旧路径；也不要为"以后可能用到"提前建空目录。
- 不要在 `docs/` 里放进度、周报、Bug 跟踪（走飞书）。
- 不要把真实密钥、`.env`、生产配置提交进仓库。
- 不要为了跨端对称，强行拆分或合并前后端的业务域；命名对齐即可，数量不强制一致。
