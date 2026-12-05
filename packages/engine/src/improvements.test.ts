import { expect, it } from "vitest";
import { starterNetwork as network } from "@infratwin/fixtures";
import { compareImprovements } from "./index.js";
import {
  improvementReportSchema,
  type ImprovementInput,
} from "@infratwin/contracts/studies";
const input: ImprovementInput = {
  network,
  faults: [
    { id: "west", target: { type: "ASSET", id: "F-01" }, repairMinutes: 30 },
    { id: "east", target: { type: "ASSET", id: "F-02" }, repairMinutes: 60 },
  ],
  crews: [{ id: "c1", name: "Crew 1", availableAtMinute: 0 }],
  strategy: "CRITICAL_FIRST",
  objective: "CUSTOMER_INTERRUPTION",
  changes: [
    {
      id: "extra",
      kind: "EXTRA_CREW",
      crew: { id: "c2", name: "Crew 2", availableAtMinute: 0 },
    },
    { id: "faster", kind: "FASTER_REPAIR", faultId: "east", repairMinutes: 30 },
  ],
};
it("compares exact intervention benefits and distinguishes hospital restoration", () => {
  const before = JSON.stringify(input);
  const report = improvementReportSchema.parse(compareImprovements(input));
  expect(report.baseline.metrics.customerInterruptionMinutes).toBe(34500);
  const extra = report.alternatives.find((item) => item.id === "extra")!;
  expect(extra.result.metrics.customerInterruptionMinutes).toBe(25500);
  expect(extra.delta.customerInterruptionMinutes).toBe(9000);
  expect(extra.delta.customerImprovementPercent).toBeCloseTo(26.0869565);
  expect(extra.delta.fullCriticalRestorationMinute).toBe(0);
  const faster = report.alternatives.find((item) => item.id === "faster")!;
  expect(faster.result.metrics.customerInterruptionMinutes).toBe(19500);
  expect(faster.delta.fullCriticalRestorationMinute).toBe(30);
  expect(report.bestAlternativeIds).toEqual(["faster"]);
  expect(JSON.stringify(input)).toBe(before);
  expect(compareImprovements(input)).toEqual(report);
});
it("returns no recommendation when an extra crew cannot improve the selected objective", () => {
  const report = compareImprovements({
    ...input,
    objective: "CRITICAL_INTERRUPTION",
    changes: [input.changes[0]],
  });
  expect(report.bestAlternativeIds).toEqual([]);
  expect(report.alternatives[0].delta.criticalInterruptionMinutes).toBe(0);
});
it("handles earlier availability, healthy baselines and zero interruption without invalid percentages", () => {
  const report = compareImprovements({
    ...input,
    crews: [{ ...input.crews[0], availableAtMinute: 10 }],
    changes: [
      {
        id: "earlier",
        kind: "EARLIER_CREW",
        crewId: "c1",
        availableAtMinute: 0,
      },
    ],
  });
  expect(report.alternatives[0].delta.customerInterruptionMinutes).toBe(5000);
  expect(report.alternatives[0].delta.fullCriticalRestorationMinute).toBe(10);
  const healthy = compareImprovements({
    ...input,
    faults: [],
    changes: [input.changes[0]],
  });
  expect(healthy.bestAlternativeIds).toEqual([]);
  expect(healthy.alternatives[0].delta.customerImprovementPercent).toBeNull();
});
it("rejects duplicate IDs, invalid alternatives and resource limits", () => {
  const invalid: ImprovementInput[] = [
    { ...input, changes: [input.changes[0], input.changes[0]] },
    {
      ...input,
      changes: [
        {
          id: "bad",
          kind: "FASTER_REPAIR",
          faultId: "missing",
          repairMinutes: 1,
        },
      ],
    },
    {
      ...input,
      changes: [
        {
          id: "bad",
          kind: "FASTER_REPAIR",
          faultId: "east",
          repairMinutes: 60,
        },
      ],
    },
    {
      ...input,
      changes: [
        { id: "bad", kind: "EARLIER_CREW", crewId: "c1", availableAtMinute: 0 },
      ],
    },
    {
      ...input,
      changes: [{ id: "bad", kind: "EXTRA_CREW", crew: input.crews[0] }],
    },
    {
      ...input,
      crews: Array.from({ length: 8 }, (_, i) => ({
        id: `crew${i}`,
        name: "Crew",
        availableAtMinute: 0,
      })),
      changes: [input.changes[0]],
    },
  ];
  invalid.forEach((candidate) =>
    expect(() => compareImprovements(candidate)).toThrow(),
  );
});
it("canonicalizes alternative order and exposes adverse heuristic trade-offs", () => {
  expect(
    compareImprovements({ ...input, changes: [...input.changes].reverse() }),
  ).toEqual(compareImprovements(input));
  // Shortening west from 30 to 10 min changes customer/minute priority, delaying the hospital.
  const trade = compareImprovements({
    ...input,
    strategy: "CUSTOMER_RECOVERY",
    changes: [
      {
        id: "short-west",
        kind: "FASTER_REPAIR",
        faultId: "west",
        repairMinutes: 10,
      },
    ],
  });
  expect(trade.alternatives[0].result.metrics.customerInterruptionMinutes).toBe(
    500 * 10 + 350 * 60,
  );
  expect(trade.alternatives[0].delta.customerInterruptionMinutes).toBe(8500);
  expect(trade.alternatives[0].delta.fullCriticalRestorationMinute).toBe(-10);
  expect(trade.alternatives[0].tradeOff).toBe(true);
});

it("rejects scenarios whose account-minute arithmetic cannot remain exact", () => {
  const oversized = {
    ...input,
    network: {
      ...network,
      nodes: network.nodes.map((node) => ({
        ...node,
        customerCount: node.kind === "BUILDING" ? 100_000_000_000 : 0,
      })),
    },
  };
  expect(() => compareImprovements(oversized)).toThrow("exact-integer");
});
