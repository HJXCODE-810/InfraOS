import { expect, it } from "vitest";
import { starterNetwork as network, navapurNetwork } from "@infratwin/fixtures";
import { screenNetwork, simulate, generateNetwork } from "./index.js";
it("covers all 465 singles and pairs for thirty candidates", () => {
  const candidates = [
    ...navapurNetwork.nodes.map((n) => ({ type: "ASSET" as const, id: n.id })),
    ...navapurNetwork.edges
      .slice(0, 8)
      .map((e) => ({ type: "CONNECTION" as const, id: e.id })),
  ];
  const result = screenNetwork(navapurNetwork, {
    mode: "SELECTED_PAIRS",
    candidates,
  });
  expect(result.cases).toHaveLength(465);
  expect(
    new Set(
      result.cases.map((c) => JSON.stringify(c.faults.map((f) => f.target))),
    ).size,
  ).toBe(465);
});
it("screens each single target against a healthy baseline without mutation", () => {
  const before = JSON.stringify(network);
  const report = screenNetwork(network, { mode: "SINGLES" });
  expect(report.coverage).toEqual({
    eligibleTargets: 13,
    selectedTargets: 13,
    excludedTargets: 0,
    requestedCases: 13,
    executedCases: 13,
    omittedCases: 0,
    baselineEvaluations: 1,
  });
  expect(
    new Set(report.cases.map((c) => JSON.stringify(c.faults[0].target))).size,
  ).toBe(13);
  expect(report.worst.affectedCustomers).toBe(500);
  expect(report.worst.affectedCriticalFacilities).toBe(1);
  for (const item of report.cases) {
    const manual = simulate(network, item.faults);
    expect(item.affectedCustomers).toBe(manual.affectedCustomers);
    expect(item.affectedCriticalFacilities).toBe(
      manual.affectedCriticalFacilities,
    );
  }
  expect(JSON.stringify(network)).toBe(before);
  expect(
    screenNetwork(
      {
        ...network,
        nodes: [...network.nodes].reverse(),
        edges: [...network.edges].reverse(),
      },
      { mode: "SINGLES" },
    ),
  ).toEqual(report);
});
it("counts unordered pairs once, includes singles, discloses exclusions and ignores candidate order", () => {
  const candidates = [
    { type: "ASSET" as const, id: "F-01" },
    { type: "ASSET" as const, id: "F-02" },
    { type: "CONNECTION" as const, id: "F-01-B-01" },
  ];
  const report = screenNetwork(network, { mode: "SELECTED_PAIRS", candidates });
  expect(report.cases).toHaveLength(6);
  expect(report.coverage.excludedTargets).toBe(10);
  expect(report.cases.filter((c) => c.faults.length === 2)).toHaveLength(3);
  expect(
    screenNetwork(network, {
      mode: "SELECTED_PAIRS",
      candidates: [...candidates].reverse(),
    }),
  ).toEqual(report);
});
it("rejects duplicate, unknown, missing, oversized or mismatched mode inputs", () => {
  const t = { type: "ASSET" as const, id: "F-01" };
  expect(() =>
    screenNetwork(network, { mode: "SELECTED_PAIRS", candidates: [t, t] }),
  ).toThrow();
  expect(() =>
    screenNetwork(network, {
      mode: "SELECTED_PAIRS",
      candidates: [{ ...t, id: "missing" }],
    }),
  ).toThrow();
  expect(() => screenNetwork(network, { mode: "SELECTED_PAIRS" })).toThrow();
  expect(() =>
    screenNetwork(network, { mode: "SINGLES", candidates: [t] }),
  ).toThrow();
  expect(() =>
    screenNetwork(network, {
      mode: "SELECTED_PAIRS",
      candidates: Array(31).fill(t),
    }),
  ).toThrow();
  const large = {
    ...network,
    edges: [
      ...network.edges,
      ...Array.from({ length: 600 }, (_, i) => ({
        id: `parallel-${i}`,
        from: "SS-01",
        to: "F-01",
      })),
    ],
  };
  expect(() => screenNetwork(large, { mode: "SINGLES" })).toThrow(/600/);
});
it("screens the maximum generator configuration and records workload", () => {
  const generated = generateNetwork({
    generatorVersion: 1,
    seed: 42,
    feederCount: 6,
    transformersPerFeeder: 4,
    buildingsPerTransformer: 10,
    minAccounts: 10,
    maxAccounts: 100,
    criticalSiteCount: 2,
  });
  const started = performance.now();
  const report = screenNetwork(generated, { mode: "SINGLES" });
  console.info(
    `Maximum generated network: ${report.cases.length} cases in ${(performance.now() - started).toFixed(1)} ms (local test process)`,
  );
  expect(report.cases).toHaveLength(541);
  expect(report.worst.affectedCustomers).toBe(
    simulate(generated, []).totalCustomers,
  );
});
