# Database migrations

Run commands from the repository root after [installing dependencies](../README.md#run-locally). Use `pnpm exec supabase` to run the CLI installed by the lockfile. These commands were checked against version 3.6.0.

| Goal                              | Start here                                                  | Database affected              |
| --------------------------------- | ----------------------------------------------------------- | ------------------------------ |
| Check the schema without Docker   | [Run migration tests](#run-migration-tests)                 | Disposable PostgreSQL 17       |
| Change a table or policy          | [Create a migration](#create-a-migration)                   | A new SQL file only            |
| Try pending SQL with Supabase     | [Apply locally](#apply-locally)                             | Local Docker stack             |
| Update client types               | [Regenerate TypeScript types](#regenerate-typescript-types) | Reads the local database       |
| Set up or update a hosted project | [Apply to hosted Supabase](#apply-to-hosted-supabase)       | Explicit dev or production ref |
| Add sample applications           | [Seed one test account](#seed-sample-applications)          | Hosted dev only                |

## Configure hosted targets

| Environment | Supabase project name | Browser file             | CLI reference      |
| ----------- | --------------------- | ------------------------ | ------------------ |
| Development | `jobtrac-dev`         | `.env.development.local` | `DEV_PROJECT_REF`  |
| Production  | `arp-jt`              | `.env.production.local`  | `PROD_PROJECT_REF` |

**`jobtrac-dev` is the development project**. Before hosted work, compare `pnpm db:targets` with the project names and refs in `pnpm exec supabase projects list` or the dashboard. Stop if either mapping differs. Never seed `arp-jt`.

Both dev and production are hosted. Docker is a third, optional environment. Vite, migration tests and frontend builds never apply hosted SQL. The CLI commands below use the pinned Supabase CLI 3.6.0 syntax. Review its local `--help` when updating the lockfile.

1. Set up [both browser files](../README.md#connect-a-supabase-project). Keep each URL in the form `https://<project-ref>.supabase.co`. Use separate test and real owner accounts in the respective projects.
2. Copy the CLI template and sign in to the CLI if needed.

   ```sh
   cp -n .env.db.example .env.db.local
   chmod 600 .env.db.local
   pnpm exec supabase login
   ```

3. In `.env.db.local`, set `DEV_PROJECT_REF` and `PROD_PROJECT_REF` from the two dashboards. If your CLI login requires database passwords for migrations, put each in its matching `DEV_DB_PASSWORD` or `PROD_DB_PASSWORD` field. Quote values containing spaces or `#`. Leave unused fields blank. Browser keys and owner sign-in passwords do not belong here.
4. Run `pnpm db:targets` offline. Compare both printed references to the dashboards. The [wrapper](../scripts/database.ts) rejects missing, malformed, duplicate or mismatched refs. It reads files directly, ignores inherited `SUPABASE_DB_PASSWORD` and `SUPABASE_YES`, and passes an explicit `--remote=<ref>`. It cannot detect two consistently mislabeled projects. Never print the env files.
5. This workflow needs no CLI link. In an older checkout, `pnpm exec supabase unlink` clears its local link. Avoid bare `--remote`, which can select an old link. Keep any external Supabase integration from auto-applying migrations to production.

## What belongs in Git

Commit reviewed timestamped schema and policy SQL in `supabase/migrations/` with related tests and generated types. Both projects use [one migration history](https://supabase.com/docs/guides/deployment/database-migrations). A filename containing “prod” also runs in dev. A Git commit by itself runs no SQL in this repository's [checks](../.github/workflows/check.yml).

Keep empty placeholders out of commits. If an empty file exists, check both migration histories before removing or filling it. If its version is recorded, preserve that history, recover the original SQL and make any correction in a new migration. The hosted apply commands stop on empty files. Never include account IDs, emails, test rows, exports, tokens or passwords in migrations. Only commit blank env templates.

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

### 1. Review and test in dev

```sh
pnpm db:targets
pnpm test tests/database.test.ts
pnpm db:dev:plan
```

The plan contacts **hosted dev**, lists history and previews pending filenames with `db push --dry-run --skip-vault`. Read each SQL file. Stop for unexpected pending files, missing versions, an empty migration or a wrong target. A dry run does not validate every SQL statement. Once authorized for dev, apply the reviewed files and repeat the plan.

```sh
pnpm db:dev:apply
pnpm db:dev:plan
```

If the CLI cannot prompt interactively, get approval for one specific development migration. Run `pnpm db:dev:apply --confirm <filename.sql>` with the exact filename from the reviewed plan. The wrapper repeats the dry run and passes `--yes` only if the development target matches and that file is the only pending change. Run `pnpm db:dev:plan` again to verify.

Confirm the reviewed versions appear with no unexpected pending migrations. Check sign-in, owner isolation and the changed feature in `pnpm dev`. Use [sample applications](#seed-sample-applications) if needed.

### 2. Promote the same revision to production

Run `pnpm check` and then `pnpm db:prod:plan`. Compare the production ref, history and pending files with the revision verified in dev. Review the impact on existing rows and confirm a recovery path and usable backup. Show the owner the ref, exact filenames, impact and recovery plan. Obtain explicit approval before applying. If anything changes, repeat the review.

```sh
pnpm db:prod:apply YOUR_PRODUCTION_PROJECT_REF
pnpm db:prod:plan
```

Replace the placeholder with the exact production ref. This extra confirmation guards against typing the wrong command. The CLI can also ask for confirmation. An apply runs **all pending files** on its named target and skips Vault updates. No plan is saved or locked. Coordinate with other developers to avoid simultaneous pushes.

### 3. Verify the result

Confirm version `20261213151000` appears in the hosted history and that no reviewed migrations remain pending. Run this read-only query in the target project's SQL editor to check the four tables.

```sql
select tablename, rowsecurity
from pg_catalog.pg_tables
where schemaname = 'public'
  and tablename in ('applications', 'column_definitions', 'dropdown_options', 'status_history')
order by tablename;
```

Expect four rows with `rowsecurity` set to `true`. This checks that row level security is enabled. The automated tests separately exercise each owner's permissions.

## Enable the signup domain check

After applying `20270101105442_restrict_signup_domains.sql` and `20270101111912_generalize_signup_error.sql` through the steps above, open **Authentication → Hooks** in the verified project. Enable the [Before User Created hook](https://supabase.com/docs/guides/auth/auth-hooks/before-user-created-hook) with the Postgres function `public.restrict_signup_domains`. Check for an existing hook before changing the setting. The local CLI configuration does not enable hosted hooks.

Verify in dev first. A direct signup with an unsupported domain should return 403. Check that an allowed test address can register and that existing users can sign in. Repeat in production only after approval. Disabling the hook removes server enforcement without altering accounts. The browser check alone cannot enforce this rule for direct API requests.

## Seed sample applications

Use [the dev-only script](../scripts/seed.ts) after setting up [both targets](#configure-hosted-targets), applying the tracker schema to dev and creating a [dev Auth user](../README.md#development-signup). Use a CLI account with permission to query the dev database. A publishable key alone cannot look up Auth users.

Choose **one** selector. The default is a read-only preview. These examples use fictitious values. Prefer a UUID to keep emails out of terminal history.

```sh
pnpm db:dev:seed --email tester@example.com --count 10
pnpm db:dev:seed --user-id 00000000-0000-4000-8000-000000000001
```

Check the dev ref, `matching_users = 1`, `requested` and `would_insert`. For an ambiguous email, use the UUID from Authentication → Users. To insert, repeat your chosen command with `--apply` and confirm the CLI prompt if shown.

```sh
pnpm db:dev:seed --email tester@example.com --count 10 --apply
pnpm db:dev:seed --email tester@example.com --count 10
```

Expect `would_insert = 0` on the second preview. Refresh the dev app and search for `[Sample]`. The script accepts 1–25 applications, default 25. Each user gets stable sample IDs. Going from 10 to 25 adds 15 missing rows. Smaller counts never remove rows. Repeating a run preserves edits and history, and restores deleted samples in the selected range.

A single SQL statement resolves one non-deleted account, provisions missing default statuses and inserts sample applications as that user. Status updates exercise the normal history trigger. Application dates span up to 72 days. History timestamps reflect the seed run. There is no production seed command, automatic account creation or bulk cleanup. Delete individual samples from the dev app when finished.

## Troubleshooting and recovery

| Symptom                                    | Action                                                                                                                                                                                                        |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Docker is unavailable                      | Use the in-memory tests. Start Docker before local CLI migrations or type generation.                                                                                                                         |
| The app initializes but tables are missing | Check the browser URL, configured project reference and migration history for the intended database.                                                                                                          |
| The remote history has unknown versions    | Check the Git branch and project reference. Recover missing migration files from version control before retrying.                                                                                             |
| A push fails or a table already exists     | Compare migration history with the actual schema. Avoid forcing a repair or rerunning SQL blindly. See [Supabase migration troubleshooting](https://supabase.com/docs/guides/deployment/database-migrations). |
| An applied change needs to be reversed     | Write and test a new corrective migration. If the original change removed data, recover it from a verified backup. Changing migration history alone cannot restore data.                                      |
