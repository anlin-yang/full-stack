import type { ApiErrorBody, CsrfToken } from '@fullstack/shared-types'

/**
 * 统一 HTTP 底盘：只负责"怎么发请求、怎么处理错误"，
 * 不感知任何业务语义。业务接口写在 modules/<domain>/api.ts。
 */

export class HttpError extends Error {
  readonly status: number
  readonly code?: string

  constructor(message: string, status: number, code?: string) {
    super(message)
    this.name = 'HttpError'
    this.status = status
    this.code = code
  }
}

async function readErrorMessage(response: Response): Promise<{ message: string; code?: string }> {
  try {
    const body = (await response.json()) as ApiErrorBody
    return {
      message: body.detail ?? body.message ?? `请求失败 (${response.status})`,
      code: body.code,
    }
  } catch {
    return { message: `请求失败 (${response.status})` }
  }
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    credentials: 'same-origin',
    ...init,
  })

  if (!response.ok) {
    const { message, code } = await readErrorMessage(response)
    throw new HttpError(message, response.status, code)
  }

  if (response.status === 204) {
    return undefined as T
  }

  return (await response.json()) as T
}

/** 先取 CSRF token，再组装到写请求的 header 上。 */
export async function csrfHeaders(): Promise<Record<string, string>> {
  const csrf = await request<CsrfToken>('/api/auth/csrf')
  return { [csrf.headerName]: csrf.token }
}
