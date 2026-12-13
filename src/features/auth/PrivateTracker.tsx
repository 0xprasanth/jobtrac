import { useEffect, useState } from 'react'
import { LogOut } from 'lucide-react'
import type { TrackerClient } from '@/lib/supabase'

type Access = { state: 'checking' | 'failed' } | { state: 'ready'; email: string }

export function PrivateTracker({ client }: { client: TrackerClient }) {
  const [access, setAccess] = useState<Access>({ state: 'checking' })
  const [attempt, setAttempt] = useState(0)
  const [leaving, setLeaving] = useState(false)
  const [logoutError, setLogoutError] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    async function prepare() {
      // The SDK restores local storage first. Verify the user before displaying any profile data.
      const {
        data: { user },
        error,
      } = await client.auth.getUser()
      if (signal.aborted) return
      if (error || !user?.email) {
        if (error?.status === 401 || error?.status === 403) {
          await client.auth.signOut({ scope: 'local' })
          return
        }
        throw error
      }
      const result = await client.rpc('ensure_default_statuses').abortSignal(signal)
      if (signal.aborted) return
      if (result.status === 401) {
        await client.auth.signOut({ scope: 'local' })
        return
      }
      if (result.error) throw result.error
      setAccess({ state: 'ready', email: user.email })
    }
    prepare().catch(() => {
      if (!signal.aborted) setAccess({ state: 'failed' })
    })
    return () => controller.abort()
  }, [client, attempt])

  async function signOut() {
    setLeaving(true)
    setLogoutError(false)
    try {
      const { error } = await client.auth.signOut({ scope: 'local' })
      if (error) setLogoutError(true)
    } catch {
      setLogoutError(true)
    } finally {
      setLeaving(false)
    }
  }

  if (leaving) return <p role="status">Signing out…</p>
  if (access.state === 'checking') return <p role="status">Opening your tracker…</p>
  return (
    <>
      {access.state === 'ready' ? (
        <>
          <h1>Job application tracker</h1>
          <p className="mt-4 text-muted-foreground">Signed in as</p>
          <p className="font-medium wrap-anywhere">{access.email}</p>
        </>
      ) : (
        <>
          <h1>Tracker unavailable</h1>
          <p role="alert" className="mt-3 text-muted-foreground">
            We couldn’t open your tracker. Check your connection and try again.
          </p>
          <button
            className="auth-action mt-6"
            onClick={() => {
              setAccess({ state: 'checking' })
              setAttempt((current) => current + 1)
            }}
          >
            Try again
          </button>
        </>
      )}
      {logoutError && (
        <p role="alert" className="mt-3 text-destructive">
          Sign-out failed. Please try again.
        </p>
      )}
      <button
        className="mt-6 inline-flex min-h-11 items-center gap-2 font-medium text-primary hover:underline"
        onClick={signOut}
      >
        <LogOut size={17} aria-hidden /> Sign out
      </button>
    </>
  )
}
