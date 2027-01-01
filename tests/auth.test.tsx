// @vitest-environment jsdom
import { createClient } from '@supabase/supabase-js'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from '@/App'
import type { Database } from '@/types/database'

const email = 'owner@example.test'
const token = {
  access_token: 'test-token',
  refresh_token: 'refresh-token',
  expires_in: 3600,
  token_type: 'bearer',
  user: { id: 'test-owner', email, app_metadata: {}, user_metadata: {} },
}
let storageKey: string
beforeEach(() => {
  storageKey = crypto.randomUUID()
  history.replaceState(null, '', '/')
})

function setup({ confirmEmail = false } = {}) {
  let user = token.user
  const request = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    const path = String(url)
    if (path.endsWith('/signup')) {
      user = { ...user, user_metadata: JSON.parse(String(init?.body)).data }
      return Response.json(confirmEmail ? user : { ...token, user })
    }
    if (path.includes('/token?grant_type=password')) return Response.json({ ...token, user })
    if (path.endsWith('/user')) {
      if (init?.method === 'PUT') {
        user = {
          ...user,
          user_metadata: { ...user.user_metadata, ...JSON.parse(String(init.body)).data },
        }
      }
      return Response.json(user)
    }
    if (path.endsWith('/rpc/ensure_default_statuses') || path.includes('/logout?scope=local')) {
      return new Response(null, { status: 204 })
    }
    if (path.includes('/rest/v1/')) return Response.json([])
    throw Error('Unexpected request')
  })
  const client = createClient<Database>('https://example.supabase.co', 'test-key', {
    global: { fetch: request },
    auth: { storageKey, autoRefreshToken: false, detectSessionInUrl: false },
  })
  const view = render(<App client={client} />)
  return { client, request, view }
}

afterEach(() => {
  cleanup()
  localStorage.clear()
})

async function signIn() {
  fireEvent.change(await screen.findByLabelText('Email'), { target: { value: email } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'test-password' } })
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
}

test('keeps encoded search text through auth links and clears only the password', async () => {
  const target = '/applications?q=C%2B%2B+%26+UI'
  history.replaceState(null, '', target)
  setup()
  const input = await screen.findByLabelText('Email')
  fireEvent.change(input, { target: { value: email } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'private' } })
  fireEvent.click(screen.getByRole('link', { name: 'Sign up' }))
  expect((screen.getByLabelText('Email') as HTMLInputElement).value).toBe(email)
  expect((screen.getByLabelText('Password') as HTMLInputElement).value).toBe('')
  expect(location.search).not.toContain('private')
  fireEvent.click(screen.getByRole('link', { name: 'Sign in' }))
  await signIn()
  await screen.findByText(email)
  expect(location.pathname + location.search).toBe(target)
})

test('sign-in ignores a return path outside the tracker', async () => {
  history.replaceState(null, '', '/sign-in?next=%2F%2Fexample.test')
  setup()
  await signIn()
  await screen.findByText(email)
  expect(location.pathname + location.search).toBe('/applications')
})

test('signed-out visitors cannot open onboarding by typing its URL', async () => {
  history.replaceState(null, '', '/onbarding')
  setup()
  await screen.findByLabelText('Email')
  expect(location.pathname).toBe('/sign-in')
  expect(screen.queryByLabelText('First name')).toBeNull()
})

test('keeps the tracker hidden on invalid credentials and allows another attempt', async () => {
  const { request } = setup()
  request.mockResolvedValueOnce(
    Response.json(
      { code: 'invalid_credentials', message: 'Invalid login credentials' },
      { status: 400, headers: { 'X-Supabase-Api-Version': '2024-01-01' } },
    ),
  )
  await signIn()
  expect((await screen.findByRole('alert')).textContent).toMatch(/email or password/i)
  expect(screen.queryByText(email)).toBeNull()
  expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull()
  expect((screen.getByLabelText('Password') as HTMLInputElement).value).toBe('')
  await signIn()
  await screen.findByText(email)
})

test('restores the saved session, clears private state on local sign-out and stays signed out', async () => {
  const { client, request, view } = setup()
  await signIn()
  await screen.findByText(email)
  expect(localStorage.getItem(storageKey)).toBeTruthy()
  expect(
    request.mock.calls.some(([url]) => String(url).endsWith('/rpc/ensure_default_statuses')),
  ).toBe(true)
  view.unmount()
  const restored = render(<App client={client} />)
  expect(screen.queryByText(email)).toBeNull()
  await screen.findByText(email)
  fireEvent.keyDown(screen.getByRole('button', { name: `Account menu for ${email}` }), {
    key: 'Enter',
  })
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Sign out' }))
  await screen.findByLabelText('Email')
  expect(screen.queryByText(email)).toBeNull()
  expect(localStorage.getItem(storageKey)).toBeNull()
  await waitFor(() =>
    expect(request.mock.calls.some(([url]) => String(url).includes('/logout?scope=local'))).toBe(
      true,
    ),
  )
  restored.unmount()
  render(<App client={client} />)
  await screen.findByLabelText('Email')
  expect(screen.queryByText(email)).toBeNull()
})

test('keeps private content hidden on provisioning failure and supports retry', async () => {
  const { request } = setup()
  request
    .mockResolvedValueOnce(Response.json(token))
    .mockResolvedValueOnce(Response.json(token.user))
    .mockResolvedValueOnce(Response.json({ message: 'Private error detail' }, { status: 403 }))
  await signIn()
  await screen.findByRole('alert')
  expect(screen.queryByText(email)).toBeNull()
  expect(document.body.textContent).not.toContain('Private error detail')
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  await screen.findByText(email)
})

