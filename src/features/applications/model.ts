import { z } from 'zod'
import type { Tables } from '@/types/database'
export type Application = Tables<'applications'>
export type Option = Tables<'dropdown_options'>
export type Column = Tables<'column_definitions'>
export type Catalog = { options: Option[]; columns: Column[] }

export function localDate(now = new Date()) {
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-')
}
export function displayDate(value: string) {
  return value.split('-').reverse().join('/')
}
export function webLink(value: string) {
  if (!/^https?:\/\//i.test(value)) return
  try {
    return new URL(value).href
  } catch {
    return
  }
}

export const labels = {
  company: 'Company',
  position: 'Position',
  status_id: 'Interview status',
  date_applied: 'Date applied',
  salary: 'Salary',
  website: 'Website',
  notes: 'Notes',
  resume: 'Resume file name',
}
export type Field = keyof typeof labels | `custom.${string}`
export function isCustom(field: Field): field is `custom.${string}` {
  return field.startsWith('custom.')
}
export function column(field: Field, data: Catalog) {
  return data.columns.find((c) => 'custom.' + c.id === field)
}
export function fieldName(field: Field, data: Catalog) {
  return isCustom(field) ? (column(field, data)?.name ?? 'Custom field') : labels[field]
}
export function activeFields(data: Catalog, visibleOnly = false): Field[] {
  return [
    ...fields,
    ...data.columns
      .filter((c) => !c.is_archived && (!visibleOnly || c.is_visible))
      .map((c) => ('custom.' + c.id) as Field),
  ]
}
export function customValues(row?: Application) {
  const obj = row?.custom_fields
  return typeof obj === 'object' && obj && !Array.isArray(obj) ? obj : {}
}
export function validation(catalog: Catalog) {
  return schema.superRefine(({ custom }, ctx) => {
    for (const c of catalog.columns) {
      const v = custom[c.id]
      if (!v || c.is_archived) continue
      let message = ''
      if (c.field_type === 'url' && !webLink(v)) message = 'Enter a full HTTP or HTTPS link'
      if (c.field_type === 'number' && !Number.isFinite(Number(v))) message = 'Enter a number'
      if (c.field_type === 'date' && !z.iso.date().safeParse(v).success) message = 'Choose a date'
      if (message) ctx.addIssue({ code: 'custom', message, path: ['custom', c.id] })
    }
  })
}
export function encodeCustom(data: Catalog, values: Draft['custom'], row?: Application) {
  const result = { ...customValues(row) }
  for (const c of data.columns) {
    if (c.is_archived || !(c.id in values)) continue
    const raw = values[c.id]
    if (!raw) {
      delete result[c.id]
      continue
    }
    result[c.id] =
      c.field_type === 'number' ? Number(raw) : c.field_type === 'checkbox' ? raw === 'true' : raw
  }
  return result
}
export function readDraft(values: Draft, field: Field) {
  return isCustom(field) ? (values.custom[field.slice(7)] ?? '') : values[field]
}
export function sortValue(row: Application, key: Field, data: Catalog) {
  if (key === 'date_applied' || key === 'salary') return row[key]
  const c = column(key, data)
  if (c && (c.field_type === 'date' || c.field_type === 'number')) return customValues(row)[c.id]
  return displayValue(row, key, data)
}
export const fields = Object.keys(labels) as Field[]
export const schema = z.object({
  custom: z.record(z.string(), z.string()),
  company: z.string().trim().min(1, 'Enter a company'),
  position: z.string().trim().min(1, 'Enter a position'),
  status_id: z.string().min(1, 'Choose a status'),
  date_applied: z.iso.date('Select a valid date'),
  salary: z
    .string()
    .trim()
    .refine(
      (v) => !v || (Number.isFinite(Number(v)) && Number(v) >= 0),
      'Enter a non-negative salary',
    ),
  website: z.string().trim(),
  notes: z.string(),
  resume: z.string().trim(),
})
export type Draft = z.infer<typeof schema>
export function draft({ options, columns }: Catalog, row?: Application): Draft {
  const statuses = options.filter((o) => o.kind === 'status' && !o.is_archived)
  return {
    custom: Object.fromEntries(
      columns
        .filter((c) => !c.is_archived)
        .map((c) => [c.id, String(customValues(row)[c.id] ?? '')]),
    ),
    company: row?.company ?? '',
    position: row?.position ?? '',
    status_id:
      row?.status_id ??
      statuses.find((o) => o.status_key === 'applied')?.id ??
      statuses[0]?.id ??
      '',
    date_applied: row?.date_applied ?? localDate(),
    salary: row?.salary?.toString() ?? '',
    website: row?.website ?? '',
    notes: row?.notes ?? '',
    resume: options.find((o) => o.id === row?.resume_id)?.label ?? '',
  }
}
export function choices(options: Option[], kind: Option['kind'], current?: string | null) {
  return options.filter((o) => o.kind === kind && (!o.is_archived || o.id === current))
}
export function displayValue(row: Application, key: Field, data: Catalog) {
  const { options } = data
  if (isCustom(key)) {
    const c = column(key, data)
    if (!c) return ''
    const value = customValues(row)[c.id]
    if (value == null) return ''
    if (c.field_type === 'dropdown') return options.find((o) => o.id === value)?.label ?? ''
    if (c.field_type === 'date') return displayDate(String(value))
    if (c.field_type === 'checkbox') return value ? 'Yes' : 'No'
    return String(value)
  }
  if (key === 'status_id' || key === 'resume')
    return (
      options.find((o) => o.id === (key === 'resume' ? row.resume_id : row.status_id))?.label ?? ''
    )
  if (key === 'date_applied') return displayDate(row.date_applied)
  return String(row[key] ?? '')
}
