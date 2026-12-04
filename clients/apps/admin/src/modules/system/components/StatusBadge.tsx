import type { SystemStatus } from '@fullstack/shared-types'

export function StatusBadge({ status }: { status: SystemStatus | null }) {
  return (
    <div className="status">
      <i className={status?.databaseReady ? 'online' : ''} />
      {status?.databaseReady ? '系统与数据库已连接' : '等待后端连接'}
    </div>
  )
}
