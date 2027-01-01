import { useState, type FormEvent } from 'react'
import { Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react'
import { Link } from 'wouter'
import { navigate, useSearch } from 'wouter/use-browser-location'
import { authLink, workspaceLink } from '@/lib/routes'
import type { TrackerClient } from '@/lib/supabase'

const signupEmail = /^[^@]+@(gmail|yahoo|hotmail)\.com$/i

export function SignIn({
  client,
  expired,
  creating,
  email,
  onEmailChange,
}: {
  client: TrackerClient
  expired: boolean
  creating: boolean
  email: string
  onEmailChange: (email: string) => void
}) {
  const params = new URLSearchParams(useSearch())
  const checkEmail = !creating && params.get('check-email') === '1'
  const next = workspaceLink(location)
  const [visible, setVisible] = useState(false)
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const form = event.currentTarget
    const fields = new FormData(form)
    const credentials = {
      email: String(fields.get('email')).trim(),
      password: String(fields.get('password')),
    }
    if (creating && !signupEmail.test(credentials.email)) {
      setMessage('Please use a different email address, such as Gmail, to sign up.')
      form.querySelector<HTMLInputElement>('#email')?.focus()
      return
    }
    const failure = creating
      ? 'Could not create your account. Check your details or try signing in.'
      : 'Could not sign in. Check your connection and try again.'
    setMessage('')
    if (checkEmail) navigate(authLink('/sign-in', next), { replace: true })
    setPending(true)
    try {
      const { data, error } = creating
        ? await client.auth.signUp({
            ...credentials,
            options: { data: { onboarding_pending: true } },
          })
        : await client.auth.signInWithPassword(credentials)
      if (!error) {
        if (creating && !data.session && form.isConnected) {
          navigate(authLink('/sign-in', next, true), { replace: true })
        }
        return
      }
      if (error.code === 'invalid_credentials') {
        setMessage('Incorrect email or password. Please try again.')
      } else if (error.code === 'email_not_confirmed') {
        setMessage('Confirm your email before signing in. Check your inbox for the link.')
      } else if (error.code === 'signup_disabled') {
        setMessage('New signups are disabled. You can still sign in with an existing account.')
      } else if (error.code === 'weak_password') {
        setMessage('Choose a stronger password with a mix of letters, numbers and symbols.')
      } else if (error.status === 429) {
        setMessage('Too many attempts. Wait a few minutes before trying again.')
      } else {
        setMessage(failure)
      }
    } catch {
      setMessage(failure)
    } finally {
      const password = form.elements.namedItem('password') as HTMLInputElement
      password.value = ''
      setVisible(false)
      setPending(false)
    }
  }

  return (
    <>
      <h1>{creating ? 'Create your account' : 'Welcome back'}</h1>
      <p className="mt-3 text-muted-foreground">
        {creating
          ? 'Track your job applications in your own private workspace.'
          : expired
            ? 'Your session expired. Sign in again to continue.'
            : 'Sign in to your job application tracker.'}
      </p>
      {checkEmail && (
        <p role="status" className="mt-4 text-sm font-medium text-primary">
          Check your inbox for a confirmation link. If you already have an account, sign in below.
        </p>
      )}
      <form method="post" onSubmit={submit} className="mt-9 space-y-5" aria-busy={pending}>
        <div>
          <label htmlFor="email">Email</label>
          <div className="login-input">
            <Mail size={18} aria-hidden />
            <input
              id="email"
              name="email"
              type="email"
              value={email}
              onChange={(event) => onEmailChange(event.target.value)}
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
              autoComplete={creating ? 'new-password' : 'current-password'}
              minLength={creating ? 8 : undefined}
              aria-describedby={creating ? 'password-hint' : undefined}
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
          {creating && (
            <p id="password-hint" className="mt-2 text-sm text-muted-foreground">
              Use at least 8 characters.
            </p>
          )}
        </div>
        {message && (
          <p role="alert" className="text-sm text-destructive">
            {message}
          </p>
        )}
        <button type="submit" className="auth-action mt-2" disabled={pending}>
          {creating
            ? pending
              ? 'Creating account…'
              : 'Create account'
            : pending
              ? 'Signing in…'
              : 'Sign in'}
        </button>
      </form>
      <p className="mt-5 text-center text-sm text-muted-foreground">
        {creating ? 'Already have an account?' : 'New to JOBTRAC?'}{' '}
        <Link
          href={authLink(creating ? '/sign-in' : '/sign-up', next)}
          className="inline-flex min-h-11 items-center font-semibold text-primary hover:underline"
          aria-disabled={pending}
          onClick={(event) => {
            if (pending) event.preventDefault()
          }}
        >
          {creating ? 'Sign in' : 'Sign up'}
        </Link>
      </p>
    </>
  )
}
