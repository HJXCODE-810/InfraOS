import { expect, it } from "vitest";
import { starterNetwork as network } from "@infratwin/fixtures";
import { simulateRecovery, compareRecovery, generateNetwork } from "./index.js";
import {
  recoveryResultSchema,
  type Fault,
  type Crew,
} from "@infratwin/contracts";
const faults: Fault[] = [
  { id: "west", target: { type: "ASSET", id: "F-01" }, repairMinutes: 30 },
  { id: "east", target: { type: "ASSET", id: "F-02" }, repairMinutes: 60 },
];
const crews: Crew[] = [{ id: "c1", name: "Crew 1", availableAtMinute: 0 }];
it("matches hand-calculated one-crew trade-offs", () => {
  const before = JSON.stringify({ network, faults, crews });
  const results = compareRecovery(network, faults, crews);
  expect(results.map((r) => r.metrics.customerInterruptionMinutes)).toEqual([
    34500, 34500, 36000,
  ]);
  expect(results.map((r) => r.metrics.criticalInterruptionMinutes)).toEqual([
    60, 60, 90,
  ]);
  expect(results[0].assignments.map((a) => a.faultId)).toEqual([
    "east",
    "west",
  ]);
  expect(results[2].assignments.map((a) => a.faultId)).toEqual([
    "west",
    "east",
  ]);
  for (const result of results) {
    expect(recoveryResultSchema.parse(result)).toEqual(result);
    expect(result.metrics.fullCustomerRestorationMinute).toBe(90);
    expect(result.metrics.crewUtilizationPercent).toBe(100);
  }
  expect(JSON.stringify({ network, faults, crews })).toBe(before);
});
it("uses two crews without overlapping and matches exact interval metrics", () => {
  const result = simulateRecovery(
    network,
    faults,
    [...crews, { id: "c2", name: "Crew 2", availableAtMinute: 0 }],
    "CRITICAL_FIRST",
  );
  expect(result.metrics.customerInterruptionMinutes).toBe(25500);
  expect(result.snapshots.map((s) => [s.minute, s.affectedCustomers])).toEqual([
    [0, 500],
    [30, 350],
    [60, 0],
  ]);
  expect(result.metrics.crewUtilizationPercent).toBe(75);
  for (const crew of ["c1", "c2"]) {
    const jobs = result.assignments.filter((a) => a.crewId === crew);
    for (let i = 1; i < jobs.length; i++)
      expect(jobs[i].startMinute).toBeGreaterThanOrEqual(jobs[i - 1].endMinute);
  }
});
it("batches simultaneous completions in one snapshot", () => {
  const same = faults.map((f) => ({ ...f, repairMinutes: 30 }));
  const result = simulateRecovery(
    network,
    same,
    [...crews, { id: "c2", name: "Crew 2", availableAtMinute: 0 }],
    "CRITICAL_FIRST",
  );
  expect(result.snapshots).toHaveLength(2);
  expect(result.snapshots[1].completedFaultIds).toEqual(["east", "west"]);
  expect(result.metrics.customerInterruptionMinutes).toBe(15000);
});
it("accounts for delayed crews and advances to their availability", () => {
  const result = simulateRecovery(
    network,
    [faults[0]],
    [{ ...crews[0], availableAtMinute: 10 }],
    "SHORTEST_REPAIR",
  );
  expect(result.assignments[0]).toEqual({
    faultId: "west",
    crewId: "c1",
    startMinute: 10,
    endMinute: 40,
  });
  expect(result.metrics.customerInterruptionMinutes).toBe(6000);
  expect(result.metrics.availableCrewMinutes).toBe(30);
  expect(result.metrics.crewUtilizationPercent).toBe(100);
});
it("assigns a delayed second crew before the first completion", () => {
  const result = simulateRecovery(
    network,
    faults,
    [crews[0], { id: "c2", name: "Crew 2", availableAtMinute: 5 }],
    "CRITICAL_FIRST",
  );
  expect(result.assignments.find((a) => a.crewId === "c2")?.startMinute).toBe(
    5,
  );
  expect(result.metrics.customerInterruptionMinutes).toBe(26250);
});
it("projects committed repairs when scoring the next crew without restoring them early", () => {
  const nested: Fault[] = [
    { id: "source", target: { type: "ASSET", id: "SS-01" }, repairMinutes: 10 },
    { id: "a-west", target: { type: "ASSET", id: "F-01" }, repairMinutes: 20 },
    { id: "z-east", target: { type: "ASSET", id: "F-02" }, repairMinutes: 20 },
  ];
  const result = simulateRecovery(
    network,
    nested,
    [crews[0], { id: "c2", name: "Crew 2", availableAtMinute: 5 }],
    "CRITICAL_FIRST",
  );
  expect(
    result.assignments.slice(0, 2).map((a) => [a.faultId, a.startMinute]),
  ).toEqual([
    ["source", 0],
    ["z-east", 5],
  ]);
  expect(result.snapshots[0].affectedCustomers).toBe(500);
  expect(result.snapshots[1].minute).toBe(10);
  expect(result.snapshots[1].affectedCustomers).toBe(500);
});
it("progresses with nested zero-benefit faults and separates repair/customer times", () => {
  const nested: Fault[] = [
    { id: "source", target: { type: "ASSET", id: "SS-01" }, repairMinutes: 10 },
    { id: "west", target: { type: "ASSET", id: "F-01" }, repairMinutes: 20 },
  ];
  const result = simulateRecovery(network, nested, crews, "CUSTOMER_RECOVERY");
  expect(result.metrics.customerInterruptionMinutes).toBe(500 * 10 + 150 * 20);
  const zeroNetwork = {
    ...network,
    nodes: network.nodes.map((n) => ({
      ...n,
      customerCount: 0,
      critical: false,
    })),
  };
  const zero = simulateRecovery(
    zeroNetwork,
    [faults[0]],
    crews,
    "SHORTEST_REPAIR",
  );
  expect(zero.metrics.fullCustomerRestorationMinute).toBe(0);
  expect(zero.metrics.repairCompletionMinute).toBe(30);
  expect(zero.metrics.customerInterruptionMinutes).toBe(0);
});
it("handles genuinely zero immediate benefit on all candidates", () => {
  const chain: Fault[] = [
    { id: "source", target: { type: "ASSET", id: "SS-01" }, repairMinutes: 10 },
    { id: "west", target: { type: "ASSET", id: "F-01" }, repairMinutes: 20 },
    { id: "east", target: { type: "ASSET", id: "F-02" }, repairMinutes: 20 },
  ];
  expect(
    compareRecovery(network, chain, crews).every(
      (r) =>
        r.assignments.length === 3 &&
        r.snapshots.at(-1)?.affectedCustomers === 0,
    ),
  ).toBe(true);
});
it("is deterministic under input reordering and keeps no-fault results well-defined", () => {
  expect(
    compareRecovery(
      {
        ...network,
        nodes: [...network.nodes].reverse(),
        edges: [...network.edges].reverse(),
      },
      [...faults].reverse(),
      [...crews].reverse(),
    ),
  ).toEqual(compareRecovery(network, faults, crews));
  const healthy = compareRecovery(network, [], crews);
  expect(
    healthy.every(
      (r) =>
        r.assignments.length === 0 &&
        r.metrics.repairCompletionMinute === 0 &&
        r.metrics.crewUtilizationPercent === 0,
    ),
  ).toBe(true);
});
it("supports generated networks and rejects invalid requests", () => {
  const n = generateNetwork({
    generatorVersion: 1,
    seed: 42,
    feederCount: 1,
    transformersPerFeeder: 1,
    buildingsPerTransformer: 1,
    minAccounts: 20,
    maxAccounts: 20,
    criticalSiteCount: 1,
  });
  expect(
    simulateRecovery(
      n,
      [{ id: "f", target: { type: "ASSET", id: "G-SS-01" }, repairMinutes: 5 }],
      crews,
      "CRITICAL_FIRST",
    ).metrics.customerInterruptionMinutes,
  ).toBe(100);
  for (const bad of [[], [crews[0], crews[0]]])
    expect(() => compareRecovery(network, faults, bad)).toThrow();
  expect(() =>
    compareRecovery(
      network,
      [...faults, { ...faults[0], id: "another" }],
      crews,
    ),
  ).toThrow();
  expect(() =>
    compareRecovery(network, [{ ...faults[0], repairMinutes: 0 }], crews),
  ).toThrow();
  expect(() =>
    compareRecovery(network, faults, [{ ...crews[0], availableAtMinute: -1 }]),
  ).toThrow();
  expect(() =>
    compareRecovery(network, Array(31).fill(faults[0]), crews),
  ).toThrow();
});
