// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import Workspace from '@/components/layout/Workspace'
import { backup, csv } from '@/features/settings/exports'
import { defaultLayout } from '@/features/settings/preferences'
import { fixture } from './tracker'

function tracker() {
  const { client, api } = fixture()
  const { applications, dropdown_options, column_definitions, status_history } = api.db
  dropdown_options.push(
    { ...dropdown_options[0]!, status_key: null, id: 'cv', kind: 'resume', label: 'Writer.pdf' },
    {
      ...dropdown_options[0]!,
      status_key: null,
      id: 'job',
      kind: 'custom',
      column_id: 'abc',
      label: 'Referral',
      is_archived: true,
    },
  )
  column_definitions.push(
    {
      id: 'abc',
      field_type: 'dropdown',
      name: 'Source',
      display_order: 0,
      user_id: 'a',
      is_archived: false,
      is_visible: false,
    },
    {
      id: 'def',
      field_type: 'text',
      name: 'Legacy',
      display_order: 1,
      user_id: 'a',
      is_archived: true,
      is_visible: false,
    },
  )
  applications.push({
    id: 'one',
    user_id: 'a',
    company: 'A, "B"',
    position: '=1+2',
    date_applied: '2026-12-03',
    salary: 125000,
    status_id: 's1',
    resume_id: 'cv',
    notes: 'line one\nline "two"',
    website: null,
    created_at: '',
    updated_at: '',
    custom_fields: { abc: 'job', def: 'old' },
  })
  status_history.push({
    id: 'event',
    sequence: 1,
    user_id: 'a',
    status_id: 's1',
    application_id: 'one',
    changed_at: '2026-12-03',
  })
  return { client, db: api.db }
}
afterEach(() => {
  cleanup()
  localStorage.clear()
})

test('CSV escapes multiline text and quotes, resolves hidden fields and protects spreadsheet cells', () => {
  const { db } = tracker()
  const catalog = { columns: db.column_definitions, options: db.dropdown_options }
  const headers =
    '\uFEFF"Company","Position","Interview status","Date applied","Salary","Website","Notes","Resume file name","Source"\r\n'
  expect(csv([], catalog)).toBe(headers)
  expect(csv(db.applications, catalog)).toBe(
    headers +
      `"A, ""B""","'=1+2","Interview","03/12/2026","125000","","line one\nline ""two""","Writer.pdf","Referral"\r\n`,
  )
})
test('backup includes all four tables with IDs, history, archived configuration and preferences', async () => {
  const { client, db } = tracker()
  const result = await backup(
    client,
    { ...defaultLayout, currency: 'INR' },
    { theme: 'Dark', spacing: 'Compact' },
    new AbortController().signal,
  )
  expect(result).toMatchObject({
    ...db,
    dropdown_options: db.dropdown_options.toSorted((a, b) => a.display_order - b.display_order),
    preferences: { currency: 'INR', theme: 'Dark', spacing: 'Compact' },
    version: 1,
  })
  expect(JSON.stringify(result)).not.toContain('access_token')
})
test('width, visibility, sorting and currency persist by owner and reset independently', async () => {
  const { client } = tracker()
  const mount = (id = 'a') =>
    render(<Workspace userId={id} email="test@example.test" client={client} onSignOut={vi.fn()} />)
  const button = (name: string) => screen.getByRole('button', { name })
  const handle = () => screen.getByRole('separator', { name: 'Resize Company' })
  const first = mount()
  await screen.findByText('₹1,25,000')
  fireEvent.keyDown(handle(), { key: 'ArrowRight' })
  fireEvent.click(button('Company'))
  fireEvent.keyDown(button('Columns'), { key: 'Enter' })
  fireEvent.click(await screen.findByRole('menuitemcheckbox', { name: 'Position' }))
  fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' })
  fireEvent.click(button('Settings'))
  fireEvent.change(screen.getByLabelText('Salary currency'), { target: { value: 'EUR' } })
  fireEvent.click(button('Close settings'))
  first.unmount()
  const other = mount('b')
  await screen.findByText('₹1,25,000')
  expect(handle().getAttribute('aria-valuenow')).toBe('174')
  other.unmount()
  mount()
  await screen.findByText('€125,000')
  expect(handle().getAttribute('aria-valuenow')).toBe('190')
  expect(screen.queryByRole('columnheader', { name: 'Position' })).toBeNull()
  expect(screen.getByRole('columnheader', { name: 'Company' }).getAttribute('aria-sort')).toBe(
    'ascending',
  )
  fireEvent.click(button('Settings'))
  fireEvent.click(button('Reset table layout'))
  fireEvent.click(button('Close settings'))
  screen.getByText('€125,000')
  screen.getByRole('columnheader', { name: 'Position' })
  expect(handle().getAttribute('aria-valuenow')).toBe('174')
})
