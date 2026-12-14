# JOBTRAC

A private job application tracker for desktop and mobile. The goal is quick entry on a phone, an editable table on desktop and Sankey diagrams for exploring interview progress.

**Current status** — The JOBTRAC v1.0.0 release candidate has passed local checks. Publishing, deployment and production verification are pending.

- [Release guide](docs/RELEASE.md) — browser tests, GitHub checks, Vercel Hobby setup, production verification and recovery

- [Implementation roadmap](docs/IMPLEMENTATION.md) — milestones, dependencies and acceptance checks
- [Database migrations](docs/DATABASE_MIGRATIONS.md) — local testing, hosted deployment, verification and recovery

## Run locally

Use Node.js 24 and pnpm 12. Run these commands from the repository root. If you manage Node.js without NVM, skip the first line.

```sh
nvm use
pnpm install --frozen-lockfile
cp -n .env.example .env.development.local
pnpm dev
```

Open the URL Vite prints, usually [localhost port 5173](http://localhost:5173). The setup screen and automated tests work without a Supabase account or Docker.

## Explore the workspace

- **Applications** saves entries to your private Supabase account. Select **Add application** and supply a company and position. The status defaults to Applied and the date to today on your device. Tap **Resume file name** to see saved names. Type to filter the list or enter a new filename to reuse later. Files stay on your device.
- Use the pencil to edit a record or the trash button to confirm deletion, including its history. Refresh to see changes from another device. If another edit wins, reopen the record before retrying.
- Select **Add row** below the table to log an application directly. Enter a company and position, then press Enter or click the checkmark to save. Escape or the × cancels the draft. The row defaults to Applied and today’s date.
- In the table, choosing an interview status, resume filename or custom dropdown option saves it immediately. Hover over a website or custom URL to reveal the copy button on its left. The arrow on the right opens the link.
- Click a cell to type a value. Enter saves, Escape cancels and Tab advances. Use Shift+Enter for a line break in notes. Click a heading to sort, drag its edge to resize, and use **Columns** to change visibility. Search and status and date filters work together.
- **Fields** manages custom columns, interview statuses, resume names and dropdown choices. Use the eye to hide a column in the table, the arrows to reorder, or the archive button to retire it. Restore an archived column to see its saved values. If Applied is archived, the first active status becomes the default.
- On phones, tap **Add application** at the bottom. Expand **More details** for optional and custom fields. Change status right on a card or tap its title to edit. You can add the tracker to your home screen. It requires an internet connection.
- **Analytics** filters by application date, including both endpoints. Select a count, month or status to inspect its records. Active uses the original Applied, Screening, Assessment and Interview statuses. Interviews, offers and rejections each count an application once if it ever reached that stage, even after a rename. Conversion percentages use all applications in the date range.
- **Application flow** starts with Resume → Current status. Choose two to four different axes, use arrows to move them, or remove an axis. The pickers list compatible fields. Weeks begin on Monday. Numeric ranges include their lower bound and exclude their upper bound. Each layer shows up to eight categories, with blanks under **Unspecified** and smaller groups under **Other**.
- Hover or focus a ribbon for its share of all filtered applications. Tap it or use **Inspect a flow** to see matching records. On a narrow screen, scroll the chart sideways to reach additional axes.
- **Interview progression** follows recorded changes in order for the same application date range. Each step is one recorded status, so reopened applications and repeated interviews can revisit a status later. A ribbon’s percentage uses everyone at its starting status and step, including applications still there. Select a ribbon or a current endpoint to inspect the records.
- **Settings** controls theme, row spacing and salary currency. The default is INR. Changing currency formats the same amounts without converting them. Layout and currency are saved per account in this browser. Theme and spacing apply across this browser.
- Tab to a column’s resize handle and press Left or Right to adjust its width. Enter restores the default width. **Reset table layout** restores widths, built-in column visibility and sorting. Custom field settings remain in Supabase.
- Open the account menu to check the signed-in email address or **Sign out**. Use Tab and Enter to reach controls, arrow keys to navigate menus and Escape to close a menu or dialog.

The `#applications` and `#analytics` links support browser history and refresh. Both views require a verified session.

## Export and backup

- **Applications → Export** downloads either all loaded applications or the matching rows in their current sort order. CSV includes hidden fields, excludes archived columns, resolves saved option names, uses DD/MM/YYYY dates and leaves salaries numeric. Formula-like text gets a leading apostrophe for spreadsheets.
- **Settings → Download JSON backup** reads all four tables from Supabase, including history, archived columns and options. The file includes browser preferences. Keep Settings open until the download starts. Avoid editing on another device during the backup because the tables are read separately.
- Both files contain private application data. Keep them in a secure location. JSON import and automatic restoration are outside this release.

## Connect a Supabase project

**Development uses `jobtrac-prod`. Production uses `arp-jt`.** Use `pnpm dev` for everyday work. Both hosted projects persist changes, including sign-ins and edits made from localhost.

| Workflow                     | Supabase configuration                                                         |
| ---------------------------- | ------------------------------------------------------------------------------ |
| `pnpm dev`                   | `.env.development.local` with the dev URL and publishable key                  |
| `pnpm build` or `pnpm check` | `.env.production.local` locally, or the deployment environment on Vercel       |
| `pnpm preview`               | Whatever was bundled into `dist/` at build time, typically production          |
| Vitest and Playwright        | Disposable PostgreSQL or simulated HTTP responses                              |
| Hosted CLI operations        | Explicit project refs from `.env.db.local`, checked against both browser files |

Copy [the browser template](.env.example) once per mode. Fill each file with its own project's URL and [publishable key](https://supabase.com/docs/guides/getting-started/api-keys). Skip the production file for frontend-only dev work.

```sh
cp -n .env.example .env.development.local
cp -n .env.example .env.production.local
```

Keep these variables out of shared `.env` and `.env.local`. Unset any shell overrides, which [take precedence in Vite](https://vite.dev/guide/env-and-mode). Never prefix passwords, access tokens or privileged keys with `VITE_`. Restart the dev server after changes. Rebuild before previewing new settings.

For CLI setup, migration previews and the Git policy, follow [the database guide](docs/DATABASE_MIGRATIONS.md#configure-hosted-targets). The [dev seed command](docs/DATABASE_MIGRATIONS.md#seed-sample-applications) adds up to 25 sample applications for one test account.

## Private sign-in

For a fresh project, complete this setup once. Skip account creation if you already have an owner.

1. Enable email authentication, disable [Allow new users to sign up](https://supabase.com/docs/guides/auth/general-configuration) and keep anonymous sign-ins disabled. The local stack uses these settings in `supabase/config.jsonc`. Hosted Auth settings are separate.
2. Apply the [tracker migration](docs/DATABASE_MIGRATIONS.md) to the same project the browser uses.
3. In Supabase Authentication → Users, choose **Add user → Create new user**. Enter your own email and password and enable **Auto Confirm** for your account. Keep the password out of the repository and environment files. Only provision your own account. Any additional confirmed account could sign in to its own isolated workspace.
4. Sign in and refresh. The app verifies the user with Supabase and provisions any missing default statuses before showing the signed-in view. Repeat sign-ins preserve custom labels and archived options.

The SDK persists the session in browser storage and refreshes it automatically. **Sign out** clears this browser’s session and removes the private view, leaving other devices signed in. See [Supabase sign-out scopes](https://supabase.com/docs/reference/javascript/auth-signout).

If the tracker is unavailable after login, check connectivity and confirm that the migration created `public.ensure_default_statuses()` in the browser’s project. Select **Try again** once the issue is resolved.

Run `pnpm test tests/auth.test.tsx` to exercise authentication with simulated API responses. For a live check, sign in on your phone and desktop, refresh each, then sign out on one device and refresh both. The signed-out browser should show only the sign-in form.

## Database development

Run the migration tests against a fresh in-memory PostgreSQL 17 database.

```sh
pnpm test tests/database.test.ts
```

Follow the [database migration guide](docs/DATABASE_MIGRATIONS.md) to apply SQL locally, regenerate TypeScript types or [preview a hosted migration](docs/DATABASE_MIGRATIONS.md#apply-to-hosted-supabase).

## Development checks

| Command             | Purpose                                                                                                                        |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm check`        | Run lint, formatting checks, tests and a production build                                                                      |
| `pnpm test:e2e`     | Run isolated Playwright tests after installing Chromium as described in the [release guide](docs/RELEASE.md#verify-a-checkout) |
| `pnpm check:dist`   | Report bundle sizes and scan production files for known credential patterns                                                    |
| `pnpm lint`         | Check ESLint rules                                                                                                             |
| `pnpm format:check` | Verify Prettier formatting                                                                                                     |
| `pnpm format`       | Apply Prettier formatting                                                                                                      |
| `pnpm test`         | Run Vitest once                                                                                                                |
| `pnpm typecheck`    | Check strict TypeScript types                                                                                                  |
| `pnpm build`        | Type-check and build the app in `dist/`                                                                                        |
| `pnpm preview`      | Preview an existing production build                                                                                           |

## Project layout

- `src/features/` groups authentication, applications, columns, analytics and settings.
- `src/components/` holds shared layout and shadcn/ui components.
- `src/lib/` holds the typed Supabase client and utilities. Use `@/` for paths under `src/`.
- [`src/types/database.ts`](src/types/database.ts) contains generated types for the public schema.
- [`supabase/migrations/`](supabase/migrations/) holds versioned SQL changes.
- [`tests/database.test.ts`](tests/database.test.ts) checks the schema, ownership rules and interview history.
- [Workspace tests](tests/workspace.test.tsx) exercise data entry, filters, field management, mobile cards and analytics using a simulated API. [Flow tests](tests/flows.test.ts) check Sankey grouping and totals.
- [Browser tests](e2e/jobtrac.spec.ts) cover authentication, desktop and phone workflows, large datasets and chart loading.
- [`tests/auth.test.tsx`](tests/auth.test.tsx) checks login, session restoration, error recovery and sign-out.
