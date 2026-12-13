import { useRef, useState } from 'react'
import { ArrowUpRight, Check, X } from 'lucide-react'
import { FieldInput, Value } from './Fields'
import {
  draft,
  displayValue,
  fieldName,
  column,
  isCustom,
  encodeCustom,
  readDraft,
  validation,
  webLink,
  type Application,
  type Field,
  type Draft,
  type Catalog,
} from './model'

type Props = {
  salary: Intl.NumberFormat
  row: Application
  field: Field
  data: Catalog
  save: (values: Draft, next: Application) => void
}
export function InlineCell({ row, field, data, save, salary }: Props) {
  const [input, setInput] = useState<string>()
  const [error, setError] = useState('')
  const button = useRef<HTMLButtonElement>(null)
  const display =
    field === 'salary' && row.salary != null
      ? salary.format(row.salary)
      : displayValue(row, field, data)
  const link =
    (field === 'website' || column(field, data)?.field_type === 'url') && webLink(display)
  function finish(commit: boolean, focus = true) {
    const initial = draft(data, row)
    if (commit && input !== undefined && readDraft(initial, field) !== input) {
      const result = validation(data).safeParse(
        isCustom(field)
          ? { ...initial, custom: { ...initial.custom, [field.slice(7)]: input } }
          : { ...initial, [field]: input },
      )
      if (!result.success) {
        setError(result.error.issues[0]?.message ?? 'Invalid value')
        return false
      }
      const value = readDraft(result.data, field)
      const next = { ...row }
      if (isCustom(field)) next.custom_fields = encodeCustom(data, result.data.custom, row)
      else if (field === 'salary') next.salary = value ? Number(value) : null
      else if (field === 'resume')
        next.resume_id =
          data.options.find((o) => o.kind === 'resume' && o.label === value)?.id ?? null
      else next[field] = value
      save(result.data, next)
    }
    setInput(undefined)
    setError('')
    if (focus) requestAnimationFrame(() => button.current?.focus())
    return true
  }
  if (input !== undefined)
    return (
      <div
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) finish(true, false)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            finish(false)
          }
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault()
            finish(true)
          }
          if (event.key === 'Tab') {
            const cell = event.currentTarget.closest('td')
            const cells = Array.from(
              cell?.closest('table')?.querySelectorAll('td[data-entry]') ?? [],
            )
            const target = cell && cells[cells.indexOf(cell) + (event.shiftKey ? -1 : 1)]
            if (target) {
              event.preventDefault()
              if (finish(true, false))
                requestAnimationFrame(() =>
                  target.querySelector<HTMLButtonElement>('button')?.focus(),
                )
            } else finish(true, false)
          }
        }}
      >
        <div
          ref={(node) => {
            if (node && !node.contains(document.activeElement))
              node.querySelector<HTMLElement>('input,textarea,select')?.focus()
          }}
        >
          <FieldInput field={field} value={input} onChange={setInput} catalog={data} row={row} />
        </div>
        {error && (
          <span role="alert" className="whitespace-normal text-destructive">
            {error}
          </span>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <button
            aria-label="Cancel cell edit"
            className="rounded p-1 hover:bg-muted"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => finish(false)}
          >
            <X size={15} />
          </button>
          <button
            aria-label="Save cell"
            className="rounded bg-primary p-1 text-primary-foreground"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => finish(true)}
          >
            <Check size={15} />
          </button>
        </div>
      </div>
    )
  return (
    <div className="flex items-center">
      <button
        ref={button}
        type="button"
        aria-label={
          'Edit ' +
          fieldName(field, data) +
          ' for ' +
          row.company +
          (field !== 'company' && display ? ' · ' + display : '')
        }
        className="min-h-8 min-w-0 grow truncate rounded px-2 text-left hover:bg-muted"
        title={display}
        onClick={() => setInput(readDraft(draft(data, row), field))}
      >
        <Value field={field} value={display} row={row} catalog={data} />
      </button>
      {link && (
        <a
          className="text-primary"
          aria-label={'Open ' + display}
          href={link}
          target="_blank"
          rel="noreferrer"
        >
          <ArrowUpRight size={17} />
        </a>
      )}
    </div>
  )
}
