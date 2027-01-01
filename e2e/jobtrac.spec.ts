import { readFile } from 'node:fs/promises'
import { test, expect, type Page } from '@playwright/test'
import { fixture } from '../tests/tracker'

const account = {
  id: 'owner',
  email: 'owner@example.test',
  app_metadata: {},
  user_metadata: {},
}

async function mockTracker(page: Page) {
  const { api } = fixture()
  let user = account
  await page.route('**/*', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.hostname === '127.0.0.1') return route.continue()
    if (url.origin !== 'https://jobtrac.invalid') return route.abort()
    switch (url.pathname) {
      case '/auth/v1/signup':
      case '/auth/v1/token':
        if (request.postDataJSON().password !== 'test-password') {
          return route.fulfill({
            status: 400,
            headers: {
              'X-Supabase-Api-Version': '2024-01-01',
              'Access-Control-Expose-Headers': 'X-Supabase-Api-Version',
            },
            json: { code: 'invalid_credentials', message: 'Invalid credentials' },
          })
        }
        if (url.pathname === '/auth/v1/signup') {
          user = { ...account, user_metadata: request.postDataJSON().data }
        }
        return route.fulfill({
          json: {
            access_token: 'test-access',
            refresh_token: 'test-refresh',
            token_type: 'bearer',
            expires_in: 3600,
            user,
          },
        })
      case '/auth/v1/user':
        if (request.method() === 'PUT') {
          user = {
            ...user,
            user_metadata: { ...user.user_metadata, ...request.postDataJSON().data },
          }
        }
        return route.fulfill({ json: user })
      case '/auth/v1/logout':
      case '/rest/v1/rpc/ensure_default_statuses':
        return route.fulfill({ status: 204 })
    }
    if (!url.pathname.startsWith('/rest/v1/')) return route.abort()
    const response = await api.request(url, { method: request.method(), body: request.postData() })
    return route.fulfill({ status: response.status, json: await response.json() })
  })
  return api.db
}

