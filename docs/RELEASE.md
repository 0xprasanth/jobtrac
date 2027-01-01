# JOBTRAC v1.0.0 release guide

This release candidate contains the private application tracker, direct row entry, mobile quick add, editable fields, two Sankey views, CSV import and export, and JSON backups. The frontend is a static Vite build. The browser signs in to Supabase and reads only the signed-in owner’s data.

## Verify a checkout

Use Node 24 and the pnpm version pinned in [package.json](../package.json). The [development guide](../README.md#run-locally) covers local configuration.

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium --only-shell
pnpm check
pnpm test:e2e
pnpm preview --host 127.0.0.1
```

- `pnpm check` runs ESLint, Prettier, Vitest, TypeScript and Vite. The last step reports raw and gzip sizes and checks `dist/` for known private values and common credential formats. Investigate matches without posting credentials in logs. The scan cannot detect every secret.
- Vitest applies the migrations to disposable PostgreSQL and tests anonymous and second-owner access. [Playwright](../e2e/jobtrac.spec.ts) builds separately in `.playwright-dist/`, starts a loopback preview on port 4175 and simulates Supabase. This suite works without an account. It covers session restoration, logout, desktop editing, phone entry, 501 records and lazy chart loading.
- The manual preview serves `dist/`. It uses the project configured at build time. Without browser settings it shows the setup screen. With hosted settings, edits in this preview affect that hosted project.
- [GitHub Actions](../.github/workflows/check.yml) runs the automated checks on pull requests and pushes to main. It needs no Supabase or Vercel credentials.

## Prepare the database

1. Confirm the target using the [migration guide](DATABASE_MIGRATIONS.md#apply-to-hosted-supabase). Compare the production reference from `pnpm db:targets` with the production browser URL and dashboard. Verify the same SQL in hosted dev before requesting production approval. The local Supabase project ID is now `jobtrac`. If you used a previous local stack, preserve its volumes and back it up before switching. Changing a local ID does not move local data.
2. Back up an existing installation before changing the schema. Compare the migration history and dry run. Apply only reviewed pending migrations. Include `20270101105442_restrict_signup_domains.sql` and `20270101111912_generalize_signup_error.sql` after the tracker migration.
3. Confirm row level security on all four tracker tables. Check that anonymous users have no access, authenticated policies restrict rows by owner, and history allows only owner reads through the browser API.
4. Verify the [signup domain hook](DATABASE_MIGRATIONS.md#enable-the-signup-domain-check). Review [production signup](../README.md#production-signup) on the target project. Verify that email signup is enabled, anonymous login is disabled and the confirmation setting matches the intended flow. Never share passwords with the build or test runner.

## Publish after approval

Publishing the repository and deploying the site require explicit owner approval. A private repository can still produce a public sign-in page.

1. Review the changes and Git history for private files. Keep all `.env*.local` files, Supabase CLI state, browser traces and personal exports outside Git. After approval, push the reviewed commit to a private personal GitHub repository named `jobtrac`.
2. Import that repository in the intended Vercel Hobby account. Choose the repository root, Vite and Node 24. [vercel.json](../vercel.json) uses a frozen install, runs `pnpm build` and the asset scan, and serves `dist/`. The rewrite sends direct page requests to `index.html` so the browser router can open the right page.
3. Set the following production variables before building. [Vercel’s build settings](https://vercel.com/docs/builds/configure-a-build) and [package manager guide](https://vercel.com/docs/package-managers) describe Corepack. Scope production values to Production only. For Preview use the dev project or leave both variables unset. Never upload `.env.db.local` or run migrations or seeds in the build.

| Variable                        | Production value                               |
| ------------------------------- | ---------------------------------------------- |
| `ENABLE_EXPERIMENTAL_COREPACK`  | `1` to honor the pinned package manager        |
| `VITE_SUPABASE_URL`             | Project URL from Supabase                      |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Browser publishable key from that same project |

4. Deploy the reviewed revision. Verify the build log uses the pinned pnpm version. Changing a Vite variable requires a new build. Never upload a database password, a service role key, an access token or a backend secret to this frontend.
5. In Supabase Authentication → URL Configuration, set **Site URL** to the stable HTTPS production origin. Limit [redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls) to the exact trusted destinations used for authentication. The password form does not need a callback route.

## Production acceptance

- Open the HTTPS site in a private window. Verify the main URL redirects to `/sign-in`. Refresh `/sign-up` and check that the signup form stays open. Visit `/analytics` and verify sign-in returns you there. Check Vercel build logs and browser network errors.
- Sign in privately on a phone and desktop. Log one clearly named test entry on the phone. Refresh desktop, change the status, and refresh the phone. Check Analytics and download a backup. Remove only that test entry when finished.
- Sign out on one device. Reload both and confirm only that device returns to the sign-in screen. Check Supabase Auth and Postgres logs for errors. Keep login details and personal records out of screenshots.
- Check the Vercel and Supabase usage dashboards. Record the production URL, deployed commit and outcome of these checks privately. Only then mark Phase 12 complete and tag the verified commit `v1.0.0`.

## Free plan checks

For this personal, noncommercial tracker, [Vercel Hobby](https://vercel.com/docs/plans/hobby) lists 100 GB of fast data transfer and one million CDN requests. Review the [fair use guidelines](https://vercel.com/docs/limits/fair-use-guidelines) before changing how the app is used.

[Supabase Free](https://supabase.com/pricing) lists two active projects, 500 MB of database space per project, 5 GB of egress and 50,000 monthly active users. Free projects can pause after a week of inactivity. Check project status if the sign-in page loads but the backend is unavailable. Limits can change. Confirm actual usage in each dashboard.

## Backup and recovery

- Before upgrades, stop editing on other devices. In Settings select **Download JSON backup**. Check that the file parses and contains `applications`, `column_definitions`, `dropdown_options`, `status_history` and `preferences`. Compare the application count with the unfiltered table. Store it encrypted outside the repository.
- CSV is useful for reviewing records. The JSON export includes history and configuration, but it omits authentication accounts and has no automatic restore feature. Keep an independently tested database recovery path before destructive migrations. See [database recovery guidance](DATABASE_MIGRATIONS.md#troubleshooting-and-recovery).
- If a frontend release fails, restore the previous working Vercel deployment and repeat the sign-in checks. A frontend rollback leaves Supabase unchanged. For data loss, stop writes and validate the backup in an isolated project before restoring any live data.
