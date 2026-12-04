# Validation and independent review — 2026-12-04

## Commands and observed results

- `npm test`: 22 passed across 4 files (original suite: 8 tests).
- `npm run typecheck`: passed after correcting a MapLibre expression type.
- `npm run build`: passed; MapLibre increases the main bundle to about 1.32 MB before compression, with a Vite chunk-size warning. Lazy loading is pending.
- `npm run format:check`: initially failed on 9 changed files; `npm run format` and targeted Prettier formatting corrected them; final check passed.
- `npx playwright test`: 3 passed in 10.7 seconds using installed Edge. Covers starter/connection faults, reset, Navapur selection, no-WebGL fallback, and delayed old-response protection. Initial sandbox execution did not finish; stopped and reran with authorized escalation.
- `npm audit --omit=dev`: 0 known production dependency vulnerabilities reported by npm. This is an advisory check, not a complete security audit.

## Review agent

### Follow-up: Vite MapLibre worker resolution

The owner reported a missing `node_modules/.vite/deps/maplibre-gl-worker.mjs` during `npm run dev`. Fixed by importing `maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url` and calling `setWorkerUrl` before creating a map, following the Vite example at https://openfreemap.org/quick_start/. Added Vite client import types. Production output now includes `dist/assets/maplibre-gl-worker-tRN_3h0l.js`.

Verification: `npm run typecheck` and `npm run build` passed (existing bundle-size warning remains). Added worker response regression test. `npx playwright test` initially found the owner's running server on port 5173; added explicit opt-in reuse via `INFRATWIN_TEST_REUSE_SERVER=1`, then ran all four browser tests against that server: **4 passed in 5.5 seconds**. Worker response was successful JavaScript. No user server was stopped and no dependency reinstall/cache deletion was required.

Independent read-only review found stale UI response commits, malformed versioned API requests falling through to legacy parsing, and canonical/engine fault validation bypasses. Fixed each and added regression coverage. Second review confirmed fixes and found premature ENERGIZED map colors when results were absent; fixed with UNKNOWN state and neutral coloring. Map recreating on result changes remains a usability limitation.

## Hand-calculated domain checks

- Starter F-02: 100 + 250 = 350 affected; 500 - 350 = 150 energized; 150/500 × 100 = 30% availability; one critical site.
- Starter F-01–B-01 connection fault: 120 affected; B-01 is DISCONNECTED and the connection is FAILED.
- Nested source/feeder/building faults: 500 affected, counted once.
- Navapur: 300 + 800 + 480 = 1,580 accounts; 22 nodes, 21 connections, two critical sites. Each feeder outage matches its fixed total.
- Multi-source alternate supply remains energized if another healthy path exists. Zero-customer availability uses an explicit noCustomerLoad flag.

These verify reachability and arithmetic. No electrical engineer certification or external solver comparison was performed. Voltage, current, impedance, load flow, thermal behavior, demand/energy calculations and operational switching are not implemented.

## Implemented and pending

Implemented: bounded shared contracts, fixed synthetic fixtures, DAG/hierarchy validation, asset/connection reachability, impacts and availability, local API/UI, fictional 2D MapLibre visualization, regression tests.

Pending V1: scenario presets, seeded generator, repair scheduler, three strategy comparisons, interval-based interruption metrics, dependency explanations, immutable saved runs, history/replay/reports, Sites Worker/D1/public-access proof, release resource controls and benchmarks.

Later: approximate electrical studies need their own units, assumptions, radial aggregation constraints and golden reference tests; AC solver integration requires a separately validated runtime. Synthetic telemetry/diagnostics and advanced AI reasoning remain later milestones. Core calculations remain deterministic and usable without AI.
