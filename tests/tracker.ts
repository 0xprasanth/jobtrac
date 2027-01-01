import { createClient } from '@supabase/supabase-js'
import type { Database, Tables } from '@/types/database'

export function fixture() {
  const applications: Tables<'applications'>[] = []
  const dropdown_options = ['Applied', 'Interview', 'Offer', 'Rejected'].map((label, i) => ({
    id: 's' + i,
    label,
    status_key: label.toLowerCase(),
    kind: 'status',
    is_archived: false,
    display_order: i,
    column_id: null,
    color: 'blue',
    user_id: 'owner',
  })) as Tables<'dropdown_options'>[]
  const column_definitions: Tables<'column_definitions'>[] = []
  const status_history: Tables<'status_history'>[] = []
  const db = { applications, dropdown_options, column_definitions, status_history }
  let version = 0
  const api = {
    db,
    fail: false,
    request: async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const url = new URL(String(input))
      const table = url.pathname.split('/').at(-1) as keyof typeof db
      const rows = db[table]
      if (!rows) throw Error('Unexpected table')
      const method = init?.method ?? 'GET'
      if (method === 'GET') {
        const offset = Number(url.searchParams.get('offset'))
        const limit = Number(url.searchParams.get('limit') ?? rows.length)
        const ordered =
          table === 'column_definitions' || table === 'dropdown_options'
            ? [...db[table]].sort((a, b) => a.display_order - b.display_order)
            : rows
        return Response.json(ordered.slice(offset, offset + limit))
      }
      if (api.fail) return Response.json({ message: 'Failed' }, { status: 400 })
      const id = url.searchParams.get('id')?.slice(3)
      const index = rows.findIndex((r) => r.id === id)
      const before = rows[index]
      if (
        method !== 'POST' &&
        (!before ||
          (table === 'applications' &&
            'updated_at' in before &&
            url.searchParams.get('updated_at') !== 'eq.' + before.updated_at))
      )
        return Response.json({ message: 'Conflict' }, { status: 406 })
      if (method === 'DELETE') {
        rows.splice(index, 1)
        return Response.json(before)
      }
      const body = JSON.parse(String(init?.body))
      if (method === 'POST' && Array.isArray(body)) {
        for (const values of body) {
          const response = await api.request(input, { method, body: JSON.stringify(values) })
          if (!response.ok) return response
        }
        return Response.json(null, { status: 201 })
      }
      const row = {
        id: crypto.randomUUID(),
        custom_fields: {},
        is_visible: true,
        is_archived: false,
        ...before,
        ...body,
        updated_at: String(++version),
      }
      if (method === 'POST') rows.unshift(row)
      else rows[index] = row
      if (
        table === 'applications' &&
        (!before || ('status_id' in before && before.status_id !== row.status_id))
      )
        status_history.push({
          application_id: row.id,
          status_id: row.status_id,
          id: crypto.randomUUID(),
          sequence: version,
          user_id: 'owner',
          changed_at: '',
        })
      return Response.json(row)
    },
  }
  const client = createClient<Database>('https://example.supabase.co', 'test-key', {
    global: { fetch: api.request },
    auth: {
      storageKey: crypto.randomUUID(),
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  })
  return { client, api }
}
