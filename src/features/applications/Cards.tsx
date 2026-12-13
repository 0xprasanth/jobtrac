import { Trash2, Pencil } from 'lucide-react'
import { usePreferences } from '../settings/preferences'
import { Button } from '@/components/ui/controls'
import type { Editor } from './ApplicationEditor'
import { displayDate, choices, type Application, type Catalog } from './model'

export function Cards({
  rows,
  data,
  edit,
  changeStatus,
  busy,
}: {
  rows: Application[]
  data: Catalog
  edit: (editor: Editor) => void
  changeStatus: (row: Application, id: string) => void
  busy: boolean
}) {
  const { salary } = usePreferences()
  return (
    <ul className="space-y-3">
      {rows.map((row) => (
        <li key={row.id} className="rounded-xl border bg-card p-4">
          <div className="flex items-start justify-between gap-2">
            <button className="min-w-0 grow text-left wrap-anywhere" onClick={() => edit({ row })}>
              <span className="block text-lg font-semibold tracking-tight">{row.company}</span>
              <span className="block text-sm text-muted-foreground">{row.position}</span>
              {row.salary != null && (
                <span className="text-sm tabular-nums">{salary.format(row.salary)}</span>
              )}
            </button>
            <Button
              variant="ghost"
              className="size-11"
              aria-label={'Edit ' + row.company}
              onClick={() => edit({ row })}
            >
              <Pencil />
            </Button>
            <Button
              variant="ghost"
              className="-mr-2 size-11 text-muted-foreground"
              aria-label={'Delete ' + row.company}
              onClick={() => edit({ row, remove: true })}
            >
              <Trash2 />
            </Button>
          </div>
          <div className="mt-3 flex items-center justify-between gap-3">
            <select
              className="field-control min-h-11 max-w-48"
              aria-label={'Status for ' + row.company}
              disabled={busy}
              value={row.status_id}
              onChange={(e) => changeStatus(row, e.target.value)}
            >
              {choices(data.options, 'status', row.status_id).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
            <time
              className="text-sm text-muted-foreground tabular-nums"
              dateTime={row.date_applied}
            >
              {displayDate(row.date_applied)}
            </time>
          </div>
        </li>
      ))}
    </ul>
  )
}
