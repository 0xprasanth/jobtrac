import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { App } from '@/App'
import { createSupabaseClient } from '@/lib/supabase'

test('renders setup instructions when configuration is missing', () => {
  expect(createSupabaseClient()).toBeNull()
  expect(createSupabaseClient('https://example.supabase.co', '  ')).toBeNull()
  const html = renderToStaticMarkup(<App configured={false} />)
  expect(html).toContain('Job application tracker')
  expect(html).toContain('.env.local')
})

test('initializes the SDK with sample settings without contacting a live project', () => {
  const client = createSupabaseClient('https://example.supabase.co', 'sb_publishable_test')
  expect(client?.auth).toBeDefined()
  const html = renderToStaticMarkup(<App configured={Boolean(client)} />)
  expect(html).toContain('Supabase client initialized')
  expect(html).not.toContain('.env.local')
})
