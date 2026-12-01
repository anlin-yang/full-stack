import { FormEvent, useEffect, useState } from 'react'
import { api, BlogPost, CurrentUser, SystemStatus } from './api'
import './styles.css'

type Mode = 'login' | 'register'
type MemberView = 'account' | 'editor'

export default function App() {
  const [status, setStatus] = useState<SystemStatus | null>(null)
  const [user, setUser] = useState<CurrentUser | null>(null)
  const [mode, setMode] = useState<Mode>('register')
  const [memberView, setMemberView] = useState<MemberView>('account')
  const [posts, setPosts] = useState<BlogPost[]>([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    void api.status().then(setStatus).catch(() => setStatus(null))
    void api.currentUser()
      .then((currentUser) => {
        setUser(currentUser)
        void api.myBlogPosts().then(setPosts).catch(() => setPosts([]))
      })
      .catch(() => setUser(null))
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
      const currentUser = await api.currentUser()
      setUser(currentUser)
      setPosts(await api.myBlogPosts())
      setMemberView('account')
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
      setPosts([])
      setMemberView('account')
      setMessage('已安全退出。')
    } finally {
      setBusy(false)
    }
  }

  async function submitBlog(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    setBusy(true)
    setMessage('')

    try {
      const created = await api.createBlogPost(
        String(data.get('title')),
        String(data.get('summary')),
        String(data.get('content')),
      )
      setPosts((current) => [created, ...current])
      setMessage(`文章《${created.title}》已写入数据库。`)
      form.reset()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '文章保存失败，请重试。')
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
          {['React 19', 'Spring Boot 4', 'Java 21', 'MySQL 8.x', 'Docker'].map((item) => (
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
            <>
              <div className="tabs member-tabs" aria-label="登录后菜单">
                <button
                  className={memberView === 'account' ? 'active' : ''}
                  onClick={() => setMemberView('account')}
                >账户</button>
                <button
                  className={memberView === 'editor' ? 'active' : ''}
                  onClick={() => setMemberView('editor')}
                >写博文</button>
              </div>

              {memberView === 'account' ? (
                <div className="signed-in">
                  <div className="avatar">{user.displayName.slice(0, 1).toUpperCase()}</div>
                  <div className="section-label">AUTHENTICATED</div>
                  <h2>{user.displayName}</h2>
                  <p>{user.email}</p>
                  <button onClick={logout} disabled={busy}>退出登录</button>
                </div>
              ) : (
                <div className="blog-editor">
                  <div className="section-label">NEW BLOG POST</div>
                  <h2>创建博文</h2>
                  <form onSubmit={submitBlog}>
                    <label>
                      标题
                      <input name="title" maxLength={200} required placeholder="文章标题" />
                    </label>
                    <label>
                      摘要
                      <textarea name="summary" maxLength={500} required rows={3} placeholder="用几句话概括文章" />
                    </label>
                    <label>
                      正文
                      <textarea name="content" maxLength={50000} required rows={10} placeholder="开始写作…" />
                    </label>
                    <button className="primary" disabled={busy}>{busy ? '保存中…' : '保存到数据库'}</button>
                  </form>

                  <div className="post-list">
                    <div className="section-label">MY POSTS · {posts.length}</div>
                    {posts.length === 0 ? (
                      <p className="empty-posts">还没有文章，创建第一篇吧。</p>
                    ) : posts.map((post) => (
                      <article key={post.id}>
                        <h3>{post.title}</h3>
                        <p>{post.summary}</p>
                        <time>{new Date(post.createdAt).toLocaleString('zh-CN')}</time>
                      </article>
                    ))}
                  </div>
                </div>
              )}
            </>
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
