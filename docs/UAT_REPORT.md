# NoteFlow — Consolidated UAT Report

Date: **1 December 2026**. Result: **70 PASS / 0 FAIL / 0 BLOCKED / 0 NOT TESTED**, based on the two evidence sources explicitly separated below.

## Acceptance and evidence provenance

| Scope | Count | Result | Evidence source |
| --- | ---: | --- | --- |
| TC-001–TC-062 | 62 | PASS, manually confirmed | Project owner's explicit statement: “TC-001–TC-062: Manually verified and approved by me.” |
| TC-063–TC-070 | 8 | PASS, automation observed | Playwright UI interactions, isolated SQLite, real backend restart control, API responses, screenshots, and console evidence |
| Total | 70 | PASS | Mixed provenance; not 70 automated cases |

The project owner explicitly reported that all 70 cases passed and authorized final submission preparation. Manual results are recorded as that person's attestation, **not** as tests executed or independently witnessed by Codex. The exact definitions, steps, and screenshots for TC-001–TC-062 were not provided in the current conversation or repository; they are not reconstructed or invented here.

Automation ran against application revision `203eb81`. Final submission changes are documentation, curated screenshots, optional test tooling, ignore rules, and evidence cleanup; application source and behavior remain unchanged.

## Automated error handling and stability

| ID | Case | Status | Observed result |
| --- | --- | --- | --- |
| TC-063 | Backend outage | PASS — automated | Error displayed; frontend remained functional |
| TC-064 | Backend recovery | PASS — automated | Retry reloaded notes; new save succeeded |
| TC-065 | Save failure and retry | PASS — automated | Title/content preserved; retry created exactly one row |
| TC-066 | Restart persistence | PASS — automated | Three rows identical after restart; integrity check OK |
| TC-067 | Two tabs | PASS — automated | Concurrent independent writes succeeded; existing last-save-wins behavior verified |
| TC-068 | Console stability | PASS — automated | Zero unexpected console errors or page exceptions |
| TC-069 | 50 CRUD cycles | PASS — automated | 50/50 cycles; no duplicate IDs or sentinel changes; 325→327 ms median |
| TC-070 | Shared Demo notice | PASS — automated | Read/change/delete disclosure verified on desktop and mobile |

The [detailed stability report](STABILITY_TEST_REPORT.md) contains expected versus actual results, limitations, and per-case evidence links. The authoritative [machine-readable results](stability-evidence/2026-12-01T11-23-00-245Z/results.json) and [API responses](stability-evidence/2026-12-01T11-23-00-245Z/api-responses.json) are retained.

Both full stability runs completed 50 create/edit/delete cycles, totaling 100 cycles. The final run alone satisfies TC-069's 50-cycle requirement. Two test-harness issues were corrected and the entire suite rerun; no application bug was confirmed. Expected simulated network failures are distinguished from unexpected application errors in the detailed report.

## Manual case register

Every case below has the same evidence source: the project owner's explicit approval on 1 December 2026. Case-specific descriptions and execution artifacts are unavailable; the PASS labels must not be interpreted as independently observed automation.

| ID | Status | Verification provenance |
| --- | --- | --- |
| TC-001 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-002 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-003 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-004 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-005 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-006 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-007 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-008 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-009 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-010 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-011 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-012 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-013 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-014 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-015 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-016 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-017 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-018 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-019 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-020 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-021 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-022 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-023 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-024 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-025 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-026 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-027 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-028 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-029 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-030 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-031 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-032 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-033 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-034 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-035 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-036 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-037 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-038 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-039 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-040 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-041 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-042 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-043 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-044 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-045 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-046 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-047 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-048 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-049 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-050 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-051 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-052 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-053 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-054 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-055 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-056 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-057 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-058 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-059 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-060 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-061 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |
| TC-062 | PASS — user-confirmed | Manual; case definition and execution artifacts not supplied |

## Additional verification

- The existing Vitest/Supertest suite contains 5 backend test cases, distinct from the 70 UAT IDs.
- Standard finalization gates are `npm run lint`, `npm test`, and `npm run build`.
- [CI](https://github.com/json710/noteflow/actions/workflows/ci.yml) repeats installation and standard gates on Node 22. See the exact final commit's run, not an earlier commit's badge, for submission CI status.
- Screenshot sample notes are synthetic browser-only data and are **not** acceptance evidence for manual cases.
- Those UAT runs preceded deployment. The owner subsequently authorized Railway deployment on 2 December 2026; see [additional hosted verification](PRODUCTION_TEST_REPORT.md). Local UAT evidence is not relabeled as production evidence.

## Scope limitations

User-confirmed UAT acceptance is not a substitute for assignment traceability. The supplied brief's mandatory deployment/live-URL requirement is now supported by separate [hosted test evidence](PRODUCTION_TEST_REPORT.md). Individual manual test definitions remain unavailable. Local Compose execution, full accessibility certification, other browser engines, and long-duration/high-concurrency behavior remain unverified; hosted persistence is reported separately.