async function signIn(page: Page, password = 'test-password') {
  await page.getByLabel('Email', { exact: true }).fill(account.email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

test('auth links support refresh, back and forward without sharing passwords', async ({ page }) => {
  await mockTracker(page)
  await page.goto('/')
  await expect(page).toHaveURL('/sign-in')
  await page.getByLabel('Password', { exact: true }).fill('private')
  await page.getByRole('link', { name: 'Sign up' }).click()
  await expect(page).toHaveURL('/sign-up')
  await expect(page.getByLabel('Password', { exact: true })).toHaveValue('')
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL('/sign-in')
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
  await page.goForward()
  await expect(page).toHaveURL('/sign-up')
  await page.getByRole('link', { name: 'Sign in' }).click()
  await expect(page).toHaveURL('/sign-in')
})

test('signup resumes onboarding until the profile is saved, then skips it', async ({ page }) => {
  await mockTracker(page)
  await page.goto('/sign-up')
  const email = page.getByLabel('Email', { exact: true })
  await email.fill(account.email)
  const password = page.getByLabel('Password', { exact: true })
  await password.fill('short')
  const submit = page.getByRole('button', { name: 'Create account' })
  await submit.click()
  expect(await password.evaluate((input: HTMLInputElement) => input.validity.tooShort)).toBe(true)
  await password.fill('test-password')
  await submit.click()
  await expect(page.getByRole('alert')).toHaveText(
    'Please use a different email address, such as Gmail, to sign up.',
  )
  await expect(page.locator('form')).not.toContainText(/gmail[.]com|yahoo[.]com|hotmail[.]com/i)
  await email.fill('tester@yahoo.com')
  const signup = page.waitForRequest('https://jobtrac.invalid/auth/v1/signup')
  await submit.click()
  expect((await signup).postDataJSON()).toMatchObject({
    email: 'tester@yahoo.com',
    password: 'test-password',
    data: { onboarding_pending: true },
  })
  await expect(page).toHaveURL('/onbarding')
  await page.reload()
  const first = page.getByLabel('First name')
  await expect(first).toBeVisible()
  await page.setViewportSize({ width: 375, height: 812 })
  await first.fill('   ')
  await page.getByLabel('Last name').fill('Shah')
  await page.getByLabel('How did you find JOBTRAC?').selectOption('LinkedIn')
  const save = page.getByRole('button', { name: 'Open my tracker' })
  await save.click()
  await expect(page.getByRole('alert')).toBeVisible()
  await first.fill('Dev')
  await expect(page).toHaveURL('/onbarding')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  const update = page.waitForRequest(
    (request) => request.url().endsWith('/auth/v1/user') && request.method() === 'PUT',
  )
  await save.click()
  expect((await update).postDataJSON().data).toEqual({
    first_name: 'Dev',
    last_name: 'Shah',
    referral_source: 'LinkedIn',
    onboarding_pending: false,
  })
  await expect(page).toHaveURL('/applications')
  await page.goto('/onbarding')
  await expect(page).toHaveURL('/applications')
  await expect(page.getByText('No applications yet')).toBeVisible()
})

test('sign-in restores an analytics link and sign-out clears its query', async ({ page }) => {
  await mockTracker(page)
  await page.goto('/analytics?from=2026-01-01&mode=progression')
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
  expect(new URL(page.url()).pathname).toBe('/sign-in')
  await signIn(page)
  await expect(page).toHaveURL('/analytics?from=2026-01-01&mode=progression')
  await expect(page.getByLabel('Applied from')).toHaveValue('2026-01-01')
  await page.getByRole('button', { name: /Account menu/ }).click()
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
  await expect(page).toHaveURL('/sign-in')
})

test('private login, empty workspace, session restore and local sign-out', async ({ page }) => {
  await mockTracker(page)
  await page.goto('/#applications')
  await expect(page).toHaveTitle(/JOBTRAC/)
  await signIn(page, 'wrong-password')
  await expect(page.getByRole('alert')).toContainText('Incorrect email or password')
  await expect(page.getByRole('table')).toHaveCount(0)
  await signIn(page)
  await expect(page.getByText('No applications yet')).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: /Account menu/ }).click()
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
})

test('desktop row creation, direct status change, full edit, export and confirmed deletion', async ({
  page,
}) => {
  const db = await mockTracker(page)
  await page.goto('/')
  await signIn(page)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Add row').click()
  await page.getByRole('textbox', { name: 'Company' }).fill('Fern')
  const position = page.getByRole('textbox', { name: 'Position' })
  await position.fill('Designer')
  await position.press('Enter')
  await expect(page.getByText('Application added')).toBeVisible()
  await page.getByLabel('Interview status for Fern').selectOption('s1')
  await expect.poll(() => db.status_history.map((h) => h.status_id)).toEqual(['s0', 's1'])
  await page.reload()
  await expect(page.getByLabel('Interview status for Fern')).toHaveValue('s1')
  await button('Edit Fern').click()
  await page.getByRole('dialog').getByLabel('Position').fill('Lead designer')
  await button('Save').click()
  await expect(page.getByText('Lead designer')).toBeVisible()
  await button('Export').click()
  const download = page.waitForEvent('download')
  await page.getByRole('menuitem', { name: /All applications CSV/ }).click()
  expect((await download).suggestedFilename()).toMatch(/^JOBTRAC-applications-.*\.csv$/)
  await button('Delete Fern').click()
  await button('Delete').click()
  await expect(page.getByText('No applications yet')).toBeVisible()
  expect(db.applications).toHaveLength(0)
})

