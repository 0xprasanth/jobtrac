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

test('routes legacy analytics links to the new path and navigates back to applications', async () => {
  history.replaceState({}, '', '/#analytics')
  openWorkspace()
  screen.getByRole('heading', { name: 'Analytics' })
  expect(location.pathname + location.hash).toBe('/analytics')
  fireEvent.click(screen.getByRole('link', { name: 'Applications' }))
  await screen.findByRole('heading', { name: 'Applications' })
  expect(location.pathname).toBe('/applications')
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
const toggleColumn = async (name: string) => {
  fireEvent.keyDown(screen.getByRole('button', { name: 'Columns' }), { key: 'Enter' })
  fireEvent.click(await screen.findByRole('menuitemcheckbox', { name }))
  fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' })
}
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
  expect(screen.queryByText('Resume file name')).toBeNull()
  api.fail = false
  click('Save')
  await screen.findByText('Application added')
  expect(api.db.applications[0]).toMatchObject({
    status_id: 's0',
    date_applied: localDate(),
    salary: null,
  })
  view.unmount()
  api.db.dropdown_options.push({
    ...api.db.dropdown_options[0]!,
    kind: 'resume',
    id: 'cv',
    label: 'Editor.pdf',
    status_key: null,
  })
  api.db.applications[0]!.resume_id = 'cv'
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
  expect(screen.queryByText('Resume file name')).toBeNull()
  click('Save')
  await screen.findByText('Application updated')
  screen.getByText('03/02/2026')
  expect(api.db.applications[0]).toMatchObject({
    salary: 0,
    notes: 'one\ntwo',
    resume_id: 'cv',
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
  expect(Object.fromEntries(new URLSearchParams(location.search))).toMatchObject({
    q: 'wri',
    status: 's0',
    from: localDate(),
  })
  click('Company')
  expect(new URLSearchParams(location.search).get('sort')).toBe('company')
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
  expect(location.search).not.toMatch(/(?:q|status|from|to)=/)
  screen.getByText('Success')
  await toggleColumn('Salary')
  expect(screen.queryByRole('columnheader', { name: 'Salary' })).toBeNull()
})

test('Resume file name is hidden by default and can be enabled until the layout is reset', async () => {
  const { client } = fixture()
  const view = openWorkspace(client)
  await create()
  await screen.findByText('Application added')
  const resume = 'Resume file name'
  expect(screen.queryByRole('columnheader', { name: resume })).toBeNull()
  click('Add row')
  expect(screen.queryByRole('combobox', { name: resume })).toBeNull()
  click('Cancel row')

  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Add row' })),
  )
  await toggleColumn(resume)
  screen.getByRole('columnheader', { name: resume })
  view.unmount()
  openWorkspace(client)
  await screen.findByRole('columnheader', { name: resume })
  click('Add row')
  expect(screen.queryByRole('columnheader', { name: resume })).toBeNull()
  expect(screen.queryByRole('combobox', { name: resume })).toBeNull()
  click('Cancel row')
  screen.getByRole('columnheader', { name: resume })

  click('Settings')
  click('Reset table layout')
  click('Close settings')
  expect(screen.queryByRole('columnheader', { name: resume })).toBeNull()
  click('Add row')
  expect(screen.queryByRole('combobox', { name: resume })).toBeNull()
})

test('an application link restores sorting and filters, and layout reset clears only sorting', async () => {
  const { client } = fixture()
  const view = openWorkspace(client)
  await create()
  await screen.findByText('Application added')
  view.unmount()
  history.replaceState({}, '', '/applications?sort=-company&q=Writer&filters=1&status=s0')
  openWorkspace(client)
  const header = await screen.findByRole('columnheader', { name: 'Company' })
  expect(header.getAttribute('aria-sort')).toBe('descending')
  const status = screen.getByRole('combobox', { name: 'Interview status' }) as HTMLSelectElement
  expect(status.value).toBe('s0')
  expect((screen.getByRole('searchbox') as HTMLInputElement).value).toBe('Writer')
  click('Settings')
  click('Reset table layout')
  expect(location.search).toBe('?q=Writer&filters=1&status=s0')
  click('Close settings')
  expect(header.getAttribute('aria-sort')).toBe('none')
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
  await screen.findByDisplayValue('Submitted')
  expect(screen.queryByRole('columnheader', { name: 'Source' })).toBeNull()
  click('Edit Acme')
  expect(screen.getByDisplayValue('hello')).toBeTruthy()
  change('Notes', 'Changed')
  click('Save')
  await waitFor(() => expect(api.db.applications[0]?.notes).toBe('Changed'))
  expect(api.db.status_history.map((h) => h.status_id)).toEqual(['s0'])
})

test('table dropdowns save immediately, support clearing and roll back failed changes', async () => {
  const { client, api } = fixture()
  const { column_definitions, dropdown_options, applications, status_history } = api.db
  column_definitions.push({
    id: 'source',
    name: 'Source',
    field_type: 'dropdown',
    user_id: 'owner',
    display_order: 0,
    is_visible: true,
    is_archived: false,
  })
  dropdown_options.push(
    {
      ...dropdown_options[0]!,
      kind: 'custom',
      column_id: 'source',
      id: 'ref',
      label: 'Referral',
      status_key: null,
    },
    { ...dropdown_options[0]!, kind: 'resume', id: 'cv', label: 'Writer.pdf', status_key: null },
  )
  openWorkspace(client)
  await create()
  await screen.findByText('Application added')
  change('Interview status for Northstar', 's1')
  await waitFor(() => expect(status_history.map((h) => h.status_id)).toEqual(['s0', 's1']))
  change('Source for Northstar', 'ref')
  await waitFor(() => expect(applications[0]?.custom_fields).toEqual({ source: 'ref' }))
  change('Source for Northstar', '')
  await waitFor(() => expect(applications[0]?.custom_fields).toEqual({}))
  await toggleColumn('Resume file name')
  click('Edit Resume file name for Northstar')
  expect(screen.queryByRole('button', { name: /Save cell|Cancel cell edit/ })).toBeNull()
  change('Resume file name', 'wri')
  fireEvent.click(screen.getByRole('option', { name: 'Writer.pdf' }))
  await waitFor(() => expect(applications[0]?.resume_id).toBe('cv'))
  expect(screen.queryByLabelText('Resume file name', { selector: 'input' })).toBeNull()
  api.fail = true
  change('Interview status for Northstar', 's2')
  await screen.findByRole('alert')
  expect((screen.getByLabelText('Interview status for Northstar') as HTMLSelectElement).value).toBe(
    's1',
  )
})

test('copies website and custom URLs without opening an editor and reports clipboard failure', async () => {
  const { client, api } = fixture()
  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  api.db.column_definitions.push({
    id: 'post',
    name: 'Posting',
    field_type: 'url',
    user_id: 'owner',
    display_order: 0,
    is_visible: true,
    is_archived: false,
  })
  openWorkspace(client)
  await screen.findByText('No applications yet')
  click('Add application')
  change('Company', 'Northstar')
  change('Position', 'Writer')
  const site = 'https://example.test'
  const posting = site + '/jobs?id=123&ref=home'
  change('Website', site)
  change('Posting', posting)
  click('Save')
  await screen.findByText('Application added')
  click('Copy URL ' + site)
  await screen.findByText('URL copied')
  expect(writeText).toHaveBeenCalledWith(site)
  writeText.mockRejectedValueOnce(new Error('Denied'))
  click('Copy URL ' + posting)
  await screen.findByText('Couldn’t copy URL')
  expect(writeText).toHaveBeenCalledWith(posting)
  expect(screen.queryByRole('button', { name: 'Save cell' })).toBeNull()
  expect(screen.getByRole('link', { name: 'Open ' + posting }).getAttribute('href')).toBe(posting)
  click('Edit Website for Northstar · ' + site)
  change('Website', 'plain text')
  click('Save cell')
  await screen.findByText('plain text')
  expect(screen.getAllByRole('button', { name: /^Copy URL / })).toHaveLength(1)
})

test('adds directly in the table, validates required fields and keeps failed drafts', async () => {
  const { client, api } = fixture()
  openWorkspace(client)
  await screen.findByText('No applications yet')
  click('Add row')
  expect(screen.queryByRole('dialog')).toBeNull()
  const company = screen.getByLabelText('Company', { selector: 'input' })
  expect(document.activeElement).toBe(company)
  expect(screen.getByDisplayValue(localDate())).toBeTruthy()
  expect(screen.getByDisplayValue('Applied')).toBeTruthy()
  change('Company', 'Northstar')
  click('Save row')
  await screen.findByText('Enter a position')
  expect(api.db.applications).toHaveLength(0)
  change('Position', 'Writer')
  api.fail = true
  click('Save row')
  await screen.findByText(/Couldn’t save this row/)
  expect(screen.getByDisplayValue('Writer')).toBeTruthy()
  api.fail = false
  fireEvent.keyDown(company, { key: 'Enter' })
  await screen.findByText('Application added')
  expect(api.db.applications).toHaveLength(1)
  expect(api.db.applications[0]).toMatchObject({
    company: 'Northstar',
    position: 'Writer',
    status_id: 's0',
    date_applied: localDate(),
  })
  click('Add row')
  change('Company', 'Discard')
  fireEvent.keyDown(screen.getByDisplayValue('Discard'), { key: 'Escape' })
  expect(screen.queryByDisplayValue('Discard')).toBeNull()
  expect(api.db.applications).toHaveLength(1)
})

test('new rows use visible fields, restore hidden position and respect filters', async () => {
  const { client, api } = fixture()
  api.db.column_definitions.push({
    id: 'source',
    name: 'Source',
    field_type: 'text',
    user_id: 'owner',
    display_order: 0,
    is_visible: true,
    is_archived: false,
  })
  localStorage.setItem(
    'JOBTRAC.preferences.owner',
    JSON.stringify({
      currency: 'INR',
      columnSizing: {},
      columnVisibility: { position: false, salary: false },
      sorting: [],
    }),
  )
  openWorkspace(client)
  await create()
  await screen.findByText('Application added')
  expect(screen.queryByRole('columnheader', { name: 'Resume file name' })).toBeNull()
  click('Add row')
  expect(screen.queryByRole('combobox', { name: 'Resume file name' })).toBeNull()
  click('Cancel row')
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Add row' })),
  )
  await toggleColumn('Resume file name')
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'missing' } })
  click('Add row')
  expect(screen.queryByLabelText('Salary', { selector: 'input' })).toBeNull()
  change('Company', 'Fern')
  change('Position', 'Editor')
  change('Source', 'Referral')
  change('Interview status', 's1')
  expect(screen.queryByRole('combobox', { name: 'Resume file name' })).toBeNull()
  expect(api.db.applications).toHaveLength(1)
  click('Save row')
  await screen.findByText('Application added')
  expect(api.db.applications[0]).toMatchObject({
    company: 'Fern',
    status_id: 's1',
    custom_fields: { source: 'Referral' },
    resume_id: null,
  })
  expect(screen.queryByRole('columnheader', { name: 'Position' })).toBeNull()
  screen.getByText('No matching applications')
  click('Clear search and filters')
  screen.getByText('Fern')
  click('Add row')
  click('Cancel row')
  expect(api.db.applications).toHaveLength(2)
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
  expect(screen.queryByRole('button', { name: 'Add row' })).toBeNull()
  change('Status for Northstar', 's1')
  await waitFor(() => expect(api.db.applications[0]?.status_id).toBe('s1'))
  click('Add application')
  expect(screen.queryByLabelText('Notes')).toBeNull()
  click('More details')
  screen.getByLabelText('Notes')
  expect(screen.queryByText('Resume file name')).toBeNull()
  click('Cancel')
  click('Edit Northstar')
  screen.getByLabelText('Notes')
  expect(screen.queryByText('Resume file name')).toBeNull()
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
  history.replaceState({}, '', '/analytics')
  openWorkspace(client)
  await screen.findByRole('button', { name: /Applications 3/ })
  change('Applied from', '2026-01-01')
  change('Applied through', '2026-02-01')
  expect(location.search).toBe('?from=2026-01-01&to=2026-02-01')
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
  expect(location.search).toBe('')
  screen.getByRole('button', { name: /Applications 3/ })
})

