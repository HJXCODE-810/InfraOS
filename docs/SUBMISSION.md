# Contest submission — status

This page replaces the separate story, dated evidence, rubric, and submission-status files. It records observed state only; it does not predict a score or claim unverified work.

## Brief and reviewer path

The owner-supplied brief describes a solo project over one month, a public GitHub repository with commit history and `AGENTS.md`, a Codex Evidence Pack covering lifecycle stages/models, and a live URL or runnable release.

The owner estimates a December 15–20 submission window. The organizer’s exact deadline, eligibility, and lifecycle-stage labels remain unverified. Confirm them before final submission.

## Rubric tracker

| Judging criterion | Weight | Evidence now | Gap to close |
|---|---:|---|---|
| Lifecycle coverage and depth | 30 | Working end-to-end workflow, app requirements, scenario/recovery studies, local verification, and a runnable release | Confirm official stage names; link actual commits, review, CI, and release evidence |
| Codex capability use and fit | 25 | Implementation, terminal/browser verification, debugging, and independent source review | Capture genuine task/session links where available; remote CI has not run |
| Model and reasoning-effort discipline | 20 | Deterministic engine, bounded inputs, independent baselines, explicit assumptions; no runtime AI dependency | Record actual model/effort only if exposed; do not infer or fabricate it |
| Working result and engineering craft | 15 | Runnable synthetic app; 63 unit/API and 35 browser tests passed; release smoke passed before this docs-only repackaging | Refresh release verification for the compact archive; run and link GitHub Actions; hosted Sites remains unverified |
| Problem value and originality | 10 | Plain-language outage rehearsal and recovery trade-offs for learners/planners | Collect authentic learner and electrical-engineer feedback if available |

Reviewer walkthrough:

1. Run the built app and open Simulation.
2. Choose an incident preset; inspect an asset’s supply explanation and affected customer totals.
3. Run complete pre-analysis; inspect the declared cases and recovery-policy outcomes; open one case for its detailed schedule.
4. Compare recovery plans and one improvement assumption; note customer and critical-facility trade-offs.
5. Download a study, reopen it, explicitly recalculate/verify it, and print its report.

All examples are synthetic. The generated archive includes a `RUN-RELEASE.md` with install/start commands; source setup is in the root README.

## Verified local evidence

- Unit/API: `npm test` — **63 tests passed in 15 files**.
- Browser: with the local app running, set `$env:INFRATWIN_TEST_REUSE_SERVER='1'` and run `npx playwright test --reporter=line` — **35 passed**.
- `npm run typecheck`, `npm run format:check`, `git diff --check`, and `npm run build` passed. Existing Zod annotation warnings were reported by the build.
- Release archive: fresh extraction, clean install, manifest verification, configured-credential scan, and `npm run release:smoke` passed; npm reported zero known vulnerabilities in that installation. Details/checksum are in `release/VERIFICATION.json`.
- Largest measured generated-network study: 271 assets, 270 connections, 541 single-fault cases, 1,623 policy evaluations, 5,004 ms in one local Node measurement. This is not a hosted performance target.
- Independent source review findings were fixed. The reviewer did not execute tests.

## Still required or unverified

- Commit and push this implementation; attach a real GitHub Actions run URL. The workflow is configured, but no remote run is claimed.
- Verify the contest date, eligibility, exact stage names, and required submission fields with the organizer.
- Record model/reasoning metadata only when actually exposed; this environment did not provide verified values.
- ChatGPT Sites Worker/D1 runtime, hosted persistence, public access, source export, and persistence after redeploy remain unverified. A runnable archive is the supplied alternative to a live URL, but do not describe it as a hosted deployment.
- Get real learner/electrical-engineer feedback if available. Current checks are software tests, not professional validation of a utility model.

## Deferred

Real-place-to-grid conversion, real utility data, electrical power-flow/load-flow, fault probabilities, trained failure prediction, trend forecasts, and AI explanations are not implemented. Do not present synthetic case enumeration as a failure likelihood forecast.
