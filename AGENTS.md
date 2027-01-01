# JOBTRAC

Use Node 24 and the pinned pnpm version. Read [the migration guide](docs/DATABASE_MIGRATIONS.md) before database work.

## Navigation

- Give each page a URL path. Use Wouter links for navigation and keep restorable view state such as filters and chart options in the query string. Check direct links, refresh, Back and Forward.
- Keep credentials, profile fields and unsaved form values out of URLs. Add new page paths to the Vercel rewrite in `vercel.json`.

## Supabase

- **Development is `jobtrac-dev`. Production is `arp-jt`.** Compare `pnpm db:targets` with the dashboard or `pnpm exec supabase projects list` before hosted work. Stop if either reference maps to the wrong name.
- Both dev and prod are hosted. Use `pnpm dev` for development. The browser reads `.env.development.local`. A production build reads `.env.production.local`, and `pnpm preview` serves the last build. Treat that preview as live production unless verified otherwise.
- Keep real settings out of Git and logs. Only the URL and publishable key belong in Vite. Keep CLI refs and optional passwords in ignored `.env.db.local`. Never print its contents or export a shared database password.
- Use one ordered history in `supabase/migrations/`. Create new files with `pnpm exec supabase migration new <name>`. Never rewrite applied SQL or assume a filename selects an environment. Keep fixtures and private data out of migrations.
- Default to `pnpm test tests/database.test.ts` (disposable PostgreSQL), then `pnpm check`. These checks need no hosted credentials. Use `pnpm db:targets` for an offline target check.
- Use only the named migration scripts for hosted work. Do not rely on a CLI link, use bare `--remote`, reset a hosted DB, force history changes, or bypass checks. Stop on an unexpected target, empty migration, history mismatch or unexpected pending file.
- For authorized dev migrations, review `pnpm db:dev:plan` and the SQL before `pnpm db:dev:apply`. Repeat the plan to verify. Dev changes never authorize production changes.
- Seed only hosted dev, only for a specified existing test user. Preview with `pnpm db:dev:seed --user-id <uuid>` or `--email <address>`. Check for exactly one match before an authorized `--apply`. Never add sample data to a migration.
- For production, first verify the same migrations in dev. Show the user the production ref, pending filenames from `pnpm db:prod:plan`, impact and recovery path. Require explicit approval for that target and change set before `pnpm db:prod:apply <production-ref>`. Recheck history and RLS afterwards. Never deploy migrations as part of a build, test or frontend deployment.
