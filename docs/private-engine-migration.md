# Workspace separation and private engine migration

## Phase 1: behavior-preserving extraction

ace.html is the markup shell. workspace-auth.js, workspace.css and workspace-legacy.js are exact extractions of the former inline blocks, retaining classic-script evaluation order and global bindings. The early startup style and script stay inline to avoid a flash of unauthenticated UI. The legacy module is intentionally not split at arbitrary line offsets: many declarations and callbacks share global state and function hoisting. Follow-up work should isolate UI state, weather intake, charts and export adapters with tests before migrating calculations.

The new asset query versions use the first 12 characters of the Git blob SHA-1. After editing these assets, update the references in ace.html using the maintenance script; the regression helper verifies the content hashes and reconstructs the extracted source for the existing tests. No calculation changes are intended.

## Phase 2: separate the proprietary engine

Current production is a static, client-computed application. The public repository and browser assets expose calculation implementations, including engine.js, climate-study.js, adaptive-climate.js, design-weather.js, scientific-report.js, analysis-worker.js, legacy calculation functions and parts of dashboard.js/local-review.js. A Worker relay is not a private analysis backend. The optional local Node server is not a production authenticated API.

Target:
- Private source repository for engineering rules, methods, tests, report logic and server deployment pipeline.
- Public web interface or static assets deployed from a private source repository. Only UI, chart presentation, authentication and typed API client are sent to browsers.
- Cloudflare Worker executes private compiled engineering code. It validates Firebase ID tokens, authorization, input schema and sizes; enforces per-user quotas and timeouts; returns bounded results, never code, private method tables or internal traces.
- D1 is optional for analysis metadata, quotas and configuration; R2 is optional private storage for authorized reference data or explicitly saved reports. Neither is a runtime. Do not persist uploaded weather files by default; avoid public bucket URLs.
- Keep existing weather-provider relay isolated. No provider mirroring, altered download rights or paid resource provisioning without approval.
- Maintain all eleven tabs, exports, units, climate classifications and existing engineering validation. Local optional AI review can remain client-side if it uses only approved result fields, not proprietary rules.

Proposed endpoints, not implemented: POST /v1/analyze, POST /v1/study, POST /v1/report, GET /health. Define a versioned result DTO, input limits and a data-minimization contract. Reanalysis should use bounded inputs or short-lived account-scoped state with deletion, not raw file persistence by default. Browser must not have a fallback to private algorithm bundles in production. Report requests should produce validated result data or server-generated output; browser printing from a sanitized report model is acceptable. Remove legacy calculation paths only after feature and numerical parity.

## Release gates

1. Freeze a private backup and decide hosting before changing current repository visibility. GitHub public forks and existing clones cannot be recalled. Removing files in a later commit does not remove earlier public history. A fresh frontend-only repository is preferred if a public repository is desired. GitHub Pages may unpublish on visibility change; migrate hosting/DNS first and verify rollback. Do not rewrite public history or change visibility without a coordinated cutover.
2. Benchmark full 8760/8784-hour analyses in a staging Worker with CPU, wall time, memory and response size measurement across hot-humid, hot-dry, marine, continental and polar climates. Workers Free has a 10 ms CPU limit per invocation; do not assume full numerical analysis fits. Confirm budget and account plan, cap CPU and requests before production. Consider a different private compute runtime if necessary.
3. Update privacy notice and obtain appropriate authorization before switching previously local EPW calculations to server processing. Do not log EPW, credentials, filenames or raw project identifiers.
4. Compare results against the existing engine/atlas/report regression tests, reference psychrometric states and approved station fixtures. Run authentication, cross-user isolation, CORS, malformed input, quota, error, cancellation, mobile and PDF/CSV end-to-end tests. Verify public build allowlist and deployed site contain no protected source, source maps, test fixtures containing internal logic, or private reference data.
5. Deploy staging then cut over using versioned backend and explicit rollback. Never switch to an exposed browser-side algorithm fallback if a backend request fails. Document residual reverse-engineering risk through black-box queries and rate-limit appropriately.

This PR performs phase 1 only. No private repository, backend Worker, database, bucket, visibility change or production cutover is created by this refactor.
