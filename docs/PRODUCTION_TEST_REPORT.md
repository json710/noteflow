# NoteFlow — Hosted Production Verification

Date: **2 December 2026**. Live URL: **https://noteflow-server-production.up.railway.app**.

## Deployment and authorization

The owner authorized deployment and configured the existing Railway service `noteflow-server`, source branch `main`, single Docker-service architecture, `/app/data` volume mount, `DATABASE_PATH=/app/data/notes.db`, `NODE_ENV=production`, and Wait for CI. Configuration is owner-supplied unless independently verified below. No extra Railway service was created, no UI was redesigned, and no application feature was added.

Initial verified GitHub commit: `45700e77200712437c1aa93d8f88c21d3b0e79de`. Its [CI run passed](https://github.com/json710/noteflow/actions/runs/46847736110).

Railway's GitHub integration reported deployment **8221558201** in `shimmering-caring / production` for that exact commit. Its history includes in-progress/failure/success transitions, with latest success at **2026-12-02T09:18:57Z**, reported by `railway-app[bot]`. [Public status source](https://api.github.com/repos/json710/noteflow/deployments/8221558201/statuses).

- **Public deployment: PASS.** Root HTTPS and `/api/health` returned 200; health returned `{"success":true,"data":{"status":"ok"}}`. Browser TLS validation was enabled.
- **Detailed Railway build/runtime logs: BLOCKED.** Dashboard requests required authentication. Successful deployment is evidenced by Railway's GitHub status and working public application, not by an invented log review.
- **Initial availability issue:** root and health initially returned Railway 502 “Application failed to respond.” A subsequent check at approximately 09:21 UTC returned 200. No code/configuration change was made by the agent to clear it. The exact cause cannot be determined without logs; it is not attributed to a port or volume-permission defect.

## Actual production browser tests

Browser: Microsoft Edge/Chromium 158.0.4370.45 via Playwright. Run: `2026-12-02T09-24-10-489Z`. These were **real hosted API/database operations**, not intercepted or mocked responses.

| Check | Result | Actual observation |
| --- | --- | --- |
| Public HTTPS and API health | PASS | Both 200; valid browser TLS connection; health status `ok` |
| Create/read/edit | PASS | Created IDs 2, 3, 4; reopened and edited ID 2; exact multiline Unicode content and changed category verified |
| Search | PASS | Unique run prefix scoped tests; content-only needle returned the expected single note |
| Categories | PASS | Study filter returned only the test note moved into Study |
| Favorites | PASS | Starred the test note, verified Favorites filter, then unstarred and verified it left the results |
| Sorting | PASS | Title ascending/descending, newest/oldest, and last-edited orders checked against actual test-note titles and mutation order |
| Delete confirmation | PASS | Cancel kept the note; confirmed deletes returned 204 for IDs 2, 3, 4 |
| Themes and layouts | PASS | Light/dark, grid/list, 1440×1000 desktop, 768×1024 tablet, and 390×844 mobile; no horizontal overflow; mobile navigation opened/closed with inert background |
| Browser/API errors | PASS | 0 unexpected console errors, 0 page exceptions, 0 API error responses during the successful production run |
| Existing data safety | PASS | Existing note ID retained; no pre-existing note was edited/deleted; unrelated content omitted from evidence |
| Hosted persistence across redeployment | PENDING | A separate sentinel is saved before the authorized GitHub-triggered redeployment; result will be added only after a distinct successful Railway deployment is verified |

Evidence: [results](production-evidence/2026-12-02T09-24-10-489Z/results.json), [API records](production-evidence/2026-12-02T09-24-10-489Z/api-responses.json), [console](production-evidence/2026-12-02T09-24-10-489Z/console.json), [desktop](production-evidence/2026-12-02T09-24-10-489Z/desktop-light.png), [mobile](production-evidence/2026-12-02T09-24-10-489Z/responsive-390.png), [category filter](production-evidence/2026-12-02T09-24-10-489Z/category-filter.png), [favorites](production-evidence/2026-12-02T09-24-10-489Z/favorites.png).

## Cleanup and persistence chronology

IDs 2–4 were deleted during the browser suite. ID 5 was initially retained for a manual restart, then deleted after dashboard access remained unavailable; [cleanup evidence](production-evidence/2026-12-02T09-24-10-489Z/cleanup.json) confirms 204 followed by 404 and no remaining notes for that run prefix. That run's `BLOCKED` persistence result is preserved as historical evidence, not overwritten.

Public Railway deployment metadata was subsequently discovered through GitHub. A new, distinct sentinel **ID 6** was created through the browser for a controlled, GitHub-triggered redeployment. [Before-state and prior deployment identity](production-evidence/persistence-before.json) and [screenshot](production-evidence/persistence-before.png) are retained. Verification must compare every stored field after a newer Railway deployment for the pushed SHA reports success, then remove only ID 6. A normal refresh alone is not accepted as restart proof.

## Bugs, fixes, and limitations

- No confirmed application defect was found during hosted functional testing; no production code fix was applied.
- Detailed logs and direct filesystem/volume ownership inspection remain BLOCKED by Railway authentication. The configured mount path is owner-reported, not a claim of shell inspection inside the container.
- Cross-tab last-save-wins, lack of access isolation, explicit-save behavior, ASCII-oriented SQLite search, and existing documented limits remain unchanged.
- These checks cover one browser engine and emulated viewport sizes, not physical mobile devices or a production load test. Local 50-cycle UAT is not presented as hosted load testing.
- Pre-existing note bodies are not published. Only uniquely named test notes are mutated; cleanup is guarded by owned IDs and exact title/content comparisons.

## Final delivery gates

The final delivery must include lint, all automated tests, production build, exact-final-commit GitHub Actions, Railway status, and the hosted persistence outcome. Inaccessible checks remain explicitly BLOCKED or NOT VERIFIED. This report is updated when the redeployment check finishes; deployment authorization is no longer a blocker.
