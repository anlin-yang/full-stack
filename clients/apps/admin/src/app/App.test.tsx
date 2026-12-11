import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'

describe('App', () => {
  afterEach(() => {
    cleanup()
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
    expect(screen.getByRole('link', { name: '京ICP备2026087399号-1' })).toHaveAttribute(
      'href', 'https://beian.miit.gov.cn/',
    )
  })

  it('lets an authenticated user create a blog post', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = String(input)
      if (path.endsWith('/api/system/status')) {
        return new Response(JSON.stringify({
          status: 'UP',
          databaseReady: true,
          version: 'test',
          timestamp: '2026-12-01T10:00:00Z',
        }), { status: 200 })
      }
      if (path.endsWith('/api/auth/me')) {
        return new Response(JSON.stringify({
          id: 1,
          email: 'writer@example.com',
          displayName: '写作者',
        }), { status: 200 })
      }
      if (path.endsWith('/api/blog/posts/mine')) {
        return new Response(JSON.stringify([]), { status: 200 })
      }
      if (path.endsWith('/api/auth/csrf')) {
        return new Response(JSON.stringify({
          token: 'test-csrf-token',
          headerName: 'X-XSRF-TOKEN',
        }), { status: 200 })
      }
      if (path.endsWith('/api/blog/posts') && init?.method === 'POST') {
        return new Response(JSON.stringify({
          id: 9,
          title: '测试文章',
          summary: '测试摘要',
          content: '测试正文',
          createdAt: '2026-12-01T10:00:00Z',
          updatedAt: '2026-12-01T10:00:00Z',
        }), { status: 201 })
      }
      return new Response(JSON.stringify({ message: 'unexpected request' }), { status: 500 })
    }))

    render(<App />)

    const editorButton = await screen.findByRole('button', { name: '写博文' })
    fireEvent.click(editorButton)
    fireEvent.change(await screen.findByLabelText('标题'), { target: { value: '测试文章' } })
    fireEvent.change(screen.getByLabelText('摘要'), { target: { value: '测试摘要' } })
    fireEvent.change(screen.getByLabelText('正文'), { target: { value: '测试正文' } })
    fireEvent.click(screen.getByRole('button', { name: '保存到数据库' }))

    await waitFor(() => {
      expect(screen.getByText('文章《测试文章》已写入数据库。')).toBeInTheDocument()
    })
    expect(screen.getByRole('heading', { name: '测试文章' })).toBeInTheDocument()
  })
})
