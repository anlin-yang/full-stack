import { csrfHeaders, request } from '@fullstack/api-client'
import type { CurrentUser, LoginResult } from '@fullstack/shared-types'

export function getCurrentUser(): Promise<CurrentUser> {
  return request<CurrentUser>('/api/auth/me')
}

export async function register(
  email: string,
  displayName: string,
  password: string,
): Promise<CurrentUser> {
  const headers = await csrfHeaders()
  return request<CurrentUser>('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({ email, displayName, password }),
  })
}

export async function login(email: string, password: string): Promise<LoginResult> {
  const headers = await csrfHeaders()
  return request<LoginResult>('/api/auth/login', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      ...headers,
    },
    body: new URLSearchParams({ email, password }),
  })
}

export async function logout(): Promise<LoginResult> {
  const headers = await csrfHeaders()
  return request<LoginResult>('/api/auth/logout', {
    method: 'POST',
    headers,
  })
}
