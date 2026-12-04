import { request } from '@fullstack/api-client'
import type { SystemStatus } from '@fullstack/shared-types'

export function getSystemStatus(): Promise<SystemStatus> {
  return request<SystemStatus>('/api/system/status')
}
