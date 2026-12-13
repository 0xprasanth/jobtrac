import { Check, ChevronDown, Database } from 'lucide-react'
import { cn } from '@/lib/utils'

export function App({ configured }: { configured: boolean }) {
  return (
    <main className="mx-auto flex min-h-svh w-full max-w-lg flex-col justify-center px-6 py-12">
      <svg aria-hidden="true" viewBox="0 0 360 110" className="mb-10 w-full">
        <path
          fill="#9bd8bd"
          d="M6 24 C115 24 90 4 171 4 H189 C275 4 255 4 354 4 V35 C255 35 275 35 189 35 H171 C90 35 115 55 6 55Z"
        />
        <path
          fill="#f1c783"
          d="M6 55 C115 55 90 51 171 51 H189 C275 51 255 35 354 35 V54 C255 54 275 70 189 70 H171 C90 70 115 74 6 74Z"
        />
        <path
          fill="#b4b4e7"
          d="M6 74 C115 74 90 86 171 86 H189 C275 86 255 73 354 73 V93 C255 93 275 106 189 106 H171 C90 106 115 94 6 94Z"
        />
        <path
          fill="currentColor"
          d="M0 24h6v70H0zM171 4h6v31h-6zM171 51h6v19h-6zM171 86h6v20h-6zM354 4h6v50h-6zM354 73h6v20h-6z"
        />
      </svg>
      <p className="font-mono text-xs font-semibold tracking-widest text-muted-foreground">
        ARP-JT
      </p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
        Job application tracker
      </h1>
      <div className="mt-8 border-y py-4 text-sm">
        <div className="flex items-center gap-3 font-medium">
          <span
            className={cn(
              'rounded-lg bg-amber-100 p-2 text-amber-900',
              configured && 'bg-emerald-100 text-emerald-900',
            )}
          >
            {configured ? <Check aria-hidden size={18} /> : <Database aria-hidden size={18} />}
          </span>
          {configured ? 'Supabase client initialized' : 'Supabase setup pending'}
        </div>
        {!configured && (
          <details className="group mt-3">
            <summary className="flex cursor-pointer list-none items-center justify-between py-2 text-muted-foreground">
              Configure the database connection
              <ChevronDown size={16} aria-hidden className="group-open:rotate-180" />
            </summary>
            <p className="mt-2 leading-6">
              Copy <code>.env.example</code> to <code>.env.local</code>, enter your Supabase project
              URL and publishable key, then restart the development server.
            </p>
          </details>
        )}
      </div>
    </main>
  )
}
