# V1 story backlog

Status: **planned** unless an individual story has an evidence-linked implementation record. The Day 1 prototype covers part of US-301 and the platform skeleton only. [US-01 and US-02](US-01-02-synthetic-network-outage.md) now have an initial local implementation; automated verification remains pending.

| Epic | Stories | Planned slice |
|---|---|---|
| Synthetic City Studio | US-101 generate city; 102 configure size; 103 seeded reproducibility; 104 validate data; 105 export JSON | 1, 3 |
| Digital Twin Explorer | US-201 graph; 202 inspect asset; 203 search; 204 filter; 205 health metrics | 2, 7 |
| Incident Simulator | US-301 single failure; 302 simultaneous failures; 303 connection failure; 304 presets; 305 reset | 1, 2, 7 |
| Impact Intelligence | US-401 upstream trace; 402 critical facilities; 403 interruption reason; 404 customer category breakdown | 2, 7 |
| Recovery Orchestrator | US-501 crews; 502 schedule; 503 strategies; 504 timeline; 505 constraints; 506 manual priority | 4, 7 |
| Counterfactual Lab | US-601 compare strategies; 602 add crews; 603 alter repair durations; 604 trade-offs; 605 preserve baseline | 5, 7 |
| Resilience Analytics | US-701 availability; 702 curves; 703 customer interruption; 704 critical interruption; 705 recovery comparison | 5, 7 |
| History, Replay and Reports | US-801 save; 802 retrieve; 803 replay; 804 JSON report; 805 printable report; 806 reproducibility verification | 6, 7 |
| Platform and Production | US-901 environments; 902 CI; 903 dataset validation; 904 migrations; 905 Sites release; 906 health; 907 operations docs; 908 resource protection | Task 000, 6, 7 |

**Priority order:** Task 000 runtime proof; canonical contracts and fixtures; complete outage and impact engine; generator; scheduler; counterfactual analytics; history/reports; full UI and release. Manual repair order follows the three automatic strategies. V2 agent work is excluded from this backlog. The local app now has a versioned synthetic-network contract, fixed starter/Navapur fixtures, and node/connection outage inputs; Sites compatibility remains unverified.
