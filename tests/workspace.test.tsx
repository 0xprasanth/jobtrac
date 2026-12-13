// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import Workspace from '@/components/layout/Workspace'

import { fixture } from './tracker'
import { localDate, displayDate, schema, webLink } from '@/features/applications/model'
function openWorkspace(client = fixture().client) {
  return render(
    <Workspace userId="owner" client={client} email="owner@example.test" onSignOut={vi.fn()} />,
  )
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  localStorage.clear()
  document.documentElement.classList.remove('dark')
  delete document.documentElement.dataset.spacing
  history.replaceState({}, '', '/')
})

test('navigates between the two views and supports direct analytics links', async () => {
  history.replaceState({}, '', '#analytics')
  openWorkspace()
  screen.getByRole('heading', { name: 'Analytics' })
  fireEvent.click(screen.getByRole('link', { name: 'Applications' }))
  await screen.findByRole('heading', { name: 'Applications' })
  expect(screen.getByRole('link', { name: 'Applications' }).getAttribute('aria-current')).toBe(
    'page',
  )
  expect(screen.getByRole('button', { name: 'Add application' }).hasAttribute('disabled')).toBe(
    false,
  )
})

test('theme choice persists on this browser and settings have an accessible title', async () => {
  const view = openWorkspace()
  fireEvent.click(screen.getByRole('button', { name: 'Switch to dark theme' }))
  expect(document.documentElement.classList.contains('dark')).toBe(true)
  view.unmount()
  openWorkspace()
  screen.getByRole('button', { name: 'Switch to light theme' })
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
  await screen.findByRole('dialog', { name: 'Settings' })
  fireEvent.click(screen.getByRole('radio', { name: 'Light' }))
  expect(document.documentElement.classList.contains('dark')).toBe(false)
  fireEvent.click(screen.getByRole('radio', { name: 'Compact' }))
  expect(document.documentElement.dataset.spacing).toBe('Compact')
  fireEvent.click(screen.getByRole('button', { name: 'Close settings' }))
  expect(screen.queryByRole('dialog')).toBeNull()
})

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const change = (name: string, value: string) =>
  fireEvent.change(screen.getByLabelText(name, { selector: 'input, textarea, select' }), {
    target: { value },
  })
async function create() {
  await screen.findByText('No applications yet')
  click('Add application')
  change('Company', 'Northstar')
  change('Position', 'Writer')
  click('Save')
}

test('preserves failed drafts, saves defaults, reloads, edits and confirms deletion', async () => {
  const { client, api } = fixture()
  const view = openWorkspace(client)
  api.fail = true
  await create()
  await screen.findByRole('alert')
  expect(screen.getByDisplayValue('Northstar')).toBeTruthy()
  api.fail = false
  click('Save')
  await screen.findByText('Application added')
  expect(api.db.applications[0]).toMatchObject({
    status_id: 's0',
    date_applied: localDate(),
    salary: null,
  })
  view.unmount()
  openWorkspace(client)
  await screen.findByText('Northstar')
  click('Edit Northstar')
  change('Company', 'Fern')
  change('Position', 'Editor')
  change('Interview status', 's1')
  change('Date applied', '2026-02-03')
  change('Salary', '0')
  change('Website', 'https://example.test')
  change('Notes', 'one\ntwo')
  change('Resume file name', 'Editor.pdf')
  click('Save')
  await screen.findByText('Application updated')
  screen.getByText('03/02/2026')
  expect(api.db.applications[0]).toMatchObject({
    salary: 0,
    notes: 'one\ntwo',
    resume_id: api.db.dropdown_options[0]?.id,
  })
  expect(api.db.status_history.map((h) => h.status_id)).toEqual(['s0', 's1'])
  click('Delete Fern')
  click('Cancel')
  expect(api.db.applications).toHaveLength(1)
  click('Delete Fern')
  click('Delete')
  await screen.findByText('No applications yet')
  expect(api.db.applications).toHaveLength(0)
})
test('validates salary, dates, links and local calendar days', () => {
  expect(localDate(new Date(2026, 0, 2, 0, 1))).toBe('2026-01-02')
  expect(displayDate('2026-01-02')).toBe('02/01/2026')
  for (const value of ['-1', 'NaN', 'Infinity'])
    expect(schema.shape.salary.safeParse(value).success).toBe(false)
  expect(schema.shape.date_applied.safeParse('2026-02-29').success).toBe(false)
  expect(webLink('javascript:alert(1)')).toBeUndefined()
  expect(webLink('https://example.test')).toBe('https://example.test/')
})

test('combines filters, sorting, inline editing, cancellation and rollback', async () => {
  const { client, api } = fixture()
  openWorkspace(client)
  await create()
  await screen.findByText('Application added')
  click('Filters')
  change('Interview status', 's0')
  change('Applied from', localDate())
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'wri' } })
  click('Company')
  expect(screen.getByRole('columnheader', { name: 'Company' }).getAttribute('aria-sort')).toBe(
    'ascending',
  )
  const edit = (value: string, key: string) => {
    click('Edit Company for Northstar')
    change('Company', value)
    fireEvent.keyDown(screen.getByLabelText('Company', { selector: 'input' }), { key })
  }
  edit('Cancel me', 'Escape')
  expect(api.db.applications[0]?.company).toBe('Northstar')
  api.fail = true
  edit('Rollback', 'Enter')
  await screen.findByRole('alert')
  screen.getByText('Northstar')
  expect(api.db.applications[0]?.company).toBe('Northstar')
  api.fail = false
  edit('Success', 'Enter')
  await screen.findByText('Success')
  change('Interview status', 's1')
  screen.getByText('No matching applications')
  click('Clear search and filters')
  screen.getByText('Success')
  fireEvent.keyDown(screen.getByRole('button', { name: 'Columns' }), { key: 'Enter' })
  fireEvent.click(await screen.findByRole('menuitemcheckbox', { name: 'Salary' }))
  fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' })
  expect(screen.queryByRole('columnheader', { name: 'Salary' })).toBeNull()
})

