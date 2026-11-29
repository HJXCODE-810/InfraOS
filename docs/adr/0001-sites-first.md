# ADR 0001 — ChatGPT Sites as the V1 production target

**Status:** Proposed; accept after Task 000 runtime validation.

## Context

The owner requires a production Sites release. The current Day 1 prototype uses a Fastify Node process. The installed Sites skill describes a Cloudflare Worker ES module, a hosting manifest, and managed D1 bindings. A running local Node app does not prove that the Worker, UI dependencies, persistence, or public access work in a Site.

## Decision

Keep the simulation engine and contracts pure TypeScript. Validate Sites using the smallest private full-stack proof before migrating the transport and persistence layers. Target React, Worker-compatible HTTP routes, D1 repositories, versioned migrations, and Sites publishing. Keep CI on the GitHub source repository, with the supported Sites save/deploy flow for publication.

## Consequences

- The Fastify server remains a local prototype until an adapter migration is justified by runtime evidence.
- D1 and Sites identity stay behind infrastructure interfaces; engine tests remain runtime independent.
- Public sharing, owner isolation, migration behavior, and source export are explicit release gates.
- Render/Vercel/Compose are contingency or local-runnable choices, subject to a separate decision if Sites cannot satisfy a required capability.

## Acceptance trigger

Record the 13 Task 000 results in [runtime validation](../deployment/runtime-validation.md). Accept this ADR only when the required capabilities are verified, or revise it with the observed constraint and owner's decision.
