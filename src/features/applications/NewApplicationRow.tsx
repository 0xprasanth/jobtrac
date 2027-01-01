import { useEffect, useRef } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Check, LoaderCircle, X } from 'lucide-react'
import { Button } from '@/components/ui/controls'
import { FieldInput } from './Fields'
import { draft, validation, type Catalog, type Draft, type Field } from './model'

export function NewApplicationRow({
  data,
  fields,
  busy,
  save,
  cancel,
}: {
  data: Catalog
  fields: Field[]
  busy: boolean
  save: (values: Draft) => void
  cancel: () => void
}) {
  const row = useRef<HTMLTableRowElement>(null)
  const form = useForm({
    resolver: zodResolver(validation(data)),
    defaultValues: draft(data),
  })

  useEffect(() => {
    const firstCell = row.current?.cells[0]
    firstCell?.querySelector('input')?.focus()
    firstCell?.scrollIntoView?.({ block: 'nearest', inline: 'start' })
  }, [])

  const submit = form.handleSubmit(save)
  return (
    <tr
      ref={row}
      aria-label="New application"
      aria-busy={busy}
      onKeyDown={(event) => {
        if (!event.currentTarget.contains(event.target as Node)) return
        if (busy || event.defaultPrevented || event.nativeEvent.isComposing) return
        if (event.key === 'Escape') {
          event.preventDefault()
          cancel()
        } else if (
          event.key === 'Enter' &&
          !event.shiftKey &&
          event.target instanceof HTMLInputElement &&
          event.target.type !== 'date'
        ) {
          event.preventDefault()
          void submit()
        }
      }}
    >
      {fields.map((field) => (
        <Controller
          key={field}
          name={field}
          control={form.control}
          render={({ field: input, fieldState: { error } }) => (
            <td>
              <fieldset
                className="min-w-0"
                disabled={busy}
                ref={(node) => input.ref(node?.querySelector('input,select,textarea') ?? null)}
              >
                <FieldInput
                  field={field}
                  catalog={data}
                  value={input.value}
                  onChange={input.onChange}
                />
                {error && (
                  <span
                    role="alert"
                    className="mt-1 block text-xs whitespace-normal text-destructive"
                  >
                    {error.message}
                  </span>
                )}
              </fieldset>
            </td>
          )}
        />
      ))}
      <td className="sticky right-0 border-l">
        <Button
          variant="ghost"
          className="px-2"
          aria-label="Cancel row"
          title="Cancel row (Esc)"
          disabled={busy}
          onClick={cancel}
        >
          <X aria-hidden />
        </Button>
        <Button
          variant="primary"
          className="px-2"
          aria-label="Save row"
          title="Save row (Enter)"
          disabled={busy}
          onClick={() => void submit()}
        >
          {busy ? <LoaderCircle aria-hidden className="animate-spin" /> : <Check aria-hidden />}
        </Button>
      </td>
    </tr>
  )
}
