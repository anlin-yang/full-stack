# 项目进度与恢复指南

> 最后整理日期：2026-12-01
>
> 当前里程碑：本地开发、CI、ACR、ECS、RDS 和自动 CD 已全部跑通。

## 1. 当前状态

| 链路 | 状态 | 已验证结果 |
| --- | --- | --- |
| 本地开发 | 已跑通 | Vite、Spring Boot、Docker MySQL、注册登录和数据库状态正常 |
| 数据库迁移 | 已跑通 | 本地、Testcontainers、RDS 都能执行 Flyway V1 |
| GitHub CI | 已跑通 | PR/master 的 `web`、`api`、`images` 成功 |
| ACR | 已跑通 | API/Web 私有仓库可推送，ECS 可经 VPC 地址拉取 |
| ECS 生产运行 | 已跑通 | Docker Compose 运行 Web/API，API healthy |
| RDS | 已跑通 | ECS 内网连接、应用账号授权、应用实际读写正常 |
| GitHub CD | 已跑通 | 构建、推送、SCP、SSH、配置生成、发布和健康检查成功 |
| 公网 HTTP Demo | 已跑通 | 页面和系统状态接口可访问 |
| HTTPS 与域名 | 未完成 | 生产 Cookie 为 Secure，需完成 HTTPS 后验收登录 |
| 监控和恢复演练 | 未完成 | 已有脚本和设计，尚需真实演练与告警配置 |

“已跑通”表示曾经实际验证，不代表服务在任意时刻都必然在线。恢复工作时仍应按本文检查当前状态。

## 2. 最近一次基线

- 主分支 Commit：`8f47cba7a8ecafbd9a88dc2dbcf8ab4bfe8bb7e9`；
- 说明：`Automate production deployment to ECS`；
- [CI 运行记录](https://github.com/anlin-yang/full-stack/actions/runs/46607380769)；
- [CD 运行记录](https://github.com/anlin-yang/full-stack/actions/runs/46607666535)；
- 线上状态：`UP`、`databaseReady: true`；
- 线上版本：与上述 Commit 一致；
- ECS `.env.production`：自动生成，权限 `600`；
- GitHub production：8 个 Variables、3 个 Secrets 已配置。

## 3. 当前业务能力

- React 页面读取 `/api/system/status`；
- 用户注册；
- 用户登录和退出；
- 读取当前登录用户；
- Spring Security CSRF 防护；
- Spring Session JDBC 持久化；
- MyBatis 访问 `app_user`；
- 登录用户创建博客标题、摘要和正文；
- 查询当前用户自己的博客文章；
- MyBatis 访问 `blog_post`；
- Flyway 管理身份、Session 和博客表；
- 线上接口返回可追踪的 Commit 版本。

当前仍是身份、简单博客与基础设施 Demo，不包含公开文章列表、文章编辑/删除、订单、支付、OSS 或短信等完整产品能力。

## 4. 恢复本地开发

先确认仓库状态：

```bash
git status
git switch master
git pull --ff-only origin master
```

首次或依赖变化后：

```bash
cp .env.example .env
make bootstrap
```

日常启动三个进程：

```bash
make infra-up
make dev-api
make dev-web
```

检查：

- 前端：http://localhost:5173
- API：http://localhost:8080/api/system/status
- Swagger：http://localhost:8080/swagger-ui.html
- Actuator：http://localhost:8080/actuator/health

完整验证：

```bash
make test
make build
make compose-build
```

## 5. 恢复生产状态检查

先打开 GitHub Actions，查看最近一次 CI/CD 是否成功。然后检查公网状态接口：

```bash
curl --fail --silent --show-error \
  http://<ECS 公网地址>/api/system/status
```

需要进入服务器时：

```bash
ssh aliyun-vps
cd /opt/fullstack/deploy/compose
docker compose --env-file .env.production -f compose.production.yaml ps
```

不要输出 `.env.production` 全文。查看日志、冒烟测试和回滚命令见 [`deployment.md`](deployment.md)。

## 6. 日常研发流程

```text
从 master 创建功能分支
→ 本地开发和测试
→ push 并创建 Pull Request
→ 等待 PR CI 通过
→ review 后合并 master
→ 等待 master CI 通过
→ 在 Actions 手动运行 Release production
→ 验证 Commit 版本、健康和核心功能
```

CD 不会因为普通 `git push` 自动发布。生产发布需要手动触发，这是当前有意选择的交付控制点。

## 7. 下一阶段建议顺序

1. 配置域名、备案和 HTTPS；
2. 在 HTTPS 下验收注册、登录、退出和 Session Cookie；
3. 收紧 RDS 白名单、SSH 和长期凭证；
4. 配置 ECS/RDS 监控告警和自动备份；
5. 实际演练一次应用回滚；
6. 实际演练一次 RDS 恢复；
7. 开始第一个真实业务模块；
8. 逐步实现 IaC 和自动化 ECS 迁移。

## 8. 文档入口

- 项目全流程复盘：[`project-retrospective.md`](project-retrospective.md)
- 系统架构：[`architecture.md`](architecture.md)
- CI 详解：[`ci-guide.md`](ci-guide.md)
- CD 详解：[`cd-guide.md`](cd-guide.md)
- 部署运维：[`deployment.md`](deployment.md)
- 概念与排错：[`concepts-and-troubleshooting.md`](concepts-and-troubleshooting.md)
- 项目待办：[`todo.md`](todo.md)
- 本地开发：[`local-development.md`](local-development.md)
- 高层技术方案：[`../全栈技术方案.md`](../全栈技术方案.md)
