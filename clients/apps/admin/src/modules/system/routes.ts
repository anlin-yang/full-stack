import { createElement } from 'react'
import type { RouteObject } from 'react-router-dom'
import { SystemStatusPage } from './pages/status/SystemStatusPage'

export const systemRoutes: RouteObject[] = [
  {
    path: 'system',
    element: createElement(SystemStatusPage),
    handle: { menu: 'system', title: '系统状态' },
  },
]
