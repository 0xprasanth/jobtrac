import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Pencil,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react'
import { Button, Input } from '@/components/ui/controls'
import { Dialog } from '@/components/ui/overlays'
import type { TrackerClient } from '@/lib/supabase'
import { labels, type Column, type Option, type Catalog } from '../applications/model'

const types = {
  text: 'Text',
  number: 'Number',
  date: 'Date',
  dropdown: 'Dropdown',
  checkbox: 'Checkbox',
  url: 'URL',
}
const colors = ['blue', 'cyan', 'amber', 'purple', 'green', 'red', 'grey', 'orange']
type Item = Column | Option
type Props = { client: TrackerClient; data: Catalog }
const title = (item: Item) => ('name' in item ? item.name : item.label)

export function ColumnSettings({ client, data }: Props) {
  return (
    <Dialog
      title="Fields and dropdowns"
      className="sm:w-[38rem]"
      trigger={
        <Button>
          <SlidersHorizontal />
          Fields
        </Button>
      }
    >
      <SettingsBody client={client} data={data} />
    </Dialog>
  )
}

function SettingsBody({ client, data }: Props) {
  const [group, setGroup] = useState('columns')
  return (
    <>
      <label className="grid gap-1 text-sm">
        Manage
        <select className="field-control" value={group} onChange={(e) => setGroup(e.target.value)}>
          <option value="columns">Custom columns</option>
          <option value="status">Interview status</option>
          <option value="resume">Resume file name</option>
          {data.columns
            .filter((c) => c.field_type === 'dropdown' && !c.is_archived)
            .map((c) => (
              <option value={c.id} key={c.id}>
                {c.name}
              </option>
            ))}
        </select>
      </label>
      <Manager key={group} group={group} client={client} data={data} select={setGroup} />
    </>
  )
}

