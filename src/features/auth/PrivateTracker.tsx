import { lazy, Suspense, useEffect, useState } from 'react'
import { LogOut } from 'lucide-react'
import { ErrorState, Loading } from '@/components/ui/states'
import type { TrackerClient } from '@/lib/supabase'
import { AuthLayout } from './AuthLayout'
import { Onboarding } from './Onboarding'

const Workspace = lazy(() => import('@/components/layout/Workspace'))

type Access =
  | { state: 'checking' | 'onboarding' | 'failed' }
  | { state: 'ready'; email: string; userId: string }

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
      if (user.user_metadata?.onboarding_pending === true) {
        setAccess({ state: 'onboarding' })
        return
      }
      const result = await client.rpc('ensure_default_statuses').abortSignal(signal)
      if (signal.aborted) return
      if (result.status === 401) {
        await client.auth.signOut({ scope: 'local' })
        return
      }
      if (result.error) throw result.error
      setAccess({ state: 'ready', email: user.email, userId: user.id })
    }
    prepare().catch(() => {
      if (!signal.aborted) setAccess({ state: 'failed' })
    })
    return () => controller.abort()
  }, [client, attempt])

  function checkAccess() {
    setAccess({ state: 'checking' })
    setAttempt((current) => current + 1)
  }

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

  if (access.state === 'onboarding') {
    return (
      <AuthLayout>
        <Onboarding
          client={client}
          onComplete={checkAccess}
          onSignOut={signOut}
          leaving={leaving}
          logoutError={logoutError}
        />
      </AuthLayout>
    )
  }

  if (leaving || access.state === 'checking')
    return (
      <AuthLayout>
        <Loading>{leaving ? 'Signing out…' : 'Opening your tracker…'}</Loading>
      </AuthLayout>
    )

  if (access.state === 'ready') {
    return (
      <Suspense
        fallback={
          <AuthLayout>
            <Loading>Opening your tracker…</Loading>
          </AuthLayout>
        }
      >
        <Workspace
          client={client}
          email={access.email}
          userId={access.userId}
          onSignOut={signOut}
          logoutError={logoutError}
        />
      </Suspense>
    )
  }

  return (
    <AuthLayout>
      <ErrorState title="Tracker unavailable" onRetry={checkAccess}>
        We couldn’t open your tracker. Check your connection and try again.
      </ErrorState>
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
    </AuthLayout>
  )
}
