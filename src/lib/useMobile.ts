import { useSyncExternalStore } from 'react'
const media = () => window.matchMedia?.('(width < 48rem)')
function subscribe(notify: () => void) {
  const query = media()
  query?.addEventListener('change', notify)
  return () => query?.removeEventListener('change', notify)
}
export function useMobile() {
  return useSyncExternalStore(
    subscribe,
    () => media()?.matches ?? false,
    () => false,
  )
}
