import { expect, test } from 'vitest'
import { aggregate, dimensions, dateBucket, defaults, type Axis } from '@/features/analytics/flows'
import type { Application, Catalog, Column } from '@/features/applications/model'
import { progression } from '@/features/analytics/progression'
import { fixture } from './tracker'

const types: Column['field_type'][] = ['text', 'checkbox', 'dropdown', 'url', 'number', 'date']
const catalog: Catalog = {
  columns: types.map((field_type) => ({
    field_type,
    id: field_type,
    name: field_type,
    user_id: 'owner',
    display_order: 0,
    is_visible: true,
    is_archived: false,
  })),
  options: fixture().api.db.dropdown_options,
}
catalog.options.push({
  ...catalog.options[0]!,
  id: 'ref',
  label: 'Referral',
  is_archived: true,
  kind: 'custom',
  column_id: 'dropdown',
  status_key: null,
})
const rows: Application[] = Array.from({ length: 30 }, (_, i) => ({
  id: String(i),
  company: i === 0 ? 'Applied' : 'Studio ' + i,
  position: i === 0 ? 'Applied' : 'Designer',
  salary: i === 0 ? null : (i - 1) * 1000,
  resume_id: null,
  date_applied: '2026-01-' + String(i + 1).padStart(2, '0'),
  user_id: 'owner',
  status_id: 's' + (i % 4),
  website: null,
  notes: null,
  created_at: '',
  updated_at: '',
  custom_fields: {
    text: i % 2 ? 'Remote' : '',
    checkbox: i % 2 === 0,
    dropdown: 'ref',
    date: '2026-02-28',
    number: i / 10,
  },
}))

test('supports all compatible fields, disables repeat axes and omits links and notes', () => {
  const available = dimensions(catalog).map((d) => d.field)
  expect(available).toEqual([
    'company',
    'position',
    'status_id',
    'date_applied',
    'salary',
    'resume',
    'custom.text',
    'custom.checkbox',
    'custom.dropdown',
    'custom.number',
    'custom.date',
  ])
  expect(() => aggregate(rows, catalog, [{ field: 'company' }, { field: 'company' }])).toThrow()
  expect(() => aggregate(rows, catalog, [{ field: 'notes' }, { field: 'company' }])).toThrow()
  expect(() =>
    aggregate(rows, catalog, [...defaults, ...defaults, { field: 'position' }]),
  ).toThrow()
  expect(aggregate([], catalog, defaults)).toEqual({ nodes: [], links: [] })
})
test('each filtered application appears once in each adjacent pair after reordering', () => {
  const axes: Axis[] = [
    { field: 'custom.text' },
    { field: 'position' },
    { field: 'company' },
    { field: 'status_id' },
  ]
  for (const subset of [rows, rows.slice(2, 9), rows.slice(0, 1)]) {
    for (const order of [axes, axes.toReversed(), defaults]) {
      const { nodes, links } = aggregate(subset, catalog, order)
      expect(new Set(nodes.map((n) => n.id)).size).toBe(nodes.length)
      for (let i = 0; i < order.length; i++) {
        const layer = nodes.filter((n) => n.layer === i)
        expect(layer.length).toBeLessThanOrEqual(8)
        expect(layer.reduce((sum, n) => sum + n.count, 0)).toBe(subset.length)
        if (i === order.length - 1) continue
        const pairs = links.filter((l) => l.layer === i)
        expect(pairs.flatMap((l) => l.rows.map((r) => r.id)).sort()).toEqual(
          subset.map((r) => r.id).sort(),
        )
        for (const link of pairs) expect(link.rows).toHaveLength(link.value)
      }
    }
  }
  const graph = aggregate(rows, catalog, axes)
  expect(graph.nodes.filter((n) => n.label === 'Applied')).toHaveLength(3)
  expect(graph.nodes.find((n) => n.label === 'Other')?.count).toBe(23)
  expect(graph.nodes.find((n) => n.label === 'Unspecified')?.count).toBe(15)
})
test('keeps missing, false and zero separate and resolves archived dropdown labels', () => {
  const { nodes } = aggregate(rows, catalog, [
    { field: 'custom.checkbox' },
    { field: 'custom.dropdown' },
    { field: 'salary' },
    { field: 'resume' },
  ])
  expect(nodes.map((n) => n.label)).toEqual(
    expect.arrayContaining(['Yes', 'No', 'Referral', '0 – <10,000']),
  )
  expect(nodes.filter((n) => n.label === 'Unspecified').map((n) => n.count)).toEqual([1, 30])
})
test('calendar grouping uses Monday and never shifts across time zones', () => {
  expect(dateBucket('2026-01-04', 'week')).toBe('Week of 29/12/2025')
  expect(dateBucket('2026-01-05', 'week')).toBe('Week of 05/01/2026')
  expect(dateBucket('2026-01-01', 'month')).toBe('Jan 2026')
  expect(dateBucket('2026-01-01', 'year')).toBe('2026')
  const graph = aggregate(rows, catalog, [
    { field: 'date_applied', period: 'year' },
    { field: 'custom.date', period: 'month' },
  ])
  expect(graph.links[0]?.label).toBe('2026 → Feb 2026')
})

