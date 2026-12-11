# 项目待办清单

> 最后整理日期：2026-12-10
> 用途：集中记录尚未完成但会影响安全性、可维护性、恢复能力或产品完整度的重要工作。

## 使用约定

- `P0`：正式对真实用户开放前必须完成；
- `P1`：下一阶段重点建设，明显影响工程质量或恢复能力；
- `P2`：出现实际需求或规模信号后推进；
- 完成事项应从本文移除，并在相关设计/运维文档记录最终方案和验证证据；
- 不把密码、私钥、真实 Token 或其他 Secret 写进待办。

## P0：备案后维护与正式域名回归

`anlinyang.com` 是本项目的正式域名，`yanglinn.com` 继续留给 NAS。两个域名均已通过 ICP 备案；本项目的 HTTPS、HTTP 跳转、证书续期 dry-run 和生产 `Secure` Session Cookie 已验证。证书与私钥仅保留在 ECS 受控目录，不进 Git。

- [ ] 按网站实际开通时间完成公安联网备案，并按备案结果展示公安备案信息；要求与时限以备案管理部门通知为准。
- [ ] 对证书续期失败配置告警；定时器与一次 dry-run 成功不能代替持续监控。
- [ ] 用正式域名完整回归注册、登录、退出、Session 持久化、CSRF 与博客写入。
- [ ] 检查反向代理的 `X-Forwarded-Proto`、Host 和 Spring Boot Forwarded Header 处理。

## P0：生产安全收口

- [ ] 删除 RDS 公网白名单中的 `0.0.0.0/0`，改为可信固定出口 IP，或仅保留 VPC 内网访问。
- [ ] 评估关闭 RDS 公网地址；日常管理改用 DMS、VPN、堡垒机或 SSH 隧道。
- [ ] 将 ECS 部署从 `root` 改为最小权限部署用户，并限制 sudo/Docker 权限。
- [ ] 解决 GitHub-hosted Runner 出口 IP 变化与 SSH 白名单之间的冲突。
- [ ] 评估使用阿里云云助手、私有 Runner、VPN 或其他方案减少公网 SSH 暴露。
- [ ] 使用 RAM 角色、OIDC 或短期凭证替代长期 ACR 密码和高权限 AccessKey。
- [ ] 为 ACR、RDS、ECS SSH 和 GitHub Secrets 建立定期轮换流程。
- [ ] 收紧安全组，只开放实际需要的 22、80/443；API 8080 和 MySQL 3306 不对公网开放。
- [ ] 对登录失败、敏感操作和异常请求增加限流、审计与告警。
- [ ] 建立依赖漏洞、容器镜像和基础系统安全扫描。

## P0：监控、备份与恢复

- [ ] 配置 ECS CPU、内存、磁盘、带宽和进程/容器存活告警。
- [ ] 配置 API 健康、响应时间、4xx/5xx 和 JVM 内存监控。
- [ ] 配置 RDS 连接数、慢查询、CPU、存储空间和备份失败告警。
- [ ] 确认 Docker 日志轮转生效，并评估接入阿里云 SLS。
- [ ] 确认 RDS 自动备份、保留周期和日志备份策略。
- [ ] 定义 RPO（可接受数据丢失量）与 RTO（可接受恢复时间）。
- [ ] 实际演练一次应用镜像回滚，并记录结果。
- [ ] 实际演练一次 RDS 从备份恢复到新实例，并记录结果。
- [ ] 验证恢复后的 Flyway 版本、用户登录和博客数据完整性。

## P1：自动化机器迁移

目标：ECS 损坏或需要升级时，不再手工逐项准备新机器。

当前基础：仓库已提供幂等的 `bootstrap-ecs.sh` 和 `check-ecs.sh`，能够安装 Docker/Compose/curl/CA、创建专用部署用户、安装 SSH 公钥、准备 `/opt/fullstack`，并由 GitHub CD 自动完成 ECS 侧 ACR 登录。

- [ ] 使用 Terraform、阿里云 ROS 或同类 IaC 描述 ECS、VPC、交换机、安全组和公网入口。
- [ ] 将当前具有 root 等价权限的 Docker 组方案继续收紧为 rootless Docker、受限 sudo 命令或受控发布服务。
- [ ] 自动把新 ECS 的内网 IP/安全组加入 RDS 访问规则。
- [ ] 使用 EIP、负载均衡或 DNS，使迁移不要求客户端改访问地址。
- [ ] 在 GitHub 创建并配置 `migration-test` Environment，通过工作流目标选择并行验证新 ECS；后续再自动创建或更新其配置。
- [ ] 最终消除 GitHub `ECS_HOST` 的机器级硬编码，或通过 IaC 自动维护目标地址。
- [ ] 自动执行部署、健康检查、数据库连通检查和核心冒烟测试。
- [ ] 新机器验证成功后自动切换流量；失败时保持旧机器继续服务。
- [ ] 自动下线旧 ECS 前保留观察窗口并要求明确确认。
- [ ] 保证整个迁移流程幂等，重复执行不会破坏已有环境。
- [ ] 定期执行迁移演练并记录耗时、故障点、RTO 和改进项。

