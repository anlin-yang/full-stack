import { createElement } from 'react'
import type { RouteObject } from 'react-router-dom'
import { BlogEditorPage } from './pages/editor/BlogEditorPage'

export const blogRoutes: RouteObject[] = [
  {
    path: 'blog',
    element: createElement(BlogEditorPage),
    handle: { menu: 'blog', title: '写博文' },
  },
]
