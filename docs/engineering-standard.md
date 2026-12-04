# 全栈项目工程与目录规范 v1.0

> 适用范围：公司自研全栈产品（单端起步，支持多端演进）。
> 核心原则：产品级全栈 Monorepo、前后端业务域对称、单一事实来源、AI 上下文友好。

---

## 1. 为什么是这套结构

三条判断决定了所有细节：

1. **一个产品一个仓库。** 前后端分仓意味着改一个接口要跨两个仓库、两次对齐，AI 也只能看到一半上下文。同仓不等于同部署单元——`server/`、每个 `clients/apps/*` 依然独立构建、独立发布。
2. **按业务域切，不按技术类型切。** 传统 `components/ pages/ utils/` 的分法会让同一个需求的代码散落在四处。改为"一个业务域一个目录，域内自带页面、组件、接口、状态"。
3. **规则要能被机器检查。** 写在文档里的规范会腐烂，只有 CI 拦得住的才叫规范。

这套结构综合了几个成熟范式：Screaming Architecture（目录喊出业务而非框架）、Feature-Sliced Design（域内内聚与依赖单向）、Bulletproof React（React 项目的目录与边界约定）、Spring Modulith（后端模块化单体）。

---

## 2. 顶层目录

```text
<project-name>/                     # kebab-case，禁止中文与空格
├── .github/workflows/              # ci.yml / release.yml
├── server/                         # 后端世界：Spring Boot 模块化单体
├── clients/                        # 前端世界：pnpm workspace 根
│   ├── pnpm-workspace.yaml
│   ├── package.json
│   ├── apps/                       # 可独立构建与部署的终端应用
│   │   └── admin/                  # 管理后台（按需再加 portal / kiosk / miniapp）
│   └── packages/                   # 多端共享包（严守跨端红线）
│       ├── shared-types/           # 纯 TS 类型与枚举，禁 DOM API
│       ├── api-client/             # HTTP 底盘 + OpenAPI 生成类型
│       ├── utils/                  # 纯函数，禁 DOM API
│       └── config/                 # 共享 tsconfig / eslint / prettier
├── contracts/                      # 前后端强契约：openapi.yaml、错误码字典
├── deploy/                         # Compose、Nginx、发布/回滚/冒烟脚本
├── docs/                           # 与代码同版本的技术文档、ADR、Runbook
├── scripts/                        # 仓库级脚本（边界校验、OpenAPI 导出）
├── AGENTS.md                       # AI 编码规约（机器可读版规范）
├── Makefile                        # 统一命令入口
├── compose.yaml                    # 本地依赖（MySQL）
├── .env.example
└── README.md
```

**设计要点**

- `clients/` 作为 workspace 根，把 `node_modules` 关在前端世界内，根目录始终干净，后端升级成 Maven 多模块也不会与 JS 工具链互扰。
- `contracts/` 站在两个世界中间，是缝合线而不是某一方的私产。
- 路径深了一层（`clients/apps/admin/src/...`），代价由 Makefile 吸收。

---

## 3. 后端规范（`server/`）

模块化单体，**按业务域分包，域内分四层**：

```text
server/src/main/java/com/example/fullstack/
├── FullStackApplication.java
├── identity/                     # 通用域：认证、账号、权限
├── <business_domain>/            # 业务域（与前端 modules/ 同名对齐）
│   ├── api/                      # Controller + Request/Response DTO
│   ├── application/              # 用例编排、事务边界、对外 Service
│   ├── domain/                   # 实体、值对象、状态机、领域异常、Repository 接口
│   └── infrastructure/           # Mapper、DB、缓存、消息实现
├── integration/                  # 第三方防腐层（支付、消息、外部系统）
└── shared/                       # 真正跨模块的基础设施
```

**约束**

1. 跨业务域只能调对方的 `application` 层或领域事件，**严禁注入对方的 `infrastructure`**。
2. 外部系统的脏字段与私有协议一律隔离在 `integration/` 转换，禁止渗透进 `domain/`。
3. 数据库变更一律新增 Flyway 脚本 `V<n>__<动宾>.sql`，禁止修改历史迁移、禁止手工改库。

