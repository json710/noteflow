# NoteFlow

A focused note-taking workspace built with Vue 3, Express, and SQLite. Capture ideas, organize notes, and find them again in a responsive light or dark interface.

**[Live Demo](https://noteflow-server-production.up.railway.app)** — HTTPS app and `/api/health` verified on 2 December 2026. See [hosted test evidence](docs/PRODUCTION_TEST_REPORT.md).

[UAT report](docs/UAT_REPORT.md) · [Stability evidence](docs/STABILITY_TEST_REPORT.md) · [Submission review](docs/SUBMISSION_READINESS.md) · [GitHub Actions](https://github.com/json710/noteflow/actions/workflows/ci.yml)

> **Shared demo, not private storage.** There is no authentication. Anyone with access can read, modify, or delete all notes. Do not enter sensitive information.

## Features

- Create, read, edit, and delete plain-text notes.
- Five categories: Personal, Work, Study, Ideas, and Uncategorized.
- Favorites, title/content search, category filters, and five sort orders.
- Grid and list views; live database counts in the sidebar.
- Light and dark themes, with theme and layout preferences saved locally.
- Focused editor with word count, explicit saves, validation, and unsaved-change warnings.
- Keyboard shortcuts: **Ctrl/Cmd+K** to search, **Ctrl/Cmd+S** to save; Escape closes dialogs or clears focused search.
- Delete confirmation, loading/empty/error states, retry actions, and notifications.
- Responsive navigation, labeled controls, focus management, and reduced-motion support.

## Screenshots

Actual browser captures of the submitted UI. All notes shown are synthetic examples supplied only to an isolated browser context; screenshots contain no user notes and do not imply preloaded database content.

### Light mode

![NoteFlow light-mode workspace](docs/screenshots/light.png)

### Dark mode

![NoteFlow dark-mode workspace](docs/screenshots/dark.png)

### Writing and mobile

![NoteFlow focused editor](docs/screenshots/editor.png)

<img src="docs/screenshots/mobile.png" alt="NoteFlow mobile workspace at 390 pixels wide" width="390">

## Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | Vue 3 Composition API, Vite 6, Tailwind CSS 3, Lucide icons |
| Backend | Node.js, Express 4 |
| Persistence | SQLite via better-sqlite3; prepared statements, WAL, busy timeout |
| Request protection | Helmet, input validation, configurable CORS, API rate limiting |
| Verification | Vitest, Supertest, ESLint, Playwright-driven browser UAT |
| Automation | npm workspaces; GitHub Actions on push and pull request |

## Architecture

The Vue client calls a centralized fetch wrapper using relative `/api` URLs. Express validates requests and reads/writes SQLite with parameterized statements. Development uses Vite's proxy to port 3000; production uses one Express server for both API routes and the built frontend.

```text
Browser / Vue → /api → Express validation → prepared SQL → SQLite file
                    ↳ production static assets from client/dist
```

The database is created automatically at startup. Notes include ID, title, content, category, favorite status, and UTC creation/update timestamps. Indexes support category and update ordering. Only theme and view preferences use local storage; notes live in SQLite. See [architecture notes](docs/architecture.md).

## Installation and local use

Prerequisites: Git, **Node.js 22**, and npm. Node 22 is the version selected by CI and the Docker image; local browser UAT was run on Node 24. A native build toolchain may be needed if better-sqlite3 cannot use a prebuilt binary.

```sh
git clone https://github.com/json710/noteflow.git
cd noteflow
npm ci
npm run dev
```

Open the Vite URL, normally **http://localhost:5173**. The API runs on **http://localhost:3000**. On Windows PowerShell, use `npm.cmd` if execution policy blocks `npm`.

### Production build, locally

```sh
npm run build
npm start
```

Open **http://localhost:3000**. Check **/api/health** for API readiness. These commands run locally; they do not deploy.

### Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite and the API with watch mode |
| `npm run build` | Build the frontend |
| `npm start` | Serve the API and built frontend |
| `npm run lint` | Lint application code; exclude third-party AI skill tooling |
| `npm test` | Run all 5 backend test cases |
| `npm run seed` | Add one optional sample note each time; not required |

### Configuration

Set variables in your shell or hosting environment. **The app does not automatically load .env files.** The included [.env.example](.env.example) documents available settings and contains no secrets.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | Express HTTP port |
| `DATABASE_PATH` | `server/data/notes.db` | SQLite file location |
| `NODE_ENV` | unset | Set to `production` when appropriate |
| `ALLOWED_ORIGINS` | unset | Optional comma-separated cross-origin allowlist |

In development, the existing Vite proxy expects API port 3000. Keep that default unless you also configure the proxy. Back up the database before changing its path; do not commit local database files.

## API

Successful JSON responses use `{ success: true, data, message? }`; errors use `{ success: false, message }`. DELETE returns an empty 204 response.

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Health check |
| GET | `/api/notes` | List/search/filter/sort |
| GET | `/api/notes/stats` | Counts and category totals |
| GET | `/api/notes/:id` | Read one note |
| POST | `/api/notes` | Create |
| PUT | `/api/notes/:id` | Replace title/content/category |
| PATCH | `/api/notes/:id/favorite` | Set Boolean `is_favorite` |
| DELETE | `/api/notes/:id` | Permanently delete |

List parameters: `search`, `category`, `favorite=true|false`, and `sort=updated|newest|oldest|title-asc|title-desc`. Titles are trimmed and required (120-character maximum); content is optional (20,000-character maximum). The API limit is 300 requests per minute per client IP.

## Testing and acceptance

**70/70 UAT cases passed**, with distinct provenance:

- **TC-001–TC-062:** manually verified and approved by the project owner on 1 December 2026. This is user attestation, not agent-observed execution.
- **TC-063–TC-070:** executed through Playwright, real backend restarts, and isolated SQLite databases. Screenshots, API responses, console logs, and row snapshots are attached to the [stability report](docs/STABILITY_TEST_REPORT.md).
- Stability testing completed 50 create/edit/delete cycles twice. The authoritative run had zero unexpected JavaScript errors, no unintended sentinel-data changes, and median cycle times of 325 ms initially versus 327 ms at the end.
- The backend suite contains 5 tests covering CRUD, validation, filters/sorts/favorites/statistics, SQL-injection-shaped data, and file persistence.

See [consolidated UAT results](docs/UAT_REPORT.md) for all 70 IDs and evidence distinctions. Run `npm run lint`, `npm test`, and `npm run build` to reproduce the standard checks. [GitHub Actions](https://github.com/json710/noteflow/actions/workflows/ci.yml) runs `npm ci` and those checks on Node 22.

Optional browser evidence scripts are documented in [scripts/README.md](scripts/README.md). They reuse an existing Playwright/Edge installation; Playwright is not a new application dependency.

## Known limitations

- Shared unauthenticated data; no accounts, permissions, or private notebooks.
- Same-note concurrent edits are last-save-wins; no conflict resolution or live cross-tab synchronization.
- Explicit save only: no autosave or crash-recoverable draft store. Ambiguous post-write network failures are not covered by idempotency keys.
- Plain text only; no rich-text editing, attachments, trash, or undo after deletion.
- SQLite search case folding is primarily ASCII-aware.
- Backend-outage feedback occurs on the next request; some proxy errors have generic retry text.
- No complete accessibility certification, cross-browser/device matrix, or long-duration production load test is claimed.
- Docker build/volume behavior has not been executed in this environment.
- Detailed Railway logs and direct volume inspection require authenticated dashboard access. Hosted restart/redeployment persistence is **NOT VERIFIED**: Railway skipped the documentation-only push, so the unchanged test note did not prove survival across restart. All temporary test notes were cleaned up. See the [production report](docs/PRODUCTION_TEST_REPORT.md); local restart tests alone are not treated as hosted proof.

## Docker and deployment status

A [Dockerfile](Dockerfile) and [Compose configuration](docker-compose.yml) are provided:

```sh
docker compose up --build -d
```

Compose exposes port 3000 and stores SQLite in the `noteflow-data` volume. `docker compose down` retains the volume; `down -v` removes it. These instructions are supplied for reproducibility; Docker was unavailable for verification.

**Deployed on Railway:** [noteflow-server-production.up.railway.app](https://noteflow-server-production.up.railway.app). The owner configured the existing `noteflow-server` service as a single Docker service with `/app/data` mounted and `DATABASE_PATH=/app/data/notes.db`. Deployment authorization was granted on 2 December 2026. The public application, health endpoint, and actual browser CRUD/filter/sort flows passed hosted testing; Railway's GitHub integration reports the deployment as successful. Detailed build/runtime logs remain inaccessible without dashboard authentication. See [production results](docs/PRODUCTION_TEST_REPORT.md) for deployment identity, persistence evidence, cleanup, and limitations.

## Project layout

```text
client/src/             Vue UI and API client
client/public/          Static assets
server/src/             Express API, SQLite setup, startup and seed
server/tests/           Automated API tests
docs/                   UAT reports, screenshots and selected evidence
scripts/                Optional browser UAT and screenshot tools
.github/workflows/      CI
.github/skills/         Third-party design tooling, excluded from app linting
```

## Development Process

Codex assisted with implementation, refinement, testing, and documentation. The examples below use actual recorded project prompts. Refinements and automated checks were AI-assisted; the human contribution explicitly confirmed by the project owner is manual verification and approval of TC-001–TC-062. We do not attribute AI-authored changes to a human developer.

### 1. Refine the note-taking interface

- **Prompt:** “Transform NoteFlow into a premium, production-quality note-taking application inspired by Linear, Craft, and Notion.” The request also prohibited excessive gradients, shadows, generic purple styling, and unnecessary dependencies.
- **AI output:** A note-first layout, compact sidebar, focused editor, coordinated light/dark themes, responsive navigation, and keyboard shortcuts.
- **Modification / verification:** The AI-assisted refinement removed the oversized statistics-card layout, moved counts into navigation, replaced the purple styling with restrained green accents, and added explicit save state and focus management. Browser checks exercised CRUD, theme switching, responsive layouts, failure recovery, and keyboard paths. The owner subsequently confirmed the manual UAT results.
- **Reason:** Prioritize finding and writing notes over decorative dashboard elements, while retaining all existing API behavior and avoiding new application dependencies.

### 2. Correct CI lint scope without weakening application rules

- **Prompt:** “Exclude third-party AI skill scripts, including `.github/skills/**` and `.impeccable/**`, from application linting where appropriate.”
- **AI output:** Global ESLint exclusions for those tooling directories; existing application rules retained. Investigation also identified a separate GitHub Actions runtime deprecation warning.
- **Modification / verification:** Changes were limited to the ignore list and supported Actions versions. Third-party source was not edited, and checks confirmed application JavaScript still enforced `no-unused-vars` and `no-undef` as errors. Lint, backend tests, and the production build were run.
- **Reason:** Application linting should validate maintained application code, not require modifying bundled third-party design tools. Passing CI must not come from disabling checks.

### 3. Verify stability using executable evidence

- **Prompt:** “Perform the remaining NoteFlow UAT tests for Error Handling and Stability.” The request specified TC-063–TC-070, real browser interactions, backend control, and an isolated test database.
- **AI output:** A Playwright runner, screenshots, console/API logs, database snapshots, and a detailed stability report.
- **Modification / verification:** The first run exposed two harness issues: Tailwind's working directory and Windows signal-exit reporting. These were corrected and all eight cases were rerun, including another 50 CRUD cycles. The final run preserved sentinel records, reported zero unexpected JavaScript errors, and measured 325 ms versus 327 ms median cycle times.
- **Reason:** Protect existing notes and substantiate stability claims with observed behavior rather than source inspection or invented results. [Detailed evidence](docs/STABILITY_TEST_REPORT.md) retains the limitations and explains privacy redactions.

See the [development log](docs/ai-development-log.md), [UAT report](docs/UAT_REPORT.md), and [assignment requirements](docs/ASSIGNMENT_REQUIREMENTS.md) for provenance and scope.
