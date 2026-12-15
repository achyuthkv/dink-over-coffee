import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'

// A piece of screen state kept in the URL's query string, so a reload or a
// shared link opens the same view. The default value is left out of the URL.
//   push: true   opening adds a history entry, so back closes it; closing
//                replaces, so history doesn't fill up with closed screens
//   push: false  replaces the current one (filters, tabs, months)
export function useQueryState(key, fallback = null, { push = false } = {}) {
  const [params, setParams] = useSearchParams()
  const value = params.get(key) ?? fallback
  const set = useCallback((next) => {
    setParams(prev => {
      const p = new URLSearchParams(prev)
      if (next == null || next === fallback || next === '') p.delete(key)
      else p.set(key, String(next))
      return p
    }, { replace: !push || next == null || next === fallback, state: { inApp: true } })
  }, [key, fallback, push, setParams])
  return [value, set]
}
