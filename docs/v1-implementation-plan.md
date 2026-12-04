# InfraTwin OS v1.0 — implementation plan

Status: **implementation in progress**. The local app now has the versioned synthetic network contract, fixed starter and Navapur fixtures, and asset/connection outage flow. Automated tests remain pending. Task 000 has not been run; the Fastify prototype is not verified as a Sites runtime or production adapter.

## Delivery rule

Complete the vertical slices in order. Each slice must leave a usable user journey, domain tests, API contract checks, UI states, and recorded evidence. Keep calculation code in a pure TypeScript package. Do not add runtime AI calls. The canonical production host is ChatGPT Sites, subject to Task 000 runtime verification. If a capability fails verification, record the result and choose a compatible alternative through an ADR before further implementation.

```mermaid
flowchart LR
  A[Task 000: Sites runtime proof] --> B[Contracts and golden fixtures]
  B --> C[Graph and outage engine]
  C --> D[Generator and impact explanation]
  D --> E[Recovery scheduler and strategies]
  E --> F[Counterfactuals and analytics]
  F --> G[History, reports, and isolation]
  G --> H[Security, release, and evidence]
```

## Task 000 — validate the actual Sites runtime

Use the supported Sites scaffold in a disposable private proof of concept. Confirm the 13 checks in [runtime validation](deployment/runtime-validation.md), including React rendering, Worker request handling, D1 migrations and persistence, engine BFS execution, React Flow compatibility, source export, public sharing, and persistence after redeploy. Record exact observations, URLs or version identifiers, commands, and failures. The Sites skill specifies a Cloudflare Worker ES module at `dist/server/index.js` for server-backed builds and a tracked `.openai/hosting.json`; D1 is a declared binding. It does not establish that the existing Fastify server can be used as-is. Do not declare the planned stack production compatible until these checks run.

**Decision gate:** if Worker + D1 + required public access work, adapt the local skeleton to the supported scaffold. If public access or durable D1 is unavailable, record the capability gap and present a compatible hosted or runnable-release option for the owner's architecture decision.

## Slice 1 — canonical contracts and golden networks

**Status:** local contract/outage slice passes typecheck, build, 22 domain/API tests and 3 browser tests. Scenario presets remain pending; Sites runtime proof remains a separate gate. See [validation evidence](codex-evidence/2026-12-04-validation.md).

Replace the Day 1 `source`/`customers` and `failedNodeIds` contract with versioned `Network`, `Asset`, `Connection`, `Fault`, `Crew`, `Scenario`, and output schemas. Use asset types `SUBSTATION`, `FEEDER`, `TRANSFORMER`, `BUILDING`; distinguish direct node and edge faults. Keep one migration adapter for any saved Day 1 fixture shape only if data actually needs migration. Define stable IDs, network version, building category, critical designation, repair duration, layout position, and synthetic metadata. Bound input sizes with Zod at the HTTP boundary.

Commit two fixed golden datasets: the seven-node 500-account minimal fixture and Navapur with 22 nodes, 21 edges, 1,580 accounts, feeder totals 300/800/480, and two critical facilities. Do not generate these fixtures randomly. Make their totals and reachability invariants executable checks. Add scenario presets for single, independent, nested, edge, substation, critical-facility, and limited-crew faults.

**Gate:** minimal F-02 outage gives 350 affected, one critical site and 30% availability; Navapur feeder totals match the fixture; repeated parsing and serialization preserve IDs and versions.

## Slice 2 — complete graph and outage engine

Split pure functions into `validateNetwork`, `validateScenario`, `buildAdjacency`, `calculateReachability`, `simulateOutage`, and `analyzeImpact`. Use Kahn topological sorting for cycle rejection. Validate unique node/edge IDs, endpoints, hierarchy, source presence, positive integer repair durations, no duplicate fault targets, valid customer counts, and healthy baseline reachability. Use multi-source BFS over healthy substations, skipping failed nodes and edges. Derive `FAILED`, `DISCONNECTED`, and `ENERGIZED` separately for assets and connections; compute customer impact once per building. Keep output ordering stable and inputs immutable.

For radial networks, preserve upstream parent relationships so an impact explanation can identify the blocking failed asset(s) and supply path. Label the result as modeled connectivity, not an electrical diagnosis. Define zero-customer availability as 100% with an explicit `noCustomerLoad` flag so the UI does not imply a measured service percentage.

**Gate:** AT-001 through AT-015 from the master instructions; edge B-01 failure affects 120 accounts; nested source/feeder faults do not double count; identical inputs produce identical results; healthy baseline is fully reachable. Document O(V + E + F) traversal cost and bounds for the hosted runtime.

## Slice 3 — seeded Synthetic City Studio

Implement `generateNetwork(config)` using a documented seeded PRNG with fixed generator version, stable iteration order, and no real geography or utility data. Validate YAML configuration during build, then emit runtime JSON if Worker file reads are unavailable. Generate bounded radial topologies with substation, feeder, transformer, building clusters, customer categories, critical facilities, default repairs, crews, and display positions. Store config, seed, generator version, and network hash. Support small/medium presets and JSON export.

**Gate:** same config, seed, and generator version produce byte-equivalent canonical data; different seeds may vary while all generated networks pass validation and remain within size limits. Generated data remains separate from the fixed Navapur golden fixture.

## Slice 4 — recovery scheduler and three strategies

