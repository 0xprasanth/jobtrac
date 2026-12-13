import { useState } from 'react'
import { Plus } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/controls'
import { EmptyState, ErrorState, Loading } from '@/components/ui/states'
import type { TrackerClient } from '@/lib/supabase'
import { ApplicationArt } from './ApplicationArt'
import { ApplicationEditor, type Editor } from './ApplicationEditor'
import { CsvMenu } from '../settings/ExportControls'
import { ColumnSettings } from '@/features/columns/ColumnSettings'
import { ApplicationTable } from './ApplicationTable'
import { useTracker } from './data'

export function Applications({ client }: { client: TrackerClient }) {
  const query = useTracker(client)
  const [editor, edit] = useState<Editor>()
  const [feedback, setFeedback] = useState('')
  const { data } = query
  if (!data)
    return query.isError ? (
      <ErrorState title="Applications unavailable" onRetry={() => query.refetch()}>
        Check your connection and try again.
      </ErrorState>
    ) : (
      <Loading>Loading applications…</Loading>
    )
  return (
    <>
      <PageHeader title="Applications">
        <div className="flex gap-2">
          <ColumnSettings client={client} data={data} />
          <Button
            className="max-md:fixed max-md:inset-x-4 max-md:bottom-[max(1rem,env(safe-area-inset-bottom))] max-md:z-20 max-md:min-h-12 max-md:shadow-lg"
            variant="primary"
            onClick={() => edit({})}
          >
            <Plus aria-hidden />
            Add application
          </Button>
        </div>
      </PageHeader>
      {query.isError && (
        <p role="alert">
          Couldn’t refresh. <button onClick={() => query.refetch()}>Try again</button>
        </p>
      )}
      {feedback && (
        <p role="status" className="mb-3 text-sm text-primary">
          {feedback}
        </p>
      )}
      {data.rows.length ? (
        <ApplicationTable data={data} client={client} edit={edit} />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <EmptyState
            title="No applications yet"
            art={<ApplicationArt />}
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <CsvMenu data={data} visible={[]} disabled={false} />
                <Button className="max-md:hidden" onClick={() => edit({})}>
                  Log your first application
                </Button>
              </div>
            }
          >
            Start with a company and position. You can fill in the rest later.
          </EmptyState>
        </div>
      )}
      {editor && (
        <ApplicationEditor
          client={client}
          catalog={data}
          editor={editor}
          close={(message) => {
            edit(undefined)
            setFeedback(message ?? '')
          }}
        />
      )}
    </>
  )
}
