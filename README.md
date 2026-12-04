# InfraTwin OS

**Infrastructure intelligence and resilience planning.** InfraTwin OS is a software-only decision-support system for exploring synthetic infrastructure networks, simulating failures, measuring impact, and comparing recovery plans. The first product release focuses on electricity distribution. It is a full project named **InfraTwin OS**; “Lite” is not the product name.

The product is being designed for engineering students, infrastructure planners, and resilience-training teams. Its first release uses deterministic algorithms and works without an AI service or API key. An optional AI analysis capability may be considered for a later version.

> Every network and result in the initial release is synthetic and educational. InfraTwin OS is not an electrical power-flow solver and must never connect to or control real utility infrastructure.

## Project status

The local app selects between synthetic starter and Navapur networks, injects asset or connection faults, and displays server-calculated impact and a fictional 2D map. Recovery planning, persistence, reports, and Sites verification remain pending. See [validation evidence](docs/codex-evidence/2026-12-04-validation.md) for 22 domain/API tests, 3 browser tests, build/typecheck results, review fixes and remaining work.

## Start here

- [Product requirements and user stories](docs/product-requirements.md)
- [Architecture and component design](docs/architecture.md)
- [Domain model and algorithms](docs/domain-design.md)
- [Delivery plan and quality strategy](docs/delivery-plan.md)
- [Complete V1 implementation plan](docs/v1-implementation-plan.md)
- [Sites runtime validation checklist](docs/deployment/runtime-validation.md)
- [Deployment design](docs/deployment-design.md)
- [V1 story backlog](docs/user-stories/README.md)
- [Competition rubric matrix](docs/RUBRIC_MATRIX.md)
- [Architecture decision records](docs/adr/README.md)
- [Contributor and Codex instructions](AGENTS.md)

## Intended technology direction

The V1 target is a TypeScript modular monolith on ChatGPT Sites: React for the client, Sites-compatible Worker routes, managed D1 behind repositories, shared Zod contracts, a pure TypeScript simulation engine, Vitest, Playwright, and GitHub Actions. The existing Fastify API is a local Day 1 prototype. Task 000 will verify the Sites runtime before the hosting adapter is chosen. Docker is optional for local Windows development.

## Challenge brief

The challenge brief supplied for this project calls for a solo build over one month from the workshop day, a public GitHub repository with commit history and `AGENTS.md`, an evidence pack covering lifecycle stages and models used, and a live URL or runnable release. It lists lifecycle coverage/depth (30), Codex capability fit (25), model and reasoning-effort discipline (20), working result/engineering craft (15), and problem value/originality (10). Track genuine evidence as work happens; do not fabricate sessions or results. See the lifecycle matrix in [the delivery plan](docs/delivery-plan.md).

Before submission, verify the brief's precise eight stage labels, eligibility, start date, and any required platform fields with the organizer. The owner's master instructions now make ChatGPT Sites the primary V1 deployment target. Its Worker and D1 capabilities must be validated in Task 000 before changing the local prototype to production architecture. See the [implementation plan](docs/v1-implementation-plan.md).

## Run Day 1 locally

Requires Node.js 22 or newer and npm.

```powershell
npm ci
npm run dev
```

Open http://localhost:5173. The API runs on port 3001. Select F-02 and simulate to see 350 affected customers and one affected critical facility; Reset returns to zero.

```powershell
npm run typecheck
npm test
npm run build
npm start
```

After building, `npm start` serves the web client and API at http://localhost:3001. Environment variables can override PORT and HOST; `.env.example` documents names but is not loaded automatically.

The API accepts versioned `faults` requests for asset/connection targets and temporarily accepts the Day 1 `failedNodeIds` shape for the starter fixture. No saved data currently depends on the legacy shape.