## P1：项目目录与工程规范化

### 仓库根目录

- [ ] 评审并确定统一的 Monorepo 目录规范，明确 `web`、`api`、`deploy`、`docs`、脚本和配置文件的边界。
- [ ] 明确哪些命令放 Makefile、哪些放 `scripts/`、哪些只属于具体子项目。
- [ ] 统一环境变量命名、示例文件、配置校验和文档入口。
- [ ] 统一测试文件、Fixture、生成物和缓存目录约定。
- [ ] 增加贡献指南，记录分支、Commit、PR、CI 和发布约定。
- [ ] 评估是否增加 EditorConfig、格式化、Lint 和 pre-commit 检查，并让 CI 强制执行。

### 前端标准化目录

- [x] 按 `app/`、`modules/`、`shared/` 分层，并为 system、identity、blog 补齐固定的路由与页面层。
- [x] 身份和博客 UI/API 已拆分为独立业务域，`App.tsx` 只保留应用装配。
- [x] 请求统一复用 `@fullstack/api-client` 的 `request` / `csrfHeaders` 底盘。
- [ ] 继续统一组件、表单、样式变量、响应式布局和可访问性规范。
- [ ] 扩充组件测试和 Playwright 关键业务路径。
- [ ] 在需求增长后再评估状态管理和服务端状态库，不提前堆叠工具。

当前结构：

```text
clients/apps/admin/src/
├── app/          应用入口、路由聚合、布局和全局样式
├── modules/      system、identity、blog 等业务域
├── shared/       本端跨模块复用
└── assets/       图片、字体和图标
```

### 后端标准化目录

- [ ] 固化模块化单体约定：每个业务模块包含 `api`、`application`、`domain`、`infrastructure`。
- [ ] 明确模块公开接口，禁止其他模块直接调用内部 Mapper。
- [ ] 评估 DTO、异常、事务边界、分页和审计字段的统一方式。
- [ ] 规范 Flyway 命名、兼容性评审和扩展—收缩迁移流程。
- [ ] 区分单元测试、Web Slice 测试、数据库集成测试和端到端测试目录。
- [ ] 避免 `shared` 演变成无边界公共包；只有真正跨模块稳定的能力才进入 shared。

当前建议结构：

```text
server/src/main/java/com/example/fullstack/
├── identity/
├── blog/
├── future-module/
└── shared/

module/
├── api/
├── application/
├── domain/
└── infrastructure/
```

## P1：CI/CD 继续增强

- [ ] 为 `master` 配置 Branch protection，要求 PR 和 CI 通过后才能合并。
- [ ] 把关键 Playwright 用户路径接入 CI。
- [ ] 增加数据库 migration 兼容性评审和生产前检查。
- [ ] 对第三方 GitHub Actions 使用固定 Commit SHA，降低供应链风险。
- [ ] 升级仍使用旧 Node runtime 的 Actions，消除当前 Node.js 20 弃用 warning。
- [ ] 增加镜像漏洞扫描、SBOM、来源证明和签名方案。
- [ ] 让 CD 只能发布已经通过 CI 的明确 Commit。
- [ ] 为 production Environment 增加 Required reviewers。
- [ ] 增加发布后的完整冒烟测试和失败自动回滚策略。
- [ ] 明确镜像保留周期和 ACR 清理策略，避免长期积累无用 SHA 镜像。

## P1：博客功能完整化

- [ ] 增加公开文章列表和文章详情页。
- [ ] 增加文章编辑与删除，并严格校验作者权限。
- [ ] 增加草稿/发布状态，而不是创建后默认公开。
- [ ] 增加分页、排序和基础搜索。
- [ ] 明确正文格式：纯文本、Markdown 或富文本。
- [ ] 如果支持 Markdown/富文本，增加服务端和前端 XSS 防护。
- [ ] 增加标题、摘要、正文的更友好校验提示。
- [ ] 增加博客接口和页面的 Playwright 端到端测试。

## P2：环境与产品能力

- [ ] 出现多人协作或高风险变更后，建立独立 staging 环境和独立数据库。
- [ ] 有文件上传需求后接入私有 OSS、临时凭证和受控下载。
- [ ] 有手机号登录/通知需求后再评估短信与 Redis。
- [ ] 有真实交易需求后再接入支付宝/微信支付、验签、幂等和对账。
- [ ] 静态资源流量明显增长后评估 OSS + CDN。
- [ ] 单 ECS 运维或发布成为负担后评估 SAE、负载均衡或多实例部署。

## 关联文档

- 当前状态：[`project-progress.md`](project-progress.md)
- 架构：[`architecture.md`](architecture.md)
- CI：[`ci-guide.md`](ci-guide.md)
- CD：[`cd-guide.md`](cd-guide.md)
- 部署与迁移：[`deployment.md`](deployment.md)
- 概念与排错：[`concepts-and-troubleshooting.md`](concepts-and-troubleshooting.md)
