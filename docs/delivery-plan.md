# Delivery plan and quality strategy

## 1. Milestones

Each milestone ends with a reviewable vertical increment. Dates and hours from the shared conversation are planning estimates, not commitments; reset them after confirming the real contest deadline and available time.

### M0 — Planning foundation (now)

- Product brief, scope, user stories, domain and architecture designs, and Task 000 Sites runtime validation plan.
- `AGENTS.md`, architecture diagram, ADR index, and initial CI workflow.
- Confirm contest rules, ownership/licensing, and Sites public demo requirements.
- Decide Node version and supported Windows setup before package bootstrap.

### M1 — Walking vertical slice

- npm workspace skeleton, contracts, deterministic seven-node fixture, engine BFS, API outage endpoint, accessible network view, fault UI, and end-to-end happy path.
- CI expands to install, lint, typecheck, unit/integration tests, build, and browser smoke test.
- Completion gate: F-02 can be selected in UI and produces 350 affected starter-fixture accounts; reset returns to 0.

### M2 — Scenario correctness and history

- Node/edge multi-fault support, graph validation, complete customer/critical metrics, seeded synthetic-data generator, persistence interfaces, and saved run replay.
- Completion gate: golden cases in `domain-design.md` pass; snapshots are versioned.

### M3 — Recovery intelligence

- Crew model, deterministic event scheduling, three strategies, timeline, trade-off comparison, interruption metrics.
- Completion gate: no crew overlap, simultaneous events are batched, strategies start from identical scenarios, deterministic replay.

### M4 — Reports and release quality

- JSON/print report, keyboard/accessibility review, input limits, API security review, performance measurement on reference fixture, verified Sites migration and publishing process.
- Completion gate: clean setup-to-demo guide and a complete reviewer journey on the Sites production app or a documented runnable release if Sites cannot meet a required capability.

### M5 — Submission preparation (only after official rules are verified)

- Update README with actual setup, demo and repository details; produce an honest demo; provide required source/session evidence; submit before the verified deadline.
- Record actual Codex sessions, prompts, human review, commands and results as they occur. Never backfill fabricated evidence.

## 2. Challenge lifecycle evidence plan

The supplied challenge says eight stages run from **Understand** to **Automate**, but does not include the exact names of the six middle stages. The labels below are a working mapping for evidence planning; replace them with the organizer's exact terms when confirmed.

| Stage (working label) | InfraTwin OS evidence to preserve |
|---|---|
| 1. Understand | Problem statement, target users, documented assumptions, synthetic-data boundary |
| 2. Define | Product requirements, scope decisions, user stories, acceptance criteria |
| 3. Plan | Milestones, issue breakdown, Codex task prompts, risk and priority decisions |
| 4. Design | Architecture diagram, domain model, ADRs, API and UI decisions |
| 5. Build | Dated commits/PRs, genuine Codex sessions, model and effort rationale |
| 6. Test | Actual test commands/results, acceptance evidence, regressions found and fixed |
| 7. Review/Release | Human review, security/accessibility checks, release notes, runnable package/live URL |
| 8. Automate | GitHub Actions quality gates, verified Sites release workflow, post-deploy smoke checks |

Do not claim coverage solely because a document exists. For each stage, show a real artifact, decision, or execution trace and explain Codex's contribution and human review.

## 3. CI strategy

Day 1 now has an application skeleton. `.github/workflows/ci.yml` installs locked dependencies, typechecks, runs engine/API tests, and builds the frontend. The remaining CI target is:

1. Install a pinned Node LTS version and run `npm ci`.
2. Run `npm run lint` and `npm run typecheck`.
3. Run unit and integration suites (`npm test -- --run`).
4. Build production artifacts (`npm run build`).
5. Install Playwright Chromium and run the critical browser path (`npm run test:e2e`).
6. Publish artifacts or coverage only when useful; never expose secrets in logs.

Use least-privilege workflow permissions, pin third-party Actions to reviewed major versions or immutable SHAs, and avoid deployment jobs in CI until deployment is separately planned and authorized.

## 4. Test pyramid

- **Engine unit tests:** graph validation, BFS, state derivation, no double count, metric rounding, scheduler invariants, determinism, immutability.
- **API integration tests:** schema validation, status/error shape, fixture lookup, persistence success/failure, request bounds.
- **Web component tests:** accessible status cues, validation/error/loading/empty states, graph selection and reset.
- **Playwright E2E:** open network → inject F-02 → simulate → see 350 affected / one critical site → compare recovery → save → replay → export.
- **Manual review:** keyboard-only flow, small viewport, print report, synthetic-data/disclaimer visibility.

Keep most coverage in the deterministic engine. Coverage percentages are targets to review after a baseline; they are not proof of correctness by themselves.

## 5. Engineering and Codex evidence

For each substantial work item, capture real date, issue/story, objective, actual prompt, changed files, review decisions, actual verification commands/results, and commit/PR references. Record model/reasoning information only when the product exposes it. Store under `docs/codex-evidence/`. Do not create fake sessions or artificial commits for scoring.

The user supplied the challenge weights and submission expectations; record them as the current project brief. Verify the exact middle lifecycle-stage names, eligibility, workshop start-date interpretation, and required submission fields with the organizer before final submission. [OpenAI Build Week's official rules](https://openai.devpost.com/rules) are for a separate July 2026 event and are not a substitute.

## 6. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Wrong or changing contest requirements | Confirm with organizer before scope/deadline decisions; keep dated source link in this doc |
| Scope exceeds solo capacity | Protect P0 vertical slice; defer P1 and AI until core demo is complete |
| Incorrect nested/overlapping fault behavior | Golden fixtures and independent engine tests before UI expansion |
| Misleading real-world interpretation | Synthetic labels and plain-language topology-only disclaimer throughout app/reports |
| Unverified Sites runtime and D1 behavior | Complete Task 000 proof before porting or claiming production readiness |
| AI key leakage or unwanted data transmission later | Server-side secret, opt-in, minimal context, provider boundary; AI never blocks core workflow |
| Evidence invented after the fact | Capture genuine engineering evidence during actual implementation |

## 7. Research references

- The [shared planning conversation](https://chatgpt.com/share/6b0bf446-6720-83ee-806e-aeaf540bbe84) informs the product design; the updated challenge brief and weights were supplied directly by the user.
- [ChatGPT Sites guidance](https://help.openai.com/en/articles/20001339-creating-and-using-chatgpt-sites) describes publishing, storage, source export, and migration caveats. The local Sites skill specifies the Worker build and D1 binding workflow; actual project compatibility remains unverified.
