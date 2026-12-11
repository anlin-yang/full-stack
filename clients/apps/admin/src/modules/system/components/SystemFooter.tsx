import type { SystemStatus } from '@fullstack/shared-types'
import { formatTime } from '@fullstack/utils'

export function SystemFooter({ status }: { status: SystemStatus | null }) {
  return (
    <footer>
      <div className="footer-meta">
        <span>ENV / LOCAL</span>
        <span>API / {status?.version ?? 'OFFLINE'}</span>
        <span>TIME / {status ? formatTime(status.timestamp) : '—'}</span>
      </div>
      <a className="footer-icp" href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">
        京ICP备2026087399号-1
      </a>
    </footer>
  )
}
