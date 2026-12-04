# US-01 and US-02 — Explore and analyze a synthetic network

Status: **implemented locally; typecheck, build, 22 domain/API tests and 3 browser tests pass**. See [validation evidence](../codex-evidence/2026-12-04-validation.md). Sites hosting remains unverified.

## User value

As a learner, I want to inspect a clearly fictional distribution topology and introduce an asset or connection fault, so that I can see the topology-based customer and critical-site impact.

## Acceptance criteria

- Given the starter network, when I open the workspace, then I can inspect seven versioned assets and six connections marked as synthetic.
- Given the Navapur fixture, when I select it, then it contains one source, three feeders, six transformers, twelve building clusters, 1,580 service accounts, and two critical facilities.
- Given a Navapur feeder, when I inspect it, then the server returns downstream account totals of 300, 800, or 480 as appropriate.
- Given an asset or connection fault, when I select it, then the API calculates reachability from healthy source substations while skipping failed assets and connections.
- Given overlapping faults, when impact is calculated, then each building's service accounts and each critical site are counted at most once.
- Given an unknown or duplicate fault target, when the engine evaluates it, then it rejects the scenario without mutating its network input.
- Given no customer accounts, when availability is calculated, then it is 100% by convention and remains labeled as topology-based customer availability.
- Every screen states that the network is synthetic and the calculation is not electrical power flow or operating guidance.

## Implementation slice

- Add bounded Zod schemas for versioned networks, assets, connections, faults, crews, scenarios, requests, and results.
- Keep the seven-node Day 1 fixture available as a temporary adapter while the API accepts both request formats.
- Add a fixed Navapur dataset whose customer totals live only on building clusters. Feeder totals are derived from descendants, avoiding duplicate customer counts.
- Add deterministic asset/connection reachability to the pure engine and expose it through the existing local API.
- Update the UI to switch fixtures, inject faults on assets or connections, set a positive repair duration, and display server-calculated results.

## Boundaries

The fixture is schematic and entirely fictional. Coordinates are normalized canvas layout positions, not latitude/longitude. No electrical quantities or power-flow claims are implied. Sites runtime compatibility remains unverified; this slice does not change the Fastify transport.
