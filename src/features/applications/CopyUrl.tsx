import { useEffect, useState } from 'react'
import { Check, Copy, CircleAlert } from 'lucide-react'

export function CopyUrl({ url }: { url: string }) {
  const [message, setMessage] = useState('')
  useEffect(() => {
    if (!message) return
    const timer = window.setTimeout(() => setMessage(''), 1800)
    return () => window.clearTimeout(timer)
  }, [message])

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setMessage('URL copied')
    } catch {
      setMessage('Couldn’t copy URL')
    }
  }

  const Icon = !message ? Copy : message === 'URL copied' ? Check : CircleAlert
  return (
    <button
      type="button"
      aria-label={'Copy URL ' + url}
      title={message || 'Copy URL'}
      className="pointer-events-none relative order-first -ml-1 grid size-7 shrink-0 place-items-center rounded text-primary opacity-0 group-hover/url:pointer-events-auto group-hover/url:opacity-100 hover:bg-muted focus-visible:opacity-100"
      onClick={copy}
    >
      <Icon size={15} aria-hidden />
      <span className="sr-only" role="status">
        {message}
      </span>
    </button>
  )
}
