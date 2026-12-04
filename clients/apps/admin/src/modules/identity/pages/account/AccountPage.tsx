import { useState } from 'react'
import { AccountPanel } from '../../components/AccountPanel'
import { AuthForm } from '../../components/AuthForm'
import { useSession } from '../../hooks/useSession'
import { MemberNavigation } from '@shared/components/MemberNavigation'
import { useAsyncAction } from '@shared/hooks/useAsyncAction'

type Mode = 'login' | 'register'

export function AccountPage() {
  const [mode, setMode] = useState<Mode>('register')
  const [message, setMessage] = useState('')
  const { user, setUser, signOut } = useSession()
  const { busy, run } = useAsyncAction()

  async function handleLogout() {
    await run(async () => {
      await signOut()
      setMessage('已安全退出。')
    })
  }

  return (
    <div className="auth-card">
      {user ? (
        <>
          <MemberNavigation />
          <AccountPanel user={user} onLogout={handleLogout} busy={busy} />
        </>
      ) : (
        <>
          <div className="tabs">
            <button className={mode === 'register' ? 'active' : ''} onClick={() => setMode('register')}>注册</button>
            <button className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')}>登录</button>
          </div>
          <AuthForm mode={mode} onAuthenticated={setUser} onMessage={setMessage} />
        </>
      )}
      {message && <div className="message" role="status">{message}</div>}
    </div>
  )
}