test('progression uses sequence, source counts and exact endpoints for skipped, repeated and reopened stages', () => {
  const paths = [[0, 1, 2], [0, 3], [0, 1, 0, 1], [0, 3, 0, 1, 2], [0], [1], [0, 2], [0, 1, 1]]
  const records = paths.map((path, i) => ({ ...rows[i]!, status_id: 's' + path.at(-1) }))
  const history = paths
    .flatMap((path, i) =>
      path.map((n, index) => ({
        application_id: String(i),
        status_id: 's' + n,
        sequence: index + 1,
      })),
    )
    .reverse()
  const renamed = {
    ...catalog,
    options: catalog.options.map((o) =>
      o.id === 's1' ? { ...o, label: 'Panel', is_archived: true } : o,
    ),
  }
  const { graph, current, titles } = progression(records, renamed, history)
  expect(titles).toHaveLength(5)
  expect(graph.links.find((l) => l.source === '1:s0' && l.target === '2:s1')).toMatchObject({
    sourceCount: 7,
    value: 3,
    label: 'Applied → Panel',
  })
  expect(graph.links.find((l) => l.source === '1:s0' && l.target === '2:s2')?.rows).toEqual([
    records[6],
  ])
  for (const [i, path] of paths.entries()) {
    const actual = graph.links
      .filter((l) => l.rows.includes(records[i]!))
      .sort((a, b) => a.layer - b.layer)
    expect(actual.map((l) => [l.source, l.target])).toEqual(
      path.slice(1).map((id, j) => [j + 1 + ':s' + path[j], j + 2 + ':s' + id]),
    )
    expect(current.filter((c) => c.rows.includes(records[i]!)).map((c) => c.node.id)).toEqual([
      path.length + ':s' + path.at(-1),
    ])
  }
  for (const node of graph.nodes) {
    const outgoing = graph.links.filter((l) => l.source === node.id)
    expect(
      outgoing.every((link) => graph.nodes.find((n) => n.id === link.target)!.layer > node.layer),
    ).toBe(true)
    expect(
      outgoing.reduce((sum, l) => sum + l.value, 0) +
        (current.find((c) => c.node.id === node.id)?.rows.length ?? 0),
    ).toBe(node.count)
  }
  const filtered = progression([records[4]!], renamed, history)
  expect(filtered.graph.links).toEqual([])
  expect(filtered.current[0]?.rows).toEqual([records[4]])
  expect(progression(records, renamed, []).missing).toEqual(records)
})

test('exact salary boundaries start the next Sankey band without merging empty values', () => {
  const records = [null, 0, 9999.99, 10000, 50000].map((salary, i) => ({ ...rows[i]!, salary }))
  const { nodes, links } = aggregate(records, catalog, [
    { field: 'salary' },
    { field: 'status_id' },
  ])
  const bands = nodes.filter((n) => n.layer === 0)
  expect(bands.map((n) => [n.label, n.count])).toEqual([
    ['Unspecified', 1],
    ['0 – <10,000', 2],
    ['10,000 – <20,000', 1],
    ['50,000 – <60,000', 1],
  ])
  for (const band of bands)
    expect(
      links
        .filter((link) => link.source === band.id)
        .reduce((total, link) => total + link.value, 0),
    ).toBe(band.count)
})
