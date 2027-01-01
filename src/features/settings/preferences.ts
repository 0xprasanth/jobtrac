import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { z } from 'zod'

export const currencies = Intl.supportedValuesOf('currency')
const fieldId = z
  .string()
  .regex(
    /^(company|position|salary|date_applied|notes|website|status_id|resume|custom\.[0-9a-f-]+)$/i,
  )
const schema = z.object({
  currency: z.string().refine((code) => currencies.includes(code)),
  columnSizing: z.record(fieldId, z.number().min(104).max(1600)),
  columnVisibility: z.record(fieldId, z.boolean()).refine((v) => v.company !== false),
  sorting: z.array(z.object({ id: fieldId, desc: z.boolean() })),
})
export type Preferences = z.infer<typeof schema>
export const defaultLayout: Omit<Preferences, 'currency'> = {
  columnSizing: {},
  columnVisibility: { resume: false },
  sorting: [{ id: 'date_applied', desc: true }],
}

function read(key: string): Preferences {
  try {
    const parsed = schema.safeParse(JSON.parse(localStorage.getItem(key) ?? 'null'))
    if (parsed.success) {
      return {
        ...parsed.data,
        columnVisibility: { ...defaultLayout.columnVisibility, ...parsed.data.columnVisibility },
      }
    }
  } catch {
    /* Use defaults if browser storage is unavailable. */
  }
  return { ...defaultLayout, currency: 'INR' }
}

export function useWorkspacePreferences(userId: string) {
  const key = 'JOBTRAC.preferences.' + userId
  const [preferences, setPreferences] = useState(() => read(key))
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(preferences))
    } catch {
      /* Retain session settings. */
    }
  }, [key, preferences])
  const salary = useMemo(
    () =>
      new Intl.NumberFormat(preferences.currency === 'INR' ? 'en-IN' : 'en-GB', {
        style: 'currency',
        currency: preferences.currency,
        minimumFractionDigits: 0,
        maximumFractionDigits: 6,
      }),
    [preferences.currency],
  )
  return { preferences, setPreferences, salary }
}
export const PreferencesContext = createContext<ReturnType<typeof useWorkspacePreferences> | null>(
  null,
)
export function usePreferences() {
  const value = useContext(PreferencesContext)
  if (!value) throw Error('Missing workspace preferences')
  return value
}
