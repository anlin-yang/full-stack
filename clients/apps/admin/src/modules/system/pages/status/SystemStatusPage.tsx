import { useSystemStatus } from '../../hooks/useSystemStatus'

export function SystemStatusPage() {
  const status = useSystemStatus()

  return (
    <div className="auth-card">
      <div className="section-label">SYSTEM STATUS</div>
      <h2>{status?.status ?? 'CHECKING'}</h2>
      <p>{status?.databaseReady ? '应用与数据库连接正常。' : '正在等待后端和数据库。'}</p>
    </div>
  )
}
