import { createBrowserRouter } from 'react-router-dom'
import { blogRoutes } from '@modules/blog'
import { identityRoutes } from '@modules/identity'
import { systemRoutes } from '@modules/system'
import { AppLayout } from '../layouts/AppLayout'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    children: [...identityRoutes, ...blogRoutes, ...systemRoutes],
  },
])
