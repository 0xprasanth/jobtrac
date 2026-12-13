import { useId, useLayoutEffect, useRef, useState } from 'react'
import { Check, ChevronDown, FileText, Plus } from 'lucide-react'
import { Input } from '@/components/ui/controls'
import type { Option } from './model'

type Props = {
  options: Option[]
  value: string
  onChange: (name: string) => void
  onPick?: (name: string) => void
}

export function ResumePicker({ options, value, onChange, onPick = onChange }: Props) {
  const id = useId()
  const list = useRef<HTMLSpanElement>(null)
  const [open, setOpen] = useState(false)
  const [filtering, setFiltering] = useState(false)
  const [active, setActive] = useState(-1)
  const search = filtering ? value.trim().toLowerCase() : ''
  const matches = options.filter((o) => o.label.toLowerCase().includes(search))
  const create = !!search && !matches.some((o) => o.label.toLowerCase() === search)
  const names = matches.map((o) => o.label)
  if (create) names.push(value.trim())
  const expanded = open && names.length > 0

  function show() {
    if (open) return
    setFiltering(false)
    setActive(-1)
    setOpen(true)
  }
  function choose(name: string) {
    onPick(name)
    setOpen(false)
  }

  useLayoutEffect(() => {
    const menu = list.current
    if (!expanded || !menu) return
    const cell = menu.closest('td')
    // The table scrolls in both directions. Float outside its clipping region.
    if (cell) {
      const position = () => {
        const { left, top, bottom } = cell.getBoundingClientRect()
        const above = top > window.innerHeight - bottom
        const width = Math.min(288, window.innerWidth - 16)
        Object.assign(menu.style, {
          position: 'fixed',
          width: width + 'px',
          left: Math.max(8, Math.min(left, window.innerWidth - width - 8)) + 'px',
          top: above ? 'auto' : bottom + 'px',
          bottom: above ? window.innerHeight - top + 'px' : 'auto',
          maxHeight: Math.min(200, Math.max(top, window.innerHeight - bottom) - 8) + 'px',
        })
      }
      position()
      window.addEventListener('resize', position)
      window.addEventListener('scroll', position, true)
      return () => {
        window.removeEventListener('resize', position)
        window.removeEventListener('scroll', position, true)
      }
    }
    const reveal = () => list.current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
    reveal()
    window.visualViewport?.addEventListener('resize', reveal)
    return () => window.visualViewport?.removeEventListener('resize', reveal)
  }, [expanded])
  useLayoutEffect(() => {
    if (active >= 0)
      list.current?.children[active]?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }, [active])

  return (
    <span className="relative block min-w-0">
      <Input
        role="combobox"
        aria-label="Resume file name"
        aria-expanded={expanded}
        aria-autocomplete="list"
        aria-controls={expanded ? id : undefined}
        aria-activedescendant={expanded && names[active] ? id + '-' + active : undefined}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        className="h-11 pr-10 md:h-10"
        placeholder={options.length ? 'Choose or type a filename' : 'Type a new filename'}
        value={value}
        onFocus={show}
        onClick={show}
        onBlur={() => setOpen(false)}
        onChange={(event) => {
          setFiltering(true)
          setActive(-1)
          setOpen(true)
          onChange(event.target.value)
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return
          const key = event.key
          if (key === 'ArrowDown' || key === 'ArrowUp') {
            event.preventDefault()
            show()
            const length = open ? names.length : options.length
            const start = key === 'ArrowDown' ? 0 : length - 1
            setActive(
              !expanded || active === -1
                ? start
                : (active + (key === 'ArrowDown' ? 1 : -1) + length) % length,
            )
          } else if (expanded && key === 'Escape') {
            event.preventDefault()
            event.stopPropagation()
            setOpen(false)
          } else if (expanded && key === 'Enter' && names[active]) {
            event.preventDefault()
            event.stopPropagation()
            choose(names[active])
          }
        }}
      />
      {!!options.length && (
        <ChevronDown
          aria-hidden
          size={18}
          className="pointer-events-none absolute top-3 right-3 text-muted-foreground"
        />
      )}
      {expanded && (
        <span
          id={id}
          ref={list}
          role="listbox"
          aria-label="Resume filenames"
          className="resume-options z-30 block max-h-44 overflow-y-auto overscroll-contain rounded-md border bg-card p-1 text-sm shadow-md"
          onMouseDown={(event) => event.preventDefault()}
        >
          {names.map((name, i) => {
            const isNew = create && i === matches.length
            const selected = !isNew && name === value
            const Icon = isNew ? Plus : selected ? Check : FileText
            return (
              <span
                role="option"
                aria-selected={selected}
                id={id + '-' + i}
                key={matches[i]?.id ?? 'new'}
                className="flex min-h-11 cursor-pointer items-center gap-2 rounded px-2 whitespace-normal hover:bg-muted aria-selected:text-primary data-[active=true]:bg-muted"
                data-active={active === i}
                onClick={(event) => {
                  event.preventDefault()
                  choose(name)
                }}
              >
                <Icon size={16} aria-hidden className="shrink-0" />
                <span className="wrap-anywhere">{isNew ? 'Use “' + name + '”' : name}</span>
              </span>
            )
          })}
        </span>
      )}
    </span>
  )
}
