# Deployment design — ChatGPT Sites first

Status: **planned, unverified**. The owner's master instructions make ChatGPT Sites the primary V1 host. Complete [Task 000 runtime validation](deployment/runtime-validation.md) before moving the Day 1 prototype or claiming production support.

```mermaid
flowchart LR
  B[Public browser] --> F[React frontend hosted by Sites]
  F --> W[Sites Cloudflare Worker API]
  W --> E[Pure TypeScript engine]
  W --> R[Repository interface]
  R --> D[(Sites managed D1)]
  G[GitHub Actions] --> Q[Quality evidence]
  Q -. supported Sites publish workflow .-> F
```

The Sites skill identifies a tracked `.openai/hosting.json`, a Worker ES module at `dist/server/index.js` for server-backed apps, and D1 bindings declared in the manifest. The storage guidance places schema migrations in the source and distinguishes local D1 from the hosted database. It warns that hosted migrations may apply before a deployment succeeds. The Worker has a 128 MB isolate limit and HTTP-based external connections; raw TCP is unavailable. These details shape the plan but do not prove this particular app works there.

Task 000 must verify React rendering, backend request handling, TypeScript execution, D1 access and migrations, durable create/retrieve, BFS execution, frontend-to-API calls, React Flow compatibility, source export, tests, public access, and persistence after redeploy. Record exact results in the checklist. Preserve the Site's required scaffold and identity when the application is adapted.

For user-owned history, use Sites identity where available and authorize each D1 read/write server-side. For anonymous public visitors, decide and validate an isolation mechanism before exposing save/history endpoints. Avoid a local SQLite file in the hosted Worker. Keep the engine free of Worker and D1 imports so it remains runnable in local tests and a future V2 tool adapter.

Use GitHub Actions for source quality gates. Do not assume GitHub Actions can directly publish a Site. Follow the supported Sites save/deploy workflow unless an actual integration is verified. Before public release, review the Site audience, database migrations, limits, backup/export process, and post-deploy smoke result. The [official Sites help](https://help.openai.com/en/articles/20001339-creating-and-using-chatgpt-sites) notes that restoring code does not restore database or uploaded files and that Sites does not bundle a database/file backup-and-restore operation.

Render, Vercel, and Docker Compose are contingency or local-runnable options only if Task 000 identifies a blocking Sites capability and an ADR records the change. They are not the primary V1 deployment architecture.
