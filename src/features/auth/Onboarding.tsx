import { useState, type FormEvent } from 'react'
import { Redirect, useLocation } from 'wouter'
import type { TrackerClient } from '@/lib/supabase'

const sources = [
  'LinkedIn',
  'Friend or colleague',
  'Search engine',
  'GitHub',
  'Social media',
  'Other',
]

type OnboardingProps = {
  client: TrackerClient
  onComplete: () => void
  onSignOut: () => void
  leaving: boolean
  logoutError: boolean
}

export function Onboarding({
  client,
  onComplete,
  onSignOut,
  leaving,
  logoutError,
}: OnboardingProps) {
  const [path] = useLocation()
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const busy = saving || leaving

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const fields = new FormData(event.currentTarget)
    const firstName = String(fields.get('first_name') ?? '').trim()
    const lastName = String(fields.get('last_name') ?? '').trim()
    const source = String(fields.get('referral_source') ?? '').trim()
    if (!firstName || !lastName || !sources.includes(source)) {
      setMessage('Enter your first and last name and choose how you found JOBTRAC.')
      return
    }

    setMessage('')
    setSaving(true)
    try {
      const { error } = await client.auth.updateUser({
        data: {
          first_name: firstName,
          last_name: lastName,
          referral_source: source,
          onboarding_pending: false,
        },
      })
      if (error) throw error
      onComplete()
    } catch {
      setMessage('We couldn’t save your details. Check your connection and try again.')
      setSaving(false)
    }
  }

  return (
    <>
      {path !== '/onbarding' && <Redirect replace to="/onbarding" />}
      <h1>Set up your profile</h1>
      <p className="mt-3 text-muted-foreground">
        Tell us a little about yourself before you start tracking applications.
      </p>
      <form method="post" onSubmit={submit} className="mt-9 space-y-5" aria-busy={busy}>
        <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
          <div>
            <label htmlFor="first_name">First name</label>
            <div className="login-input">
              <input
                id="first_name"
                name="first_name"
                autoComplete="given-name"
                maxLength={100}
                required
                readOnly={busy}
              />
            </div>
          </div>
          <div>
            <label htmlFor="last_name">Last name</label>
            <div className="login-input">
              <input
                id="last_name"
                name="last_name"
                autoComplete="family-name"
                maxLength={100}
                required
                readOnly={busy}
              />
            </div>
          </div>
        </div>
        <div>
          <label htmlFor="referral_source">How did you find JOBTRAC?</label>
          <div className="login-input">
            <select
              id="referral_source"
              name="referral_source"
              className="h-full w-full min-w-0 rounded-lg bg-card text-base text-foreground outline-none invalid:text-muted-foreground"
              required
              disabled={busy}
              defaultValue=""
            >
              <option value="" disabled>
                Choose an option
              </option>
              {sources.map((source) => (
                <option key={source}>{source}</option>
              ))}
            </select>
          </div>
        </div>
        {message && (
          <p role="alert" className="text-sm text-destructive">
            {message}
          </p>
        )}
        <button type="submit" className="auth-action mt-2" disabled={busy}>
          {saving ? 'Saving…' : 'Open my tracker'}
        </button>
      </form>
      {logoutError && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          Sign-out failed. Please try again.
        </p>
      )}
      <div className="mt-5 text-center text-sm">
        <button
          type="button"
          className="min-h-11 font-semibold text-primary hover:underline"
          disabled={busy}
          onClick={onSignOut}
        >
          {leaving ? 'Signing out…' : 'Sign out'}
        </button>
      </div>
    </>
  )
}