test('reads beyond the first 500 rows and downloads the Sankey chunk only on Analytics', async ({
  page,
}) => {
  const db = await mockTracker(page)
  for (let i = 0; i < 501; i++) {
    const id = String(i)
    db.applications.push({
      id,
      user_id: account.id,
      company: 'Studio ' + i,
      position: 'Writer',
      date_applied: '2026-01-01',
      status_id: 's0',
      resume_id: null,
      custom_fields: {},
      salary: null,
      notes: null,
      website: null,
      created_at: '',
      updated_at: '1',
    })
    db.status_history.push({
      id,
      application_id: id,
      user_id: account.id,
      sequence: 1,
      status_id: 's0',
      changed_at: '',
    })
  }
  const charts: string[] = []
  page.on('request', (request) => {
    if (/\/SankeyPanel-.*\.js$/.test(request.url())) charts.push(request.url())
  })
  await page.goto('/')
  await signIn(page)
  await expect(page.getByText('501 of 501')).toBeVisible({ timeout: 15000 })
  await page.getByRole('searchbox').fill('Studio 500')
  await expect(page.getByText('1 of 501', { exact: true })).toBeVisible()
  expect(new URL(page.url()).searchParams.get('q')).toBe('Studio 500')
  expect(charts).toHaveLength(0)
  await page.getByRole('link', { name: 'Analytics' }).click()
  await expect(page).toHaveURL('/analytics')
  await expect(page.getByRole('heading', { name: 'Application flow' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Applications 501/ })).toBeVisible()
  expect(charts).toHaveLength(1)
  await page.getByRole('button', { name: 'Interview progression' }).click()
  await expect(page).toHaveURL('/analytics?mode=progression')
  await page.reload()
  await expect(page.getByRole('button', { name: 'Interview progression' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.goBack()
  await expect(page.getByRole('searchbox')).toHaveValue('Studio 500')
  await expect(page.getByText('1 of 501', { exact: true })).toBeVisible()
})

test.describe('phone', () => {
  test.use({
    viewport: { width: 375, height: 812 },
    hasTouch: true,
    isMobile: true,
    timezoneId: 'Asia/Kolkata',
  })
  test('logs a two-field entry with local defaults and changes status on the card', async ({
    page,
  }) => {
    const db = await mockTracker(page)
    await page.clock.setFixedTime(new Date('2026-12-31T19:00:00Z'))
    await page.goto('/')
    await signIn(page)
    await page.getByRole('button', { name: 'Add application' }).tap()
    await page.getByLabel('Company').fill('Northstar')
    await page.getByLabel('Position').fill('Editor')
    await expect(page.getByLabel('Notes')).toHaveCount(0)
    await page.getByRole('button', { name: 'Save', exact: true }).tap()
    const status = page.getByLabel('Status for Northstar')
    await expect(status).toHaveValue('s0')
    await expect(page.getByText('01/01/2027')).toBeVisible()
    await status.selectOption('s2')
    await expect.poll(() => db.applications[0]?.status_id).toBe('s2')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })
})

test('fill a downloaded template, preview, import and re-upload an export on mobile', async ({
  page,
}) => {
  const db = await mockTracker(page)
  await page.goto('/')
  await signIn(page)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const dialog = page.getByRole('dialog')
  const upload = (csv: string) =>
    dialog.getByLabel('CSV file').setInputFiles({
      name: 'jobs.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(csv),
    })
  await button('Import').click()
  await upload('a'.repeat(1_000_001))
  await expect(dialog.getByRole('alert')).toContainText('1 MB')
  const template = page.waitForEvent('download')
  await button('Download template').click()
  const header = await readFile(await (await template).path(), 'utf8')
  expect(header.trim()).toBe(
    '"Company","Position","Interview status","Date applied","Salary","Website","Notes"',
  )
  await upload(header + 'Fern,Designer,Interview,03/12/2026,,,\r\nElm,,Offer,04/12/2026,,,')
  await expect(dialog.getByRole('alert')).toContainText(/position/i)
  expect(db.applications).toHaveLength(0)

  await upload(
    header + 'Fern,Designer,Interview,03/12/2026,,,"First, call"\r\nElm,Writer,Offer,04/12/2026,,,',
  )
  const confirm = button('Import 2 applications')
  await expect(confirm).toBeEnabled()
  await expect(dialog).toContainText('Fern')
  expect(db.applications).toHaveLength(0)
  const batch = page.waitForRequest(
    (request) =>
      request.method() === 'POST' && new URL(request.url()).pathname === '/rest/v1/applications',
  )
  await confirm.click()
  expect((await batch).postDataJSON()).toMatchObject([
    { company: 'Fern', date_applied: '2026-12-03', notes: 'First, call', status_id: 's1' },
    { company: 'Elm', position: 'Writer', status_id: 's2' },
  ])
  await expect(dialog).toHaveCount(0)
  await expect(button('Edit Elm')).toBeVisible()
  expect(db.status_history).toHaveLength(2)
  await page.setViewportSize({ width: 375, height: 812 })
  await button('Export').click()
  const exported = page.waitForEvent('download')
  await page.getByRole('menuitem', { name: /All applications CSV/ }).click()
  await button('Import').click()
  await upload(await readFile(await (await exported).path(), 'utf8'))
  await expect(dialog.getByRole('status')).toContainText('2 duplicates skipped')
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  expect(db.applications).toHaveLength(2)
})

test('a failed import keeps the tracker unchanged and shows a recovery message', async ({
  page,
}) => {
  const db = await mockTracker(page)
  await page.goto('/')
  await signIn(page)
  await page.getByRole('button', { name: 'Import', exact: true }).click()
  await page.getByLabel('CSV file').setInputFiles({
    name: 'jobs.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('Company,Position\nFern,Designer'),
  })
  await page.route('**/rest/v1/applications*', (route) =>
    route.request().method() === 'POST'
      ? route.fulfill({ status: 400, json: { message: 'internal test error' } })
      : route.fallback(),
  )
  await page.getByRole('button', { name: 'Import 1 application', exact: true }).click()
  const error = page.getByRole('dialog').getByRole('alert')
  await expect(error).toBeVisible()
  await expect(error).toContainText('Refresh')
  await expect(error).not.toContainText('internal test error')
  expect(db.applications).toHaveLength(0)
})

test('Shift+Enter expands notes, preserves drafts on cancel and saves multiline edits', async ({
  page,
}) => {
  const db = await mockTracker(page)
  await page.goto('/')
  await signIn(page)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const notes = page.getByRole('textbox', { name: 'Notes', exact: true })
  const modal = page.getByRole('dialog', { name: 'Edit notes' })
  const editor = modal.getByRole('textbox')
  await button('Add row').click()
  await page.getByRole('textbox', { name: 'Company' }).fill('Fern')
  await page.getByRole('textbox', { name: 'Position' }).fill('Designer')
  await notes.fill('Draft')
  await notes.press('Shift+Enter')
  await expect(editor).toBeFocused()
  await editor.fill('Discard')
  await editor.press('Escape')
  await expect(notes).toHaveValue('Draft')
  await notes.press('Shift+Enter')
  await editor.fill('First')
  await modal.getByText('Save', { exact: true }).click()
  await expect(notes).toHaveValue('First')
  expect(db.applications).toHaveLength(0)
  await button('Save row').click()
  const cell = page.getByRole('button', { name: /Edit Notes for Fern/ })
  await cell.click()
  await notes.fill('Unsaved')
  await notes.press('Shift+Enter')
  await expect(editor).toHaveValue('Unsaved')
  await editor.fill('Discard')
  await button('Cancel').click()
  await expect(notes).toHaveValue('Unsaved')
  expect(db.applications[0]?.notes).toBe('First')
  await notes.press('Shift+Enter')
  await editor.press('End')
  await editor.press('Enter')
  await editor.pressSequentially('Second')
  await button('Save').click()
  await expect.poll(() => db.applications[0]?.notes).toBe('Unsaved\nSecond')
  await page.reload()
  await cell.press('Shift+Enter')
  await expect(editor).toHaveValue('Unsaved\nSecond')
  await editor.press('Escape')
  await expect(cell).toBeFocused()
  await button('Edit Fern').click()
  await notes.press('Shift+Enter')
  await editor.fill('Updated')
  await modal.getByRole('button', { name: 'Save' }).click()
  await expect(notes).toHaveValue('Updated')
  await button('Save').click()
  await expect.poll(() => db.applications[0]?.notes).toBe('Updated')
})
