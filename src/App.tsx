import { Loading } from '@/components/ui/states'
import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { AuthLayout } from '@/features/auth/AuthLayout'
import { SignIn } from '@/features/auth/SignIn'
import { PrivateTracker } from '@/features/auth/PrivateTracker'
import type { TrackerClient } from '@/lib/supabase'

export function App({ client }: { client: TrackerClient | null }) {
  if (client) return <SessionGate client={client} />
  return (
    <AuthLayout>
      <h1>Connect Supabase</h1>
      <p className="mt-4 text-muted-foreground">
        Copy <code>.env.example</code> to <code>.env.development.local</code>, add your dev project
        URL and publishable key, then restart the development server.
      </p>
    </AuthLayout>
  )
}

function SessionGate({ client }: { client: TrackerClient }) {
  // undefined means the SDK hasn't finished restoring the browser session yet.
  const [session, setSession] = useState<Session | null>()
  const [expired, setExpired] = useState(false)

  useEffect(() => {
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, current) => {
      setSession(current)
      setExpired(false)
    })
    return () => subscription.unsubscribe()
  }, [client])

  // A browser can be offline when the automatic refresh is due.
  useEffect(() => {
    if (!session?.expires_at) return
    const timer = window.setTimeout(
      () => setExpired(true),
      Math.max(0, session.expires_at * 1000 - Date.now()),
    )
    return () => window.clearTimeout(timer)
  }, [session])

  if (session === undefined)
    return (
      <AuthLayout>
        <Loading>Checking your session…</Loading>
      </AuthLayout>
    )
  if (!session || expired)
    return (
      <AuthLayout>
        <SignIn client={client} expired={expired} />
      </AuthLayout>
    )

  // Remount the entire private subtree on identity changes, releasing all user state.
  return <PrivateTracker key={session.user.id} client={client} />
}
