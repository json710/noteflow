# Optional browser verification tools

These scripts use an existing Playwright installation and Microsoft Edge. They do not add a dependency to the application or run in the standard CI test suite.

Set `NOTEFLOW_PLAYWRIGHT` to your existing Playwright module path, or omit it if `playwright` already resolves normally. Run commands from the repository root.

## Stability UAT

```sh
node scripts/stability-uat.mjs
```

Creates a new temporary SQLite database, launches the existing backend and frontend on separate local ports, and runs TC-063–070 in real browser pages. Each run performs 50 create/edit/delete cycles while retaining the actual API rate limit. Evidence is saved under a timestamped directory in `docs/stability-evidence/`. Test services shut down; the temporary test database is retained for inspection. Normal application notes are not used.

Generated raw evidence can contain absolute local paths. Before publishing, redact those paths and disclose the redaction without altering measurements, results, or timestamps. The submitted authoritative evidence has already undergone that privacy review.

## Submission screenshots

```sh
node scripts/capture-submission.mjs
```

Starts a temporary frontend preview (or uses `NOTEFLOW_PREVIEW_URL` when specified), supplies synthetic sample notes by intercepting API requests in an isolated browser context, and captures light, dark, mobile, and editor views into `docs/screenshots/`. Non-GET API requests are blocked, so the screenshot fixture cannot write to the backend database. The temporary browser and preview are closed afterward.

Screenshots illustrate the existing UI; they are not UAT execution evidence.

## Hosted verification (explicit authorization required)

- `node scripts/production-uat.mjs`: real browser operations on the existing Railway app, using uniquely prefixed owned notes; saves production evidence and retains a persistence sentinel.
- `node scripts/cleanup-production-uat.mjs <results.json>`: removes only the remaining notes in that run's ownership manifest, after exact title/content checks.
- `node scripts/production-persistence.mjs prepare`: records a new browser-created sentinel and the current Railway deployment identity.
- `node scripts/production-persistence.mjs verify <commit-SHA>`: requires a distinct successful Railway deployment for that exact SHA, compares the sentinel through API and UI, then deletes it.

These are not CI jobs and must not run casually against production. They require the same existing Playwright/Edge setup described above. They never create a Railway service, bypass authentication, or delete unrelated notes.
