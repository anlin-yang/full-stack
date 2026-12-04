import type { SystemStatus } from '@fullstack/shared-types'
import { formatTime } from '@fullstack/utils'

export function SystemFooter({ status }: { status: SystemStatus | null }) {
  return (
    <footer>
      <span>ENV / LOCAL</span>
      <span>API / {status?.version ?? 'OFFLINE'}</span>
      <span>TIME / {status ? formatTime(status.timestamp) : '—'}</span>
    </footer>
  )
}
