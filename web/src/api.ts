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

type Problem = {
  detail?: string
  message?: string
}

async function readError(response: Response): Promise<string> {
  try {
    const problem = (await response.json()) as Problem
    return problem.detail ?? problem.message ?? `请求失败 (${response.status})`
  } catch {
    return `请求失败 (${response.status})`
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    credentials: 'same-origin',
    ...init,
  })
  if (!response.ok) {
    throw new Error(await readError(response))
  }
  return response.json() as Promise<T>
}

async function csrfHeaders(): Promise<Record<string, string>> {
  const csrf = await request<{ token: string; headerName: string }>('/api/auth/csrf')
  return { [csrf.headerName]: csrf.token }
}

export const api = {
  status: () => request<SystemStatus>('/api/system/status'),

  currentUser: () => request<CurrentUser>('/api/auth/me'),

  async register(email: string, displayName: string, password: string) {
    const csrf = await csrfHeaders()
    return request<CurrentUser>('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...csrf },
      body: JSON.stringify({ email, displayName, password }),
    })
  },

  async login(email: string, password: string) {
    const csrf = await csrfHeaders()
    return request<{ authenticated: boolean }>('/api/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        ...csrf,
      },
      body: new URLSearchParams({ email, password }),
    })
  },

  async logout() {
    const csrf = await csrfHeaders()
    return request<{ authenticated: boolean }>('/api/auth/logout', {
      method: 'POST',
      headers: csrf,
    })
  },

  myBlogPosts: () => request<BlogPost[]>('/api/blog/posts/mine'),

  async createBlogPost(title: string, summary: string, content: string) {
    const csrf = await csrfHeaders()
    return request<BlogPost>('/api/blog/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...csrf },
      body: JSON.stringify({ title, summary, content }),
    })
  },
}
