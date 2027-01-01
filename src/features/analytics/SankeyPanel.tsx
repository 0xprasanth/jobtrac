import { useMemo } from 'react'
import { ChevronLeft, ChevronRight, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/controls'
import { useViewQuery } from '@/lib/useViewQuery'
import type { Application, Catalog } from '../applications/model'
import { aggregate, defaults, dimensions, type Axis, type Period } from './flows'
import { usePreferences } from '../settings/preferences'
import { FlowChart } from './FlowChart'
import type { Group } from './metrics'
import { progression, type Transition } from './progression'

type Props = {
  rows: Application[]
  catalog: Catalog
  inspect: (group: Group) => void
}
export default function SankeyPanel({ history, ...props }: Props & { history: Transition[] }) {
  const { params, update } = useViewQuery()
  const progress = params.get('mode') === 'progression'
  return (
    <section className="min-w-0 rounded-xl border bg-card p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight">Application flow</h2>
        <div role="group" aria-label="Diagram mode" className="flex rounded-lg bg-muted p-1">
          {['Custom axes', 'Interview progression'].map((label, index) => (
            <Button
              key={label}
              variant="ghost"
              className="min-h-9 px-2 aria-pressed:enabled:hover:bg-card text-xs aria-pressed:bg-card aria-pressed:text-primary aria-pressed:shadow-sm sm:px-3 sm:text-sm"
              aria-pressed={progress === !!index}
              onClick={() => update({ mode: index ? 'progression' : '' })}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>
      {progress ? <HistoryFlow {...props} history={history} /> : <CustomFlow {...props} />}
    </section>
  )
}
function HistoryFlow({ rows, catalog, inspect, history }: Props & { history: Transition[] }) {
  const { titles, graph, current, missing } = useMemo(
    () => progression(rows, catalog, history),
    [rows, catalog, history],
  )
  return (
    <>
      {missing.length > 0 && (
        <p role="alert" className="mb-3 text-sm text-destructive">
          History is unavailable for {missing.length} applications. Refresh to try again.
        </p>
      )}
      {graph.links.length ? (
        <>
          <p className="text-sm text-muted-foreground">
            Each step is a recorded status. Percentages show the share moving on from that status at
            that step.
          </p>
          <FlowChart
            graph={graph}
            titles={titles}
            total={rows.length}
            inspect={inspect}
            progression
          />
        </>
      ) : (
        current.length > 0 && (
          <p className="text-sm text-muted-foreground">
            Only initial statuses have been recorded. Flows appear after the first status change.
          </p>
        )
      )}
      {current.length > 0 && (
        <div className="mt-4">
          <h3 className="mb-2 text-sm font-medium">Where applications are now</h3>
          <div className="flex flex-wrap gap-2">
            {current.map(({ node, rows }) => {
              const title = titles[node.layer] + ' · ' + node.label
              return (
                <Button
                  key={node.id}
                  className="max-w-full"
                  onClick={() => inspect({ title, rows })}
                >
                  <span className="truncate">{title}</span>
                  <span className="rounded bg-muted px-1.5 tabular-nums">{rows.length}</span>
                </Button>
              )
            })}
          </div>
        </div>
      )}
    </>
  )
}

function readAxes(value: string | null, choices: ReturnType<typeof dimensions>) {
  const parts = value?.split(',')
  if (!parts || parts.length < 2 || parts.length > 4) return defaults
  const axes: Axis[] = []
  for (const part of parts) {
    const [field, period, extra] = part.split(':')
    const choice = choices.find((c) => c.field === field)
    if (!choice || extra !== undefined || axes.some((axis) => axis.field === field)) return defaults
    if (period !== undefined) {
      if (!choice.date || (period !== 'week' && period !== 'month' && period !== 'year'))
        return defaults
    }
    axes.push({ field: choice.field, period })
  }
  return axes
}

function CustomFlow({ rows, catalog, inspect }: Props) {
  const { params, update } = useViewQuery()
  const {
    preferences: { currency },
  } = usePreferences()
  const choices = useMemo(
    () =>
      dimensions(catalog).map((choice) =>
        choice.field === 'salary'
          ? { ...choice, title: choice.title + ' (' + currency + ')' }
          : choice,
      ),
    [catalog, currency],
  )

  const selection = params.get('axes')
  const axes = useMemo(() => readAxes(selection, choices), [selection, choices])
  function set(axes: Axis[]) {
    update({
      axes: axes.map(({ field, period }) => (period ? field + ':' + period : field)).join(','),
    })
  }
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
    <>
      <div className="mb-3 flex justify-end">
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
    </>
  )
}
