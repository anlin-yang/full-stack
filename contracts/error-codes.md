# 错误码字典

前端只认 `code`，不解析 `message`。`message` 仅用于兜底展示。

## 认证与授权

| code | HTTP | 触发场景 | 来源 |
| --- | --- | --- | --- |
| `UNAUTHORIZED` | 401 | 未登录访问受保护接口 | `SecurityConfig` authenticationEntryPoint |
| `BAD_CREDENTIALS` | 401 | 登录邮箱或密码错误 | `SecurityConfig` failureHandler |

## 注册与校验

| code | HTTP | 触发场景 | 来源 |
| --- | --- | --- | --- |
| `EMAIL_ALREADY_REGISTERED` | 409 | 邮箱已存在 | `ApiExceptionHandler` |
| `VALIDATION_FAILED` | 400 | 请求体不满足 `@NotBlank` / `@Size` 等约束 | `ApiExceptionHandler` |

## 新增错误码的约定

1. 一律在 `ApiExceptionHandler` 中用 `ProblemDetail.setProperty("code", ...)` 输出；
2. 新增后必须同步更新本表；
3. 前端按 `code` 分支处理，禁止对 `message` 做字符串匹配。
