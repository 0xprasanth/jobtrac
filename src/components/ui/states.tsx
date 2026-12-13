import type { ReactNode } from 'react'
import { LoaderCircle } from 'lucide-react'
import { Button } from './controls'

export function Loading({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="flex items-center gap-2 text-muted-foreground">
      <LoaderCircle className="motion-safe:animate-spin" size={19} aria-hidden />
      {children}
    </p>
  )
}

export function ErrorState({
  title,
  children,
  onRetry,
}: {
  title: string
  children: ReactNode
  onRetry: () => void
}) {
  return (
    <div>
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p role="alert" className="mt-3 text-muted-foreground">
        {children}
      </p>
      <Button variant="primary" className="mt-6" onClick={onRetry}>
        Try again
      </Button>
    </div>
  )
}

export function EmptyState({
  art,
  title,
  children,
  action,
}: {
  art: ReactNode
  title: string
  children: ReactNode
  action: ReactNode
}) {
  return (
    <div className="flex min-h-80 flex-col items-center justify-center px-5 py-8 text-center sm:min-h-[clamp(23rem,50vh,36rem)] sm:py-12">
      {art}
      <h2 className="mt-5 text-xl font-semibold tracking-tight">{title}</h2>
      <p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">{children}</p>
      <div className="mt-5">{action}</div>
    </div>
  )
}
