import type { CurrentUser } from '@fullstack/shared-types'
import { initials } from '@fullstack/utils'

type AccountPanelProps = {
  user: CurrentUser
  onLogout: () => void
  busy: boolean
}

export function AccountPanel({ user, onLogout, busy }: AccountPanelProps) {
  return (
    <div className="signed-in">
      <div className="avatar">{initials(user.displayName)}</div>
      <div className="section-label">AUTHENTICATED</div>
      <h2>{user.displayName}</h2>
      <p>{user.email}</p>
      <button onClick={onLogout} disabled={busy}>退出登录</button>
    </div>
  )
}
