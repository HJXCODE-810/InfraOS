# Domain model and algorithms

## 1. Core concepts

```text
NetworkSnapshot 1 --- * NetworkNode
NetworkSnapshot 1 --- * NetworkEdge
Scenario 1 --- * Fault
Scenario 1 --- * Crew
SimulationRun 1 --- * RepairAssignment
SimulationRun 1 --- * RecoverySnapshot
```

### Current versioned TypeScript shape

```ts
type AssetKind = 'SUBSTATION' | 'FEEDER' | 'TRANSFORMER' | 'BUILDING';
type FaultTarget = { type: 'ASSET' | 'CONNECTION'; id: string };
type AssetStatus = 'ENERGIZED' | 'FAILED' | 'DISCONNECTED';
type Strategy = 'CRITICAL_FIRST' | 'CUSTOMER_RECOVERY' | 'SHORTEST_REPAIR';

interface NetworkNode {
  id: string;
  name: string;
  kind: AssetKind;
  customerCount: number; // service accounts; nonzero only on BUILDING assets
  critical: boolean;
  buildingCategory: 'RESIDENTIAL' | 'COMMERCIAL' | 'INDUSTRIAL' | 'SCHOOL' | 'HOSPITAL' | 'OTHER_CRITICAL' | null;
  position: { x: number; y: number }; // normalized schematic layout, not geography
}

interface NetworkEdge { id: string; from: string; to: string }
interface NetworkSnapshot {
  id: string;
  version: number;
  synthetic: true;
  nodes: NetworkNode[];
  edges: NetworkEdge[];
}
interface Fault { id: string; target: FaultTarget; repairMinutes: number }
interface Crew { id: string; name: string; availableAtMinute: number }
interface Scenario {
  network: NetworkSnapshot;
  faults: Fault[];
  crews: Crew[];
  strategy: Strategy;
}
```

Use service accounts/customer clusters consistently; do not mix a building count with a population count. Non-customer assets have zero customers. A critical facility is a customer site flagged critical. IDs are stable within a network version.

## 2. Graph validation

Before simulation, validate:

- Unique node and edge IDs; each edge endpoint exists; no self-loops.
- At least one source substation; valid non-negative integer customer counts.
- No duplicate faults against one asset; every fault target exists; repair minutes are positive integers.
- Every node is reachable in the healthy baseline.
- The MVP graph is a directed acyclic graph (Kahn topological sort); reject cycles with a useful error.
- A recovery scenario has at least one usable crew.

Keep structural validation separate from simulation so import/API/UI surfaces share one definition of valid data.

## 3. Outage propagation

Build an adjacency list keyed by `edge.from`. Seed a queue with every healthy source. Traverse outgoing edges breadth-first, skipping failed edges and edges whose destination node is failed. Every visited asset is energized. A failed node is `FAILED`; a healthy unvisited node is `DISCONNECTED`; a visited node is `ENERGIZED`.

For each customer site, count its service accounts once if its node is not energized. Count critical sites separately. This reachability definition handles a future graph with alternate paths better than marking every descendant of a fault as failed.

Expected complexity: adjacency construction and traversal are **O(V + E)** time and **O(V + E)** memory for V nodes and E edges, excluding output sorting. If deterministic output sorting is included, add its sorting cost explicitly in benchmarks.

## 4. Recovery simulation

The engine uses integer minutes and a discrete-event queue:

1. Calculate time-zero impact.
2. Assign eligible unassigned repairs to available crews using the selected strategy.
3. Record each repair start and end minute; a crew works on at most one repair at a time.
4. Advance simulation time to the earliest scheduled completion.
5. Complete all repairs at that minute as one event batch.
6. Recompute source reachability and impact; append a snapshot.
7. Continue until every fault is repaired; return assignments, snapshots, and summary metrics.

Nested faults may provide no immediate recovery when repaired individually. Use a stable fallback ranking so the scheduler still progresses. Do not let a UI order or object key iteration change the result.

## 5. Metrics

- **Total customers:** sum of customer counts across customer sites in the network.
- **Affected customers:** sum across non-energized customer sites, counted once per site.
- **Availability percent:** `100 × energized / total`; define zero-total handling and rounding in API contract.
- **Affected critical facilities:** count of critical sites not energized.
- **Customer interruption minutes:** sum over each timeline interval of `affectedCustomers × intervalDuration`.
- **Critical interruption minutes:** sum over intervals of `affectedCriticalFacilities × intervalDuration`.
- **Full restoration time:** first minute with no affected customers (or a distinct “not fully restored” state if faults remain unable to restore load).
- **Repair completion time:** completion time of the final scheduled repair.

Customer interruption metric:

```text
CIM = Σ affectedCustomers[i] × (minute[i+1] − minute[i])
```

Keep metric labels and units visible in reports. These are service-impact metrics, not electrical engineering measurements.

## 6. Starter fixture and reference network

### Vertical-slice starter fixture

Seven nodes, six edges, 500 synthetic customer accounts: SS-01; feeders F-01 and F-02; residential B-01 (120); school B-02 (30); hospital B-03 (100, critical); apartments B-04 (250). The feeders have 150 and 350 accounts respectively. This supports explicit golden tests before scaling up.

### Navapur synthetic fixture

One source substation, three feeders, six transformers, twelve building clusters, 21 connections, 1,580 synthetic service accounts, and two critical facilities. Counts are stored on building clusters and derived feeder totals are 300, 800, and 480. Maintain a single source of truth for topology and customer totals. Coordinates are normalized schematic positions. The fixture is synthetic and does not describe an actual city or utility.

## 7. Golden acceptance cases

| Case | Expected |
|---|---|
| Healthy starter network | 0 affected; all 500 energized |
| F-01 fault | 150 affected |
| F-02 fault | 350 affected; one critical facility affected |
| F-01 + F-02 | 500 affected, no double counting |
| SS-01 fault | 500 affected |
| F-01 → B-01 edge fault | 120 affected |
| Unknown/duplicate target | Structured validation error |
| Same input twice | Same ordered result; no input mutation |
| Simultaneous repair completion | Apply all completions before next snapshot |
| Multiple crews | No overlapping assignments for any one crew |
