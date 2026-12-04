# contracts/：跨端契约（OpenAPI 生成链路待办）

这里存放跨语言、跨端的强契约。当前已经落地错误码字典和统一请求底盘；OpenAPI 导出与客户端生成属于下一阶段计划，尚未接入 CI。

| 文件 | 作用 | 谁生成 | 谁消费 |
| --- | --- | --- | --- |
| `openapi.yaml` | REST 接口定义（待生成并纳入版本管理） | `scripts/export-openapi.sh`（从运行中的后端导出） | 后续由 `packages/api-client` 生成类型 |
| `error-codes.md` | 统一错误码字典 | 手工维护 | 前端错误提示、测试用例 |

## 规划中的生成链路

```text
server (springdoc)  →  contracts/openapi.yaml  →  packages/api-client/src/generated/
```

当前状态：

1. `scripts/export-openapi.sh` 已提供导出入口，但仓库暂未提交 `openapi.yaml`；
2. `packages/api-client/src/generated/` 目前只有占位说明，尚未配置生成器；
3. 现阶段 DTO 类型仍由 `packages/shared-types` 手工维护；
4. 所有手写请求必须通过 `packages/api-client` 的 `request` / `csrfHeaders` 底盘。

后续正式接入时，再启用“后端 → OpenAPI → generated client → CI 差异校验”的完整链路；生成目录届时禁止手工修改。
