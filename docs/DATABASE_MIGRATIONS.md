# Database migrations

Run commands from the repository root after [installing dependencies](../README.md#run-locally). Use `pnpm exec supabase` to run the CLI installed by the lockfile. These commands were checked against version 3.6.0.

| Goal                              | Start here                                                  | Database affected               |
| --------------------------------- | ----------------------------------------------------------- | ------------------------------- |
| Check the schema without Docker   | [Run migration tests](#run-migration-tests)                 | Disposable PostgreSQL 17        |
| Change a table or policy          | [Create a migration](#create-a-migration)                   | A new SQL file only             |
| Try pending SQL with Supabase     | [Apply locally](#apply-locally)                             | Local Docker stack              |
| Update client types               | [Regenerate TypeScript types](#regenerate-typescript-types) | Reads the local database        |
| Set up or update a hosted project | [Apply to hosted Supabase](#apply-to-hosted-supabase)       | Linked project, with `--remote` |

## What the first migration creates

[`20261213151000_tracker.sql`](../supabase/migrations/20261213151000_tracker.sql) creates four tables in the public schema. It also defines the choice types, indexes, access policies, validation triggers and status provisioning function.

| Table                | Behaviour                                                                                                                          |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `applications`       | Stores company, position, date applied, salary, website, notes, status and resume IDs, custom values and timestamps.               |
| `column_definitions` | Defines custom fields, their data types, display order, visibility and archive state.                                              |
| `dropdown_options`   | Stores interview statuses, resume filenames and choices for custom dropdowns.                                                      |
| `status_history`     | Records the initial status and each actual change. Read in ascending `sequence` order per application, even when timestamps match. |

Row level security limits authenticated users to their own records. Anonymous clients have no access. Clients can read their own history. The database writes it automatically and removes it when the application is deleted.

**An empty options table is expected after migration.** The migration creates no user accounts. After sign-in, call `supabase.rpc('ensure_default_statuses')` as the owner to add the eight default statuses. Calling it again preserves renamed, reordered and archived options.

When creating an application, look up the owner's initial status by `status_key = 'applied'`. Pass its ID and the user's local calendar date in `YYYY-MM-DD` format. Store custom values in `custom_fields` keyed by column UUID. Dropdown values use option UUIDs. Archive unused columns and options to preserve earlier entries.

## Run migration tests

```sh
pnpm test tests/database.test.ts
```

[The test suite](../tests/database.test.ts) creates an in-memory PGlite database, loads [a minimal Auth fixture](../tests/auth.sql) and applies the SQL files in filename order. It checks owner isolation, anonymous access, status provisioning, transition order, custom values and invalid references.

Keep `tests/auth.sql` out of migrations and the Supabase SQL editor. It creates stand-ins for roles and objects that Supabase already provides. These tests do not exercise hosted sign-in or the HTTP API.

## Create a migration

Skip this step when applying the existing tracker migration to a new project. For a new schema change, choose a short descriptive name.

```sh
pnpm exec supabase migration new add_follow_up_date
```

Edit the generated timestamped file in [`supabase/migrations/`](../supabase/migrations/). Use a new migration for changes to SQL that has already run on a shared database. Avoid editing the hosted schema by hand because that bypasses [Supabase migration history](https://supabase.com/docs/guides/deployment/database-migrations).

For a new owner-scoped table, include ownership constraints, explicit grants, row level security and policies in the same migration. Add tests for the owner, another signed-in user and anonymous access. For changes to populated tables, plan how existing rows will satisfy new constraints before applying them.

## Apply locally

Start Docker, then start the local stack. If the stack is already running, skip the first command.

```sh
pnpm exec supabase start
pnpm exec supabase migration list
pnpm exec supabase db push --dry-run --skip-vault
```

A fresh stack may already have applied the migrations. If the preview lists the expected pending files, apply them and inspect the history again.

```sh
pnpm exec supabase db push --skip-vault
pnpm exec supabase migration list
```

With this CLI, these commands target the local database even when a hosted project is linked. The `--skip-vault` flag keeps the push focused on migrations and skips Vault configuration updates.

**Optional clean rebuild** — The following command deletes local database contents and replays the migrations without seed data. Use it only for a disposable local stack. Never add `--remote` to this reset.

```sh
pnpm exec supabase db reset --no-seed
```

## Regenerate TypeScript types

After applying schema changes locally, generate types from the public schema. Write to a temporary file first so a failed CLI command leaves the existing types intact.

```sh
tmp=$(mktemp src/types/database.XXXXXX) &&
  pnpm exec supabase gen types --schema public > "$tmp" &&
  grep -q 'export type Database' "$tmp" &&
  pnpm exec prettier --parser typescript --write "$tmp" &&
  mv "$tmp" src/types/database.ts
```

Review the generated [database types](../src/types/database.ts) alongside the migration and tests. Run the full project checks before committing them together.

```sh
pnpm check
```

## Apply to hosted Supabase

### 1. Confirm the target and preview

[Link the intended project](../README.md#link-the-hosted-project) first. The CLI uses its linked reference for `--remote`, independently of the browser URL in `.env.local`.

```sh
pnpm exec supabase projects list
pnpm exec supabase migration list --remote
pnpm exec supabase db push --remote --dry-run --skip-vault
```

Check the linked project reference and every pending filename. On a fresh project with only the initial migration, expect `20261213151000_tracker.sql`. A dry run lists pending files without executing their SQL. Stop if the target or migration history is unexpected. For an existing database, confirm a usable backup and recovery plan before any potentially destructive change.

### 2. Apply the reviewed migrations

**This command changes the linked hosted database.** Run it only when ready to apply all pending migrations shown in the preview.

```sh
pnpm exec supabase db push --remote --skip-vault
```

### 3. Verify the result

```sh
pnpm exec supabase migration list --remote
pnpm exec supabase db push --remote --dry-run --skip-vault
```

Confirm version `20261213151000` appears in the hosted history and that no reviewed migrations remain pending. Run this read-only query in the target project's SQL editor to check the four tables.

```sql
select tablename, rowsecurity
from pg_catalog.pg_tables
where schemaname = 'public'
  and tablename in ('applications', 'column_definitions', 'dropdown_options', 'status_history')
order by tablename;
```

Expect four rows with `rowsecurity` set to `true`. This checks that row level security is enabled. The automated tests separately exercise each owner's permissions.

## Troubleshooting and recovery

| Symptom                                    | Action                                                                                                                                                                                                        |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Docker is unavailable                      | Use the in-memory tests. Start Docker before local CLI migrations or type generation.                                                                                                                         |
| The app initializes but tables are missing | Check the browser URL, linked project reference and migration history for the intended database.                                                                                                              |
| The remote history has unknown versions    | Check the Git branch and project reference. Recover missing migration files from version control before retrying.                                                                                             |
| A push fails or a table already exists     | Compare migration history with the actual schema. Avoid forcing a repair or rerunning SQL blindly. See [Supabase migration troubleshooting](https://supabase.com/docs/guides/deployment/database-migrations). |
| An applied change needs to be reversed     | Write and test a new corrective migration. If the original change removed data, recover it from a verified backup. Changing migration history alone cannot restore data.                                      |
