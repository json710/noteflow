# NoteFlow

A modern and intuitive note management system built with Vue 3, Express, and SQLite. Capture, organize, search, and revisit notes in a responsive workspace.

> **Shared public demo:** There is no authentication. Anyone who can access the application can read, modify, or delete every note. Do not enter sensitive or personal information.

## Features

- Create, read, edit, and permanently delete notes with confirmation and unsaved-change warnings.
- Search titles and content, filter by category or favorites, and sort by date or title.
- Dashboard counts from SQLite; grid and list views; light and dark themes with saved preferences.
- Accessible labels, keyboard navigation, dialogs, loading and error states, and notifications.

## Stack and architecture

Vue 3 Composition API, Vite, Tailwind CSS, Lucide icons, Node.js, Express, and better-sqlite3. The browser sends relative `/api` requests to Express; Express validates input and uses prepared statements to read and write SQLite. In production Express serves the built client as well. The only browser-stored data is the theme and view preference.

The `notes` table has an auto-incrementing integer ID, required title, content, category, Boolean favorite flag stored as 0/1, and UTC creation and update timestamps. Indexes support category filtering and update ordering. The database is created at startup; no example notes are inserted automatically.

## Getting started

Use Node.js 22 LTS and npm. From the project root:

```sh
npm install
npm run dev
```

Open the URL printed by Vite, normally http://localhost:5173. Vite proxies `/api` to port 3000. On Windows PowerShell, use `npm.cmd` if script execution policy blocks `npm`.

```sh
npm run build       # build client
npm start           # serve API and built client on port 3000
npm test            # automated tests
npm run lint        # ESLint
npm run seed        # optional: adds one sample note each time
```

Environment variables can be set in the hosting environment (the application does not automatically load `.env` files):

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port |
| `DATABASE_PATH` | `server/data/notes.db` | SQLite file path |
| `NODE_ENV` | unset | Set to `production` in production |
| `ALLOWED_ORIGINS` | unset | Optional comma-separated cross-origin allowlist |

## API

Responses use `{ success, data, message? }`; errors use `{ success: false, message }`. DELETE returns an empty 204 response. Note bodies accept `title`, `content`, and `category`; favorites accept a Boolean `is_favorite`.

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/health` | Health check |
| GET | `/api/notes` | List; optional `search`, `category`, `favorite=true|false`, `sort=updated|newest|oldest|title-asc|title-desc` |
| GET | `/api/notes/stats` | Counts and category totals |
| GET | `/api/notes/:id` | Fetch one note |
| POST | `/api/notes` | Create a note |
| PUT | `/api/notes/:id` | Replace editable fields |
| PATCH | `/api/notes/:id/favorite` | Set favorite status |
| DELETE | `/api/notes/:id` | Delete a note |

Categories are Personal, Work, Study, Ideas, and Uncategorized. Titles are trimmed and required (maximum 120 characters); content is optional (maximum 20,000 characters). Search uses SQLite's built-in case folding, which is primarily ASCII-aware.

## Docker

```sh
docker compose up --build -d
```

Visit http://localhost:3000. The named `noteflow-data` volume stores the database. `docker compose down` retains that volume; avoid `down -v` if you want to keep the notes. Docker was unavailable in the implementation environment, so the image and volume persistence still need verification.

## Railway deployment

1. Push the repository to GitHub and create a Railway project from it.
2. Use the included Dockerfile as the build configuration and attach a persistent volume mounted at `/app/data`.
3. Set `DATABASE_PATH=/app/data/notes.db` and `NODE_ENV=production`; Railway supplies `PORT`.
4. Generate a public domain and check `/api/health` and the application.
5. Create a non-sensitive test note, redeploy, and confirm it remains. A temporary filesystem is not persistent storage.

## Deployment and GitHub publishing

Deployment and GitHub publishing have not been performed yet; no live URL or screenshots are available. Before publishing, review the files for local data and credentials, create a repository named `noteflow`, add it as `origin`, and push the intended branch.

## Testing and limitations

The API suite uses in-memory SQLite and a temporary file to exercise CRUD, validation, filters, favorites, statistics, SQL injection handling, and persistence. See [testing notes](docs/testing.md) for the actual execution record. GitHub Actions runs npm ci, lint, tests, and build; it has not yet run on GitHub.

Known limitations: this is a shared, unauthenticated application; concurrent edits are last-write-wins; search case folding is limited by SQLite; frontend component and browser accessibility tests and Docker deployment verification remain to be completed. A future improvement would add authentication and per-user data isolation before handling private notes.

## Development process

This implementation was generated by Codex in response to an assessment brief that specified Vue, Express, SQLite, validation, tests, and deployment preparation. Codex produced the API, interface, and project configuration, then ran the commands recorded in [testing notes](docs/testing.md). A human developer has not yet independently reviewed or verified these decisions. Further genuine prompts, developer changes, and verification can be recorded in [the AI development log](docs/ai-development-log.md); do not present unperformed review as completed.

## Project layout

```text
client/        Vue application and Vite configuration
server/src/    Express application, SQLite setup, startup, seed
server/tests/  API tests
docs/          Testing and development records
.github/       CI workflow
Dockerfile     Production container
```

Author: developer information to be added by the repository owner.
