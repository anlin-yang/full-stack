import { useLocation, useNavigate } from 'react-router-dom'

export function MemberNavigation() {
  const location = useLocation()
  const navigate = useNavigate()

  return (
    <div className="tabs member-tabs" aria-label="登录后菜单">
      <button className={location.pathname === '/' ? 'active' : ''} onClick={() => navigate('/')}>账户</button>
      <button className={location.pathname === '/blog' ? 'active' : ''} onClick={() => navigate('/blog')}>写博文</button>
    </div>
  )
}
