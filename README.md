# InfraTwin OS

InfraTwin OS is a software-only learning and decision-support app for rehearsing failures on **fictional electricity distribution networks**. It calculates topology reachability and deterministic repair schedules. It is not a power-flow solver and must not be used to operate a real utility.

## Run locally

Requires Node.js 22.12+ and npm:

```powershell
npm ci
npm run dev
```

Open http://localhost:5173. The API runs on port 3001. For a built local release, run `npm run build` then `npm start` and open http://localhost:3001. See `npm run` for available checks and release commands.

## What works

- Explore fixture networks or generate a repeatable fictional network.
- Apply equipment or connection faults and inspect affected customers and critical facilities.
- Compare bounded outage cases and three deterministic repair priorities.
- Compare repair/crew assumptions, export and reopen study files, explicitly recalculate them, and print reports.

All network data is synthetic. Repair durations and crew availability are assumptions. Results do not include electrical loading, voltage, protection, fault probability, or operational feasibility. No AI or map-provider key is required.

## Project reference

- [Project guide](docs/PROJECT.md): domain model, architecture, decisions, limits, and current implementation.
- [Submission status](docs/SUBMISSION.md): observed evidence, verification, and remaining release work.
- [Contributor instructions](AGENTS.md): engineering and safety invariants.

The current local app is a Node/Fastify prototype. ChatGPT Sites/Worker/D1 compatibility and hosted persistence have not been verified. The submission guide distinguishes those gaps from the tested runnable release.
