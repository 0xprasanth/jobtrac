import { CsvError, parse } from 'csv-parse/browser/esm/sync'
import type { TrackerData } from '../applications/data'
import {
  activeFields,
  column,
  draft,
  encodeCustom,
  fieldName,
  isCustom,
  validation,
  type Application,
  type Column,
  type Draft,
  type Field,
  type Option,
} from '../applications/model'

type ImportRow = Omit<Application, 'id' | 'user_id' | 'created_at' | 'updated_at'>

const normalize = (value: string) => value.trim().toLowerCase()
const unguard = (value: string) =>
  /^'+(?:[\t\r\n]|\s*[=+@-])/.test(value) ? value.slice(1) : value
const rowError = (row: number, columnName: string, message: string) =>
  new Error(`Row ${row}, column ${columnName}. ${message}`)
type InvalidCell = (message: string) => never

const maxImportRows = 500

function readRecords(text: string) {
  const records: { cells: string[]; row: number }[] = []
  try {
    parse(text, {
      bom: true,
      record_delimiter: ['\r\n', '\n', '\r'],
      relax_column_count: true,
      skip_empty_lines: true,
      on_record(cells, info) {
        if (!cells.some((value) => value.trim())) return null
        const row = info.records + info.empty_lines
        if (records.length > maxImportRows) {
          throw new Error(`Row ${row}. A CSV can contain up to ${maxImportRows} applications.`)
        }
        records.push({ cells, row })
        return null
      },
    })
  } catch (error) {
    if (!(error instanceof CsvError)) throw error
    const previousRows = typeof error.records === 'number' ? error.records : 0
    const emptyRows = typeof error.empty_lines === 'number' ? error.empty_lines : 0
    const index = typeof error.index === 'number' ? error.index + 1 : 1
    throw rowError(
      previousRows + emptyRows + 1,
      String(index),
      'Malformed CSV. Check the quotation marks and commas.',
    )
  }
  return records
}

function resolveOption(value: string, options: Option[], invalid: InvalidCell) {
  const label = normalize(value)
  const matches = options.filter((option) => normalize(option.label) === label)
  if (matches.length > 1) invalid(`“${value}” matches more than one active option.`)
  const option = matches[0]
  if (!option) return invalid(`“${value}” is unavailable. Enter an active option name.`)
  return option.id
}

function importDate(value: string, invalid: InvalidCell) {
  const trimmed = value.trim()
  const date = /^\d{2}\/\d{2}\/\d{4}$/.test(trimmed)
    ? trimmed.split('/').reverse().join('-')
    : trimmed
  if (date.startsWith('0000-')) invalid('Enter a valid date in DD/MM/YYYY or YYYY-MM-DD format.')
  return date
}

function readCustom(value: string, customColumn: Column, options: Option[], invalid: InvalidCell) {
  const trimmed = value.trim()
  if (customColumn.field_type === 'text') return value
  if (!trimmed) return ''
  switch (customColumn.field_type) {
    case 'url':
      return value
    case 'date':
      return importDate(trimmed, invalid)
    case 'dropdown':
      return resolveOption(
        trimmed,
        options.filter((option) => option.column_id === customColumn.id),
        invalid,
      )
    case 'checkbox':
      switch (trimmed.toLowerCase()) {
        case 'yes':
        case 'true':
          return 'true'
        case 'no':
        case 'false':
          return 'false'
        default:
          return invalid('Enter Yes or No.')
      }
    case 'number':
      return trimmed
  }
}

function setField(
  values: Draft,
  field: Field,
  input: string,
  data: TrackerData,
  options: Option[],
  invalid: InvalidCell,
) {
  const customColumn = column(field, data)
  const value = field === 'salary' || customColumn?.field_type === 'number' ? input : unguard(input)
  if (value.includes('\0')) invalid('Remove the null character from this cell.')
  if (isCustom(field)) {
    if (customColumn)
      values.custom[customColumn.id] = readCustom(value, customColumn, options, invalid)
  } else if (field === 'date_applied') {
    if (value.trim()) values.date_applied = importDate(value, invalid)
  } else if (field === 'status_id') {
    if (!value.trim()) return
    values.status_id = resolveOption(
      value,
      options.filter((option) => option.kind === 'status'),
      invalid,
    )
  } else {
    values[field] = value
  }
}

function applicationKey(row: ImportRow, activeColumns: Set<string>) {
  return JSON.stringify([
    row.company,
    row.position,
    row.status_id,
    row.date_applied,
    row.salary,
    row.website,
    row.notes,
    row.resume_id,
    Object.entries(row.custom_fields)
      .filter(([id, value]) => activeColumns.has(id) && value != null && value !== '')
      .sort(([left], [right]) => left.localeCompare(right)),
  ])
}

export function prepareImport(text: string, data: TrackerData) {
  const [header, ...records] = readRecords(text)
  if (!header) throw new Error('The CSV file is empty.')

  const allowedFields = activeFields(data).map((field) => ({
    field,
    label: fieldName(field, data),
  }))
  const headers = new Set<Field>()
  const fields = header.cells.map((value, index) => {
    const name = unguard(value).trim()
    const matches = allowedFields.filter(({ label }) => normalize(label) === normalize(name))
    const match = matches[0]
    const location = name ? `“${name}”` : String(index + 1)
    if (!match)
      throw rowError(header.row, location, 'Unknown column. Use the CSV template headers.')
    if (matches.length > 1 || headers.has(match.field)) {
      throw rowError(header.row, location, 'Duplicate column name.')
    }
    headers.add(match.field)
    return match
  })
  for (const field of ['company', 'position'] as const) {
    if (!headers.has(field)) {
      throw rowError(header.row, `“${fieldName(field, data)}”`, 'Required column is missing.')
    }
  }
  if (!records.length) throw new Error('The CSV has headers but no application rows.')
  const defaults = draft(data)
  const schema = validation(data)
  const options = data.options.filter((option) => !option.is_archived)
  const resumes = options.filter((option) => option.kind === 'resume')
  const activeColumns = new Set(Object.keys(defaults.custom))
  const seen = new Set(data.rows.map((row) => applicationKey(row, activeColumns)))
  const rows: ImportRow[] = []
  let skipped = 0
  for (const { cells, row } of records) {
    if (cells.length !== fields.length) {
      const firstMissing = fields[cells.length]
      throw rowError(
        row,
        firstMissing ? `“${firstMissing.label}”` : String(fields.length + 1),
        `Expected ${fields.length} cells and found ${cells.length}.`,
      )
    }
    const values: Draft = { ...defaults, custom: { ...defaults.custom } }
    for (const [index, { field, label }] of fields.entries()) {
      setField(values, field, cells[index]!, data, options, (message) => {
        throw rowError(row, `“${label}”`, message)
      })
    }
    const result = schema.safeParse(values)
    if (!result.success) {
      const issue = result.error.issues[0]!
      const field = issue.path.join('.') as Field
      throw rowError(row, `“${fieldName(field, data)}”`, issue.message)
    }
    const { custom, salary, website, notes, resume, ...required } = result.data
    const application = {
      ...required,
      custom_fields: encodeCustom(data, custom),
      salary: salary === '' ? null : Number(salary),
      website: website || null,
      notes: notes || null,
      resume_id: resume
        ? resolveOption(resume, resumes, (message) => {
            throw rowError(row, `“${fieldName('resume', data)}”`, message)
          })
        : null,
    }
    const key = applicationKey(application, activeColumns)
    if (seen.has(key)) {
      skipped++
    } else {
      seen.add(key)
      rows.push(application)
    }
  }
  return { rows, skipped }
}
