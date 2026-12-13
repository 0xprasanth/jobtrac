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
})

function setup() {
  const request = vi.fn(async (url: RequestInfo | URL) => {
    const path = String(url)
    if (path.includes('/token?grant_type=password')) return Response.json(token)
    if (path.endsWith('/user')) return Response.json(token.user)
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
