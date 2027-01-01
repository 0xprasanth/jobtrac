# JOBTRAC

Track job applications from the first submission to the final decision. Log a role on your phone, edit applications in a table on desktop, and see which résumé versions led to interviews and offers.

[Run locally](#run-locally) · [Contribute](#contributing) · [Explore the code](#project-layout)

![JOBTRAC analytics showing 24 fictional applications grouped by résumé version and current interview status](docs/images/analytics.png)

In this example, **15 applications reached an interview** and **8 are still at that stage**. The difference comes from tracking every status change. Select a ribbon to see the applications behind it, or switch to **Interview progression** to follow the steps each one took.

## What you can do

- **Capture an application quickly.** Start with a company and position. Add salary, a job link, notes and a résumé filename when you have them. The résumé file stays on your device.
- **Make the tracker fit your search.** Add custom fields, rename stages, reorder columns and filter by date or status. On desktop, press Shift+Enter in Notes to open a larger editor. Press Enter to save an edit, Tab to continue or Escape to cancel.
- **Explore your results.** Compare applications by résumé, month, status or custom fields in an interactive Sankey diagram. Inspect the records behind any count.
- **Take your data with you.** Import a CSV, export all or filtered applications to CSV, or download a JSON backup of applications, history, field definitions and preferences. The app does not yet restore JSON backups.

JOBTRAC uses React, TypeScript and Vite. Supabase provides authentication and PostgreSQL storage. Row Level Security limits signed-in users to their own records. The tracker needs a network connection to its Supabase instance.

## Import applications

1. On **Applications**, select **Import**, then **Download template**.
2. Fill in **Company** and **Position** for each job. Use dates such as `2026-12-03` or `03/12/2026`. Blank dates and statuses use the same defaults as **Add application**.
3. Save as a UTF-8 CSV. Split larger spreadsheets into files of up to 500 jobs and 1 MB each. Keep the header in every file.
4. Choose the file in **Import**. Review the preview and confirm the import.

JOBTRAC skips exact duplicates. A changed row creates a new application. To move data between trackers, create matching custom fields and dropdown options before you import an exported CSV. The CSV contains the current status of each application. Use the JSON backup to keep a copy of the full status history.

## Run locally

Use **Node.js 24** and **pnpm 12**. The exact pnpm version is pinned in [package.json](package.json). If you use NVM, run `nvm use` after entering the project directory.

```sh
git clone https://github.com/0xprasanth/jobtrac.git
cd jobtrac
pnpm install --frozen-lockfile
pnpm dev
```

Open the address Vite prints, usually [localhost:5173](http://localhost:5173). **Connect Supabase** is the expected first screen on a fresh checkout.

You can [run the checks](#development-checks) without Docker, a Supabase account or any credentials. To sign in and save applications, connect a local Supabase instance or a project you control.

### Connect a Supabase project

The simplest way to work on the full app is to start Supabase locally. With Docker running, open a second terminal at the repository root and run the following commands.

```sh
pnpm exec supabase start
cp -n .env.example .env.development.local
```

The first start applies the [database migrations](supabase/migrations/). Copy the API URL and **publishable key** from the CLI output into `.env.development.local`. If the stack is already running, use `pnpm exec supabase status` to find them.

```dotenv
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_PUBLISHABLE_KEY=replace_with_your_publishable_key
```

Restart `pnpm dev` after editing the file. Only use browser-safe values in `VITE_` variables. Keep database passwords, secret keys, service role keys and access tokens out of the frontend.

If you already have a Supabase project with the tracker schema, use its URL and publishable key instead. The [hosted migration workflow](docs/DATABASE_MIGRATIONS.md#configure-hosted-targets) uses separate development and production projects. Contributors can use the local stack alone.

### Development signup

New accounts must use `gmail.com`, `yahoo.com` or `hotmail.com`. Existing users can sign in with any previously registered email address.

Run `pnpm dev` and open `/sign-up`. Enter your email and a password of at least eight characters. The local stack and hosted development project (`jobtrac-dev`) allow immediate access without verifying email ownership. Use test data only.

New accounts open `/onbarding` after sign-in. Enter your first name, last name and how you found JOBTRAC. Supabase Auth saves these details in your user metadata. If you leave before saving, sign in at `/sign-in` to resume. Existing accounts skip this step.

Your tracker opens at `/applications` with eight default statuses. You can bookmark a filtered view, such as `/analytics?from=2026-01-01&mode=progression`. Application searches appear in the URL and browser history.

Hosted Auth settings are separate from [local configuration](supabase/config.jsonc). Enable email signup in development and keep anonymous sign-ins disabled.

### Production signup

The production build includes **Sign up**. Supabase Auth controls whether registration is open. Enable email and password signup on the intended project and keep anonymous sign-ins disabled. Follow the [signup hook setup](docs/DATABASE_MIGRATIONS.md#enable-the-signup-domain-check) to enforce the domain list in Supabase Auth. If email confirmation is enabled, confirm the address and sign in to complete your profile.

For verified email addresses, configure [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) and set the Site URL to the deployed HTTPS origin before enabling **Confirm Email**. Without verification, anyone can register an address they do not own. To pause registration, turn off **Allow new users to sign up** in Supabase Auth. Existing accounts can still sign in.

## Contributing

Bug reports, documentation fixes and pull requests are welcome. Small improvements to keyboard navigation, mobile layouts and test coverage are good places to start.

- **Found a bug?** [Open an issue](https://github.com/0xprasanth/jobtrac/issues) with the steps to reproduce it, what you expected and what happened. Include the browser and screen size for layout problems.
- **Planning a larger change?** Describe the problem and your proposed approach in an issue so others can weigh in before you start.
- **Ready to submit a fix?** Fork the repository, clone your fork and create a branch from `main`. Keep the change focused, add a regression test where practical and run the relevant checks. In your pull request, explain the change and how you tested it. Include before-and-after screenshots for visual changes.

Use fictional data in screenshots and test cases. Keep credentials, personal application records, exports and browser traces out of issues, commits and pull requests.

### Development checks

```sh
pnpm check
```

This runs lint, formatting checks, Vitest, TypeScript, a production build and a scan for private credentials in the build output. Database tests use disposable PostgreSQL through PGlite.

For browser changes, run the same Playwright suite as [CI](.github/workflows/check.yml). It simulates Supabase and exercises desktop and phone workflows.

```sh
pnpm exec playwright install chromium --only-shell
pnpm test:e2e
```

| Command                              | Purpose                                                           |
| ------------------------------------ | ----------------------------------------------------------------- |
| `pnpm test tests/workspace.test.tsx` | Check table editing, mobile cards and custom fields               |
| `pnpm test tests/flows.test.ts`      | Check chart grouping and flow totals                              |
| `pnpm test tests/database.test.ts`   | Check migrations, user isolation and status history               |
| `pnpm build`                         | Type-check and build the frontend in `dist/`                      |
| `pnpm preview`                       | Serve the last build with the Supabase settings it was built with |

A production build reads `.env.production.local` or the deployment environment. A preview can write to that database even when served on localhost. Use `pnpm dev` for everyday development.

### Database development

Create a new migration for schema changes. Keep applied migrations intact and sample data out of the migration history. Include the relevant access policies, tests and [generated database types](src/types/database.ts) with your change.

See the [migration guide](docs/DATABASE_MIGRATIONS.md#apply-locally) for local testing and type generation. The optional [sample data script](docs/DATABASE_MIGRATIONS.md#seed-sample-applications) targets a configured hosted development project only. You can submit a pull request without touching a hosted database.

## Project layout

| Path                                         | What lives here                                                     |
| -------------------------------------------- | ------------------------------------------------------------------- |
| [src/features/](src/features/)               | Applications, custom fields, analytics, authentication and settings |
| [src/components/](src/components/)           | Shared controls and page layouts                                    |
| [src/lib/](src/lib/)                         | Supabase client and shared utilities                                |
| [supabase/migrations/](supabase/migrations/) | PostgreSQL schema, triggers and access policies                     |
| [tests/](tests/)                             | Database, component and analytics tests                             |
| [e2e/](e2e/)                                 | Playwright browser tests                                            |

For more background, see the [implementation roadmap](docs/IMPLEMENTATION.md) and [release guide](docs/RELEASE.md).

## License

JOBTRAC is available under the [MIT License](LICENSE).
