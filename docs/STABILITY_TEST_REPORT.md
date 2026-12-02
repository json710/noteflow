# NoteFlow — Error Handling and Stability UAT

## Result

**TC-063–TC-070: 8 PASS, 0 FAIL, 0 BLOCKED, 0 NOT TESTED.**

Executed on 1 December 2026 against checkout `203eb81` using real Playwright-driven browser interactions, real Express server processes, and a dedicated file-backed SQLite database. No application-source changes were needed. No commits, pushes, or deployments were performed for this task.

The authoritative rerun started at **19:23:00 MYT (11:23:00 UTC)** and completed service cleanup at approximately **19:25:45 MYT**. Final lint, automated tests, and build ran afterward at approximately **19:26 MYT**.

Publication note: personal absolute paths in this report and the published evidence are replaced with `<ISOLATED_TEST_DIR>` and `<PROJECT>`. Timestamps, test results, response bodies, screenshots, and metrics are unchanged. These redactions do not represent a new test execution.

## Environment and isolation

| Item | Value |
| --- | --- |
| Browser | Headless Microsoft Edge / Chromium 158.0.4370.45, driven by the host's existing Playwright installation |
| Runtime | Node.js v24.13.1 on Windows |
| Frontend under test | Existing Vue app served by Vite at `http://127.0.0.1:53447` |
| Backend under test | Actual `server/src/server.js`, on `http://127.0.0.1:53446` |
| Isolated database | `<ISOLATED_TEST_DIR>/stability.db` |
| Viewports | 1440×1000; 390×844 for the Shared Demo notice |
| Normal services | Ports 3000 and 5173 were never stopped or redirected |
| UI settings | Light theme; reduced motion for deterministic interaction timing |
| API rate limit | Existing 300 requests/minute limit remained enabled and unchanged |

The test database was generated in a new temporary directory and asserted empty before testing. All UAT writes went to it. The normal database was neither copied nor queried for note content. A separate browser context and separate application ports prevented interference with the user's manual tests.

The only mocked API response was the deliberate **TC-065 POST failure (HTTP 503)**. Its retry reached the real backend and SQLite. All other CRUD operations used actual browser controls and the real backend. SQLite read-only queries independently checked stored values and record counts; they did not create or modify test data.

## Test case results

Evidence paths below refer to the authoritative [rerun evidence directory](./stability-evidence/2026-12-01T11-23-00-245Z/). Raw [results](./stability-evidence/2026-12-01T11-23-00-245Z/results.json), [API responses](./stability-evidence/2026-12-01T11-23-00-245Z/api-responses.json), [console entries](./stability-evidence/2026-12-01T11-23-00-245Z/console.json), and [service events](./stability-evidence/2026-12-01T11-23-00-245Z/service-events.json) preserve timestamps and case IDs.

