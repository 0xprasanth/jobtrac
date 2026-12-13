import { useState } from 'react'
import { Moon, Settings2, Sun } from 'lucide-react'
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

export function Settings() {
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
        <p className="text-sm text-muted-foreground">Changes apply immediately in this browser.</p>
      </Dialog>
    </>
  )
}
