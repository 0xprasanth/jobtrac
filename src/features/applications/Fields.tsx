import { CalendarDays } from 'lucide-react'
import type { ComponentProps } from 'react'
import { Input } from '@/components/ui/controls'
import { choices, displayDate, labels, type Application, type Catalog, type Field } from './model'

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
}: {
  field: Field
  catalog: Catalog
  row?: Application
  value: string
  onChange: (next: string) => void
}) {
  const props = {
    'aria-label': labels[field],
    value,
    onChange: (e: { target: { value: string } }) => onChange(e.target.value),
  }
  if (field === 'date_applied') return <DateInput {...props} />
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
  if (field === 'notes') return <textarea {...props} rows={3} className="field-control py-2" />
  if (field === 'resume')
    return (
      <>
        <Input
          {...props}
          list="filenames"
          placeholder="Choose or type a new name"
          autoComplete="off"
        />
        <datalist id="filenames">
          {choices(catalog.options, 'resume', row?.resume_id).map((o) => (
            <option value={o.label} key={o.id} />
          ))}
        </datalist>
      </>
    )
  return (
    <Input
      {...props}
      type={field === 'salary' ? 'number' : 'text'}
      step={field === 'salary' ? 'any' : undefined}
    />
  )
}

export function Value({ value, field }: { value: string; field: Field }) {
  if (!value) return <>—</>
  if (field === 'status_id')
    return (
      <span className="status-badge" data-status={value}>
        {value}
      </span>
    )
  return <>{value}</>
}
