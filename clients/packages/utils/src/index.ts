/**
 * 全端通用纯函数。
 *
 * 规则：禁止 DOM API 与平台专属对象，保证 Web / 小程序 / RN 都能直接复用。
 */

export function formatDateTime(value: string | number | Date, locale = 'zh-CN'): string {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) {
    return '—'
  }
  return date.toLocaleString(locale)
}

export function formatTime(value: string | number | Date, locale = 'zh-CN'): string {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) {
    return '—'
  }
  return date.toLocaleTimeString(locale)
}

export function initials(name: string): string {
  const trimmed = name.trim()
  return trimmed ? trimmed.slice(0, 1).toUpperCase() : '?'
}
