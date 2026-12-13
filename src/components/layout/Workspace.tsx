import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { TrackerClient } from '@/lib/supabase'
import { useState, useSyncExternalStore } from 'react'
import { BriefcaseBusiness, ChartNoAxesCombined, ChevronDown, LogOut } from 'lucide-react'
import { Button } from '@/components/ui/controls'
import { Dropdown, MenuItem } from '@/components/ui/overlays'
import { Analytics } from '@/features/analytics/Analytics'
import { Applications } from '@/features/applications/Applications'
import { PreferencesContext, useWorkspacePreferences } from '@/features/settings/preferences'
import { Settings } from '@/features/settings/Settings'
import { Brand } from './Brand'

function subscribe(navigate: () => void) {
  window.addEventListener('hashchange', navigate)
  return () => window.removeEventListener('hashchange', navigate)
}

export default function Workspace({
  client,
  email,
  userId,
  onSignOut,
  logoutError,
}: {
  client: TrackerClient
  email: string
  userId: string
  onSignOut: () => void
  logoutError?: boolean
}) {
  const preferences = useWorkspacePreferences(userId)
  const [cache] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: 1, networkMode: 'always' },
          mutations: { networkMode: 'always' },
        },
      }),
  )
  const analytics = useSyncExternalStore(
    subscribe,
    () => location.hash === '#analytics',
    () => false,
  )
  return (
    <PreferencesContext value={preferences}>
      <a
        href="#content"
        onClick={(event) => {
          event.preventDefault()
          document.getElementById('content')?.focus()
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-card focus:p-3"
      >
        Skip to content
      </a>
      <header className="bg-[#103b35] text-white dark:bg-[#102e29]">
        <div className="workspace-width flex flex-wrap items-center gap-x-1 sm:gap-x-4 md:gap-x-6 lg:gap-x-12">
          <Brand />
          <nav
            aria-label="Main"
            className="order-last flex h-12 w-full gap-6 sm:order-none sm:h-17 sm:w-auto"
          >
            <a href="#applications" aria-current={!analytics ? 'page' : undefined}>
              <BriefcaseBusiness aria-hidden size={17} />
              Applications
            </a>
            <a href="#analytics" aria-current={analytics ? 'page' : undefined}>
              <ChartNoAxesCombined aria-hidden size={17} />
              Analytics
            </a>
          </nav>
          <div className="ml-auto flex h-15 items-center">
            <Settings client={client} />
            <div className="mx-2 h-5 w-px bg-white/20 lg:mx-4" />
            <Dropdown
              title={email}
              trigger={
                <Button
                  variant="ghost"
                  aria-label={`Account menu for ${email}`}
                  className="header-action w-auto gap-2 px-1"
                >
                  <span
                    aria-hidden="true"
                    data-initial={email[0]?.toUpperCase()}
                    className="grid size-8 place-items-center rounded-full bg-[#abebc8] text-sm font-semibold text-[#103b35] before:content-[attr(data-initial)]"
                  />
                  <span className="hidden max-w-40 truncate xl:inline">{email}</span>
                  <ChevronDown aria-hidden />
                </Button>
              }
            >
              <MenuItem onSelect={onSignOut}>
                <LogOut aria-hidden size={16} />
                Sign out
              </MenuItem>
            </Dropdown>
          </div>
        </div>
      </header>
      <main id="content" tabIndex={-1} className="workspace-width py-7 outline-none sm:py-10">
        {logoutError && (
          <p role="alert" className="mb-4 text-destructive">
            Sign-out failed. Please try again.
          </p>
        )}
        <QueryClientProvider client={cache}>
          {analytics ? <Analytics client={client} /> : <Applications client={client} />}
        </QueryClientProvider>
      </main>
    </PreferencesContext>
  )
}
