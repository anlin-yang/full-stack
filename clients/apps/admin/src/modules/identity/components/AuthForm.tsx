import type { FormEvent } from 'react'
import type { CurrentUser } from '@fullstack/shared-types'
import { useAsyncAction } from '@shared/hooks/useAsyncAction'
import { getCurrentUser, login, register } from '../api'

type Mode = 'login' | 'register'

type AuthFormProps = {
  mode: Mode
  onAuthenticated: (user: CurrentUser) => void
  onMessage: (message: string) => void
}

export function AuthForm({ mode, onAuthenticated, onMessage }: AuthFormProps) {
  const { busy, run } = useAsyncAction()

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const email = String(data.get('email'))
    const password = String(data.get('password'))

    await run(async () => {
      try {
        if (mode === 'register') {
          await register(email, String(data.get('displayName')), password)
        }
        await login(email, password)
        onAuthenticated(await getCurrentUser())
        onMessage(mode === 'register' ? '账户已创建，登录状态已写入 MySQL。' : '登录成功。')
        form.reset()
      } catch (error) {
        onMessage(error instanceof Error ? error.message : '操作失败，请重试。')
      }
    })
  }

  return (
    <form onSubmit={submit}>
      {mode === 'register' && (
        <label>显示名称<input name="displayName" minLength={2} maxLength={60} required placeholder="你的称呼" /></label>
      )}
      <label>邮箱<input name="email" type="email" required placeholder="you@example.com" /></label>
      <label>密码<input name="password" type="password" minLength={8} maxLength={72} required placeholder="至少 8 个字符" /></label>
      <button className="primary" disabled={busy}>{busy ? '处理中…' : mode === 'register' ? '创建测试账户' : '登录'}</button>
    </form>
  )
}
