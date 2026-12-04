# ADR 0001：全栈单仓 + 按业务域切分前端

- 状态：已采纳
- 日期：2026-12-04

## 背景

此前项目为前后端分仓，前端按 `nodes/`（菜单）平铺组织，接口地址以 `url.ts` 散落在组件旁。问题是：

1. 改一个接口需要跨两个仓库对齐，AI 助手只能看到一半上下文；
2. 菜单数量增长后 `nodes/` 平铺目录不可维护；
3. `url.ts` 手写且与后端无类型约束，后端改字段只有运行时才暴露；
4. 一个菜单下的多个页面没有层级容器，只能塞进 `elements/`。

## 决策

1. **一个产品 = 一个全栈 Monorepo**：`server/` + `clients/`，保持独立构建与部署单元不变。
2. **前端按业务域切分**：`modules/<域>/{routes,pages,components,hooks,api,index}`，模块之间只能通过 `index.ts` 交互。
3. **契约驱动**：`contracts/openapi.yaml` 为唯一事实来源，`packages/api-client/src/generated/` 由其生成，禁止手写散落 URL。
4. **规则机器化**：`scripts/check-boundaries.mjs` 在 CI 中强制 8 条边界规则。

## 后果

- 正面：前后端结构对称；跨端类型可复用；AI 助手能在一个仓库内完成全链路修改；边界违规在 CI 阶段被拦截。
- 负面：路径变深（`clients/apps/admin/src/...`）；pnpm 命令需在 `clients/` 下执行（由 Makefile 吸收）；引入 workspace 后 Docker 构建需先拷贝各包清单。

## 备选方案

- **保持前后端分仓**：放弃，跨仓协作成本在单人场景下反而更高。
- **Nx / Turborepo**：暂不引入，当前规模 pnpm workspace 足够；构建变慢时再升级。
- **按技术类型分层（components / pages / utils）**：放弃，同一需求的代码会散落四处。
