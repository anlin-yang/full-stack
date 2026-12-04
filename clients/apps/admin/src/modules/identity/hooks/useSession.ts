import { useCallback, useEffect, useState } from 'react'
import type { CurrentUser } from '@fullstack/shared-types'
import { getCurrentUser, logout as logoutRequest } from '../api'

export function useSession() {
  const [user, setUser] = useState<CurrentUser | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    void getCurrentUser()
      .then((next) => {
        if (!cancelled) setUser(next)
      })
      .catch(() => {
        if (!cancelled) setUser(null)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  const signOut = useCallback(async () => {
    await logoutRequest()
    setUser(null)
  }, [])

  return { user, setUser, signOut, loading }
}