test('custom fields and option IDs survive rename, archive and refresh', async () => {
  const { client, api } = fixture()
  const view = openWorkspace(client)
  await screen.findByText('No applications yet')
  click('Fields')
  const types = ['text', 'number', 'date', 'url', 'checkbox', 'dropdown']
  for (const type of types) {
    change('Column name', 'My ' + type)
    change('Column type', type)
    click('Add column')
    await screen.findByText('My ' + type, { selector: 'strong' })
  }
  click('Manage options')
  change('Option name', 'Referral')
  click('Add option')
  await screen.findByText('Referral')
  click('Close fields and dropdowns')
  click('Add application')
  change('Company', 'Acme')
  change('Position', 'Designer')
  change('My text', 'hello')
  change('My number', '23')
  change('My date', '2026-10-01')
  change('My url', 'https://example.org')
  fireEvent.click(screen.getByLabelText('My checkbox'))
  const id = api.db.dropdown_options.find((o) => o.label === 'Referral')!.id
  change('My dropdown', id)
  click('Save')
  await screen.findByText('Application added')
  expect(Object.values(api.db.applications[0]!.custom_fields)).toEqual(
    expect.arrayContaining(['hello', 23, '2026-10-01', 'https://example.org', true, id]),
  )
  click('Fields')
  click('Edit My text')
  change('Column name', 'Source')
  click('Save changes')
  await screen.findByText('Source', { selector: 'strong' })
  click('Hide Source')
  await screen.findByRole('button', { name: 'Show Source' })
  change('Manage', 'status')
  click('Edit Applied')
  change('Option name', 'Submitted')
  change('Option colour', 'cyan')
  click('Save changes')
  await screen.findByRole('button', { name: 'Archive Submitted' })
  click('Archive Submitted')
  await screen.findByRole('button', { name: 'Restore Submitted' })
  view.unmount()
  openWorkspace(client)
  await screen.findByText('Submitted')
  expect(screen.queryByRole('columnheader', { name: 'Source' })).toBeNull()
  click('Edit Acme')
  expect(screen.getByDisplayValue('hello')).toBeTruthy()
  change('Notes', 'Changed')
  click('Save')
  await waitFor(() => expect(api.db.applications[0]?.notes).toBe('Changed'))
  expect(api.db.status_history.map((h) => h.status_id)).toEqual(['s0'])
})

test('mobile quick entry only needs two inputs and card status writes through', async () => {
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
  const { client, api } = fixture()
  openWorkspace(client)
  await create()
  await screen.findByText('Application added')
  expect(screen.queryByRole('table')).toBeNull()
  change('Status for Northstar', 's1')
  await waitFor(() => expect(api.db.applications[0]?.status_id).toBe('s1'))
  click('Add application')
  expect(screen.queryByLabelText('Notes')).toBeNull()
  click('More details')
  screen.getByLabelText('Notes')
})

test('analytics drill-downs share one inclusive date range and count each stage once', async () => {
  const { api, client } = fixture()
  const view = openWorkspace(client)
  await create()
  await screen.findByText('Application added')
  view.unmount()
  const { applications, dropdown_options, status_history } = api.db
  const first = applications[0]!
  first.date_applied = '2026-01-01'
  first.status_id = 's2'
  dropdown_options[1]!.label = 'Panel'
  dropdown_options[1]!.is_archived = true
  dropdown_options[2]!.label = 'Accepted'
  applications.push(
    { ...first, id: '2', company: 'Active Co', status_id: 's0', date_applied: '2026-02-01' },
    { ...first, id: '3', company: 'Excluded', date_applied: '2026-02-02' },
  )
  for (const status_id of ['s1', 's3', 's1', 's2'])
    status_history.push({ ...status_history[0]!, status_id })
  history.replaceState({}, '', '#analytics')
  openWorkspace(client)
  await screen.findByRole('button', { name: /Applications 3/ })
  change('Applied from', '2026-01-01')
  change('Applied through', '2026-02-01')
  for (const name of [
    /Applications 2/,
    /Active 1/,
    /Interviews 1 50%/,
    /Offers 1 50%/,
    /Rejections 1/,
    /Accepted 1/,
    /1 Jan 2026/,
  ]) {
    fireEvent.click(screen.getByRole('button', { name }))
    const dialog = screen.getByRole('dialog')
    expect(dialog.textContent).not.toContain('Excluded')
    expect(dialog.textContent).toContain(name.source === 'Active 1' ? 'Active Co' : 'Northstar')
    fireEvent.click(screen.getByRole('button', { name: /^Close / }))
  }
  change('Applied through', '2025-12-31')
  screen.getByText('No applications in this range')
  click('Clear dates')
  screen.getByRole('button', { name: /Applications 3/ })
})
