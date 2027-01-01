import { useMemo, useRef, useState } from 'react'
import {
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  functionalUpdate,
} from '@tanstack/react-table'
import {
  ArrowDown,
  ArrowUp,
  Columns3,
  ListFilter,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react'
import type { TrackerClient } from '@/lib/supabase'
import { Button, Input } from '@/components/ui/controls'
import { Dropdown, MenuChoice } from '@/components/ui/overlays'
import { EmptyState } from '@/components/ui/states'
import { ApplicationArt } from './ApplicationArt'
import { NewApplicationRow } from './NewApplicationRow'
import { DateInput } from './Fields'
import { useMobile } from '@/lib/useMobile'
import { useViewQuery } from '@/lib/useViewQuery'
import { Cards } from './Cards'
import { usePreferences } from '../settings/preferences'
import { CsvMenu } from '../settings/ExportControls'
import { ImportApplications } from '../settings/ImportApplications'
import { InlineCell } from './InlineCell'
import {
  draft,
  displayValue,
  activeFields,
  fieldName,
  sortValue,
  fields,
  type Field,
  type Application,
} from './model'
import { type TrackerData, useSave } from './data'
import type { Editor } from './ApplicationEditor'

export function ApplicationTable({
  data,
  client,
  edit,
  onFeedback,
}: {
  data: TrackerData
  client: TrackerClient
  edit: (editor: Editor) => void
  onFeedback: (message: string) => void
}) {
  const mobile = useMobile()
  const { params, update, from, to } = useViewQuery()
  const search = params.get('q') ?? ''
  const statusId = params.get('status')
  const status = data.options.find((o) => o.kind === 'status' && o.id === statusId)?.id ?? ''
  const sort = params.get('sort')
  const filters = params.get('filters') === '1'
  const { preferences, setPreferences, salary } = usePreferences()
  const save = useSave(client, data)
  const create = useSave(client, data)
  const [adding, setAdding] = useState(false)
  const addButton = useRef<HTMLButtonElement>(null)
  const [importing, setImporting] = useState(false)
  const importButton = useRef<HTMLButtonElement>(null)
  function startRow() {
    onFeedback('')
    setAdding(true)
  }
  function closeRow(message = '') {
    setAdding(false)
    create.reset()
    onFeedback(message)
    requestAnimationFrame(() => addButton.current?.focus())
  }
  const count = [status, from, to].filter(Boolean).length
  function clear() {
    update({ q: '', status: '', from: '', to: '' })
  }
  const filtered = useMemo(
    () =>
      data.rows.filter(
        (row) =>
          (!status || status === row.status_id) &&
          (!from || from <= row.date_applied) &&
          (!to || to >= row.date_applied) &&
          (!search.trim() ||
            activeFields(data).some((key) =>
              displayValue(row, key, data).toLowerCase().includes(search.trim().toLowerCase()),
            )),
      ),
    [data, search, status, from, to],
  )
  const columns = useMemo<ColumnDef<Application>[]>(
    () =>
      activeFields(data, true).map((key) => ({
        id: key,
        header: fieldName(key, data),
        accessorFn: (row) => sortValue(row, key, data),
        maxSize: 1600,
        size: key === 'salary' ? 154 : key === 'notes' ? 220 : 174,
        minSize: 104,
        enableHiding: key !== 'company',
      })),
    [data],
  )
  // TanStack treats a new sort array as a sort change, even on unrelated renders.
  const sorting = useMemo(() => {
    const available = ({ id }: { id: string }) => columns.some((c) => c.id === id)
    if (sort === 'none') return []
    if (sort) {
      const fields = sort.split(',').map((key) => ({
        id: key.replace(/^-/, ''),
        desc: key.startsWith('-'),
      }))
      if (fields.every(available) && new Set(fields.map((s) => s.id)).size === fields.length)
        return fields
    }
    return preferences.sorting.filter(available)
  }, [sort, preferences.sorting, columns])
  // eslint-disable-next-line react-hooks/incompatible-library -- Read TanStack's live getters only during render.
  const table = useReactTable({
    columns,
    data: filtered,
    getRowId: (row) => row.id,
    state: {
      sorting,
      columnVisibility: adding
        ? { ...preferences.columnVisibility, position: true, resume: false }
        : preferences.columnVisibility,
      columnSizing: preferences.columnSizing,
    },
    onSortingChange: (next) => {
      const order = functionalUpdate(next, sorting)
      setPreferences((p) => ({ ...p, sorting: order }))
      update({ sort: order.map(({ id, desc }) => (desc ? '-' : '') + id).join(',') || 'none' })
    },
    onColumnVisibilityChange: (next) =>
      setPreferences((p) => ({
        ...p,
        columnVisibility: functionalUpdate(next, p.columnVisibility),
      })),
    onColumnSizingChange: (next) =>
      setPreferences((p) => ({
        ...p,
        columnSizing: Object.fromEntries(
          Object.entries(functionalUpdate(next, p.columnSizing)).map(([id, size]) => [
            id,
            Math.max(104, Math.min(1600, size)),
          ]),
        ),
      })),
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    autoResetPageIndex: false,
    columnResizeMode: 'onChange',
  })
  const rows = table.getRowModel().rows
  const addRow = !mobile && !adding && (
    <Button ref={addButton} variant="ghost" className="text-primary" onClick={startRow}>
      <Plus aria-hidden />
      Add row
    </Button>
  )
  const importAction = (
    <Button
      ref={importButton}
      disabled={save.isPending || create.isPending}
      onClick={() => {
        onFeedback('')
        setImporting(true)
      }}
    >
      <Upload aria-hidden />
      Import
    </Button>
  )
  const importDialog = importing && (
    <ImportApplications
      data={data}
      client={client}
      close={(message = '') => {
        setImporting(false)
        onFeedback(message)
        requestAnimationFrame(() => importButton.current?.focus())
      }}
    />
  )
  if (!data.rows.length && !adding)
    return (
      <>
        {importDialog}
        <div className="overflow-hidden rounded-xl border bg-card">
          <EmptyState
            title="No applications yet"
            art={<ApplicationArt />}
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <CsvMenu data={data} visible={[]} disabled={false} />
                {importAction}
                {addRow}
              </div>
            }
          >
            Start with a company and position. You can fill in the rest later.
          </EmptyState>
        </div>
      </>
    )
  return (
    <>
      {importDialog}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative mr-auto w-full sm:w-72">
          <Search size={17} aria-hidden className="absolute top-3 left-3 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Search applications"
            placeholder="Search applications…"
            className="pl-10"
            value={search}
            onChange={(e) => update({ q: e.target.value })}
          />
        </div>
        <span className="mr-2 text-sm text-muted-foreground">
          {rows.length} of {data.rows.length}
        </span>
        <Button aria-expanded={filters} onClick={() => update({ filters: filters ? '' : '1' })}>
          <ListFilter />
          Filters{count ? ' (' + count + ')' : ''}
        </Button>
        {!mobile && (
          <Dropdown
            title="Visible columns"
            trigger={
              <Button disabled={adding}>
                <Columns3 />
                Columns
              </Button>
            }
          >
            {table
              .getAllLeafColumns()
              .filter((c) => fields.includes(c.id as Field))
              .map((c) => (
                <MenuChoice
                  key={c.id}
                  checked={c.getIsVisible()}
                  disabled={!c.getCanHide()}
                  onSelect={(e) => e.preventDefault()}
                  onCheckedChange={() => c.toggleVisibility()}
                >
                  {c.columnDef.header as string}
                </MenuChoice>
              ))}
          </Dropdown>
        )}
        <CsvMenu data={data} visible={rows.map((r) => r.original)} disabled={save.isPending} />
        {importAction}
      </div>
      {filters && (
        <div className="mb-4 grid items-end gap-3 rounded-lg border bg-card p-4 text-sm sm:grid-cols-[1fr_1fr_1fr_auto]">
          <label className="grid min-w-0 gap-1">
            Interview status
            <select
              className="field-control"
              value={status}
              onChange={(e) => update({ status: e.target.value })}
            >
              <option value="">All statuses</option>
              {data.options
                .filter((o) => o.kind === 'status')
                .map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
            </select>
          </label>
          <label className="grid gap-1">
            Applied from
            <DateInput
              aria-label="Applied from"
              value={from}
              onChange={(e) => update({ from: e.target.value })}
            />
          </label>
          <label className="grid gap-1">
            Applied through
            <DateInput
              aria-label="Applied through"
              value={to}
              onChange={(e) => update({ to: e.target.value })}
            />
          </label>
          <Button onClick={clear}>Clear</Button>
        </div>
      )}
      {save.isError && (
        <p className="mb-3 text-sm text-destructive" role="alert">
          Couldn’t save that edit. Check your connection and try again.
        </p>
      )}
      {mobile && !adding ? (
        <Cards
          rows={rows.map((r) => r.original)}
          data={data}
          edit={edit}
          busy={save.isPending}
          changeStatus={(row, id) =>
            save.mutate({
              row,
              values: { ...draft(data, row), status_id: id },
              optimistic: { ...row, status_id: id },
            })
          }
        />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <div className="max-h-[65dvh] overflow-auto scroll-pr-28">
            <table
              aria-label="Applications"
              className="application-table"
              style={{ width: table.getTotalSize() + 98 }}
            >
              <thead>
                <tr>
                  {table.getFlatHeaders().map((h) => {
                    const direction = h.column.getIsSorted()
                    return (
                      <th
                        key={h.id}
                        aria-label={h.column.columnDef.header as string}
                        style={{ width: h.getSize() }}
                        aria-sort={
                          direction === 'asc' ? 'ascending' : direction ? 'descending' : 'none'
                        }
                      >
                        <button
                          className="flex w-full items-center gap-1"
                          onClick={h.column.getToggleSortingHandler()}
                        >
                          <span className="truncate">{h.column.columnDef.header as string}</span>
                          {direction === 'asc' ? (
                            <ArrowUp size={14} />
                          ) : direction ? (
                            <ArrowDown size={14} />
                          ) : null}
                        </button>
                        <div
                          role="separator"
                          tabIndex={0}
                          aria-orientation="vertical"
                          aria-label={'Resize ' + h.column.columnDef.header}
                          aria-valuemin={104}
                          aria-valuemax={1600}
                          aria-valuenow={Math.round(h.getSize())}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                              h.column.resetSize()
                              return
                            }
                            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
                            event.preventDefault()
                            table.setColumnSizing((prev) => ({
                              ...prev,
                              [h.id]: Math.min(
                                1600,
                                Math.max(
                                  104,
                                  h.getSize() + (event.key === 'ArrowRight' ? 16 : -16),
                                ),
                              ),
                            }))
                          }}
                          className="absolute inset-y-0 right-0 w-2 cursor-col-resize touch-none select-none hover:bg-primary/30"
                          onMouseDown={h.getResizeHandler()}
                          onTouchStart={h.getResizeHandler()}
                          onDoubleClick={() => h.column.resetSize()}
                        />
                      </th>
                    )
                  })}
                  <th className="right-0">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ original: row, getVisibleCells }) => (
                  <tr key={row.id}>
                    {getVisibleCells().map((cell) => (
                      <td key={cell.id} data-entry>
                        <InlineCell
                          row={row}
                          salary={salary}
                          data={data}
                          field={cell.column.id as Field}
                          save={(values, optimistic) => save.mutate({ row, values, optimistic })}
                        />
                      </td>
                    ))}
                    <td className="sticky right-0 border-l bg-card">
                      <Button
                        variant="ghost"
                        className="px-2"
                        aria-label={'Edit ' + row.company}
                        onClick={() => edit({ row })}
                      >
                        <Pencil />
                      </Button>
                      <Button
                        variant="ghost"
                        className="px-2 text-destructive"
                        aria-label={'Delete ' + row.company}
                        onClick={() => edit({ row, remove: true })}
                      >
                        <Trash2 />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
              {adding && (
                <tfoot className="sticky bottom-0">
                  <NewApplicationRow
                    data={data}
                    fields={table.getVisibleLeafColumns().map((c) => c.id as Field)}
                    busy={create.isPending}
                    save={(values) =>
                      create.mutate({ values }, { onSuccess: () => closeRow('Application added') })
                    }
                    cancel={() => closeRow()}
                  />
                </tfoot>
              )}
            </table>
          </div>
          {addRow && <div className="px-1 py-1">{addRow}</div>}
          {adding && create.isError && (
            <p role="alert" className="px-4 py-2 text-sm text-destructive">
              Couldn’t save this row. Check your connection and try again.
            </p>
          )}
        </div>
      )}
      {!rows.length && !adding && (
        <div className="p-8 text-center">
          <p>No matching applications</p>
          <Button className="mt-3" onClick={clear}>
            Clear search and filters
          </Button>
        </div>
      )}
    </>
  )
}
