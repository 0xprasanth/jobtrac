import { Loading } from '@/components/ui/states'
import { useEffect, useState } from 'react'
import type { AuthChangeEvent, Session } from '@supabase/supabase-js'
import { Redirect, useLocation } from 'wouter'
import { AuthLayout } from '@/features/auth/AuthLayout'
import { SignIn } from '@/features/auth/SignIn'
import { PrivateTracker } from '@/features/auth/PrivateTracker'
import type { TrackerClient } from '@/lib/supabase'
import { authLink, workspaceLink } from '@/lib/routes'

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
  const [auth, setAuth] = useState<{ event: AuthChangeEvent; session: Session | null }>()
  const session = auth?.session
  const [expired, setExpired] = useState(false)

  useEffect(() => {
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event, session) => {
      setAuth({ event, session })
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

  if (!auth)
    return (
      <AuthLayout>
        <Loading>Checking your session…</Loading>
      </AuthLayout>
    )
  if (!session || expired)
    return (
      <AuthLayout>
        <AuthPages client={client} expired={expired} signedOut={auth.event === 'SIGNED_OUT'} />
      </AuthLayout>
    )

  // Remount the entire private subtree on identity changes, releasing all user state.
  return <PrivateTracker key={session.user.id} client={client} />
}

function AuthPages({
  client,
  expired,
  signedOut,
}: {
  client: TrackerClient
  expired: boolean
  signedOut: boolean
}) {
  const [path] = useLocation()
  const [email, setEmail] = useState('')
  if (path !== '/sign-in' && path !== '/sign-up') {
    const to = signedOut ? '/sign-in' : authLink('/sign-in', workspaceLink(location))
    return <Redirect replace to={to} />
  }
  return (
    <SignIn
      key={path}
      client={client}
      expired={expired}
      creating={path === '/sign-up'}
      email={email}
      onEmailChange={setEmail}
    />
  )
}
