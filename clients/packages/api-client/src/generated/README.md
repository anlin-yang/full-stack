# generated/

本目录是 OpenAPI 类型客户端的预留位置。生成链路尚未接入；接入后本目录将由 `contracts/openapi.yaml` 生成，**禁止手工修改生成文件**。

当前可用的契约导出命令（后端启动后）：

```bash
bash scripts/export-openapi.sh        # 从运行中的后端导出 spec 到 contracts/
```

`gen:api` 命令和生成器选型属于后续计划，当前不应调用不存在的生成命令。

在生成链路接通前，业务接口暂时写在 `modules/<domain>/api.ts` 中，
并复用 `@fullstack/api-client` 的 `request` / `csrfHeaders` 底盘。
