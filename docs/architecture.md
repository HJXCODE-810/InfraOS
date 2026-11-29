# Architecture — InfraTwin OS

## 1. High-level design

Use a modular monolith with one web client, a Sites-compatible Worker API, one pure deterministic simulation package, shared validation contracts, synthetic fixtures, and a D1 persistence adapter. Task 000 must verify the scaffold and bindings before implementation commits to the runtime.

```mermaid
flowchart LR
    U[User] --> W[React web workspace]
    W -->|HTTPS JSON| A[Sites Worker API]
    A --> V[Zod request validation]
    V --> S[Application services]
    S --> E[Pure TypeScript simulation engine]
    S --> R[Repository interface]
    R --> DB[(Sites managed D1)]
    S --> F[Synthetic network fixtures]
    E --> C[Shared domain contracts]
    V --> C
    W --> C
    E --> O[Impact, schedule, comparison results]
    O --> S
    S --> W
    S -. optional later explanation only .-> AI[AI adapter, disabled in V1]
    AI -. never changes deterministic result .-> W
```

**Trust boundary:** browser input is untrusted; API validates it. The simulation engine accepts validated domain values and has no framework or persistence dependencies. AI, if added later, consumes result summaries after simulation and cannot call back into the engine to change outcomes.

## 2. Proposed stack

| Layer | Proposed choice | Responsibility |
|---|---|---|
| Web | React, TypeScript, Vite | Scenario workflow, accessible graph, metrics, timeline, reports |
| Graph UI | `@xyflow/react` | Render/edit topology only; no domain calculations |
| API | Sites-compatible Worker routes | HTTP routes, request limits, application-service invocation |
| Contracts | Zod + TypeScript | Shared schemas and boundary validation |
| Engine | Pure TypeScript | Topology validation, outage reachability, recovery scheduling, metrics |
| Data | Sites D1 adapter | Save immutable run snapshots and scenario metadata |
| Workspace | npm workspaces | Manage web, API, engine, contracts, fixtures together |
| Tests | Vitest, Playwright | Domain/API verification and critical browser journey |
| CI | GitHub Actions | Quality gates on pull requests and main-branch pushes |

Before implementation, confirm compatible supported Node versions and dependency versions, then commit the lockfile. Avoid adding a state-management library until React state/context demonstrates a real need.

## 3. Package layout

```text
apps/
  web/                 React routes, features, components, API client
  api/                 Current local Fastify prototype; adapt to Sites Worker after Task 000
packages/
  contracts/           shared Zod schemas and domain types
  engine/              pure graph, outage, scheduling, metrics, replay logic
  fixtures/            versioned synthetic networks and scenarios
tests/
  integration/         API + repository/use-case tests
  e2e/                 primary browser workflows
docs/
  adr/                 material architecture decisions
  codex-evidence/      genuine, dated engineering evidence when work begins
.github/workflows/
  ci.yml               current typecheck, unit/API test, and build gates
```

## 4. Low-level component responsibilities

### Web app

- **Workspace shell:** four work areas: Overview, Network & Incident, Recovery & Comparison, History & Reports. Avoid seven independent applications.
- **Network canvas:** draws topology and interaction state; maps selected IDs to API data; does not calculate reachability or impact.
- **Incident editor:** manages draft faults and repair durations; displays validation errors; submits a scenario.
- **Impact panel:** presents server-calculated statuses, affected totals, and an explanation of the result.
- **Recovery workspace:** crew count/allocation, strategy comparison, and timeline snapshots.
- **History/report views:** reopen persisted run snapshots and download JSON or print-friendly HTML.
- **API client:** handles typed requests, structured errors, and loading/cancel behavior.

### API app

- **Routes:** versioned transport layer only; parse/validate request, invoke use case, map result/error to HTTP.
- **Application services:** load a fixture or saved snapshot, call the engine, orchestrate persistence, return result DTOs.
- **Repositories:** hide D1 details behind interfaces; use prepared statements and supported atomic operations.
- **Runtime controls:** body-size limits, request timeouts, bounded graph/fault/crew counts, safe error responses, health endpoint.
- **Hosting adapter:** follow the verified Sites scaffold, Worker build output, and hosting manifest. Keep local development separate from hosted binding details.

### Simulation engine

