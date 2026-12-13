import { z } from 'zod'
import type { Tables } from '@/types/database'
export type Application = Tables<'applications'>
export type Option = Tables<'dropdown_options'>
export type Catalog = { options: Option[] }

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
export type Field = keyof typeof labels
export const fields = Object.keys(labels) as Field[]
export const schema = z.object({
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
export function draft({ options }: Catalog, row?: Application): Draft {
  const statuses = options.filter((o) => o.kind === 'status' && !o.is_archived)
  return {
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
export function displayValue(row: Application, key: Field, { options }: Catalog) {
  if (key === 'status_id' || key === 'resume')
    return (
      options.find((o) => o.id === (key === 'resume' ? row.resume_id : row.status_id))?.label ?? ''
    )
  if (key === 'date_applied') return displayDate(row.date_applied)
  return String(row[key] ?? '')
}
