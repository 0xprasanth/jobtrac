# ARP-JT

A private job application tracker for desktop and mobile. The [implementation roadmap](docs/IMPLEMENTATION.md) tracks each milestone, from initial setup to configurable Sankey diagrams and deployment.

The current scaffold renders a setup screen. It can start without a Supabase account. Saving applications is planned for Phase 4.

## Run locally

Use Node.js 24 and pnpm 12. From the project root, run the following commands.

```sh
nvm use
pnpm install --frozen-lockfile
cp -n .env.example .env.local
pnpm dev
```

Open the local URL printed by Vite. The development server usually starts on [localhost port 5173](http://localhost:5173).

## Connect a Supabase project

The repository includes the Supabase CLI and its local configuration. Run the CLI through pnpm. You only need Docker if you choose to run the local Supabase stack.

1. Sign in with `pnpm exec supabase login` and verify your account with `pnpm exec supabase projects list`.
2. Create a dedicated `arp-jt` project in a free organization in the [Supabase dashboard](https://supabase.com/dashboard). Keep the database password in a password manager.
3. Link the CLI using `pnpm exec supabase link --project-ref <project-ref>`, replacing the placeholder with the project's reference ID.
4. Copy the project URL and **publishable** key into `.env.local` using the names below. Vite exposes these values to browsers. Keep secret keys, service role keys, access tokens and database passwords out of all `VITE_` variables.

```dotenv
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
```

5. Restart `pnpm dev`. The setup page should say “Supabase client initialized”. This only verifies SDK initialization. Confirm the linked project in `pnpm exec supabase projects list`. Phase 1 adds database access checks before the app stores personal data.

## Development checks

| Command             | Purpose                                                  |
| ------------------- | -------------------------------------------------------- |
| `pnpm check`        | Run all checks below and build the application           |
| `pnpm lint`         | Check ESLint rules                                       |
| `pnpm format:check` | Verify Prettier formatting                               |
| `pnpm test`         | Run Vitest once                                          |
| `pnpm typecheck`    | Check strict TypeScript types                            |
| `pnpm build`        | Type-check and generate the production bundle in `dist/` |
| `pnpm preview`      | Preview an existing production build                     |
| `pnpm format`       | Apply Prettier formatting                                |

## Project layout

- `src/features/` groups authentication, applications, columns, analytics and settings.
- `src/components/` holds shared layout and shadcn/ui components.
- `src/lib/` holds the Supabase client and utility functions. Import from `@/` for paths under `src/`.
- `supabase/migrations/` holds versioned database changes from Phase 1 onward.
- `docs/IMPLEMENTATION.md` records progress and acceptance checks for each phase.
