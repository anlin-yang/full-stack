import { useEffect, useState } from 'react'
import type { BlogPost } from '@fullstack/shared-types'
import { listMyPosts } from '../api'

export function useMyPosts() {
  const [posts, setPosts] = useState<BlogPost[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    void listMyPosts()
      .then((next) => {
        if (!cancelled) setPosts(next)
      })
      .catch(() => {
        if (!cancelled) setPosts([])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  return { posts, setPosts, loading }
}
