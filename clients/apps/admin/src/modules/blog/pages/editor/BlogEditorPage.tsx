import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useSession } from '@modules/identity'
import { MemberNavigation } from '@shared/components/MemberNavigation'
import { BlogEditor } from '../../components/BlogEditor'

export function BlogEditorPage() {
  const [message, setMessage] = useState('')
  const { user, loading } = useSession()

  if (loading) {
    return <div className="auth-card"><p>正在读取登录状态…</p></div>
  }
  if (!user) {
    return <Navigate to="/" replace />
  }

  return (
    <div className="auth-card">
      <MemberNavigation />
      <BlogEditor onMessage={setMessage} />
      {message && <div className="message" role="status">{message}</div>}
    </div>
  )
}
