# JOBTRAC implementation roadmap

Build a private job application tracker at your own pace. Pick a phase whose dependencies are ready. Each phase ends with a working checkpoint and a suggested commit.

**Resume here** — [Phase 12](#phase-12) is ready for publishing approval. Follow the [release guide](RELEASE.md) to deploy and complete the live two-device check with the owner’s private login.

## Progress

| Phase           | Milestone                                         | Requires | Status      |
| --------------- | ------------------------------------------------- | -------- | ----------- |
| [0](#phase-0)   | Project foundation                                | —        | Complete    |
| [1](#phase-1)   | Database architecture                             | 0        | Complete    |
| [2](#phase-2)   | Authentication                                    | 1        | Implemented |
| [3](#phase-3)   | Application layout and design system              | 0        | Complete    |
| [4](#phase-4)   | Application CRUD · first usable MVP               | 2, 3     | Complete    |
| [5](#phase-5)   | Interactive data table                            | 4        | Complete    |
| [6](#phase-6)   | Custom columns and dropdowns                      | 5        | Complete    |
| [7](#phase-7)   | Mobile experience · complete personal tracker     | 4, 6     | Complete    |
| [8](#phase-8)   | Dashboard and analytics                           | 5        | Complete    |
| [9](#phase-9)   | Custom Sankey diagrams                            | 6, 8     | Complete    |
| [10](#phase-10) | Interview progression Sankey · analytics complete | 9        | Complete    |
| [11](#phase-11) | Data export and refinements                       | 7, 10    | Complete    |
| [12](#phase-12) | Testing and production deployment                 | 11       | Paused      |

### Working one phase at a time

1. Choose a phase, check its dependencies and read the existing code. Mark it **In progress**.
2. Implement only that phase. Add dependencies as needed. Check off finished tasks and keep the remaining items visible if you pause.
3. Run `pnpm check` and the verification steps in the phase. Record any blocker beside the relevant item.
4. Update the table and resume note. Use **Paused**, **Blocked** or **Complete** as appropriate. Summarize the changes and suggest the commit below.
5. Stop at the checkpoint. Start another phase when selected. Example requests include “Continue Phase 0”, “Check Phase 4 acceptance criteria” and “Implement Phase 7 only”.

## Phase 0

### Project foundation

Start a clean development environment and establish the connection to Supabase.

- [x] Initialize Git on `main`, select Node 24 with NVM and pin pnpm.
- [x] Scaffold React, Vite and strict TypeScript. Map `@/` to `src/` and replace starter content with a setup screen.
- [x] Configure ESLint, Prettier, Vitest, Tailwind CSS, shadcn/ui and Lucide React.
- [x] Create the [project layout](../README.md#project-layout), README and roadmap.
- [x] Install Supabase JS and initialize the project-local CLI and migrations directory.
- [x] Add `.env.example` and ignore local environment files and CLI state.
- [x] Sign in to Supabase, create the hosted project and link it to the CLI.
- [x] Populate `.env.local` with the project URL and publishable key.

**Verify**

- [x] Vite starts and the setup screen renders in Chrome without credentials.
- [x] Lint, formatting, type checks, smoke tests and the production build pass.
- [x] The SDK initializes with test values and Git ignores `.env.local`.
- [x] Confirm the intended project is linked and the app initializes with its real public settings.

Suggested commit — `chore: scaffold application and configure development environment`

**Current workflow** — The original CLI link and shared `.env.local` setup above are historical. Follow [the dev and production setup](DATABASE_MIGRATIONS.md#configure-hosted-targets) for new work.

## Phase 1

### Database architecture

Use PostgreSQL migrations to support editable fields and accurate interview history from the first application.

- [x] Define four owner-scoped tables with UUID keys, foreign keys, constraints and indexes. Prevent references to another owner's records.
- [x] Enable row level security on all four tables and restrict reads and writes to the owner.
- [x] Record the initial status and every subsequent status change with a database trigger. Ignore unrelated edits. Preserve sequence when changes have the same timestamp.
- [x] Prepare default status provisioning and generate TypeScript types from the schema.

| Table                | Records                                                                                                                                                                    |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `applications`       | Owner, company, position, status ID, application date, numeric salary, website, notes, resume ID, custom values in JSONB keyed by field ID, created and updated timestamps |
| `column_definitions` | Owner, stable field ID, name, type, display order, visibility and archive state                                                                                            |
| `dropdown_options`   | Owner, field identifier, stable option ID, label, colour, display order and archive state                                                                                  |
| `status_history`     | Owner, application ID, status ID, sequence and timestamp                                                                                                                   |

Default statuses are Applied (blue), Screening (cyan), Assessment (amber), Interview (purple), Offer (green), Rejected (red), Ghosted (grey) and Withdrawn (orange). Use stable identifiers for metrics so a label change preserves meaning.

**Verify**

- [x] Rebuild a disposable database using migrations. Compile generated types.
- [x] Save and reload an application. Change status twice, then edit notes. Expect exactly three history records.
- [x] Verify anonymous and cross-owner access fail for reads and writes.

Verified in disposable PostgreSQL 17 with simulated Supabase Auth roles. Migration `20261213151000` was applied to the linked project during Phase 2. See [database development](../README.md#database-development) for verification and type generation.

Suggested commit — `feat(database): add application schema, access policies and status history`

## Phase 2

### Authentication

- [x] Configure Supabase email and password authentication. Provision one owner, disable public signup and seed the owner's statuses once.
- [x] Build a minimal login screen, restore sessions and protect private views during startup.
- [x] Handle invalid credentials and expired sessions. Clear personal data from client caches on logout.

**Verify**

- [x] Verify one confirmed account, eight default statuses, disabled public signup and row level security on all four hosted tables.
- [x] Test login, restoration, sign-out and a subsequent reload in Chrome at desktop, tablet and phone sizes with simulated Supabase responses. Confirm the signed-out view contains no private data.
- [ ] Confirm [live sign-in and refresh](../README.md#production-signup) on desktop and phone with the owner's credentials, then verify signing out on one leaves the other signed in.

Suggested commit — `feat(auth): implement private authentication and session management`

## Phase 3

### Application layout and design system

- [x] Define typography, spacing, neutral backgrounds, subtle borders and restrained accent colours for light and dark themes.
- [x] Build responsive navigation for Applications and Analytics, with settings and theme controls.
- [x] Create shared page headers, buttons, inputs, dialogs, dropdowns, loading indicators, error states and empty states.
- [x] Keep the desktop workspace compact. Put Add application beside the page heading and search, filters, sorting and column controls above the table.

**Verify**

- [x] Navigate the primary views on desktop and mobile. Check both themes, keyboard focus and readable contrast.

Verified navigation, keyboard menus, settings, theme persistence and sign-out at 320, 375, 800 and 1360 pixels in Chrome with simulated authentication. Phase 4 replaces the fictional preview with the owner’s records.

Suggested commit — `feat(ui): establish design system and responsive application shell`

## Phase 4

### Application CRUD

- [x] Add TanStack Query for reads and mutations, React Hook Form for editing and Zod for validation.
- [x] Build a basic table and shared create and edit form. Add delete confirmation, save feedback and error recovery.
- [x] Support all eight initial columns with the defaults below.

| Field            | Input and behaviour                                                                      |
| ---------------- | ---------------------------------------------------------------------------------------- |
| Company          | Required text                                                                            |
| Position         | Required text                                                                            |
| Interview status | Editable dropdown, defaults to Applied                                                   |
| Date applied     | Calendar, defaults to the local date, stored as a date and displayed as DD/MM/YYYY       |
| Salary           | Optional number                                                                          |
| Website          | Optional text, open valid HTTP or HTTPS addresses as links                               |
| Notes            | Optional multiline text                                                                  |
| Resume file name | Optional searchable dropdown with reusable filenames and inline creation, no file upload |

**Verify**

- [x] Create an entry with company and position alone. Reload it on another device and check the date and status defaults.
- [x] Edit all fields, confirm status history changes and delete a test entry. Simulate a failed save and verify the form retains its input.

**Checkpoint** — The tracker can now store real applications.

Verified with two isolated Chrome profiles sharing a simulated Supabase API. Vitest covers failed saves, editing and deletion. The disposable PostgreSQL tests verify the history trigger.

Suggested commit — `feat(applications): implement application CRUD and validation`

## Phase 5

### Interactive data table

- [x] Add TanStack Table, sticky headers, resizing and column visibility controls.
- [x] Build inline editors including status dropdowns, calendar selection and expandable notes.
- [x] Support global search, column sorting, status filters and date filters together.
- [x] Save with Enter, cancel with Escape and move between cells with Tab. Roll back optimistic updates after failed saves.

**Verify**

- [x] Combine search, filters and sorting, then edit a row without opening its full form.
- [x] Cancel one edit and force another to fail. Verify previous values remain in the table and database.

Vitest verifies combined filters, sorting, cancellation, rollback and visibility. Chrome verified Tab navigation and saving with Enter.

Suggested commit — `feat(table): add inline editing, filtering and column controls`

## Phase 6

### Custom columns and dropdowns

- [x] Build Add column and column settings for text, number, dropdown, date, checkbox and URL fields.
- [x] Support renaming, reordering, hiding and archiving custom columns. Save settings per owner.
- [x] Manage options for interview status, resume filenames and custom dropdowns. Allow adding, renaming, recolouring, ordering and archiving options.
- [x] Render custom values in the table and application forms. Store values by stable IDs and preserve references to archived options.

**Verify**

- [x] Create one field of each type without a schema change. Verify values and preferences on both devices.
- [x] Rename a column and a status, then archive a used option. Existing data and history must remain readable.

Tested all six field types, saved visibility, renamed labels and archived references with simulated Supabase data. The existing migration handles typed custom values.

Suggested commit — `feat(columns): support dynamic fields and editable dropdown options`

## Phase 7

### Mobile experience

- [x] Use a compact card list with touch-friendly filters and quick status updates.
- [x] Add a persistent Add application button that opens a bottom sheet. Show company, position, Applied and today's date initially.
- [x] Expand More details for all remaining fields, including custom ones. Keep Save accessible with the keyboard open.
- [x] Add a web app manifest and home-screen icons. Keep the initial release online-only.

**Verify**

- [x] Log an application using two inputs, edit every field on mobile and verify the result on desktop after refresh.
- [x] Check for overflow at 375px and verify touch controls, keyboard behaviour and date selection.

**Checkpoint** — The tracker supports everyday desktop and mobile entry.

Chrome touch emulation covered 320px and 375px, a reduced 430px viewport for keyboard space and a separate desktop profile reading the same test data. A physical phone keyboard remains unverified.

Suggested commit — `feat(mobile): add quick entry and responsive application cards`

## Phase 8

### Dashboard and analytics

- [x] Build Analytics with one date-range filter based on date applied. Use the same filtered application IDs for all charts, counts and drill-downs.
- [x] Count total and active applications, interviews reached, offers and rejections. Treat Applied, Screening, Assessment and Interview as active by default.
- [x] Count each application once per reached stage using history. Divide distinct applications reaching interview or offer by total filtered applications for the respective conversion rates.
- [x] Show monthly activity, current status distribution and clickable summary metrics.

**Verify**

- [x] Match summary counts to a fixture with repeated stages, changed labels and a date boundary. Verify zero results display cleanly.
- [x] Change the date range and inspect the matching records for each metric.

The analytics fixture checks repeated interview events, a later offer, archived and renamed labels, inclusive boundaries, drill-down membership and empty results.

Suggested commit — `feat(analytics): add application metrics and date filters`

## Phase 9

### Custom Sankey diagrams

- [x] Lazy-load D3 Sankey. Separate the aggregation utility from the responsive SVG component.
- [x] Let the user select, add, remove and reorder two to four distinct compatible dimensions. Show the choices in each picker.
- [x] Support company, position, current status, resume, custom text, dropdowns and checkboxes. Group dates by week, month or year and numbers such as salary into ranges. Exclude notes and URLs.
- [x] Start with Resume → Current status. Other examples include Position → Status and Source → Position → Status.
- [x] Group blanks under Unspecified and smaller categories under Other for crowded dimensions. Qualify nodes by dimension and count applications between adjacent nodes.
- [x] Show counts and percentages on hover or tap. Let the user select a flow to inspect its applications.

**Verify**

- [x] Reorder dimensions, add a compatible custom column and change the date range. Check that each layer accounts for all filtered applications.
- [x] Test missing values, duplicate labels across dimensions, crowded categories, touch interaction and a small screen.

Unit tests verify layer totals, grouping, blanks, archived options and shared labels. Chrome at 320, 375 and 1360 pixels verified tap or click, adding and reordering custom axes, changing the date range and inspecting applications.

Suggested commit — `feat(analytics): add configurable Sankey diagrams`

## Phase 10

### Interview progression Sankey

- [x] Add a switch between custom dimensions and interview progression.
- [x] Group recorded status changes by application in sequence order. Build nodes from the sequence number and status ID so reopened applications and repeated rounds move forward in the chart.
- [x] Represent skipped stages and current endpoints as recorded. Preserve the same application date filter as the dashboard.
- [x] Show stage conversion percentages and the applications behind a selected flow.

**Verify**

- [x] Test Applied → Interview → Offer, direct rejection, repeated rounds, a reopened application and an application with only its initial status.
- [x] Compare paths and counts against history. Ensure repeated statuses never create a circular link and current endpoints remain accurate.

**Checkpoint** — Both analytics modes are ready.

Verified ordered paths, exact endpoints, repeated statuses, archived labels and stage denominators with fixtures. In Chrome at 320, 375 and 1360 pixels, a selected flow opened the expected three records and a one-record date range showed only its initial status.

Suggested commit — `feat(analytics): visualize interview progression and conversion rates`

## Phase 11

### Data export and refinements

- [x] Import applications from a CSV template or a JOBTRAC export.
- [x] Export all or filtered applications as CSV with custom fields and readable dropdown labels.
- [x] Add a JSON backup covering applications, configuration, options and history.
- [x] Persist table layout preferences and a display currency, defaulting to INR.
- [x] Review loading and error states, keyboard accessibility, dark mode and mobile layouts. Remove unused dependencies and components.

**Verify**

- [x] Check exported values and row counts against source records, including multiline notes and quoted fields.
- [x] Confirm preferences survive reloads. Run the main workflows using only the keyboard.

Chrome checks at 320, 375 and 1360 pixels used simulated Supabase responses. Keyboard checks covered entry, edit, delete, Analytics and downloads. Parsed CSV and JSON files matched eight records, one filtered match and 21 history events. Tests also cover account isolation for preferences and resetting the layout.

Suggested commit — `feat(settings): add data exports and personal preferences`

## Phase 12

### Testing and production deployment

- [x] Extend Vitest coverage for dates, salary validation, custom fields, status changes and Sankey aggregation. Verify database isolation with anonymous and second-user tests.
- [x] Add Playwright coverage for login, desktop CRUD and phone quick entry. Test empty and large datasets.
- [x] Run `pnpm check`, browser tests and a production preview. Check bundle sizes and verify chart code loads only on Analytics.
- [x] Prepare GitHub and Vercel Hobby configuration for Vite, using `pnpm build` and `dist/`. Check current free-tier limits.
- [ ] Obtain explicit authorization before publishing the repository or deploying.
- [x] Verify the hosted migration and policies. The linked project matches version `20261213151000`. A dry run found no pending SQL. All four tables have row security, owner checks and no anonymous table privileges. Public signup is disabled.
- [ ] Set production public environment variables and authentication URLs and deploy.
- [x] Document development, production setup, deployment and backup procedures. Prepare the v1.0.0 release.

**Verify**

- [x] Confirm automated tests and production builds pass. Check browser assets for private credentials.
- [ ] Verify private sign-in, logout and persistence across desktop and phone in production. Review Vercel and Supabase logs for startup or authentication errors and confirm free-tier usage.

Local verification passed 39 Vitest tests and four Chromium tests using simulated Supabase responses. The 501-record workflow crossed the 500-row page boundary. The production preview showed the sign-in page at 320 and 1360 pixels. The asset scan found no matching private credentials. Gzip sizes were about 140 kB for the entry script, 113 kB for the signed-in workspace, 9 kB for CSS and 6 kB for the Sankey chunk fetched on Analytics.

**Pending** — GitHub publication and Vercel deployment require explicit owner approval. Live sign-in, device persistence, logs and actual usage remain unverified.

Suggested commit — `chore(release): prepare job application tracker v1.0.0`

## Future backlog

These ideas are outside the first release.

- [ ] Follow-up reminders and interview calendar integration
- [ ] Resume PDF uploads and previews
- [ ] Job description storage and a browser extension for capturing jobs
- [ ] Offline support and synchronization
- [ ] Activity heatmap and PNG or SVG Sankey exports
- [ ] AI-assisted job description extraction
