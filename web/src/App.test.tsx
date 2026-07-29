import { render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'

describe('App', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('shows the connected development baseline', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const path = String(input)
      if (path.endsWith('/api/system/status')) {
        return new Response(JSON.stringify({
          status: 'UP',
          databaseReady: true,
          version: 'test',
          timestamp: '2026-07-28T10:00:00Z',
        }), { status: 200 })
      }
      return new Response(JSON.stringify({ message: '请先登录' }), { status: 401 })
    }))

    render(<App />)

    expect(screen.getByText('从一行代码，', { exact: false })).toBeInTheDocument()
    await waitFor(() => {
      expect(screen.getByText('系统与数据库已连接')).toBeInTheDocument()
    })
    expect(screen.getByRole('button', { name: '创建测试账户' })).toBeInTheDocument()
  })
})
