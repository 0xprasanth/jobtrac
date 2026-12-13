import { useMemo } from 'react'
import { ChevronLeft, ChevronRight, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/controls'
import type { Application, Catalog } from '../applications/model'
import { aggregate, defaults, dimensions, type Axis, type Period } from './flows'
import { FlowChart } from './FlowChart'
import type { Group } from './metrics'

export default function SankeyPanel({
  rows,
  catalog,
  inspect,
  selected,
  set,
}: {
  selected: Axis[]
  set: (axes: Axis[]) => void
  rows: Application[]
  catalog: Catalog
  inspect: (group: Group) => void
}) {
  const choices = useMemo(() => dimensions(catalog), [catalog])

  const axes = useMemo(
    () =>
      selected.every((axis) => choices.some((c) => c.field === axis.field)) ? selected : defaults,
    [choices, selected],
  )
  const graph = useMemo(() => aggregate(rows, catalog, axes), [rows, catalog, axes])
  const available = choices.filter((c) => !axes.some((axis) => axis.field === c.field))
  function swap(i: number, j: number) {
    const updated = axes.slice()
    updated[i] = axes[j]!
    updated[j] = axes[i]!
    set(updated)
  }
  const titles = axes.map((axis) => choices.find((c) => c.field === axis.field)!.title)
  return (
    <section className="min-w-0 rounded-xl border bg-card p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold tracking-tight">Application flow</h2>
        <Button
          disabled={axes.length === 4}
          onClick={() => set([...axes, { field: available[0]!.field }])}
        >
          <Plus />
          Add axis
        </Button>
      </div>
      <div className="grid gap-2 md:grid-cols-2 xl:flex">
        {axes.map((axis, i) => {
          const title = titles[i]
          const date = choices.find((c) => c.field === axis.field)?.date
          return (
            <div
              key={axis.field}
              className="flex min-w-0 flex-1 flex-wrap items-center rounded-lg border bg-background p-1"
            >
              <span className="px-2 text-xs text-muted-foreground">{i + 1}</span>
              <select
                className="min-h-10 min-w-0 flex-1 truncate rounded bg-transparent pr-1 text-base font-medium md:text-sm"
                aria-label={'Axis ' + (i + 1)}
                value={axis.field}
                onChange={(e) =>
                  set(
                    axes.with(i, { field: choices.find((c) => c.field === e.target.value)!.field }),
                  )
                }
              >
                {choices.map((c) => (
                  <option
                    className="bg-card"
                    key={c.field}
                    value={c.field}
                    disabled={axis.field !== c.field && !available.includes(c)}
                  >
                    {c.title}
                  </option>
                ))}
              </select>
              {i > 0 && (
                <Button
                  variant="ghost"
                  className="px-2"
                  aria-label={'Move ' + title + ' left'}
                  onClick={() => swap(i, i - 1)}
                >
                  <ChevronLeft />
                </Button>
              )}
              {i < axes.length - 1 && (
                <Button
                  variant="ghost"
                  className="px-2"
                  aria-label={'Move ' + title + ' right'}
                  onClick={() => swap(i, i + 1)}
                >
                  <ChevronRight />
                </Button>
              )}
              {axes.length > 2 && (
                <Button
                  variant="ghost"
                  className="px-2"
                  aria-label={'Remove ' + title}
                  onClick={() => set(axes.filter((a) => a !== axis))}
                >
                  <X />
                </Button>
              )}
              {date && (
                <select
                  className="field-control mt-1"
                  aria-label={'Group ' + title}
                  value={axis.period ?? 'month'}
                  onChange={(e) => set(axes.with(i, { ...axis, period: e.target.value as Period }))}
                >
                  <option value="week">By week</option>
                  <option value="month">By month</option>
                  <option value="year">By year</option>
                </select>
              )}
            </div>
          )
        })}
      </div>
      <FlowChart graph={graph} titles={titles} total={rows.length} inspect={inspect} />
    </section>
  )
}
