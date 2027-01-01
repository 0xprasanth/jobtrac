import { useRef, useState } from 'react'
import { ArrowUpRight, Check, ChevronDown, X } from 'lucide-react'
import { NotesDialog } from './Notes'
import { openNotes } from './notesShortcut'
import { CopyUrl } from './CopyUrl'
import { FieldInput, Value } from './Fields'
import {
  draft,
  displayValue,
  fieldName,
  column,
  customValues,
  choices,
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
  const [expanded, setExpanded] = useState(false)
  const [error, setError] = useState('')
  const button = useRef<HTMLButtonElement>(null)
  const display =
    field === 'salary' && row.salary != null
      ? salary.format(row.salary)
      : displayValue(row, field, data)
  const custom = column(field, data)
  const link = (field === 'website' || custom?.field_type === 'url') && webLink(display)
  const label = fieldName(field, data) + ' for ' + row.company
  function finish(nextInput?: string, focus = true) {
    const initial = draft(data, row)
    if (nextInput !== undefined && readDraft(initial, field) !== nextInput) {
      const result = validation(data).safeParse(
        isCustom(field)
          ? { ...initial, custom: { ...initial.custom, [field.slice(7)]: nextInput } }
          : { ...initial, [field]: nextInput },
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
  const validationError = error && (
    <span role="alert" className="whitespace-normal text-destructive">
      {error}
    </span>
  )
  if (field === 'status_id' || custom?.field_type === 'dropdown') {
    const selected = custom ? String(customValues(row)[custom.id] ?? '') : row.status_id
    return (
      <>
        <div className="inline-dropdown" title={display}>
          <span aria-hidden className="truncate">
            <Value field={field} value={display} row={row} catalog={data} />
          </span>
          <ChevronDown aria-hidden size={15} className="shrink-0 text-muted-foreground" />
          <FieldInput
            field={field}
            label={label}
            value={selected}
            onChange={(next) => finish(next, false)}
            catalog={data}
            row={row}
          />
        </div>
        {validationError}
      </>
    )
  }
  if (expanded)
    return (
      <NotesDialog
        value={input ?? display}
        cancel={() => {
          setExpanded(false)
          if (input === undefined) requestAnimationFrame(() => button.current?.focus())
        }}
        save={(text) => {
          setExpanded(false)
          finish(text)
        }}
      />
    )
  if (input !== undefined)
    return (
      <div
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) finish(input, false)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            finish()
          }
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault()
            finish(input)
          }
          if (event.key === 'Tab') {
            const cell = event.currentTarget.closest('td')
            const cells = Array.from(
              cell?.closest('table')?.querySelectorAll('td[data-entry]') ?? [],
            )
            const target = cell && cells[cells.indexOf(cell) + (event.shiftKey ? -1 : 1)]
            if (target) {
              event.preventDefault()
              if (finish(input, false))
                requestAnimationFrame(() =>
                  target.querySelector<HTMLElement>('button, select')?.focus(),
                )
            } else finish(input, false)
          }
        }}
      >
        <div
          ref={(node) => {
            if (node && !node.contains(document.activeElement))
              node.querySelector<HTMLElement>('input,textarea,select')?.focus()
          }}
        >
          <FieldInput
            field={field}
            value={input}
            onChange={setInput}
            onExpandNotes={() => setExpanded(true)}
            onPick={finish}
            catalog={data}
            row={row}
          />
        </div>
        {validationError}
        {field !== 'resume' && (
          <div className="flex justify-end gap-2 pt-1">
            <button
              aria-label="Cancel cell edit"
              className="rounded p-1 hover:bg-muted"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => finish()}
            >
              <X size={15} />
            </button>
            <button
              aria-label="Save cell"
              className="rounded bg-primary p-1 text-primary-foreground"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => finish(input)}
            >
              <Check size={15} />
            </button>
          </div>
        )}
      </div>
    )
  return (
    <div className="group/url flex items-center">
      <button
        ref={button}
        type="button"
        aria-label={'Edit ' + label + (field !== 'company' && display ? ' · ' + display : '')}
        className="flex min-h-8 min-w-0 grow items-center justify-between gap-1 rounded px-2 text-left hover:bg-muted"
        title={
          field === 'notes'
            ? [display, 'Shift+Enter to expand notes'].filter(Boolean).join('\n')
            : display
        }
        aria-keyshortcuts={field === 'notes' ? 'Shift+Enter' : undefined}
        onKeyDown={
          field === 'notes' ? (event) => openNotes(event, () => setExpanded(true)) : undefined
        }
        onClick={() => setInput(readDraft(draft(data, row), field))}
      >
        <span className="truncate">
          <Value field={field} value={display} row={row} catalog={data} />
        </span>
        {field === 'resume' && choices(data.options, 'resume', row.resume_id).length > 0 && (
          <ChevronDown aria-hidden size={15} className="shrink-0 text-muted-foreground" />
        )}
      </button>
      {link && <CopyUrl url={display} />}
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
