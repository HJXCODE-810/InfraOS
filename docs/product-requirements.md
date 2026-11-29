# Product requirements — InfraTwin OS

## 1. Product statement

InfraTwin OS helps a learner or planner understand how infrastructure failures affect downstream customers and how constrained repair resources change restoration outcomes. It turns a synthetic network into an inspectable, repeatable scenario: **Observe → Simulate → Analyze → Recover → Compare → Report**.

V1 is a deterministic, full-stack web application for electricity distribution resilience. AI is not a V1 runtime requirement. A later release may add opt-in AI-generated explanation over validated simulation outputs; AI must not determine the underlying outage or scheduling result.

## 2. Users and needs

| User | Need | Product outcome |
|---|---|---|
| Engineering student | Learn outage propagation and recovery trade-offs | Inspect a network, introduce a fault, and see explainable changes |
| Infrastructure planner | Compare response priorities with limited crews | Compare consistent recovery schedules and impact metrics |
| Resilience trainer | Run and replay controlled exercises | Save synthetic scenarios and produce a reproducible report |

## 3. Goals and non-goals

### V1 goals

- Deliver a coherent end-to-end workflow with meaningful empty, loading, error, and success states.
- Show a fictional distribution topology and explain each asset’s state.
- Calculate outage impact from topology, faults, and customer/site data.
- Allocate virtual crews and compare three deterministic recovery policies.
- Save and replay scenarios and export machine-readable and printable reports.
- Work without an AI key or an external runtime AI provider.
- Preserve enough input and engine-version information to reproduce a run.

### Explicit non-goals

- Real electrical power-flow, protection, load-flow, voltage, frequency, or equipment physics.
- Real-time telemetry, utility integrations, operational recommendations for live grids, or infrastructure control.
- A custom identity system, multi-tenant enterprise workflows, microservices, Kubernetes, or a native mobile app. Saved private records still require verified Sites identity or an approved anonymous isolation mechanism.
- AI-generated simulation values. V1 calculation outputs are deterministic.
- A guarantee that a heuristic recovery plan is globally optimal.

## 4. Scope and priority

| Priority | Capability | V1 outcome |
|---|---|---|
| P0 | Network exploration | Select and inspect nodes and connections; show topology legend and synthetic-data notice |
| P0 | Scenario editing | Inject and remove node/edge faults with repair duration; validate before simulation |
| P0 | Impact analysis | Show failed/disconnected/energized states, affected customers, critical facilities, and availability |
| P0 | Recovery planning | Assign virtual crews and calculate deterministic schedules with three strategies |
| P0 | Comparison | Compare customer interruption, critical-facility interruption, and restoration time from identical inputs |
| P0 | History and replay | Save immutable input/result snapshots and reopen a past run |
| P0 | Reporting | Export JSON and a printer-friendly report with assumptions, results, versions, and limitations |
| P0 | Quality | Validate domain, API, and browser workflows; run CI checks |
| P0 | Synthetic City Studio | Generate and export bounded, seeded fictional topologies with repeatable results |
| P1 | Manual topology authoring | Create a custom synthetic topology through a validated editor/import format |
| P1 | UX polish | Animated timeline, undo/redo, additional synthetic networks |
| Later | Optional AI analysis | Explain verified results, with opt-in and a server-side key; never required for the core flow |

## 5. Primary journey

1. User opens the Navapur demo network and sees that the network is fictional.
2. User selects a feeder or connection and inspects its type, customer reach, and current state.
3. User adds one or more faults and repair durations; validation identifies invalid or duplicate targets before submission.
4. User runs impact analysis and sees the affected assets and totals, including critical facilities.
5. User chooses crew count and compares critical-first, customer-recovery, and shortest-repair schedules.
6. User inspects the timeline and metric trade-offs, then saves the run.
7. User reopens the saved run or exports its complete input and result report.

## 6. User stories and acceptance criteria

### US-01 — Explore a synthetic network (P0)

**As a** learner, **I want** to inspect a fictional distribution network, **so that** I understand its source-to-customer topology.

- The initial network loads with labeled source, feeder, transformer, and customer/site assets.
- Selecting an asset reveals its stable ID, type, customer count, critical designation, and calculated status.
- The graph has keyboard-accessible asset selection or an equivalent accessible asset list.
- The UI labels data as synthetic and explains the simulator is not a power-flow model.

