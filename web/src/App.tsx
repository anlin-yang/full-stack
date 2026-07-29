import { FormEvent, useEffect, useState } from 'react'
import { api, CurrentUser, SystemStatus } from './api'
import './styles.css'

type Mode = 'login' | 'register'

export default function App() {
  const [status, setStatus] = useState<SystemStatus | null>(null)
  const [user, setUser] = useState<CurrentUser | null>(null)
  const [mode, setMode] = useState<Mode>('register')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    void api.status().then(setStatus).catch(() => setStatus(null))
    void api.currentUser().then(setUser).catch(() => setUser(null))
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    const data = new FormData(event.currentTarget)
    const email = String(data.get('email'))
    const password = String(data.get('password'))

    try {
      if (mode === 'register') {
        const displayName = String(data.get('displayName'))
        await api.register(email, displayName, password)
      }
      await api.login(email, password)
      setUser(await api.currentUser())
      setMessage(mode === 'register' ? '账户已创建，登录状态已写入 MySQL。' : '登录成功。')
      event.currentTarget.reset()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '操作失败，请重试。')
    } finally {
      setBusy(false)
    }
  }

  async function logout() {
    setBusy(true)
    try {
      await api.logout()
      setUser(null)
      setMessage('已安全退出。')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main>
      <nav>
        <a className="brand" href="/">FULL<span>STACK</span></a>
        <div className="status">
          <i className={status?.databaseReady ? 'online' : ''} />
          {status?.databaseReady ? '系统与数据库已连接' : '等待后端连接'}
        </div>
      </nav>

      <section className="hero">
        <div className="eyebrow">PRODUCTION-READY FOUNDATION · 01</div>
        <h1>从一行代码，<br />到一次可靠上线。</h1>
        <p>
          一个刻意保持简单的全栈基线。开发、调试、测试、构建与部署使用同一套可追溯约定。
        </p>
        <div className="stack">
          {['React 19', 'Spring Boot 4', 'Java 21', 'MySQL 8.4', 'Docker'].map((item) => (
            <span key={item}>{item}</span>
          ))}
        </div>
      </section>

      <section className="workspace">
        <div className="checklist">
          <div className="section-label">VERTICAL SLICE</div>
          <h2>首条链路已经接通</h2>
          <ol>
            <li><b>01</b><span>React 通过同域 API 发起请求</span><em>READY</em></li>
            <li><b>02</b><span>Spring Security 校验 CSRF 与身份</span><em>READY</em></li>
            <li><b>03</b><span>MyBatis 写入 Flyway 管理的表</span><em>READY</em></li>
            <li><b>04</b><span>Session 持久化到 MySQL</span><em>READY</em></li>
          </ol>
          <div className="command">
            <small>START LOCALLY</small>
            <code>make infra-up · make dev-api · make dev-web</code>
          </div>
        </div>

        <div className="auth-card">
          {user ? (
            <div className="signed-in">
              <div className="avatar">{user.displayName.slice(0, 1).toUpperCase()}</div>
              <div className="section-label">AUTHENTICATED</div>
              <h2>{user.displayName}</h2>
              <p>{user.email}</p>
              <button onClick={logout} disabled={busy}>退出登录</button>
            </div>
          ) : (
            <>
              <div className="tabs">
                <button className={mode === 'register' ? 'active' : ''} onClick={() => setMode('register')}>注册</button>
                <button className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')}>登录</button>
              </div>
              <form onSubmit={submit}>
                {mode === 'register' && (
                  <label>显示名称<input name="displayName" minLength={2} maxLength={60} required placeholder="你的称呼" /></label>
                )}
                <label>邮箱<input name="email" type="email" required placeholder="you@example.com" /></label>
                <label>密码<input name="password" type="password" minLength={8} maxLength={72} required placeholder="至少 8 个字符" /></label>
                <button className="primary" disabled={busy}>{busy ? '处理中…' : mode === 'register' ? '创建测试账户' : '登录'}</button>
              </form>
            </>
          )}
          {message && <div className="message" role="status">{message}</div>}
        </div>
      </section>

      <footer>
        <span>ENV / LOCAL</span>
        <span>API / {status?.version ?? 'OFFLINE'}</span>
        <span>TIME / {status ? new Date(status.timestamp).toLocaleTimeString('zh-CN') : '—'}</span>
      </footer>
    </main>
  )
}
