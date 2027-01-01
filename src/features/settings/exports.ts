import type { TrackerClient } from '@/lib/supabase'
import { pages, readTracker } from '../applications/data'
import {
  activeFields,
  column,
  displayValue,
  fieldName,
  localDate,
  type Application,
  type Catalog,
} from '../applications/model'
import type { Appearance } from './appearance'
import type { Preferences } from './preferences'

function quote(text: string, numeric = false) {
  // Keep spreadsheet software from evaluating text entered as a formula.
  const prefix = !numeric && /^'*(?:[\t\r\n]|\s*[=+@-])/.test(text) ? "'" : ''
  return '"' + prefix + text.replaceAll('"', '""') + '"'
}
export function csv(rows: Application[], data: Catalog, { includeResume = true } = {}) {
  const fields = activeFields(data).filter((field) => includeResume || field !== 'resume')
  const lines = [fields.map((key) => quote(fieldName(key, data))).join(',')]
  for (const row of rows) {
    lines.push(
      fields
        .map((key) =>
          quote(
            displayValue(row, key, data),
            key === 'salary' || column(key, data)?.field_type === 'number',
          ),
        )
        .join(','),
    )
  }
  return '\uFEFF' + lines.join('\r\n') + '\r\n'
}

export async function backup(
  client: TrackerClient,
  preferences: Preferences,
  appearance: Appearance,
  signal: AbortSignal,
) {
  const [data, history] = await Promise.all([
    readTracker(client, signal),
    pages((from, to) =>
      client
        .from('status_history')
        .select()
        .order('application_id')
        .order('sequence')
        .range(from, to)
        .abortSignal(signal),
    ),
  ])
  return {
    version: 1,
    exported_at: new Date().toISOString(),
    preferences: { ...preferences, ...appearance },
    applications: data.rows,
    column_definitions: data.columns,
    dropdown_options: data.options,
    status_history: history,
  }
}

export function download(name: string, format: 'csv' | 'json', content: string) {
  const type = format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json'
  const url = URL.createObjectURL(new Blob([content], { type }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'JOBTRAC-' + name + '-' + localDate() + '.' + format
  document.body.append(anchor)
  try {
    anchor.click()
  } finally {
    anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 30000)
  }
}
