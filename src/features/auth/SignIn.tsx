import { useState, type FormEvent } from 'react'
import { Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react'
import type { TrackerClient } from '@/lib/supabase'

export function SignIn({ client, expired }: { client: TrackerClient; expired: boolean }) {
  const [visible, setVisible] = useState(false)
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const form = event.currentTarget
    const fields = new FormData(form)
    setMessage('')
    setPending(true)
    try {
      const { error } = await client.auth.signInWithPassword({
        email: String(fields.get('email')).trim(),
        password: String(fields.get('password')),
      })
      if (!error) return
      if (error.code === 'invalid_credentials') {
        setMessage('Incorrect email or password. Please try again.')
      } else if (error.status === 429) {
        setMessage('Too many attempts. Wait a few minutes before trying again.')
      } else {
        setMessage('Could not sign in. Check your connection and try again.')
      }
    } catch {
      setMessage('Could not sign in. Check your connection and try again.')
    } finally {
      const password = form.elements.namedItem('password') as HTMLInputElement
      password.value = ''
      setVisible(false)
      setPending(false)
    }
  }

  return (
    <>
      <h1>Welcome back</h1>
      <p className="mt-3 text-muted-foreground">
        {expired
          ? 'Your session expired. Sign in again to continue.'
          : 'Sign in to your job application tracker.'}
      </p>
      <form method="post" onSubmit={submit} className="mt-9 space-y-5" aria-busy={pending}>
        <div>
          <label htmlFor="email">Email</label>
          <div className="login-input">
            <Mail size={18} aria-hidden />
            <input
              id="email"
              name="email"
              type="email"
              placeholder="you@example.com"
              required
              autoComplete="username"
              autoCapitalize="none"
              readOnly={pending}
            />
          </div>
        </div>
        <div>
          <label htmlFor="password">Password</label>
          <div className="login-input">
            <LockKeyhole size={18} aria-hidden />
            <input
              id="password"
              type={visible ? 'text' : 'password'}
              name="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              required
              readOnly={pending}
            />
            <button
              type="button"
              className="flex size-11 shrink-0 items-center justify-center rounded-lg hover:text-primary"
              aria-label={visible ? 'Hide password' : 'Show password'}
              onClick={() => setVisible(!visible)}
            >
              {visible ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
            </button>
          </div>
        </div>
        {message && (
          <p role="alert" className="text-sm text-destructive">
            {message}
          </p>
        )}
        <button type="submit" className="auth-action mt-2" disabled={pending}>
          {pending ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </>
  )
}