---

## 4. 前端规范（`clients/apps/<app>/src`）

```text
clients/apps/admin/src/
├── app/                          # 应用装配层：不含业务逻辑
│   ├── App.tsx
│   ├── router/                   # 只做聚合：import 各模块 routes.ts
│   ├── layouts/
│   └── styles/                   # tokens.css（设计变量）/ global.css / mixins
├── modules/                      # 业务域
│   └── <domain>/
│       ├── routes.ts             # 本域路由片段 + 菜单/面包屑元信息（handle）
│       ├── pages/                # 路由终点页面，一个目录一个页面
│       ├── components/           # 仅本域私用（不得再嵌套 components/）
│       ├── hooks/                # 本域私用业务 hooks
│       ├── store/                # 非 hook 状态（需要时才建）
│       ├── api.ts                # 本域接口封装（超 15 个拆 api/）
│       ├── types.ts              # 仅本域使用的类型
│       └── index.ts              # 唯一对外出口
├── shared/                       # 本端跨模块复用，不含业务语义
│   ├── components/
│   ├── hooks/
│   └── styles/
├── assets/
└── main.tsx
```

### 4.1 三层职责

| 目录 | 职责 | 允许依赖 |
| --- | --- | --- |
| `app/` | 入口、路由聚合、布局、全局样式与设计 token | `modules/`、`shared/` |
| `modules/<域>/` | 一个业务域的全部代码 | `shared/`、其他模块的 `index.ts` |
| `shared/` | 本端内跨模块复用 | 不依赖 `modules/`、`app/` |

### 4.2 业务域与菜单解耦

业务域按**数据模型与业务能力**划分，不与左侧菜单强制一对一。

一个菜单下的列表页、详情页、子页全部放在同一模块的 `pages/` 下：

```text
modules/employees/pages/list/      →  /employees
modules/employees/pages/detail/    →  /employees/:id
modules/employees/pages/profile/   →  /employees/:id/profile
```

三个 URL 属于同一菜单、菜单高亮不变——这由 `app/router` 中的嵌套路由 + `handle` 元信息统一控制，**不要**为高亮另写状态逻辑。

### 4.3 路由必须分散声明

路由由各模块自己声明，`app/router/index.tsx` 只做拼装：

```ts
// modules/employees/routes.ts
export const employeesRoutes = {
  path: 'employees',
  handle: { menu: 'employees', title: '员工管理' },
  children: [/* list / detail / profile */],
}
```

**反例**：把所有路由写进一个 `router.tsx`。菜单上百个之后，这个文件会成为新的 `routes.ts` 泥潭。

### 4.4 组件三级晋升

| 场景 | 去处 |
| --- | --- |
| 只被一个页面使用 | 页面内联 |
| 被同一模块多处使用 | `modules/<域>/components/` |
| 被第 2 个模块复用，且认识业务类型 | `shared/components/` |
| 不认识任何业务类型，只吃 props | `packages/ui-web` |

**禁止提前抽象**。被复制第二次才提升，是唯一可靠的信号。

---

## 5. 硬规则清单

以下 8 条由 `node scripts/check-boundaries.mjs` + CI 强制：

1. 跨模块只能从 `@modules/<域>`（即 `index.ts`）导入，禁止深层路径与跨模块相对路径。
2. 依赖方向单向：`app → modules → shared`；`shared/` 不得 import `modules/` 或 `app/`。
3. `packages/{shared-types,utils,api-client}` 内禁止 `window`、`document`、`localStorage`、`sessionStorage`。
4. 禁止散落的 `url.ts`，请求一律走 `@fullstack/api-client` 的 `request` / `csrfHeaders`。
5. `components/` 内不得再嵌套 `components/`。
6. 组件三级晋升（见 4.4），禁止提前抽象。
7. `pages/` 只做组装，可复用逻辑下沉到 `hooks/`、`store/`、`api.ts`。
8. `packages/api-client/src/generated/` 禁止手改生成代码；OpenAPI 链路接入前仅保留占位说明。

