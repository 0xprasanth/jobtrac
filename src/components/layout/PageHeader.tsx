import type { ReactNode } from 'react'

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex min-h-10 flex-wrap items-center justify-between gap-3 sm:mb-8">
      <h1 className="text-2xl font-semibold tracking-[-0.035em] sm:text-3xl">{title}</h1>
      {children}
    </div>
  )
}
