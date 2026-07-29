# 架构与扩展约定

```text
Browser
  └─ Nginx / Vite proxy
       ├─ /                React SPA
       └─ /api             Spring Boot modular monolith
                              ├─ identity
                              ├─ future business modules
                              ├─ MyBatis → MySQL
                              └─ external adapters → OSS/payment/SMS
```

## 后端模块

业务代码按模块组织，每个模块可包含：

```text
module/
├── api             Controller 与传输对象
├── application     用例、事务编排
├── domain          领域对象与规则
└── infrastructure  Mapper、Repository、外部适配器
```

只有出现真实业务能力时才创建模块。模块之间通过公开应用服务调用，不直接访问对方 Mapper。

## 数据库

- 所有结构变化只新增 Flyway migration；
- 已在共享环境执行的 migration 不修改；
- 金额使用分的整数或 `DECIMAL`；
- 生产禁用 `flyway clean`；
- 删除字段采用扩展—收缩的多版本迁移。

## 鉴权

浏览器使用 HttpOnly、SameSite=Lax Cookie。Session 存 MySQL；CSRF token 通过可读 Cookie/响应端点下发。生产 Cookie 强制 Secure。

## 尚未实现的外部能力

OSS、短信、支付宝、微信支付和真实业务模块需要产品规则、账号与资质后再实现。它们应通过端口/适配器接入，不把云厂商 SDK 传播进领域代码。第一版不引入 Redis、消息队列、搜索服务或微服务。
