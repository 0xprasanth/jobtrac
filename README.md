# ARP-JT

A private job application tracker for desktop and mobile. The goal is quick entry on a phone, an editable table on desktop and Sankey diagrams for exploring interview progress.

**Current status** — Phases 0 and 1 are complete. The app shows a setup screen. The database schema, access policies and history triggers are ready to migrate. Sign-in comes in Phase 2 and application entry in Phase 4.

- [Implementation roadmap](docs/IMPLEMENTATION.md) — milestones, dependencies and acceptance checks
- [Database migrations](docs/DATABASE_MIGRATIONS.md) — local testing, hosted deployment, verification and recovery

## Run locally

Use Node.js 24 and pnpm 12. Run these commands from the repository root. If you manage Node.js without NVM, skip the first line.

```sh
nvm use
pnpm install --frozen-lockfile
cp -n .env.example .env.local
pnpm dev
```

Open the URL Vite prints, usually [localhost port 5173](http://localhost:5173). The setup screen and automated tests work without a Supabase account or Docker.

## Connect a Supabase project

The frontend and the migration CLI select their targets independently. Changing one leaves the other unchanged.

| Setting                   | Controls                                                 |
| ------------------------- | -------------------------------------------------------- |
| `.env.local`              | Which Supabase project the browser connects to           |
| `pnpm exec supabase link` | Which hosted project CLI commands target with `--remote` |

### Configure the browser

Copy the project URL and [publishable key](https://supabase.com/docs/guides/getting-started/api-keys) from the Supabase dashboard into `.env.local`. For local Supabase, use the URL and publishable key printed by `pnpm exec supabase start`.

```dotenv
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
```

Vite includes `VITE_` values in the browser bundle. Keep database passwords, access tokens, secret keys and service role keys out of these variables.

Restart `pnpm dev`. “Supabase client initialized” confirms that the SDK loaded its settings. It does not verify connectivity or the database schema.

### Link the hosted project

Choose an existing project or create a dedicated `arp-jt` project in the [Supabase dashboard](https://supabase.com/dashboard). Run the following commands, replacing `YOUR_PROJECT_REF` with its reference ID.

```sh
pnpm exec supabase login
pnpm exec supabase link --project-ref YOUR_PROJECT_REF
pnpm exec supabase projects list
```

Confirm the linked reference matches the intended project. Linking leaves the hosted schema unchanged.

## Database development

Run the migration tests against a fresh in-memory PostgreSQL 17 database.

```sh
pnpm test tests/database.test.ts
```

Follow the [database migration guide](docs/DATABASE_MIGRATIONS.md) to apply SQL locally, regenerate TypeScript types or [preview a hosted migration](docs/DATABASE_MIGRATIONS.md#apply-to-hosted-supabase).

## Development checks

| Command             | Purpose                                                   |
| ------------------- | --------------------------------------------------------- |
| `pnpm check`        | Run lint, formatting checks, tests and a production build |
| `pnpm lint`         | Check ESLint rules                                        |
| `pnpm format:check` | Verify Prettier formatting                                |
| `pnpm format`       | Apply Prettier formatting                                 |
| `pnpm test`         | Run Vitest once                                           |
| `pnpm typecheck`    | Check strict TypeScript types                             |
| `pnpm build`        | Type-check and build the app in `dist/`                   |
| `pnpm preview`      | Preview an existing production build                      |

## Project layout

- `src/features/` groups authentication, applications, columns, analytics and settings.
- `src/components/` holds shared layout and shadcn/ui components.
- `src/lib/` holds the typed Supabase client and utilities. Use `@/` for paths under `src/`.
- [`src/types/database.ts`](src/types/database.ts) contains generated types for the public schema.
- [`supabase/migrations/`](supabase/migrations/) holds versioned SQL changes.
- [`tests/database.test.ts`](tests/database.test.ts) checks the schema, ownership rules and interview history.
