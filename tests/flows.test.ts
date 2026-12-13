import { expect, test } from 'vitest'
import { aggregate, dimensions, dateBucket, defaults, type Axis } from '@/features/analytics/flows'
import type { Application, Catalog, Column } from '@/features/applications/model'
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
