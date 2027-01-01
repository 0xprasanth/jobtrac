import { useId, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { Button, Input } from '@/components/ui/controls'
import { Dialog } from '@/components/ui/overlays'
import type { TrackerClient } from '@/lib/supabase'
import type { TrackerData } from '../applications/data'
import { csv, download } from './exports'
import type { prepareImport } from './imports'

type Preview = ReturnType<typeof prepareImport>
type ImportState =
  | { phase: 'idle' | 'reading' }
  | { phase: 'invalid'; message: string }
  | { phase: 'preview' | 'importing'; preview: Preview }

const maxBytes = 1_000_000

export function ImportApplications({
  data,
  client,
  close,
}: {
  data: TrackerData
  client: TrackerClient
  close: (message?: string) => void
}) {
  const cache = useQueryClient()
  const help = useId()
  const [state, setState] = useState<ImportState>({ phase: 'idle' })
  const [downloadFailed, setDownloadFailed] = useState(false)
  const pending = useRef(false)
  const preview = 'preview' in state ? state.preview : undefined
  const count = preview?.rows.length ?? 0
  const countLabel = `${count} application${count === 1 ? '' : 's'}`

  function saveTemplate() {
    try {
      download('applications-template', 'csv', csv([], data, { includeResume: false }))
      setDownloadFailed(false)
    } catch {
      setDownloadFailed(true)
    }
  }

  async function read(input: HTMLInputElement) {
    const file = input.files?.[0]
    if (!file) {
      setState({ phase: 'idle' })
      return
    }
    if (file.size > maxBytes) {
      input.value = ''
      setState({ phase: 'invalid', message: 'Choose a CSV file of 1 MB or less.' })
      return
    }
    setState({ phase: 'reading' })
    const source = await Promise.all([
      file.arrayBuffer().then((bytes) => new TextDecoder('utf-8', { fatal: true }).decode(bytes)),
      import('./imports'),
    ]).catch(() => null)
    if (!source) {
      input.value = ''
      setState({
        phase: 'invalid',
        message: 'Couldn’t read the file. Save it as a UTF-8 CSV and try again.',
      })
      return
    }
    const [content, { prepareImport }] = source
    try {
      setState({ phase: 'preview', preview: prepareImport(content, data) })
    } catch (error) {
      input.value = ''
      setState({
        phase: 'invalid',
        message: error instanceof Error ? error.message : 'Couldn’t validate the CSV file.',
      })
    }
  }

  function dismiss() {
    if (!pending.current) close()
  }

  async function submit() {
    if (!preview || !count || pending.current) return
    pending.current = true
    setState({ phase: 'importing', preview })
    try {
      const { error } = await client.from('applications').insert(preview.rows)
      if (error) throw error
    } catch {
      pending.current = false
      setState({
        phase: 'invalid',
        message:
          'Couldn’t confirm the import. Refresh your applications and check for new rows before trying again.',
      })
      return
    }
    await cache.invalidateQueries({ queryKey: ['tracker'] })
    close(`${countLabel} imported`)
  }

  return (
    <Dialog title="Import applications" onClose={dismiss}>
      <form
        className="grid gap-4 text-sm"
        onSubmit={(event) => {
          event.preventDefault()
          void submit()
        }}
      >
        <div id={help} className="grid gap-2 text-muted-foreground">
          <p>
            Only Company and Position are required. Blank dates use today and blank statuses use
            your default status.
          </p>
          <p>
            Use DD/MM/YYYY or YYYY-MM-DD for dates. Upload a CSV with up to 500 rows and a maximum
            size of 1 MB.
          </p>
          <p>Import adds new applications and skips exact duplicates.</p>
          <pre className="rounded-md bg-muted p-2 text-xs whitespace-pre-wrap wrap-anywhere">
            {'Company,Position,Date applied\nAcme,Designer,15/12/2026'}
          </pre>
        </div>
        <div>
          <Button onClick={saveTemplate}>
            <Download aria-hidden />
            Download template
          </Button>
          {downloadFailed && (
            <p role="alert" className="mt-2 text-destructive">
              Couldn’t download the template. Please try again.
            </p>
          )}
        </div>
        <label className="grid min-w-0 gap-1.5 font-medium">
          CSV file
          <Input
            type="file"
            accept=".csv,text/csv"
            aria-describedby={help}
            className="py-2 file:mr-2 file:font-medium"
            disabled={state.phase === 'reading' || state.phase === 'importing'}
            onChange={(event) => void read(event.currentTarget)}
          />
        </label>
        {state.phase === 'reading' && <p role="status">Reading CSV…</p>}
        {state.phase === 'invalid' && (
          <p role="alert" className="wrap-anywhere text-destructive">
            {state.message}
          </p>
        )}
        {preview && (
          <div className="grid gap-2 rounded-md border p-3">
            <p role="status">
              {countLabel} ready to import.{' '}
              {preview.skipped > 0 &&
                `${preview.skipped} duplicate${preview.skipped === 1 ? '' : 's'} skipped.`}
            </p>
            {count > 0 && (
              <ul className="list-disc pl-5 text-muted-foreground">
                {preview.rows.slice(0, 3).map((row, index) => (
                  <li key={index} className="wrap-anywhere">
                    {row.company} · {row.position}
                  </li>
                ))}
                {count > 3 && <li>{count - 3} more</li>}
              </ul>
            )}
          </div>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button onClick={dismiss} disabled={state.phase === 'importing'}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={state.phase !== 'preview' || !count}>
            {state.phase === 'importing' ? 'Importing…' : count ? `Import ${countLabel}` : 'Import'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
