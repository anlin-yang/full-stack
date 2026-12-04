import { Outlet } from 'react-router-dom'
import { StatusBadge, SystemFooter, useSystemStatus } from '@modules/system'

export function AppLayout() {
  const status = useSystemStatus()

  return (
    <main>
      <nav>
        <a className="brand" href="/">FULL<span>STACK</span></a>
        <StatusBadge status={status} />
      </nav>

      <section className="hero">
        <div className="eyebrow">PRODUCTION-READY FOUNDATION · 01</div>
        <h1>从一行代码，<br />到一次可靠上线。</h1>
        <p>一个刻意保持简单的全栈基线。开发、调试、测试、构建与部署使用同一套可追溯约定。</p>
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

        <Outlet />
      </section>

      <SystemFooter status={status} />
    </main>
  )
}
