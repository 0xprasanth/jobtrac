import type { Tables } from '@/types/database'
import type { Application, Catalog } from '../applications/model'

type Transition = Pick<Tables<'status_history'>, 'application_id' | 'status_id'>
export type Group = { title: string; rows: Application[] }
export function percent(n: number, total: number) {
  return (total ? Number(((100 * n) / total).toFixed(1)) : 0) + '%'
}
export function summarize(
  data: Catalog & { rows: Application[] },
  history: Transition[],
  from: string,
  to: string,
) {
  const rows = data.rows.filter(
    (r) => (!from || r.date_applied >= from) && (!to || r.date_applied <= to),
  )
  const options = new Map(data.options.map((o) => [o.id, o]))
  const seen = new Map<string, Set<string>>()
  for (const event of history) {
    const key = options.get(event.status_id)?.status_key
    if (!key) continue
    const ids = seen.get(key) ?? new Set<string>()
    ids.add(event.application_id)
    seen.set(key, ids)
  }
  const reached = (key: string) => rows.filter((r) => seen.get(key)?.has(r.id))
  const active = rows.filter((r) =>
    ['applied', 'screening', 'assessment', 'interview'].includes(
      options.get(r.status_id)?.status_key ?? '',
    ),
  )
  const interviews = reached('interview')
  const offers = reached('offer')
  const metrics = [
    { title: 'Applications', rows, hint: 'Total applied' },
    { title: 'Active', rows: active, hint: 'In progress' },
    {
      title: 'Interviews',
      rows: interviews,
      hint: percent(interviews.length, rows.length) + ' reached',
    },
    { title: 'Offers', rows: offers, hint: percent(offers.length, rows.length) + ' reached' },
    { title: 'Rejections', rows: reached('rejected'), hint: 'Ever rejected' },
  ] as const
  function groupBy(items: Application[], key: (r: Application) => string) {
    const groups = new Map<string, Application[]>()
    for (const r of items) {
      const id = key(r)
      const group = groups.get(id) ?? []
      group.push(r)
      groups.set(id, group)
    }
    return groups
  }
  const byMonth = groupBy(rows, (r) => r.date_applied.slice(0, 7))
  const months = Array.from(byMonth.keys())
    .sort()
    .map((key) => ({
      title: new Date(key + '-01T00:00:00Z').toLocaleDateString('en-GB', {
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      }),
      rows: byMonth.get(key)!,
    }))
  const statuses = Array.from(
    groupBy(rows, (r) => r.status_id),
    ([id, items]) => ({
      title: options.get(id)?.label ?? 'Unknown',
      color: options.get(id)?.color,
      rows: items,
    }),
  ).sort((a, b) => b.rows.length - a.rows.length)
  return { rows, metrics, months, statuses }
}
