import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@/components/ui/controls'
import { Dialog } from '@/components/ui/overlays'
import type { TrackerClient } from '@/lib/supabase'
import { draft, activeFields, fieldName, validation, type Application, type Catalog } from './model'
import { FieldInput } from './Fields'
import { useSave } from './data'

export type Editor = { row?: Application; remove?: false } | { row: Application; remove: true }
export function ApplicationEditor({
  editor: { row, remove },
  catalog,
  client,
  close,
}: {
  editor: Editor
  catalog: Catalog
  client: TrackerClient
  close: (message?: string) => void
}) {
  const save = useSave(client, catalog)
  const form = useForm({
    resolver: zodResolver(validation(catalog)),
    defaultValues: draft(catalog, row),
  })
  const dismiss = () => {
    if (!save.isPending) close()
  }
  return (
    <Dialog
      title={remove ? 'Delete application' : row ? 'Edit application' : 'Add application'}
      onClose={dismiss}
      className={remove ? '' : 'sm:w-[36rem]'}
    >
      <form
        noValidate
        onSubmit={
          remove
            ? (event) => {
                event.preventDefault()
                save.mutate({ row }, { onSuccess: () => close('Application deleted') })
              }
            : form.handleSubmit((values) =>
                save.mutate(
                  { row, values },
                  { onSuccess: () => close(row ? 'Application updated' : 'Application added') },
                ),
              )
        }
      >
        {remove ? (
          <p className="wrap-anywhere">
            Delete the {row.position} application at {row.company} and its status history? This
            can’t be undone.
          </p>
        ) : (
          <fieldset disabled={save.isPending} className="grid min-w-0 gap-4 sm:grid-cols-2">
            {activeFields(catalog).map((field) => (
              <Controller
                key={field}
                name={field}
                control={form.control}
                render={({ field: input, fieldState: { error } }) => (
                  <label
                    className={
                      'grid min-w-0 content-start gap-1.5 text-sm ' +
                      (field === 'notes' || field === 'resume' ? 'sm:col-span-2' : '')
                    }
                  >
                    <span className="font-medium">{fieldName(field, catalog)}</span>
                    <FieldInput
                      field={field}
                      row={row}
                      catalog={catalog}
                      value={input.value}
                      onChange={input.onChange}
                    />
                    {error && (
                      <span role="alert" className="text-destructive">
                        {error.message}
                      </span>
                    )}
                  </label>
                )}
              />
            ))}
          </fieldset>
        )}
        {save.isError && (
          <p role="alert" className="mt-4 text-sm text-destructive">
            Couldn’t {remove ? 'delete' : 'save'} this application. Check your connection and retry.
            If it changed elsewhere, reopen it.
          </p>
        )}
        <div className="mt-6 flex justify-end gap-2">
          <Button onClick={dismiss} disabled={save.isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={save.isPending}
            variant="primary"
            className={
              remove ? 'bg-destructive text-background enabled:hover:bg-destructive/90' : ''
            }
          >
            {save.isPending ? 'Working…' : remove ? 'Delete' : 'Save'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
