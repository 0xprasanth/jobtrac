import { useState } from 'react'
import { Moon, Settings2, Sun } from 'lucide-react'
import type { TrackerClient } from '@/lib/supabase'
import { updateViewQuery } from '@/lib/useViewQuery'
import { BackupButton } from './ExportControls'
import { currencies, defaultLayout, usePreferences } from './preferences'
import { Button } from '@/components/ui/controls'
import { Dialog } from '@/components/ui/overlays'
import { readAppearance, saveAppearance, type Appearance } from './appearance'

function Options<T extends string>({
  label,
  choices,
  value,
  onChange,
}: {
  label: string
  choices: readonly T[]
  value: T
  onChange: (choice: T) => void
}) {
  return (
    <fieldset className="mb-5">
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
        {choices.map((choice) => (
          <label
            key={choice}
            className="flex min-h-10 cursor-pointer items-center justify-center rounded-md text-sm font-medium text-muted-foreground has-checked:bg-card has-checked:text-primary has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-ring"
          >
            <input
              type="radio"
              name={label}
              value={choice}
              className="sr-only"
              checked={choice === value}
              onChange={() => onChange(choice)}
            />
            {choice}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

const currencyNames = new Intl.DisplayNames(['en'], { type: 'currency' })
export function Settings({ client }: { client: TrackerClient }) {
  const { preferences, setPreferences } = usePreferences()
  const [appearance, setAppearance] = useState(readAppearance)
  function update(change: Partial<Appearance>) {
    const next = { ...appearance, ...change }
    setAppearance(next)
    saveAppearance(next)
  }
  const dark = appearance.theme === 'Dark'
  const title = dark ? 'Switch to light theme' : 'Switch to dark theme'
  return (
    <>
      <Button
        variant="ghost"
        aria-label={title}
        title={title}
        className="header-action"
        onClick={() => update({ theme: dark ? 'Light' : 'Dark' })}
      >
        {dark ? <Sun aria-hidden /> : <Moon aria-hidden />}
      </Button>
      <Dialog
        title="Settings"
        trigger={
          <Button variant="ghost" aria-label="Settings" title="Settings" className="header-action">
            <Settings2 aria-hidden />
          </Button>
        }
      >
        <Options
          label="Theme"
          choices={['Light', 'Dark'] as const}
          value={appearance.theme}
          onChange={(theme) => update({ theme })}
        />
        <Options
          label="Table row spacing"
          choices={['Comfortable', 'Compact'] as const}
          value={appearance.spacing}
          onChange={(spacing) => update({ spacing })}
        />
        <label className="grid gap-2 text-sm font-medium">
          Salary currency
          <select
            className="field-control"
            value={preferences.currency}
            onChange={(e) => {
              const currency = e.target.value
              setPreferences((p) => ({ ...p, currency }))
            }}
          >
            {currencies.map((code) => (
              <option key={code} value={code}>
                {code} · {currencyNames.of(code)}
              </option>
            ))}
          </select>
        </label>
        <p className="mt-2 text-sm text-muted-foreground">
          Only the display changes. Salary amounts stay the same.
        </p>
        <div className="my-5 flex flex-wrap items-center justify-between gap-3 border-y py-4">
          <p className="max-w-52 text-sm text-muted-foreground">
            This browser remembers column widths, visibility and your default sort order.
          </p>
          <Button
            onClick={() => {
              setPreferences((p) => ({ ...p, ...defaultLayout }))
              updateViewQuery({ sort: '' })
            }}
          >
            Reset table layout
          </Button>
        </div>
        <BackupButton client={client} appearance={appearance} />
      </Dialog>
    </>
  )
}