function Manager({
  group,
  client,
  data,
  select,
}: Props & { group: string; select: (group: string) => void }) {
  const columns = group === 'columns'
  const items: Item[] = columns
    ? data.columns
    : data.options.filter((o) => o.kind === group || o.column_id === group)
  const [editing, edit] = useState<Item>()
  const [name, setName] = useState('')
  const [color, setColor] = useState('blue')
  const [type, setType] = useState<Column['field_type']>('text')
  const cache = useQueryClient()
  const save = useMutation({
    mutationFn: async (action: () => Promise<void>) => action(),
    onSettled: async () => {
      await cache.invalidateQueries({ queryKey: ['tracker'] })
    },
  })
  const duplicate =
    items.some(
      (i) => i.id !== editing?.id && title(i).toLowerCase() === name.trim().toLowerCase(),
    ) ||
    (columns &&
      Object.values(labels).some((label) => label.toLowerCase() === name.trim().toLowerCase()))
  function start(item?: Item) {
    edit(item)
    setName(item ? title(item) : '')
    setColor(item && 'color' in item ? (item.color ?? 'blue') : 'blue')
  }
  async function update(
    item: Item,
    values: {
      name?: string
      label?: string
      color?: string
      is_visible?: boolean
      is_archived?: boolean
      display_order?: number
    },
  ) {
    const { name, label, color, is_visible, ...common } = values
    const request =
      'name' in item
        ? client.from('column_definitions').update({ name, is_visible, ...common })
        : client.from('dropdown_options').update({ label, color, ...common })
    const { error } = await request.eq('id', item.id).select('id').single()
    if (error) throw error
  }
  async function submit() {
    const label = name.trim()
    const display_order = (items.at(-1)?.display_order ?? -1) + 1
    if (editing) await update(editing, columns ? { name: label } : { label, color })
    else {
      const { error } = columns
        ? await client
            .from('column_definitions')
            .insert({ name: label, field_type: type, display_order })
        : await client.from('dropdown_options').insert({
            label,
            color,
            display_order,
            ...(group === 'status' || group === 'resume'
              ? { kind: group }
              : { kind: 'custom', column_id: group }),
          })
      if (error) throw error
    }
    start()
  }
  function move(index: number, by: number) {
    const order = items.slice()
    const item = order.splice(index, 1)[0]
    if (!item) return
    order.splice(index + by, 0, item)
    save.mutate(async () => {
      for (const [position, entry] of order.entries()) {
        if (entry.display_order !== position) await update(entry, { display_order: position })
      }
    })
  }
  return (
    <fieldset disabled={save.isPending} className="mt-4 min-w-0 text-sm">
      <form
        className="flex flex-wrap gap-2 rounded-lg bg-muted p-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim() && !duplicate) save.mutate(submit)
        }}
      >
        <Input
          className="w-auto flex-[1_1_11rem]"
          aria-label={columns ? 'Column name' : 'Option name'}
          placeholder={columns ? 'Column name' : 'Option name'}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        {columns ? (
          !editing && (
            <select
              aria-label="Column type"
              className="field-control max-w-32"
              value={type}
              onChange={(e) => setType(e.target.value as Column['field_type'])}
            >
              {Object.entries(types).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          )
        ) : (
          <select
            aria-label="Option colour"
            className="field-control max-w-28 capitalize"
            value={color}
            onChange={(e) => setColor(e.target.value)}
          >
            {colors.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        )}
        <Button disabled={!name.trim() || duplicate} type="submit" variant="primary">
          {editing ? 'Save changes' : columns ? 'Add column' : 'Add option'}
        </Button>
        {editing && <Button onClick={() => start()}>Cancel</Button>}
        {duplicate && <p className="w-full text-destructive">That name is already in use.</p>}
      </form>
      {save.isError && (
        <p role="alert" className="mt-3 text-destructive">
          Couldn’t save. Check the current order and retry.
        </p>
      )}
      <p className="my-4 text-muted-foreground">
        Archiving keeps existing values.{' '}
        {columns
          ? 'Hidden columns still appear in the form.'
          : 'Renaming updates the label everywhere.'}
      </p>
      {items.map((item, i) => {
        const label = title(item)
        return (
          <div
            className="flex flex-wrap items-center justify-end gap-1 border-t py-2 [&_button]:px-2"
            key={item.id}
          >
            <div className="mr-auto min-w-0 basis-32 grow wrap-anywhere">
              {'name' in item ? (
                <>
                  <strong>{item.name}</strong> · {types[item.field_type]}
                  {item.field_type === 'dropdown' && !item.is_archived && (
                    <button
                      className="block py-1 text-primary underline"
                      onClick={() => select(item.id)}
                    >
                      Manage options
                    </button>
                  )}
                </>
              ) : (
                <span className="status-badge" data-color={item.color}>
                  {label}
                </span>
              )}
              {item.is_archived && <small className="block">Archived</small>}
            </div>
            <Button
              variant="ghost"
              aria-label={'Edit ' + label}
              onClick={(event) => {
                start(item)
                event.currentTarget.closest('fieldset')?.querySelector('input')?.focus()
              }}
            >
              <Pencil />
            </Button>
            {'name' in item && (
              <Button
                variant="ghost"
                aria-label={(item.is_visible ? 'Hide ' : 'Show ') + label}
                onClick={() => save.mutate(() => update(item, { is_visible: !item.is_visible }))}
              >
                {item.is_visible ? <Eye /> : <EyeOff />}
              </Button>
            )}
            <Button
              variant="ghost"
              aria-label={'Move ' + label + ' up'}
              disabled={!i}
              onClick={() => move(i, -1)}
            >
              <ArrowUp />
            </Button>
            <Button
              variant="ghost"
              aria-label={'Move ' + label + ' down'}
              disabled={i === items.length - 1}
              onClick={() => move(i, 1)}
            >
              <ArrowDown />
            </Button>
            <Button
              variant="ghost"
              aria-label={(item.is_archived ? 'Restore ' : 'Archive ') + label}
              disabled={
                group === 'status' &&
                !item.is_archived &&
                items.filter((o) => !o.is_archived).length === 1
              }
              onClick={() => save.mutate(() => update(item, { is_archived: !item.is_archived }))}
            >
              {item.is_archived ? <RotateCcw /> : <Archive />}
            </Button>
          </div>
        )
      })}
    </fieldset>
  )
}