---

## 6. 契约与生成链路（下一阶段）

```text
server (springdoc)  →  contracts/openapi.yaml  →  packages/api-client/src/generated/
```

这条生成链路是明确的下一阶段计划，当前尚未接入生成器或 CI 差异校验。现阶段：

- DTO 类型由 `packages/shared-types` 手工维护；
- 前端所有手写请求复用 `api-client` 的底盘，业务接口收敛在各模块 `api.ts`；
- `scripts/export-openapi.sh` 仅作为后续导出入口；
- 正式接入后，`openapi.yaml` 与生成目录都禁止手改，并由 CI 校验是否同步。

错误码以 `contracts/error-codes.md` 为准，前端按 `code` 分支，禁止匹配 `message` 字符串。

---

## 7. 测试与资产分工

**测试落位**

- 单元测试与源码同目录：`PostList.test.tsx` 紧挨 `PostList.tsx`；
- 端到端测试放 `apps/<app>/e2e/`；
- 后端集成测试用 Testcontainers，从空库执行 Flyway，不依赖本地残留数据。

**资产分工**（每类资产只在唯一位置维护，另一边只放链接）

| 产出 | 位置 |
| --- | --- |
| 需求池、客户沟通、报价合同 | 飞书 |
| PRD、原型、设计稿 | 飞书 / 设计工具 |
| 架构图、ADR、数据库设计、OpenAPI、错误码 | Git（`docs/`、`contracts/`） |
| 源码、迁移脚本、自动化测试、`AGENTS.md` | Git |
| 验收清单、带截图的 Bug 跟踪 | 飞书多维表格 |
| 部署脚本、Runbook | Git（`deploy/`、`docs/`） |
| 服务器台账、密钥 | 飞书 + 密码管理器（密钥禁止进 Git） |
| 迭代进度、复盘、跨项目踩坑 | 飞书知识库 |

---

## 8. 命名规范

| 对象 | 风格 | 示例 |
| --- | --- | --- |
| 目录 / 文件 / 脚本 | kebab-case，禁中文与空格 | `local-development.md` |
| Java 包 | 全小写 | `com.example.fullstack.blog` |
| Java 类 / React 组件 | PascalCase | `BlogService.java`、`PostList.tsx` |
| TS 函数 / hooks | camelCase | `useMyPosts.ts`、`formatDateTime.ts` |
| 数据库表 / 字段 | snake_case | `blog_post`、`created_at` |
| Flyway 脚本 | `V<序号>__<动宾>.sql` | `V2__create_blog_post.sql` |
| REST 路径 | 复数 + kebab-case + `/api` 前缀；版本化待真正需要时引入 | `POST /api/blog/posts` |
| Git 分支 / 提交 | Conventional Commits | `feat/blog-editor`、`fix(server): ...` |

---

## 9. 新增业务模块清单

**后端**

- [ ] 建 `<domain>/{api,application,domain,infrastructure}`
- [ ] Controller 只做 DTO 转换与校验
- [ ] 跨域调用走对方 `application`
- [ ] 新增 Flyway 迁移（不改历史脚本）

**前端**

- [ ] 建 `modules/<domain>/`，按第 4 节结构落地
- [ ] 写 `routes.ts` 并在 `app/router` 聚合
- [ ] 接口写进本模块 `api.ts`，复用 `@fullstack/api-client`
- [ ] `index.ts` 只导出需要被外部使用的内容
- [ ] 跑 `node scripts/check-boundaries.mjs`

---

## 10. 演进路线（什么时候再升级）

| 触发条件 | 升级动作 |
| --- | --- |
| 出现第 2 个前端应用 | 建 `packages/ui-web`，把纯视觉组件提升上去 |
| 单体构建超过 3 分钟 | 引入 Nx / Turborepo 做受影响构建 |
| 后端出现独立部署需求 | `server/` 升级为 Maven 多模块 |
| 需要独立发布某个共享包 | 由 `workspace:*` 改为版本号发布 |

**不要提前做**。YAGNI 在这套结构里同样适用：未用到的目录一律不建空壳。
