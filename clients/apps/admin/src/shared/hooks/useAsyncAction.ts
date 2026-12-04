import { useCallback, useState } from 'react'

/**
 * 把一个异步动作包装成 busy 状态，避免每个表单各写一遍 try/finally。
 * 这正是"被第二处复制就必须提升到 shared/"的典型例子。
 */
export function useAsyncAction() {
  const [busy, setBusy] = useState(false)

  const run = useCallback(async <T,>(action: () => Promise<T>): Promise<T> => {
    setBusy(true)
    try {
      return await action()
    } finally {
      setBusy(false)
    }
  }, [])

  return { busy, run }
}
