import { CalendarDays } from 'lucide-react'
import type { ComponentProps } from 'react'
import { NotesInput } from './Notes'
import { ResumePicker } from './ResumePicker'
import { Input } from '@/components/ui/controls'
import {
  choices,
  displayDate,
  fieldName,
  column,
  customValues,
  type Application,
  type Catalog,
  type Field,
} from './model'

export function DateInput({ value, ...props }: ComponentProps<'input'> & { value: string }) {
  return (
    <div className="relative flex h-10 min-w-0 items-center justify-between rounded-md border bg-card px-3 font-normal tabular-nums focus-within:ring-2 focus-within:ring-primary">
      <span aria-hidden>{displayDate(value) || 'DD/MM/YYYY'}</span>
      <CalendarDays size={16} aria-hidden />
      <input
        {...props}
        value={value}
        type="date"
        className="absolute inset-0 h-full w-full min-w-0 cursor-pointer opacity-0 focus:opacity-100 focus:bg-card focus:px-2"
        onClick={(e) => {
          try {
            e.currentTarget.showPicker?.()
          } catch {
            /* The native control still works. */
          }
        }}
      />
    </div>
  )
}

export function FieldInput({
  field,
  catalog,
  row,
  value,
  onChange,
  onExpandNotes,
  onPick,
  label = fieldName(field, catalog),
}: {
  field: Field
  catalog: Catalog
  row?: Application
  value: string
  onChange: (next: string) => void
  onExpandNotes?: () => void
  onPick?: (name: string) => void
  label?: string
}) {
  const props = {
    'aria-label': label,
    value,
    onChange: (e: { target: { value: string } }) => onChange(e.target.value),
  }
  const c = column(field, catalog)
  if (c?.field_type === 'checkbox')
    return (
      <input
        aria-label={c.name}
        className="size-6 accent-primary"
        type="checkbox"
        checked={value === 'true'}
        onChange={(e) => onChange(String(e.target.checked))}
      />
    )
  if (c?.field_type === 'dropdown')
    return (
      <select {...props} className="field-control">
        <option value="">Unspecified</option>
        {catalog.options
          .filter(
            (o) => o.column_id === c.id && (!o.is_archived || o.id === customValues(row)[c.id]),
          )
          .map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
      </select>
    )
  if (c?.field_type === 'number') return <Input {...props} type="number" step="any" />
  if (c?.field_type === 'url') return <Input {...props} type="url" placeholder="https://" />
  if (field === 'date_applied' || c?.field_type === 'date') return <DateInput {...props} />
  if (field === 'status_id')
    return (
      <select className="field-control" {...props}>
        {choices(catalog.options, 'status', row?.status_id).map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    )
  if (field === 'notes')
    return <NotesInput value={value} onChange={onChange} onExpand={onExpandNotes} />
  if (field === 'resume')
    return (
      <ResumePicker
        options={choices(catalog.options, 'resume', row?.resume_id)}
        value={value}
        onChange={onChange}
        onPick={onPick}
      />
    )
  return (
    <Input
      {...props}
      type={field === 'salary' ? 'number' : 'text'}
      step={field === 'salary' ? 'any' : undefined}
    />
  )
}

export function Value({
  value,
  field,
  row,
  catalog,
}: {
  value: string
  field: Field
  row: Application
  catalog: Catalog
}) {
  if (!value) return <>—</>
  const c = column(field, catalog)
  const id =
    field === 'status_id'
      ? row.status_id
      : field === 'resume'
        ? row.resume_id
        : c?.field_type === 'dropdown'
          ? customValues(row)[c.id]
          : null
  const option = id ? catalog.options.find((o) => o.id === id) : undefined
  if (option && (option.color || field === 'status_id'))
    return (
      <span className="status-badge" data-color={option.color}>
        {value}
      </span>
    )
  return <>{value}</>
}
