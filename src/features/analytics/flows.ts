import {
  activeFields,
  column,
  displayDate,
  displayValue,
  fieldName,
  sortValue,
  type Application,
  type Catalog,
  type Field,
} from '../applications/model'

export type Period = 'week' | 'month' | 'year'
export type Axis = { field: Field; period?: Period }
export const defaults: Axis[] = [{ field: 'resume' }, { field: 'status_id' }]
export function dimensions(catalog: Catalog) {
  return activeFields(catalog)
    .filter(
      (field) =>
        field !== 'notes' && field !== 'website' && column(field, catalog)?.field_type !== 'url',
    )
    .map((field) => {
      const type = column(field, catalog)?.field_type
      const date = field === 'date_applied' || type === 'date'
      const numeric = field === 'salary' || type === 'number'
      const title =
        field === 'status_id'
          ? 'Current status'
          : field === 'resume'
            ? 'Resume'
            : fieldName(field, catalog)
      return { field, date, numeric, title: numeric ? title + ' ranges' : title }
    })
}

export function dateBucket(value: string, period: Period) {
  if (period === 'year') return value.slice(0, 4)
  const date = new Date(value + 'T00:00:00Z')
  if (period === 'month')
    return date.toLocaleDateString('en-GB', { year: 'numeric', month: 'short', timeZone: 'UTC' })
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7))
  return 'Week of ' + displayDate(date.toISOString().slice(0, 10))
}

function rangeFormatter(values: number[]) {
  let low = values[0] ?? 0,
    high = low
  for (const value of values) {
    low = Math.min(low, value)
    high = Math.max(high, value)
  }
  const rough = (high - low) / 5 || Math.abs(low) / 5 || 1
  const scale = 10 ** Math.floor(Math.log10(rough))
  const step = ([1, 2, 5, 10].find((n) => n * scale >= rough) ?? 10) * scale
  const format = new Intl.NumberFormat('en-GB', { maximumSignificantDigits: 12 })
  return (value: number) => {
    // Avoid putting decimal values on the wrong side of an exact bin edge.
    const index = Math.floor(Number((value / step).toPrecision(14)))
    return format.format(index * step) + ' – <' + format.format((index + 1) * step)
  }
}

export type FlowNode = {
  id: string
  label: string
  layer: number
  rank: number
  count: number
  color?: string
}
export type FlowLink = {
  sourceCount?: number
  source: string
  target: string
  value: number
  rows: Application[]
  label: string
  layer: number
}
export type FlowGraph = { nodes: FlowNode[]; links: FlowLink[] }
const maxCategories = 8

// Each row contributes exactly once at every layer, even when a field is missing.
export function aggregate(rows: Application[], catalog: Catalog, axes: Axis[]): FlowGraph {
  const choices = dimensions(catalog)
  if (axes.length < 2 || axes.length > 4 || new Set(axes.map((a) => a.field)).size !== axes.length)
    throw Error('Choose two to four distinct fields')
  const nodes: FlowNode[] = []
  const links: FlowLink[] = []
  let previous: FlowNode[] = []
  axes.forEach(({ field, period }, layer) => {
    const choice = choices.find((d) => d.field === field)
    if (!choice) throw Error('Unsupported field')
    const id = column(field, catalog)?.id
    const colors = new Map(
      catalog.options
        .filter((o) =>
          field === 'status_id'
            ? o.kind === 'status'
            : field === 'resume'
              ? o.kind === 'resume'
              : id && o.column_id === id,
        )
        .map((o) => [o.label, o.color]),
    )
    const values = rows.map((row) =>
      choice.date || choice.numeric
        ? sortValue(row, field, catalog)
        : displayValue(row, field, catalog),
    )
    const range = rangeFormatter(values.filter((v) => typeof v === 'number'))
    const labels = values.map((value) => {
      if (value == null || String(value).trim() === '') return ''
      if (choice.date) return dateBucket(String(value), period ?? 'month')
      if (typeof value === 'number') return range(value)
      return String(value).trim()
    })
    const counts = new Map<string, number>()
    for (const label of labels) counts.set(label, (counts.get(label) ?? 0) + 1)
    const ranked = [...counts.keys()]
      .filter(Boolean)
      .sort((a, b) => counts.get(b)! - counts.get(a)! || a.localeCompare(b))
    const limit = maxCategories - Number(counts.has(''))
    const keep = new Set(ranked.slice(0, ranked.length > limit ? limit - 1 : limit))
    const groups = new Map<string, FlowNode>()
    const pairs = new Map<string, FlowLink>()
    previous = labels.map((label, index) => {
      const key = !label ? 'missing' : keep.has(label) ? 'value:' + label : 'other'
      let node = groups.get(key)
      if (!node) {
        const text =
          key === 'missing'
            ? 'Unspecified'
            : key === 'other'
              ? 'Other'
              : ['Other', 'Unspecified'].includes(label)
                ? '“' + label + '”'
                : label
        const color = key === 'missing' || key === 'other' ? 'grey' : colors.get(label)
        node = {
          id: JSON.stringify([field, key]),
          label: text,
          layer,
          rank: groups.size,
          count: 0,
          color: color ?? undefined,
        }
        groups.set(key, node)
        nodes.push(node)
      }
      node.count++
      const source = previous[index]
      if (source) {
        const id = JSON.stringify([source.id, node.id])
        let pair = pairs.get(id)
        if (!pair) {
          pair = {
            source: source.id,
            target: node.id,
            rows: [],
            label: source.label + ' → ' + node.label,
            value: 0,
            layer: layer - 1,
          }
          links.push(pair)
          pairs.set(id, pair)
        }
        pair.value++
        pair.rows.push(rows[index]!)
      }
      return node
    })
  })
  return { nodes, links }
}