test('analytics restores valid axes and ignores malformed dates and duplicate axes', async () => {
  const { client } = fixture()
  const view = openWorkspace(client)
  await create()
  await screen.findByText('Application added')
  view.unmount()
  history.replaceState({}, '', '/analytics?axes=company,company&from=2026-02-31')
  openWorkspace(client)
  const axis = (await screen.findByLabelText('Axis 1')) as HTMLSelectElement
  expect(axis.value).toBe('resume')
  expect((screen.getByLabelText('Applied from') as HTMLInputElement).value).toBe('')
  change('Axis 1', 'date_applied')
  change('Group Date applied', 'week')
  expect(new URLSearchParams(location.search).get('axes')).toBe('date_applied:week,status_id')
  click('Interview progression')
  expect(new URLSearchParams(location.search).get('mode')).toBe('progression')
  click('Custom axes')
  expect((screen.getByLabelText('Group Date applied') as HTMLSelectElement).value).toBe('week')
})

test('the optional resume column filters saved names and supports keyboard selection', async () => {
  const { client, api } = fixture()
  const names = ['Design.pdf', 'Writer.pdf', 'Old.pdf']
  const resumes = names.map((label, i) => ({
    ...api.db.dropdown_options[0]!,
    label,
    id: 'cv' + i,
    kind: 'resume' as const,
    status_key: null,
    is_archived: i === 2,
  }))
  api.db.dropdown_options.push(...resumes)
  openWorkspace(client)
  await create()
  await screen.findByText('Application added')
  await toggleColumn('Resume file name')
  click('Edit Resume file name for Northstar')
  const input = screen.getByRole('combobox', { name: 'Resume file name' })
  fireEvent.click(input)
  screen.getByRole('option', { name: 'Design.pdf' })
  expect(screen.queryByRole('option', { name: 'Old.pdf' })).toBeNull()
  change('Resume file name', 'wri')
  expect(screen.queryByRole('option', { name: 'Design.pdf' })).toBeNull()
  fireEvent.keyDown(input, { key: 'Escape' })
  expect(screen.queryByRole('listbox')).toBeNull()
  fireEvent.keyDown(input, { key: 'ArrowDown' })
  fireEvent.keyDown(input, { key: 'Enter' })
  await waitFor(() => expect(api.db.applications[0]?.resume_id).toBe('cv0'))
  screen.getByText('Design.pdf')
})
