/**
 * 跨端 DTO 类型。
 *
 * 规则：本包只允许出现纯类型与常量，禁止 `window` / `document` /
 * `localStorage` 等浏览器专属对象，也禁止 import 任何 React 代码。
 * 后续接入 OpenAPI 生成后，可由 `contracts/openapi.yaml` 生成同名类型替换此处手写定义。
 */

export type SystemStatus = {
  status: string
  databaseReady: boolean
  version: string
  timestamp: string
}

export type CurrentUser = {
  id: number
  email: string
  displayName: string
}

export type BlogPost = {
  id: number
  title: string
  summary: string
  content: string
  createdAt: string
  updatedAt: string
}

export type CsrfToken = {
  token: string
  headerName: string
}

/** 后端统一错误体（ApiExceptionHandler / SecurityConfig 输出）。 */
export type ApiErrorBody = {
  code?: string
  message?: string
  detail?: string
}

export type LoginResult = {
  authenticated: boolean
}
