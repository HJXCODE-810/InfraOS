# ADR 0002 — Versioned synthetic network contract

**Status:** Accepted for the local domain/API slice; Sites transport remains unverified.

## Context

The Day 1 shape used unversioned `source` and `customers` nodes plus a list of failed node IDs. That shape cannot express a fixed network version, asset categories, schematic layout, connection faults, repair duration, or critical building categories. Electrical reference projects show that domain models should distinguish network assets, connections, and customer loads, but V1 is explicitly a topology-reachability simulator, not a power-flow solver.

## Decision

- Define a versioned, synthetic-only network with typed assets and connections.
- Keep service-account counts on building clusters only; calculate feeder totals from descendants.
- Represent position as normalized schematic canvas coordinates, never as geographic coordinates.
- Express failures as typed asset or connection targets with positive integer repair durations.
- Return calculated statuses for assets and connections, with model label `TOPOLOGY_REACHABILITY`.
- Preserve the Day 1 request and fixture shape as a temporary compatibility adapter while no saved runs require migration.
- Keep transport on the current local Fastify server until Task 000 validates Sites.

## Consequences

- The synthetic Navapur fixture has one source, three feeders, six transformers, twelve building clusters, 21 connections, 1,580 accounts, and two critical facilities.
- Reachability skips failed assets and connections. Customer and critical impacts are counted at buildings once, including when multiple failures overlap.
- Electrical power, voltage, current, equipment capacity, SCADA, and real geography remain outside this slice.
- The compatibility adapter must be removed or explicitly retained only after all consumers have moved to the versioned request.

## Revisit trigger

Revisit before introducing persisted scenarios, electrical quantities, map geometry, or replacing Fastify with the verified Sites Worker adapter.
