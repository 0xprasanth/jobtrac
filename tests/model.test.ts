import { expect, test } from 'vitest'
import {
  draft,
  encodeCustom,
  validation,
  type Catalog,
  type Column,
} from '@/features/applications/model'
import { fixture } from './tracker'

function catalog(): Catalog {
  const types: Column['field_type'][] = ['date', 'number', 'checkbox', 'dropdown', 'url', 'text']
  return {
    columns: types.map((field_type, display_order) => ({
      field_type,
      id: field_type,
      name: field_type,
      display_order,
      user_id: 'owner',
      is_visible: true,
      is_archived: false,
    })),
    options: fixture().api.db.dropdown_options,
  }
}
test('defaults to the first active status when Applied was archived', () => {
  const data = catalog()
  data.options[0]!.is_archived = true
  expect(draft(data).status_id).toBe('s1')
  for (const option of data.options) option.is_archived = true
  expect(
    validation(data).safeParse({ ...draft(data), company: 'Fern', position: 'Writer' }).success,
  ).toBe(false)
})
test('validates leap days and typed custom fields, preserving zero and false', () => {
  const data = catalog()
  const schema = validation(data)
  const values = {
    ...draft(data),
    company: 'Fern',
    position: 'Writer',
    date_applied: '2028-02-29',
    custom: {
      date: '2028-02-29',
      number: '0',
      checkbox: 'false',
      dropdown: 'referral',
      url: 'https://example.test',
      text: '',
    },
  }
  const parsed = schema.parse(values)
  expect(encodeCustom(data, parsed.custom)).toEqual({
    date: '2028-02-29',
    number: 0,
    checkbox: false,
    dropdown: 'referral',
    url: 'https://example.test',
  })
  const invalid = schema.safeParse({
    ...values,
    date_applied: '2026-02-29',
    custom: {
      date: '2028-04-31',
      number: '1e400',
      url: 'javascript:alert(1)',
    },
  })
  expect(invalid.error?.issues.map((issue) => issue.path.join('.')).sort()).toEqual([
    'custom.date',
    'custom.number',
    'custom.url',
    'date_applied',
  ])
})
test('salary accepts empty, zero and finite decimals and rejects negative and non-finite values', () => {
  const data = catalog()
  const schema = validation(data)
  const values = { ...draft(data), company: 'Fern', position: 'Writer' }
  for (const salary of ['', '0', ' 0.25 ', '100000.50'])
    expect(schema.parse({ ...values, salary }).salary).toBe(salary.trim())
  for (const salary of ['-0.01', 'NaN', 'Infinity', '1e400', '1,000'])
    expect(schema.safeParse({ ...values, salary }).success).toBe(false)
})
