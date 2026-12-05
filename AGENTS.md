# AGENTS.md — InfraTwin OS

## Mission

Design and build InfraTwin OS, a software-only infrastructure resilience decision-support product. The first release models fictional electricity distribution networks. It lets a user inspect a topology, inject failures, calculate affected customers and critical facilities, and compare deterministic repair schedules.

The product is named **InfraTwin OS**. Do not rename it “InfraTwin OS Lite.” “V1” means the first release, not a reduced product identity.

## Product constraints

- Use synthetic, clearly labeled networks and data only.
- V1 must work without an OpenAI API key, model call, or paid AI service.
- An optional AI analysis integration is a possible later-version extension. It must not replace deterministic calculations or make the core workflow unavailable.
- No connection to, control of, or claims about a real utility network.
- State the simulator’s boundaries: topology-based reachability, not electrical power flow.
- Keep the project at a solo-developer scale; prefer a complete vertical slice over scope expansion.
- A custom authentication system, microservices, Kubernetes, 3D, mobile clients, live telemetry, weather, and real utility integration are out of V1 scope unless a new approved product decision changes this. Use verified Sites identity where private saved records require ownership checks.
- ChatGPT Sites is the primary V1 host. Validate its actual Worker, D1, public access, and source-export capabilities before claiming production compatibility.
- Docker is optional for local Windows development. Do not make Docker Desktop a prerequisite for editing, running, or testing the application.

## Proposed architecture

Use `docs/PROJECT.md` as the concise current product/domain/architecture reference. The target is React/TypeScript, a Sites-compatible Worker API, managed D1 behind repository interfaces, shared Zod contracts, a framework-independent TypeScript engine, Vitest, Playwright, and GitHub Actions. The existing Fastify local server is a local prototype, not a verified production runtime. Preserve the pure engine while adapting transport and persistence only after runtime validation. Record material decisions in the key design decision table in `docs/PROJECT.md` and update it when they change.

Dependency direction:

```text
web -> contracts
worker API -> contracts
worker API -> engine -> contracts
worker API -> repositories -> Sites D1 adapter
worker API -> fixtures
```

The engine must not import UI, HTTP, persistence, filesystem, or AI-provider modules. API input is validated before use-case execution. The UI displays server-calculated results and must not duplicate domain calculations.

## Domain invariants

- Model V1 distribution topology as a directed acyclic graph with one or more source substations.
- Validate unique IDs, valid edge endpoints, non-negative integer customer counts, valid fault targets, positive repair durations, and a healthy baseline topology.
- Distinguish `FAILED`, `DISCONNECTED`, and `ENERGIZED` assets.
- Compute energized assets by reachability from healthy sources, skipping failed assets and connections. Count affected customers and critical sites once.
- A repair changes a fault state; recompute reachability after all repairs that complete at the same simulated minute.
- Use integer simulation minutes, deterministic ordering, stable tie-breaks, and immutable inputs. Exclude wall-clock time and randomness from simulation results.
- Each strategy comparison starts from the same input snapshot. Do not claim greedy schedules are globally optimal.

## Engineering workflow

Before a substantial change, read the relevant requirements, architecture, and domain docs; name the story and acceptance criteria; inspect existing code; and outline a small implementation slice. Keep changes reviewable and avoid unrelated refactoring.

For implementation work:

1. Add or update behavior-focused tests alongside engine and API changes.
2. Validate external data at boundaries; use parameterized database operations.
3. Keep TypeScript strict and avoid `any` unless justified.
4. Update docs and ADRs when behavior, interfaces, or architecture changes.
5. Report the exact verification commands actually run and any remaining failures. Never invent test results, Codex sessions, model names, deployment status, or evidence.

## Security and data handling

- Never commit credentials, API keys, personal data, or employer-owned material.
- If a later AI feature is approved, keep provider credentials server-side, require explicit user opt-in, minimize transmitted context, and make non-AI operation available.
- Put limits on request size, topology size, fault count, crew count, and saved-run growth before public release.
- Do not expose stack traces or secrets in API responses.

## Definition of done

A feature is done when its user story and acceptance criteria pass, relevant tests and type checks pass, the architecture boundaries hold, documentation is current, and the user can complete the intended workflow. A document describing a feature is not evidence that it has been implemented.