### US-02 — Inject faults and calculate impact (P0)

**As a** learner, **I want** to inject a fault into a node or connection, **so that** I can see the resulting outage.

- Healthy baseline impact is zero affected customers.
- For the seven-node starter fixture, F-01 affects 150 customers, F-02 affects 350 customers, both affect 500, and SS-01 affects 500.
- Failure of the F-02 branch includes one critical site; failure of the SS-01 source disconnects all customer assets.
- A failed asset is distinct from a healthy but disconnected asset.
- Duplicate targets, unknown IDs, malformed topology, and invalid repair duration return clear validation errors.
- Repeating an identical request yields the same domain result and does not mutate its input.

### US-03 — Build a recovery schedule (P0)

**As a** planner, **I want** to assign available crews to repairs, **so that** I can understand restoration timing.

- Every assignment refers to a known fault and crew and has integer start/end minutes.
- A crew cannot perform overlapping repairs.
- Completed repairs restore only the assets reachable after the repair; reachability is recalculated after simultaneous completions are applied together.
- The schedule includes a snapshot at time zero and after each completion event.
- No-crew or invalid configuration produces a clear error rather than a stalled run.

### US-04 — Compare recovery policies (P0)

**As a** planner, **I want** to compare three recovery priorities, **so that** I can see the trade-off between customer and critical-facility restoration.

- Critical-first, maximum marginal customer recovery per repair minute, and shortest repair each receive an independent copy of the same scenario.
- Tie-breaks are stable and documented; zero-immediate-benefit nested faults still receive a deterministic fallback priority.
- Show customer interruption minutes, critical interruption minutes, full restoration time, and repair completion time.
- Explain that the greedy policies are heuristics, not globally optimal solutions.

### US-05 — Save, replay, and report a run (P0)

**As a** trainer, **I want** to preserve and share a simulation record, **so that** an exercise can be reviewed later.

- A saved run captures a full network/scenario snapshot, faults, crews, strategy, engine version, results, and hashes of canonical input/output.
- Reopening a saved run displays the stored result without silently recalculating it under a newer engine.
- JSON export contains reproducibility fields; printable report includes assumptions, trade-offs, and synthetic-data disclaimer.
- If durable storage is unavailable in the selected host, the limitation is shown and downloadable reports still work.

### US-06 — Optional later AI explanation (not V1)

**As a** user, **I want** an optional plain-language explanation of a completed run, **so that** I can understand the deterministic evidence.

- The feature is off unless explicitly enabled and configured by an administrator/user.
- The model receives only selected, validated summary context; secrets remain server-side.
- AI output is labeled as explanation, cites the calculation fields it summarizes, and cannot alter numeric results or repair schedules.
- Core simulation, history, and exports remain usable without the AI provider.

## 7. Synthetic dataset plan

Start with a seven-node, six-edge, 500-customer fixture to complete a testable vertical slice. Add the fixed Navapur reference network (1 source, 3 feeders, 6 transformers, 12 customer clusters; 1,580 service accounts and two critical facilities) after the core calculation is verified. V1 also requires a separate seeded synthetic generator. Do not claim either the larger fixture or generator is implemented until it exists.

Provide a seeded deterministic generator for additional topologies. Generator inputs include seed, feeder count, branching limits, customer ranges, critical-site rules, and network version. Validate every generated fixture and store the seed plus generator version with scenario metadata. Never use real utility or employer data.

## 8. Product and quality measures

- Every P0 user story has at least one acceptance test and a visible working demonstration path.
- Repeated identical inputs produce identical calculated results.
- All assets in a valid healthy baseline are source-reachable; outage totals never double-count a customer cluster.
- Core functionality works when no AI key is present.
- The complete demo path can be performed by a reviewer from a clean setup using documented commands or an accessible demo instance.

## 9. External challenge verification note

The user supplied this challenge brief: one month from workshop day; public GitHub repository with commit history and `AGENTS.md`; Codex Evidence Pack covering stages and models; live URL or runnable release. Judging weights: lifecycle coverage/depth 30, Codex capability use/fit 25, model/reasoning-effort discipline 20, working result/engineering craft 15, problem value/originality 10. The exact names of all eight lifecycle stages and event-specific eligibility/submission details remain to be confirmed from the organizer.
