import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { TrackerClient } from '@/lib/supabase'
import type { TablesInsert } from '@/types/database'
import { encodeCustom } from './model'
import type { Application, Catalog, Draft, Option } from './model'

export async function pages<T>(
  read: (start: number, end: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
) {
  const rows: T[] = []
  for (;;) {
    const { data, error } = await read(rows.length, rows.length + 499)
    if (error || !data) throw error
    rows.push(...data)
    if (data.length < 500) return rows
  }
}
export type TrackerData = Catalog & { rows: Application[] }
export function useTracker(client: TrackerClient) {
  return useQuery({
    queryKey: ['tracker'],
    queryFn: async ({ signal }): Promise<TrackerData> => {
      const [rows, options, columns] = await Promise.all([
        pages((from, to) =>
          client
            .from('applications')
            .select()
            .order('created_at', { ascending: false })
            .order('id')
            .range(from, to)
            .abortSignal(signal),
        ),
        pages((from, to) =>
          client
            .from('dropdown_options')
            .select()
            .order('display_order')
            .order('id')
            .range(from, to)
            .abortSignal(signal),
        ),
        pages((from, to) =>
          client
            .from('column_definitions')
            .select()
            .order('display_order')
            .order('id')
            .range(from, to)
            .abortSignal(signal),
        ),
      ])
      return { rows, options, columns }
    },
  })
}

async function resumeId(client: TrackerClient, options: Option[], name: string, row?: Application) {
  if (!name) return null
  const resumes = options.filter((o) => o.kind === 'resume')
  const match =
    resumes.find((o) => o.id === row?.resume_id && o.label === name) ??
    resumes.find((o) => !o.is_archived && o.label.toLowerCase() === name.toLowerCase())
  if (match) return match.id
  const { data, error } = await client
    .from('dropdown_options')
    .insert({
      kind: 'resume',
      label: name,
      display_order: (resumes.at(-1)?.display_order ?? -1) + 1,
    })
    .select()
    .single()
  if (error) throw error
  return data.id
}

type Change =
  | { row?: Application; values: Draft; optimistic?: Application }
  | { row: Application; values?: never }
export function useSave(client: TrackerClient, catalog: Catalog) {
  const cache = useQueryClient()
  return useMutation({
    onMutate: async (change) => {
      if (!change.values || !change.optimistic) return
      await cache.cancelQueries({ queryKey: ['tracker'] })
      const previous = cache.getQueryData<TrackerData>(['tracker'])
      const next = change.optimistic
      cache.setQueryData<TrackerData>(
        ['tracker'],
        (old) => old && { ...old, rows: old.rows.map((r) => (r.id === next.id ? next : r)) },
      )
      return previous
    },
    onError: (_error, _change, previous) => {
      if (previous) cache.setQueryData(['tracker'], previous)
    },
    mutationFn: async ({ row, values }: Change) => {
      const table = client.from('applications')
      if (!values) {
        const { error } = await table
          .delete()
          .eq('id', row.id)
          .eq('updated_at', row.updated_at)
          .select('id')
          .single()
        if (error) throw error
        return
      }
      const { custom, resume, salary, website, notes, ...required } = values
      const payload: TablesInsert<'applications'> = {
        ...required,
        custom_fields: encodeCustom(catalog, custom, row),
        salary: salary === '' ? null : Number(salary),
        website: website || null,
        notes: notes || null,
        resume_id: await resumeId(client, catalog.options, resume, row),
      }
      const write = row
        ? table.update(payload).eq('id', row.id).eq('updated_at', row.updated_at)
        : table.insert(payload)
      const { error } = await write.select().single()
      if (error) throw error
    },
    onSettled: async () => {
      await cache.invalidateQueries({ queryKey: ['tracker'] })
    },
  })
}
