import { createElement } from 'react'
import type { RouteObject } from 'react-router-dom'
import { AccountPage } from './pages/account/AccountPage'

export const identityRoutes: RouteObject[] = [
  {
    index: true,
    element: createElement(AccountPage),
    handle: { menu: 'account', title: '账户' },
  },
]