test('discards a rejected refresh token without exposing the previous user', async () => {
  localStorage.setItem(storageKey, JSON.stringify({ ...token, expires_at: 1 }))
  const { request } = setup()
  request.mockResolvedValueOnce(
    Response.json({ code: 'refresh_token_not_found', message: 'Expired' }, { status: 400 }),
  )
  await screen.findByLabelText('Email')
  expect(screen.queryByText(email)).toBeNull()
  expect(localStorage.getItem(storageKey)).toBeNull()
})

test('a cached user rejected by Auth cannot open the tracker or provision statuses', async () => {
  localStorage.setItem(
    storageKey,
    JSON.stringify({ ...token, expires_at: Date.now() / 1000 + 3600 }),
  )
  const { request } = setup()
  request.mockResolvedValueOnce(Response.json({ message: 'Invalid token' }, { status: 401 }))
  await screen.findByLabelText('Email')
  expect(screen.queryByText(email)).toBeNull()
  expect(localStorage.getItem(storageKey)).toBeNull()
  expect(request.mock.calls.some(([url]) => String(url).includes('/rpc/'))).toBe(false)
})

test.each([
  'owner@example.test',
  'user@fakegmail.com',
  'user@sub.yahoo.com',
  'user@hotmail.com.example',
])('blocks signup for %s before contacting Auth', async (address) => {
  const { request } = setup()
  await signUp(address)
  expect((await screen.findByRole('alert')).textContent).toBe(
    'Please use a different email address, such as Gmail, to sign up.',
  )
  expect(request).not.toHaveBeenCalled()
  expect(document.activeElement).toBe(screen.getByLabelText('Email'))
})

async function signUp(address = 'applicant+jobs@Gmail.com') {
  fireEvent.click(await screen.findByRole('link', { name: 'Sign up' }))
  expect(location.pathname).toBe('/sign-up')
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: address } })
  const password = screen.getByLabelText('Password') as HTMLInputElement
  expect(password.autocomplete).toBe('new-password')
  expect(password.minLength).toBe(8)
  fireEvent.change(password, { target: { value: 'test-password' } })
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
}

test('signup without a session waits for confirmation before opening the tracker', async () => {
  const { request } = setup({ confirmEmail: true })
  await signUp('tester@hotmail.com')
  expect((await screen.findByRole('status')).textContent).toMatch(/check your inbox/i)
  expect(location.pathname + location.search).toBe('/sign-in?check-email=1')
  expect(request).toHaveBeenCalledTimes(1)
  const url = new URL(String(request.mock.calls[0]?.[0]))
  expect(url.pathname).toBe('/auth/v1/signup')
  expect(localStorage.getItem(storageKey)).toBeNull()
  expect((screen.getByLabelText('Password') as HTMLInputElement).value).toBe('')
  await signIn()
  await screen.findByLabelText('First name')
  expect(location.pathname).toBe('/onbarding')
})

test('signup requires a profile before provisioning and resumes after a reload', async () => {
  const { request, view, client } = setup()
  await signUp()
  await screen.findByLabelText('First name')
  expect(location.pathname).toBe('/onbarding')
  expect(request.mock.calls.some(([url]) => String(url).includes('/rest/v1/'))).toBe(false)
  view.unmount()
  history.replaceState(null, '', '/analytics')
  render(<App client={client} />)
  const firstName = (await screen.findByLabelText('First name')) as HTMLInputElement
  expect(location.pathname).toBe('/onbarding')
  fireEvent.change(firstName, { target: { value: '  Dev  ' } })
  fireEvent.change(screen.getByLabelText('Last name'), { target: { value: ' Shah ' } })
  fireEvent.change(screen.getByLabelText(/How did you find JOBTRAC/), {
    target: { value: 'LinkedIn' },
  })
  const form = firstName.form!
  request.mockResolvedValueOnce(Response.json({ message: 'Private error detail' }, { status: 500 }))
  fireEvent.submit(form)
  await screen.findByRole('alert')
  expect(document.body.textContent).not.toContain('Private error detail')
  expect(firstName.value.trim()).toBe('Dev')
  expect(location.pathname + location.search).toBe('/onbarding')
  fireEvent.submit(form)
  await screen.findByText(email)
  expect(location.pathname).toBe('/applications')
  expect((await client.auth.getUser()).data.user?.user_metadata).toMatchObject({
    first_name: 'Dev',
    last_name: 'Shah',
    referral_source: 'LinkedIn',
    onboarding_pending: false,
  })
  expect(
    request.mock.calls.some(([url]) => String(url).endsWith('/rpc/ensure_default_statuses')),
  ).toBe(true)
})

test('signing out of onboarding clears draft details and resumes on the next sign-in', async () => {
  setup()
  await signUp()
  fireEvent.change(await screen.findByLabelText('First name'), { target: { value: 'Dev' } })
  fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))
  await screen.findByLabelText('Email')
  expect(location.pathname + location.search).toBe('/sign-in')
  expect(localStorage.getItem(storageKey)).toBeNull()
  await signIn()
  const name = (await screen.findByLabelText('First name')) as HTMLInputElement
  expect(name.value).toBe('')
  expect(location.pathname).toBe('/onbarding')
})

test('disabled signup preserves sign-in and clears the password and error', async () => {
  const { request } = setup()
  request.mockResolvedValueOnce(
    Response.json(
      { code: 'signup_disabled', message: 'Internal detail' },
      { status: 422, headers: { 'X-Supabase-Api-Version': '2024-01-01' } },
    ),
  )
  await signUp()
  expect((await screen.findByRole('alert')).textContent).toMatch(/signups are disabled/i)
  expect((screen.getByLabelText('Password') as HTMLInputElement).value).toBe('')
  fireEvent.click(screen.getByRole('link', { name: 'Sign in' }))
  expect(screen.queryByRole('alert')).toBeNull()
  await signIn()
  await screen.findByText(email)
})