Define `RepairAssignment`, `RecoveryEvent`, `RecoverySnapshot`, `RecoveryResult`, `SchedulingContext`, and a strategy scoring interface. At minute zero, calculate outage. Assign available crews in stable ID order; rank unassigned faults from the current state and account for repairs already assigned to busy crews. Advance to the next completion minute, apply **all** completions together, recalculate reachability, and record the next snapshot. Respect delayed crew availability and non-overlapping assignments. Use a deterministic fallback when nested faults have zero immediate benefit.

Policies: critical facilities restored first; maximum marginal customer restoration per repair minute; shortest repair duration. Document exact secondary sort keys and final stable fault ID key. Add manual order only after automated policies work. Report full service restoration time separately from last repair completion time; do not call these greedy schedules globally optimal.

**Gate:** AT-016 through AT-019, including simultaneous completions, delayed crews, no overlap, nested faults, and progress when immediate restoration is zero. Use hand-computed one-crew/two-crew cases.

## Slice 5 — counterfactuals and resilience analytics

Run each strategy and crew-count or duration alternative from a deep immutable copy of one baseline scenario. Bound combinations per request. Calculate interruption minutes over event intervals, not chart samples: `sum(affected × deltaMinutes)`. Include affected and energized accounts, critical-site interruption, availability, full restoration, repair completion, and relative improvement only when the baseline denominator is nonzero. Show trade-offs rather than one universal winner.

**Gate:** AT-020 and AT-021; changing the order of requested comparisons does not change any result; charts match the event snapshots and hand-calculated totals.

## Slice 6 — Sites API, database, history, and reports

After Task 000, implement Worker-compatible `/api/v1` routes with shared Zod request/response schemas and bounded synchronous work. Keep application services separate from route handlers and D1 repositories. Use versioned D1 migrations, prepared statements, constraints, indexes, and owner/session isolation for private records. Persist immutable input/output snapshots, engine and generator versions, canonical SHA-256 hashes, assignments, and ordered events. Retrieving a stored run returns the stored output; explicit recomputation is a separate operation with a new versioned result. Generate JSON and printer-friendly HTML reports from the stored record.

**Gate:** AT-022 through AT-025; a saved run survives redeploy; User A cannot access User B's private run; reports contain all reproducibility metadata; unsupported anonymous identity behavior is resolved before public writes are enabled.

## Slice 7 — complete web journeys and release

Build the City Studio, Digital Twin, Incident, Recovery, Counterfactual, Analytics, and History/Reports views as connected workflows. Use React Flow only after Task 000 verifies compatibility, with an accessible asset list and non-color status cues. UI metrics must come from API results. Cover loading, empty, invalid, error, and success states. Add browser journeys for generating a network, injecting node/edge faults, comparing recovery, saving/replaying, and exporting. Finish security limits, benchmark the bounded Navapur case, documentation, real Codex evidence, public repository, and Sites release.

**Gate:** AT-026 through AT-030; full workflow works without AI credentials; Sites production URL and persistence behavior are observed and recorded. Run CI against the exported/source repository. If Sites has no supported GitHub auto-deploy path, keep CI and the supported Sites publish process separate.

## Current code-to-target gaps

| Current Day 1 state | V1 target | First action |
|---|---|---|
| Fastify `listen()` API and static file serving | Sites Worker route/`fetch` runtime | Task 000 scaffold proof, then adapter migration |
| Legacy `failedNodeIds` request alongside versioned network contract | Remove compatibility adapter after checking for saved legacy data | Slice 1 transition |
| Reachability and immediate impact for node/connection faults | Recovery scheduler, interruption metrics, and dependency explanations | Slices 2, 4, 5 |
| Fixed starter and Navapur fixtures | Seeded bounded generator | Slice 3 |
| Asset cards and checkboxes | Interactive graph and complete journeys | Slice 7 after runtime compatibility check |
| No persistent records | Sites D1 migrations, isolation, immutable history | Task 000 proof then Slice 6 |
| CI typecheck/test/build | Lint, dataset, security, browser and release checks | Add gates when each capability exists |
| Earlier Render/Compose design | Sites-first release procedure | Confirm Sites capabilities in Task 000, then accept the hosting ADR |

## Implementation sequencing and reviews

For each slice, write the user story and Given/When/Then criteria before code, then implement the pure engine/API/UI path, run relevant checks, review changed architecture, and record actual Codex model/effort and evidence. Avoid mass-generating empty story files. Write individual story specs when that story enters the next slice. The proposed quality targets are zero strict TypeScript errors, zero critical acceptance failures, 90% engine branch and 95% statement coverage, and under 100 ms for the bounded reference outage benchmark; record measured values and environment rather than claiming these targets now.

## One-month sequence from the workshop day

| Period | Primary gate | Defer until the gate passes |
|---|---|---|
| Week 1 | Task 000 Sites proof; canonical contracts; fixed fixtures; complete outage engine | Visual polish and extra charts |
| Week 2 | Generator, dependency explanations, React Flow workspace, full incident flow | Manual repair priorities |
| Week 3 | Scheduler, strategies, counterfactuals, exact interruption metrics | Additional scenario variations |
| Week 4 | D1 history/isolation, reports, CI/browser/security/performance checks, public Sites release, evidence pack | V2 AI and unrelated infrastructure domains |

This is a dependency order, not a promise that every story fits the month. If Task 000 reveals a hosting blocker or a weekly gate fails, reduce optional breadth before weakening correctness, reproducibility, or the working end-to-end path. Record the actual workshop date and remaining days when scheduling issues.
