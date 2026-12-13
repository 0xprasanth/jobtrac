import { useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/controls'
import { EmptyState, ErrorState, Loading } from '@/components/ui/states'
import type { TrackerClient } from '@/lib/supabase'
import { ApplicationArt } from './ApplicationArt'
import { ApplicationEditor, type Editor } from './ApplicationEditor'
import { Value } from './Fields'
import { displayValue, fields, labels, webLink } from './model'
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
        <Button variant="primary" onClick={() => edit({})}>
          <Plus aria-hidden />
          Add application
        </Button>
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
      <div className="overflow-hidden rounded-xl border bg-card">
        {data.rows.length ? (
          <div className="overflow-auto">
            <table className="application-table" aria-label="Applications">
              <thead>
                <tr>
                  {fields.map((key) => (
                    <th key={key}>{labels[key]}</th>
                  ))}
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((row) => (
                  <tr key={row.id}>
                    {fields.map((key) => {
                      const value = displayValue(row, key, data)
                      const link = key === 'website' && webLink(value)
                      return (
                        <td key={key} className="max-w-60 truncate">
                          {link ? (
                            <a
                              href={link}
                              target="_blank"
                              rel="noreferrer"
                              className="text-primary underline"
                            >
                              {value}
                            </a>
                          ) : (
                            <Value field={key} value={value} />
                          )}
                        </td>
                      )
                    })}
                    <td>
                      <Button aria-label={'Edit ' + row.company} onClick={() => edit({ row })}>
                        <Pencil />
                      </Button>
                      <Button
                        aria-label={'Delete ' + row.company}
                        onClick={() => edit({ row, remove: true })}
                      >
                        <Trash2 />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="No applications yet"
            art={<ApplicationArt />}
            action={<Button onClick={() => edit({})}>Log your first application</Button>}
          >
            Start with a company and position. You can fill in the rest later.
          </EmptyState>
        )}
      </div>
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
