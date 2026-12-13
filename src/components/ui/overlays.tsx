import type { ComponentProps, ReactElement, ReactNode } from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import * as Menu from '@radix-ui/react-dropdown-menu'
import { Check, X } from 'lucide-react'
import { cn } from '@/lib/utils'

import { Button } from './controls'

type PopupProps = { trigger: ReactElement; title: string; children: ReactNode }

export function Dialog({
  trigger,
  title,
  children,
  onClose,
  className,
}: Omit<PopupProps, 'trigger'> & {
  trigger?: ReactElement
  onClose?: () => void
  className?: string
}) {
  return (
    <DialogPrimitive.Root
      open={trigger ? undefined : true}
      onOpenChange={(open) => {
        if (!open) onClose?.()
      }}
    >
      {trigger && <DialogPrimitive.Trigger asChild>{trigger}</DialogPrimitive.Trigger>}
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-black/40" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className={cn(
            'fixed top-1/2 left-1/2 z-50 max-h-[90dvh] w-[min(28rem,calc(100%-2rem))] -translate-1/2 overflow-y-auto rounded-xl border bg-card p-6 text-foreground shadow-xl',
            className,
          )}
        >
          <div className="mb-6 flex items-center justify-between">
            <DialogPrimitive.Title className="text-xl font-semibold tracking-tight">
              {title}
            </DialogPrimitive.Title>
            <DialogPrimitive.Close asChild>
              <Button
                variant="ghost"
                className="-mr-2 size-10 p-0"
                aria-label={`Close ${title.toLowerCase()}`}
              >
                <X aria-hidden />
              </Button>
            </DialogPrimitive.Close>
          </div>
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

export function Dropdown({ title, trigger, children }: PopupProps) {
  return (
    <Menu.Root>
      <Menu.Trigger asChild>{trigger}</Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          align="end"
          sideOffset={7}
          collisionPadding={12}
          className="z-30 max-h-(--radix-dropdown-menu-content-available-height) min-w-48 overflow-y-auto rounded-lg border bg-card p-1 text-sm text-foreground shadow-lg"
        >
          <Menu.Label className="max-w-60 px-3 py-2 text-xs font-medium wrap-anywhere text-muted-foreground">
            {title}
          </Menu.Label>
          {children}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  )
}

export function MenuItem({ className, ...props }: ComponentProps<typeof Menu.Item>) {
  return <Menu.Item className={cn('menu-option', className)} {...props} />
}

export function MenuChoice({ children, ...props }: ComponentProps<typeof Menu.CheckboxItem>) {
  return (
    <Menu.CheckboxItem className="menu-option" {...props}>
      {children}
      <Menu.ItemIndicator className="ml-auto">
        <Check size={15} aria-hidden />
      </Menu.ItemIndicator>
    </Menu.CheckboxItem>
  )
}

export function ChoiceList({
  value,
  options,
  onChange,
}: {
  value: string
  options: readonly string[]
  onChange: (value: string) => void
}) {
  return (
    <Menu.RadioGroup value={value} onValueChange={onChange}>
      {options.map((option) => (
        <Menu.RadioItem className="menu-option" key={option} value={option}>
          {option}
          <Menu.ItemIndicator className="ml-auto">
            <Check size={15} aria-hidden />
          </Menu.ItemIndicator>
        </Menu.RadioItem>
      ))}
    </Menu.RadioGroup>
  )
}
