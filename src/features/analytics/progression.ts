import type { Tables } from '@/types/database'
import type { Application, Catalog } from '../applications/model'
import type { FlowNode, FlowLink } from './flows'

export type Transition = Pick<Tables<'status_history'>, 'application_id' | 'sequence' | 'status_id'>

export function progression(rows: Application[], catalog: Catalog, history: Transition[]) {
  const paths = new Map(rows.map((row) => [row.id, [] as Transition[]]))
  for (const event of history) paths.get(event.application_id)?.push(event)
  const statuses = new Map(catalog.options.map((o) => [o.id, o]))
  const nodes = new Map<string, FlowNode>()
  const pairs = new Map<string, FlowLink>()
  const endpoints = new Map<string, Application[]>()
  const titles: string[] = []
  const missing: Application[] = []
  for (const row of rows) {
    const path = paths.get(row.id)!
    path.sort((a, b) => a.sequence - b.sequence)
    if (!path.length) {
      missing.push(row)
      continue
    }
    let previous: FlowNode | undefined
    for (const [layer, event] of path.entries()) {
      const id = event.sequence + ':' + event.status_id
      let node = nodes.get(id)
      if (!node) {
        const option = statuses.get(event.status_id)
        node = {
          id,
          layer,
          label: option?.label ?? 'Unknown status',
          color: option?.color ?? undefined,
          count: 0,
          rank: nodes.size,
        }
        nodes.set(id, node)
        titles[layer] = 'Step ' + event.sequence
      }
      node.count++
      if (previous) {
        const key = previous.id + '>' + id
        let link = pairs.get(key)
        if (!link) {
          link = {
            source: previous.id,
            target: id,
            label: previous.label + ' → ' + node.label,
            layer: previous.layer,
            rows: [],
            value: 0,
          }
          pairs.set(key, link)
        }
        link.rows.push(row)
        link.value++
      }
      previous = node
    }
    const last = previous!.id
    const current = endpoints.get(last) ?? []
    current.push(row)
    endpoints.set(last, current)
  }
  const links = Array.from(pairs.values(), (link) => ({
    ...link,
    sourceCount: nodes.get(link.source)!.count,
  }))
  const current = Array.from(endpoints, ([id, rows]) => ({ node: nodes.get(id)!, rows })).sort(
    (a, b) => a.node.layer - b.node.layer,
  )
  return { graph: { nodes: [...nodes.values()], links }, titles, current, missing }
}
