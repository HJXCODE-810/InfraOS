# InfraTwin OS — project guide

## Product and scope

InfraTwin OS helps learners and resilience planners rehearse how faults interrupt service on a fictional distribution network, compare repair assumptions, and preserve a repeatable study. The current workflow is: **Explore → Create or select a network → Apply faults → Analyze → Compare recovery → Save or report**.

Networks, account counts, critical sites, crews, and repair times are synthetic or user-entered exercise assumptions. The engine calculates directed-graph reachability and service interruption metrics. It does **not** calculate power flow, voltage, current, losses, protection, fault likelihood, real repair feasibility, or operational switching actions. It is not connected to or authorized to control utility equipment.

V1 runs without an AI API key, model call, or paid map service. ML/AI, 3D, real-place electrical conversion, live utility data, telemetry, and forecasting are deferred. A future model must not replace deterministic results; learned failure likelihoods require suitable labeled data and evaluation first.

## Current application

- React/TypeScript web app; Fastify/TypeScript local API.
- Shared strict Zod contracts; a framework-independent deterministic TypeScript engine; synthetic fixtures and a seeded topology generator.
- Native schematic with equipment and connection controls; user-facing learning guide and outage explanations.
- Fault screening for single targets or bounded fault pairs; recovery comparison across critical-first, customer-recovery, and shortest-repair heuristics.
- Improvement comparisons for independent crew/availability/repair assumptions; versioned study file export, reopen, explicit recalculation, and print report.
- Current in-browser workspace state is not durable hosted history. The app and calculations remain useful without third-party credentials.

## Domain rules

- A network is a directed acyclic graph with one or more source substations. The healthy baseline must reach every asset.
- IDs and edge endpoints are valid and unique; customer counts are non-negative integers; fault targets exist; repair durations are positive integer minutes.
- An asset is `FAILED`, `DISCONNECTED`, or `ENERGIZED`. Reachability starts at healthy sources and skips failed assets/connections. Each customer group and critical site is counted once.
- Repair events use integer minutes and stable tie-breaks. Repairs completing at the same minute are applied together before reachability is recalculated.
- Each strategy begins from the same immutable scenario. The three greedy schedules are comparisons, not proofs of global optimality.
- Customer interruption minutes are `Σ(affected service connections × elapsed minutes)`. Critical-facility interruption minutes use affected critical-site count × elapsed minutes. These are service-impact measures, not electrical units.

## Architecture

```text
apps/web -> packages/contracts
apps/api -> packages/contracts
apps/api -> packages/engine -> packages/contracts
apps/api -> packages/fixtures
```

The API validates requests and returns engine results. The UI renders those results and does not duplicate domain calculations. Keep the engine independent of UI, HTTP, storage, filesystem, and AI-provider code. See `AGENTS.md` for the full contributor and safety rules.

The proposed production direction is a Sites-compatible Worker API and managed D1 behind repository interfaces. This is **not verified**: the checked-in app currently uses Fastify, and Sites Worker/D1, public access, source export, and redeploy persistence require an observed runtime proof before migration or production claims.

## Key design decisions

| Decision | Current choice |
|---|---|
| Network data | Versioned, synthetic, deterministic snapshots; normalized schematic coordinates are not geography. |
| Generation | Seeded radial distribution exercises; generation settings are not electrical ratings. |
| Fault studies | Bounded singles and unordered pairs; report coverage and assumptions, never infer probability from case counts. |
| Recovery | Integer-minute, deterministic comparison of three heuristics; no global-optimum claim. |
| Visualization | Native supply-first schematic and direct, nonanimated controls; geographic maps and 3D are deferred. |
| Study files | Versioned JSON with input/result hashes. Hashes detect edits; they are not signatures or proof of correctness. Recalculation is explicit. |
| Hosting | Keep the local runnable path; verify Sites capabilities before adapting transport or persistence. |

## Engineering references

Design concepts were reviewed from [pandapower](https://github.com/e2nIEE/pandapower), [PowerModelsONM](https://github.com/lanl-ansi/PowerModelsONM.jl), and [Grid2Op](https://github.com/Grid2op/grid2op). They informed separation of graph and electrical solving, typed time-based events, and repeatable scenario state. No source code or datasets were copied. This selective review is not an electrical solver validation or a full license audit.

## Local checks

```powershell
npm run typecheck
npm test
npm run format:check
npm run build
```

For a runnable archive, use `npm run release:prepare`, extract the archive, install with `npm ci`, then run `npm start`. Release verification and current gaps are summarized in [SUBMISSION.md](SUBMISSION.md) and `release/VERIFICATION.json`.