- Validate nodes/edges/faults/crews and baseline reachability.
- Build directed adjacency lists.
- Calculate source-reachable energized assets using multi-source BFS while skipping failed nodes/edges.
- Derive asset state, affected customer/service-account count, affected critical-site count, and availability.
- Run deterministic discrete-event crew scheduling and recalculate impact at repair completion events.
- Calculate customer and critical interruption minutes from timeline intervals.
- Return stable ordering and explicit engine version; do not mutate input.

## 5. API outline

Prefix routes with `/api/v1`. Initial route proposal:

| Method and path | Purpose |
|---|---|
| `GET /health` | Liveness/readiness status without exposing secret configuration |
| `GET /networks` | List available synthetic networks and versions |
| `GET /networks/:id` | Retrieve topology snapshot |
| `POST /simulate/outage` | Calculate immediate network impact |
| `POST /simulate/recovery` | Calculate one strategy schedule |
| `POST /simulate/compare` | Calculate all supported strategies from the same scenario |
| `POST /runs` | Save scenario and deterministic result snapshot |
| `GET /runs` | Paginated saved-run history |
| `GET /runs/:id` | Retrieve a stored run snapshot |
| `GET /runs/:id/report` | Export report payload |

Use structured error objects (`code`, user-safe `message`, optional field details). Proposed status mapping: 400 malformed/invalid input, 404 unknown network/run, 422 valid shape but invalid simulation configuration, 429 bounded-rate/request-volume limit, 500 unexpected failure. The exact response contract should be captured in an API ADR before route implementation.

## 6. Data model and persistence

Primary entities: `NetworkSnapshot`, `NetworkNode`, `NetworkEdge`, `Fault`, `Crew`, `Scenario`, `SimulationRun`, `RepairAssignment`, `RecoverySnapshot`.

Persist normalized network metadata and immutable JSON input/result snapshots. Every run captures network version, engine version, generator version/seed when relevant, strategy, faults, crew configuration, canonical input hash, result hash, and creation metadata. Keep timestamps and generated database IDs outside deterministic result hashing.

Use the Sites-managed D1 database after Task 000 verifies binding, migrations, record persistence, and redeploy behavior. Put it behind `RunRepository` and `ScenarioRepository`; the engine stays independent of D1. Preserve ownership or anonymous-session isolation for private records. Sites documentation says code rollback does not roll back database state, so migrations and release procedures need separate review.

## 7. Determinism and scheduling

All strategies receive independent copies of the same initial scenario. At each scheduling decision, choose free crews and eligible unassigned faults deterministically; stable IDs resolve ties. Advance to the next completion time, apply all repairs finishing at that minute, then recalculate reachability and metrics. A fallback priority prevents nested faults with zero immediate restoration from stalling the scheduler.

Strategies:

1. **Critical first:** estimated critical sites restored, then affected customers, then shorter duration, then stable ID.
2. **Customer recovery:** marginal customer restoration per repair minute, then critical impact, then stable ID.
3. **Shortest repair:** repair duration, then expected impact, then stable ID.

These are transparent greedy heuristics. Travel time, crew specialization, repair uncertainty, electrical load, switching, and global optimization are outside V1 scope.

## 8. AI extension seam (later version)

Define an `AnalysisProvider` interface only when a concrete later-version feature is scheduled. The API may send a minimized, user-approved, validated report summary to a provider. The provider may return explanatory text and cited metric keys, but must not own network traversal, fault validation, scheduling, metric calculation, or persistence decisions. Keep secrets in server environment/configuration; do not send them to the browser. Feature flag off by default and provider failure must not block deterministic workflows.

## 9. Deployment boundary and Docker

ChatGPT Sites is the primary production platform. The Sites skill specifies a server-backed Cloudflare Worker ES module with a `fetch` handler, `.openai/hosting.json` for deployment identity and D1 binding, and separate local/hosted databases. Worker execution has 128 MB per isolate and no raw TCP. Task 000 will test the actual scaffold and compatibility of React Flow, migrations, persistence, source export, and public sharing. Do not port Fastify by assumption.

Keep direct Node/npm local development useful. Docker Compose may be considered as an optional runnable release, but it is not the Sites deployment format and does not satisfy Task 000. See [runtime validation](deployment/runtime-validation.md) and [the V1 plan](v1-implementation-plan.md).

## 10. Architecture decisions to record

Create ADRs before implementation freezes choices on: Sites-first hosting, Worker-compatible API and D1 persistence, directed topology and validation, modular monolith/workspace structure, seeded generation, graph UI accessibility, deterministic scheduling, immutable records, YAML configuration, public resource limits, and future v2 AI integration.