| ID | Expected result | Actual result | Status | Evidence | Bugs / fixes / retest |
| --- | --- | --- | --- | --- | --- |
| TC-063 | Stopping the backend produces a clear error without crashing the running frontend. | Stopped isolated backend PID 12484 and confirmed exit by SIGTERM. Changing the sort control issued real requests; Vite returned 500 for notes and statistics because the backend refused the connection. UI displayed **“Your notes couldn’t load”**, **“Something went wrong. Please try again.”**, and a **Try again** button. New note remained enabled; no JavaScript exception occurred. | **PASS** | [Outage screenshot](./stability-evidence/2026-12-01T11-23-00-245Z/TC-063-backend-stopped.png); service exit and API 500 entries. | No application bug. Initial harness exit metadata was corrected to recognize signal-based termination; rerun confirms `backendExited: true`. |
| TC-064 | Restarting the backend lets notes reload and normal functionality resume. | Started backend PID 34684 on the same isolated port/database. Clicked **Try again**, reloaded the existing note, then created a new recovery note through the UI (HTTP 201, persisted ID 2). Original content remained intact. | **PASS** | [Recovery screenshot](./stability-evidence/2026-12-01T11-23-00-245Z/TC-064-backend-recovered.png); POST response and service restart entries. | No application bug or fix required. Passed initial run and corrected rerun. |
| TC-065 | Failed saves preserve unsaved title/content and permit retry. | Filled a new title and multiline Unicode content, intercepted the save with a deliberate HTTP 503, and verified exact field preservation plus zero inserted rows. Removed interception and clicked **Save note** again. Real backend returned 201 and exactly one row contained the original title/content. | **PASS** | [Failed-save draft](./stability-evidence/2026-12-01T11-23-00-245Z/TC-065-save-failure-preserves-draft.png); [successful retry](./stability-evidence/2026-12-01T11-23-00-245Z/TC-065-retry-saved.png); POST 503 and POST 201 bodies. | No application bug or fix required. Passed both runs. |
| TC-066 | Saved notes survive application-server restart in SQLite. | Snapshotted all three saved rows, stopped PID 34684, started PID 8956 using the same database file, and reloaded the browser. All fields in all three rows—including IDs and timestamps—matched exactly. Reopened the sentinel note through the UI and verified multiline/Unicode content. SQLite `integrity_check` returned `ok`. | **PASS** | [Reopened note](./stability-evidence/2026-12-01T11-23-00-245Z/TC-066-persisted-content-after-restart.png); [before/after row snapshots](./stability-evidence/2026-12-01T11-23-00-245Z/TC-066-database-snapshots.json). | No application bug or fix required. Passed both runs. |
| TC-067 | Two tabs can perform operations without crashes or unexpected corruption. | Opened two pages in one browser context. Concurrently created independent notes in A and B, verified exactly one row for each, and refreshed both tabs. Opened the same note in both; saved A's change followed by B's change and verified the documented last-save-wins result. Deleted each tab's test note; sentinel content remained intact. Neither tab emitted a JavaScript exception. | **PASS** | [Tab A](./stability-evidence/2026-12-01T11-23-00-245Z/TC-067-tab-A.png); [Tab B](./stability-evidence/2026-12-01T11-23-00-245Z/TC-067-tab-B.png); tab-labeled network and console entries. | No corruption bug found. Last-save-wins and lack of live cross-tab refresh remain existing limitations, not newly added behavior. Passed both runs. |
| TC-068 | No unexpected JavaScript errors or unhandled exceptions during normal operations. | Captured console and `pageerror` events in both tabs throughout setup, failure recovery, CRUD, restarts, and all 50 cycles. **0 page errors; 0 unexpected console errors.** Exactly 3 console resource errors corresponded to deliberate simulations: two outage 500s and one save 503. | **PASS** | [Console log](./stability-evidence/2026-12-01T11-23-00-245Z/console.json); `pageErrors: []` in results; matching network entries. | No application bug or fix required. Passed both runs. |
| TC-069 | At least 50 create/edit/delete cycles without crashes, duplicates, unintended loss, or significant degradation. | Completed **50 full UI cycles / 150 successful mutations**, producing 50 unique IDs. After each create, checked exact title/content and baseline+1 row count. After each edit, checked the new title/content and single row. After each delete, compared the complete database contents with the original three-row sentinel baseline. All matched; final SQLite integrity was `ok`. Early/late median active cycle times were **325 ms / 327 ms**. | **PASS** | [Cycle 1](./stability-evidence/2026-12-01T11-23-00-245Z/TC-069-cycle-01.png); [cycle 25](./stability-evidence/2026-12-01T11-23-00-245Z/TC-069-cycle-25.png); [cycle 50](./stability-evidence/2026-12-01T11-23-00-245Z/TC-069-cycle-50.png); 50 cycle records and all response bodies. | No application bug or fix required. Initial run also completed 50 cycles; authoritative rerun repeated all 50. |
| TC-070 | Shared Demo notice clearly explains that anyone with access can read, modify, or delete notes. | Verified the visible notice on desktop and mobile: **“This is a shared demo. Anyone with access can read, change, or delete notes. Please keep sensitive information out.”** It remained readable at 390px with no horizontal overflow. “Change” communicates modification explicitly. | **PASS** | [Desktop notice](./stability-evidence/2026-12-01T11-23-00-245Z/TC-070-notice-desktop.png); [mobile notice](./stability-evidence/2026-12-01T11-23-00-245Z/TC-070-notice-mobile.png). | No application bug or fix required. Passed both runs. |

## Stability measurements and acceptance criterion

- Final stress run: **150.398 seconds**, with a minimum 3-second start-to-start interval per cycle to respect the unchanged rate limiter. UI operation timings exclude this intentional pacing delay.
- First 10 cycles: median **325 ms**. Last 10: median **327 ms** (approximately **+0.6%**).
- Harness criterion, set before running: late median must not exceed `max(2 × early median, early median + 500 ms)`. For this run the limit was **825 ms**; actual late median was **327 ms**.
- TC-069 network evidence: **50 POST/201**, **50 PUT/200**, **50 DELETE/204**, and **302 GET/200** responses. No 4xx/5xx responses occurred during the stress test; no rate-limit bypass was used.
- Three sentinel rows were compared in full after every deletion. Their content, IDs, categories, favorite flags, and timestamps were unchanged.
- Initial full run also passed 50 cycles: **325 ms → 322 ms**. Across both runs, **100 complete cycles / 300 stress mutations** were executed, each run using its own new isolated database.

These are bounded local stability measurements, not a production-load benchmark or a long-duration memory-leak assessment.

## Expected failures versus unexpected errors

