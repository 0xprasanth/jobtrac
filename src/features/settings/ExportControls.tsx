import { useEffect, useRef, useState } from 'react'
import { Download, FileJson } from 'lucide-react'
import { Button } from '@/components/ui/controls'
import { Dropdown, MenuItem } from '@/components/ui/overlays'
import type { TrackerClient } from '@/lib/supabase'
import type { Application } from '../applications/model'
import type { TrackerData } from '../applications/data'
import type { Appearance } from './appearance'
import { usePreferences } from './preferences'
import { backup, csv, download } from './exports'

export function CsvMenu({
  data,
  visible,
  disabled,
}: {
  data: TrackerData
  visible: Application[]
  disabled: boolean
}) {
  const [error, setError] = useState(false)
  function save(filtered: boolean) {
    try {
      download(
        filtered ? 'filtered' : 'applications',
        'csv',
        csv(filtered ? visible : data.rows, data),
      )
      setError(false)
    } catch {
      setError(true)
    }
  }
  return (
    <>
      <Dropdown
        title="Download CSV"
        trigger={
          <Button disabled={disabled}>
            <Download />
            Export
          </Button>
        }
      >
        {data.rows.length > 0 && (
          <MenuItem onSelect={() => save(true)} disabled={!visible.length}>
            Filtered CSV ({visible.length})
          </MenuItem>
        )}
        <MenuItem onSelect={() => save(false)}>All applications CSV ({data.rows.length})</MenuItem>
      </Dropdown>
      {error && (
        <p role="alert" className="w-full text-sm text-destructive">
          Couldn’t download the CSV. Try exporting again.
        </p>
      )}
    </>
  )
}

export function BackupButton({
  client,
  appearance,
}: {
  client: TrackerClient
  appearance: Appearance
}) {
  const { preferences } = usePreferences()
  const [state, setState] = useState<'idle' | 'pending' | 'error'>('idle')
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])
  async function save() {
    const controller = new AbortController()
    request.current = controller
    setState('pending')
    try {
      const data = await backup(client, preferences, appearance, controller.signal)
      if (controller.signal.aborted) return
      download('backup', 'json', JSON.stringify(data, null, 2))
      setState('idle')
    } catch {
      if (!controller.signal.aborted) setState('error')
    }
  }
  return (
    <>
      <h3 className="text-sm font-medium">Full backup</h3>
      <p className="my-2 text-sm text-muted-foreground">
        Includes all applications, notes, history, fields and preferences. Store this private file
        somewhere safe.
      </p>
      <Button onClick={save} disabled={state === 'pending'}>
        <FileJson />
        {state === 'pending' ? 'Preparing backup…' : 'Download JSON backup'}
      </Button>
      {state === 'error' && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          Backup failed. Check your connection and retry.
        </p>
      )}
    </>
  )
}
