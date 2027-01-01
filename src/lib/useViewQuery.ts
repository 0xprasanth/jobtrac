import { useMemo } from 'react'
import { navigate, useSearch } from 'wouter/use-browser-location'
import { z } from 'zod'

type ViewParam = 'q' | 'status' | 'from' | 'to' | 'filters' | 'sort' | 'mode' | 'axes'
const date = z.iso.date().catch('')

export function updateViewQuery(changes: Partial<Record<ViewParam, string>>) {
  const next = new URLSearchParams(location.search)
  for (const [key, value] of Object.entries(changes)) {
    if (value) next.set(key, value)
    else next.delete(key)
  }
  const search = next.size ? '?' + next : ''
  if (search !== location.search) navigate(location.pathname + search, { replace: true })
}

export function useViewQuery() {
  const search = useSearch()
  return useMemo(() => {
    const params = new URLSearchParams(search)
    return {
      params,
      update: updateViewQuery,
      from: date.parse(params.get('from')),
      to: date.parse(params.get('to')),
    }
  }, [search])
}