| Observation | Classification | Reason |
| --- | --- | --- |
| Connection refused from Vite to isolated backend, TC-063 | Expected | The actual backend process was intentionally stopped. |
| Two browser resource errors, HTTP 500, TC-063 | Expected | The two failing proxied requests were note list and statistics. |
| One resource error, HTTP 503, TC-065 | Expected | Playwright deliberately failed the POST before it reached SQLite. |
| Vite connecting/connected messages | Normal development diagnostics | These accompany navigation and reload, not application faults. |
| JavaScript `pageerror` / unhandled exception events | None observed | Both browser tabs were monitored through the complete run. |
| Unexpected console errors outside simulations | None observed | Final captured error entries all carry explicit simulation tags. |

## Bugs discovered, fixes applied, and retests

**No confirmed application bug was found in these eight cases.** Application UI, features, APIs, database logic, dependencies, and CI configuration were left unchanged by this UAT task.

Two **test-harness issues**, not product defects, were found during the initial run:

1. **Tailwind working-directory mismatch.** Launching Vite programmatically from the repository root produced a missing-content configuration warning. Updated the runner to change its working directory to `client/`, matching the existing workspace dev command. The authoritative full rerun emitted no such warning and uses the existing UI configuration.
2. **Windows signal-exit evidence field.** The first run checked only a numeric exit code, so `backendExited` was recorded as false when the child had actually exited with SIGTERM and a null numeric code. Service exit events and refused connections already proved the outage. Corrected the field to recognize `signalCode` as well; the rerun reports `backendExited: true`, `exitCode: null`, `signalCode: SIGTERM`.

The original run is retained locally; only the authoritative corrected rerun is included in the submission:

- Initial run (retained locally; excluded from the submission snapshot): all eight behavioral cases passed; styling warning and erroneous process-exit field limit its evidence quality.
- [Authoritative corrected rerun](./stability-evidence/2026-12-01T11-23-00-245Z/results.json): all eight cases passed; all 50 cycles repeated.

## Automated validation after UAT

| Command | Result |
| --- | --- |
| `npm.cmd run lint` | PASS, exit 0; no lint diagnostics |
| `npm.cmd test` | PASS, 1 test file, 5/5 tests |
| `npm.cmd run build` | PASS; Vite production build completed, 1,561 modules transformed |

The captured [validation output](./stability-evidence/2026-12-01T11-23-00-245Z/verification.txt) is from the post-UAT run. No check was disabled or bypassed.

## Restoration and retained artifacts

- Isolated browser context, frontend server, and backend server were stopped. Final connection attempts to isolated ports **53446/53447** failed, as expected after shutdown.
- Normal backend `http://localhost:3000/api/health` and normal frontend `http://localhost:5173` returned **HTTP 200 before and after testing**, with another successful check after automated validation.
- The user's normal running services and notes were not interrupted. No restoration of their data was necessary.
- Temporary test databases remain only at the recorded temporary paths for forensic review; they are not staged or published. Evidence contains only synthetic UAT note data.
- Changes for this task consist of this report, its evidence, and the reusable [UAT runner](../scripts/stability-uat.mjs). No application-source diff was present at completion.
- **No commit, push, or deployment was performed.**

## Remaining limitations

1. Same-note cross-tab editing is **last-save-wins**. There is no conflict detection, merge, or automatic cross-tab refresh. Refresh was used to retrieve changes made by another tab; this report does not claim real-time collaboration safety.
2. Backend outage feedback appears on the next attempted API request; there is no continuous connectivity monitor. In the Vite proxy case, the heading and retry action are clear, but the supporting error text is generic rather than explicitly naming backend unavailability.
3. TC-065 verifies a definite pre-write HTTP 503. It does not test an ambiguous failure where a write commits but its response is lost; create requests have no idempotency-key mechanism, so duplicate prevention for that separate scenario is not certified.
4. Process restarts and SQLite persistence were exercised locally. OS reboot, disk-full conditions, damaged databases, container-volume behavior, and host deployment recovery were not tested.
5. Browser UAT used Edge/Chromium on Windows. Safari, Firefox, physical mobile devices, assistive technology, and long-duration/high-concurrency load were outside these cases. The mobile notice check used an emulated viewport.
6. Runtime here was Node 24; the CI workflow selects Node 22. This task does not claim a fresh Node 22 run or GitHub Actions verification.

## Reproduction

Use an existing compatible Playwright installation and installed Microsoft Edge. This task reused the host runtime and added no package dependency. From the repository root, in PowerShell:

```powershell
$env:NOTEFLOW_PLAYWRIGHT = '<EXISTING_PLAYWRIGHT_MODULE>'
node scripts/stability-uat.mjs
```

On another machine, set the variable to its existing Playwright module (or omit it if `playwright` is already resolvable). Each invocation allocates new ports and a fresh temporary database, saves timestamped evidence, shuts down its own services, and leaves normal ports alone. The 50-cycle run takes roughly three minutes. Inspect the generated results rather than assuming a rerun passed.
