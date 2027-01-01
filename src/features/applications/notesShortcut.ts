import type { KeyboardEvent } from 'react'

export function openNotes(event: KeyboardEvent, open: () => void) {
  if (event.key !== 'Enter' || !event.shiftKey || event.nativeEvent.isComposing) return
  event.preventDefault()
  open()
}
