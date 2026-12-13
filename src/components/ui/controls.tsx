import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

type ButtonProps = ComponentProps<'button'> & {
  variant?: 'primary' | 'outline' | 'ghost'
}

export function Button({ type = 'button', variant = 'outline', className, ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-md px-3 text-sm font-medium whitespace-nowrap disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground [&_svg]:size-4',
        variant === 'primary' && 'bg-primary text-primary-foreground enabled:hover:bg-primary/90',
        variant === 'outline' && 'border bg-card enabled:hover:bg-muted',
        variant === 'ghost' && 'enabled:hover:bg-muted',
        className,
      )}
      {...props}
    />
  )
}

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      className={cn(
        'h-10 w-full min-w-0 rounded-md border bg-card px-3 text-base placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:bg-muted md:text-sm',
        className,
      )}
      {...props}
    />
  )
}
