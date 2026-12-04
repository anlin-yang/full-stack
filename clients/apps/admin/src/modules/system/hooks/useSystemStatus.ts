import { useEffect, useState } from 'react'
import type { SystemStatus } from '@fullstack/shared-types'
import { getSystemStatus } from '../api'

export function useSystemStatus() {
  const [status, setStatus] = useState<SystemStatus | null>(null)

  useEffect(() => {
    let cancelled = false

    void getSystemStatus()
      .then((next) => {
        if (!cancelled) setStatus(next)
      })
      .catch(() => {
        if (!cancelled) setStatus(null)
      })

    return () => {
      cancelled = true
    }
  }, [])

  return status
}
