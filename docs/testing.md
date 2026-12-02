# Testing record

## Final local checks — 1 December 2026

- `npm run lint`: PASS; no lint diagnostics.
- `npm test`: PASS; 5/5 backend tests in one file, using isolated in-memory/temporary SQLite.
- `npm run build`: PASS; production Vite bundle created (1,561 modules transformed).
- Captured output: [submission-checks.txt](submission-checks.txt). The absolute workspace path is replaced with `<PROJECT>` for privacy; results are unchanged.

## Acceptance and browser evidence

- TC-001–TC-062: manually verified and explicitly approved by the project owner. Case-specific execution artifacts were not supplied; this is user-confirmed acceptance, not agent-observed testing.
- TC-063–TC-070: PASS through actual Playwright interactions, isolated backend control, and file-backed SQLite. The suite ran twice with 50 complete CRUD cycles per run. See [stability report](STABILITY_TEST_REPORT.md) and [consolidated UAT](UAT_REPORT.md).
- Light, dark, editor, and mobile submission screenshots: actual browser captures with synthetic, intercepted data. They do not constitute manual UAT evidence.
- GitHub Actions repeats installation, lint, tests, and build on Node 22. See [the workflow runs](https://github.com/json710/noteflow/actions/workflows/ci.yml) and the final delivery's exact commit/run link.

## Not claimed

- No Docker build/volume lifecycle test; Docker is unavailable here.
- Hosted HTTPS, health, CRUD, filters, sorting, and responsive checks are now recorded in [PRODUCTION_TEST_REPORT.md](PRODUCTION_TEST_REPORT.md). Hosted redeployment persistence has its own explicit status there.
- Final production checkpoint: CI passed for `c5b8862`; Railway skipped redeployment for unchanged watched paths. Test note ID 6 was unchanged and then deleted. Hosted persistence across restart remains NOT VERIFIED; no prior test suites were rerun for documentation-only checkpoint completion.
- No dedicated frontend component-test suite, complete accessibility certification, physical-device/browser matrix, or long-duration production-load test.
- The original assignment was reviewed in [submission readiness](SUBMISSION_READINESS.md); the owner subsequently authorized and initiated Railway deployment. Its public URL is verified. Individual manual test definitions remain unavailable.
