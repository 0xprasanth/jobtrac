import { lazy, Suspense, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowUpRight, CalendarRange } from 'lucide-react'
import { MetricIcon } from './MetricIcon'
import { PageHeader } from '@/components/layout/PageHeader'
import { ErrorState, Loading, EmptyState } from '@/components/ui/states'
import { Dialog } from '@/components/ui/overlays'
import { Button } from '@/components/ui/controls'
import type { TrackerClient } from '@/lib/supabase'
import { pages, useTracker } from '../applications/data'
import { DateInput, Value } from '../applications/Fields'
import { displayDate, displayValue, type Catalog } from '../applications/model'
import { defaults } from './flows'
import { summarize, type Group } from './metrics'

const SankeyPanel = lazy(() => import('./SankeyPanel'))
export function Analytics({ client }: { client: TrackerClient }) {
  const tracker = useTracker(client)
  const history = useQuery({
    queryKey: ['tracker', 'history'],
    queryFn: ({ signal }) =>
      pages((from, to) =>
        client
          .from('status_history')
          .select('application_id,status_id,sequence')
          .order('id')
          .range(from, to)
          .abortSignal(signal),
      ),
  })
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [progress, setProgress] = useState(false)
  const [axes, setAxes] = useState(defaults)
  const [selection, inspect] = useState<Group>()
  const reset = () => {
    setFrom('')
    setTo('')
  }
  const stats =
    tracker.data && history.data ? summarize(tracker.data, history.data, from, to) : null
  const peak = Math.max(1, ...(stats?.months.map((m) => m.rows.length) ?? []))
  return (
    <>
      <PageHeader title="Analytics">
        <div className="flex w-full flex-wrap items-end gap-2 text-sm sm:w-auto">
          <label className="grid min-w-0 flex-1 gap-1 sm:w-40">
            Applied from
            <DateInput
              aria-label="Applied from"
              max={to}
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </label>
          <label className="grid min-w-0 flex-1 gap-1 sm:w-40">
            Applied through
            <DateInput
              aria-label="Applied through"
              min={from}
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </label>
          {(from || to) && (
            <Button variant="ghost" className="max-sm:w-full" onClick={reset}>
              All dates
            </Button>
          )}
        </div>
      </PageHeader>
      {tracker.isError || history.isError ? (
        <ErrorState
          title="Analytics unavailable"
          onRetry={() => {
            tracker.refetch()
            history.refetch()
          }}
        >
          Check your connection and try again.
        </ErrorState>
      ) : !stats || !tracker.data ? (
        <Loading>Loading analytics…</Loading>
      ) : !stats.rows.length ? (
        <EmptyState
          title={tracker.data.rows.length ? 'No applications in this range' : 'No applications yet'}
          art={<CalendarRange size={42} className="text-primary" />}
          action={
            tracker.data.rows.length ? (
              <Button onClick={reset}>Clear dates</Button>
            ) : (
              <a href="#applications" className="font-medium text-primary underline">
                View applications
              </a>
            )
          }
        >
          {from && to && from > to
            ? 'Choose a start date before the end date.'
            : tracker.data.rows.length
              ? 'Try a wider date range.'
              : 'Add your first application to start tracking progress.'}
        </EmptyState>
      ) : (
        <div className="grid min-w-0 gap-6">
          <section
            aria-label="Application summary"
            className="grid grid-cols-2 divide-border overflow-hidden rounded-xl border bg-card md:grid-cols-5 md:divide-x"
          >
            {stats.metrics.map((metric) => (
              <button
                key={metric.title}
                aria-label={[metric.title, metric.rows.length, metric.hint].join(' ')}
                onClick={() => inspect(metric)}
                className="group relative grid gap-1.5 px-2 py-4 min-[360px]:px-3 md:px-2 min-[850px]:px-3 lg:px-4 text-left hover:bg-muted focus-visible:-outline-offset-2 max-md:border-b max-md:first:col-span-2 xl:p-6"
              >
                <span className="flex items-center gap-1.5 text-base font-semibold tracking-tight lg:gap-2 lg:text-lg">
                  <MetricIcon title={metric.title} />
                  {metric.title}
                  <ArrowUpRight
                    aria-hidden
                    size={17}
                    className="absolute right-3 top-1/2 ml-auto shrink-0 min-[1100px]:static text-muted-foreground group-hover:text-primary"
                  />
                </span>
                <strong className="text-3xl font-semibold tracking-tight tabular-nums">
                  {metric.rows.length}{' '}
                </strong>
                <span className="text-sm text-muted-foreground">{metric.hint}</span>
              </button>
            ))}
          </section>
          <Suspense fallback={<Loading>Loading chart…</Loading>}>
            <SankeyPanel
              history={history.data!}
              progress={progress}
              setProgress={setProgress}
              selected={axes}
              set={setAxes}
              rows={stats.rows}
              catalog={tracker.data}
              inspect={inspect}
            />
          </Suspense>
          <div className="grid min-w-0 gap-6 lg:grid-cols-2">
            <section className="min-w-0 rounded-xl border bg-card p-5">
              <h2 className="font-semibold">Monthly activity</h2>
              <div className="mt-5 flex items-end gap-3 overflow-x-auto border-b px-1">
                {stats.months.map((month) => (
                  <button
                    className="group grid min-w-16 grow justify-items-center gap-2 text-sm focus-visible:-outline-offset-2"
                    key={month.title}
                    aria-label={month.rows.length + ' ' + month.title}
                    onClick={() => inspect(month)}
                  >
                    {month.rows.length}{' '}
                    <span
                      className="w-full max-w-14 rounded-t bg-primary/80 group-hover:bg-primary"
                      style={{ height: Math.max(3, (120 * month.rows.length) / peak) }}
                    />
                    <span className="pb-2 text-xs whitespace-nowrap text-muted-foreground">
                      {month.title}
                    </span>
                  </button>
                ))}
              </div>
            </section>
            <section className="rounded-xl border bg-card p-5">
              <h2 className="mb-3 font-semibold">Current status</h2>
              {stats.statuses.map((group) => (
                <button
                  className="grid w-full grid-cols-[minmax(4rem,1fr)_2fr_2rem] items-center gap-2 rounded px-1 py-2 text-left text-sm hover:bg-muted"
                  key={group.title}
                  aria-label={group.title + ' ' + group.rows.length}
                  onClick={() => inspect(group)}
                >
                  <span className="truncate">{group.title} </span>
                  <span className="h-2 rounded-full bg-muted">
                    <span
                      className="block h-full rounded-full bg-[var(--tone,var(--primary))]"
                      data-color={group.color}
                      style={{ width: (100 * group.rows.length) / stats.rows.length + '%' }}
                    />
                  </span>
                  <span className="text-right tabular-nums">{group.rows.length}</span>
                </button>
              ))}
            </section>
          </div>
          {selection && (
            <Drilldown group={selection} data={tracker.data} close={() => inspect(undefined)} />
          )}
        </div>
      )}
    </>
  )
}

function Drilldown({ group, data, close }: { group: Group; data: Catalog; close: () => void }) {
  return (
    <Dialog
      title={group.title + ' (' + group.rows.length + ')'}
      onClose={close}
      className="wrap-anywhere sm:w-[34rem]"
    >
      {!group.rows.length && <p>No matching applications.</p>}
      <ul className="divide-y">
        {group.rows.map((row) => (
          <li
            key={row.id}
            className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
          >
            <div>
              <strong>{row.company}</strong>
              <p>{row.position}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <time dateTime={row.date_applied}>{displayDate(row.date_applied)}</time>
              <Value
                field="status_id"
                row={row}
                catalog={data}
                value={displayValue(row, 'status_id', data)}
              />
            </div>
          </li>
        ))}
      </ul>
    </Dialog>
  )
}
