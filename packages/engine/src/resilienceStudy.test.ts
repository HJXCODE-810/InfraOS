import { expect, it } from "vitest";
import { starterNetwork } from "@infratwin/fixtures";
import { resilienceStudyReportSchema } from "@infratwin/contracts";
import { runResilienceStudy } from "./resilienceStudy.js";

const crew = [{ id: "crew-1", name: "Crew 1", availableAtMinute: 0 }];

it("joins single-fault outage impact with all three repair policies", () => {
  const report = runResilienceStudy(
    starterNetwork,
    { mode: "SINGLES" },
    60,
    crew,
  );
  const west = report.cases.find((item) =>
    item.faults.some((fault) => fault.target.id === "F-01"),
  )!;
  const east = report.cases.find((item) =>
    item.faults.some((fault) => fault.target.id === "F-02"),
  )!;
  expect(report.coverage).toEqual({
    eligibleTargets: 13,
    selectedTargets: 13,
    excludedTargets: 0,
    requestedCases: 13,
    executedCases: 13,
    omittedCases: 0,
    baselineEvaluations: 1,
    policyEvaluations: 39,
  });
  expect(west.affectedCustomers).toBe(150);
  expect(west.strategies).toHaveLength(3);
  expect(west.strategies[0].customerInterruptionMinutes).toBe(9000);
  expect(east.affectedCustomers).toBe(350);
  expect(east.affectedCriticalFacilities).toBe(1);
  expect(east.strategies[0].customerInterruptionMinutes).toBe(21000);
  expect(east.strategies[0].criticalInterruptionMinutes).toBe(60);
  expect(
    report.cases.every((item) =>
      item.faults.every((f) => f.repairMinutes === 60),
    ),
  ).toBe(true);
  const invalidPolicySet = structuredClone(report);
  invalidPolicySet.cases[0].strategies[0] = {
    ...invalidPolicySet.cases[0].strategies[0],
    strategy: "CUSTOMER_RECOVERY",
  };
  expect(resilienceStudyReportSchema.safeParse(invalidPolicySet).success).toBe(
    false,
  );
  expect(
    resilienceStudyReportSchema.safeParse({ ...report, untrusted: true })
      .success,
  ).toBe(false);
});

it("evaluates selected unordered pairs once, respects crew assumptions and stays immutable", () => {
  const input = {
    mode: "SELECTED_PAIRS" as const,
    candidates: [
      { type: "ASSET" as const, id: "F-01" },
      { type: "ASSET" as const, id: "F-02" },
      { type: "CONNECTION" as const, id: "F-01-B-01" },
    ],
  };
  const before = JSON.stringify({ network: starterNetwork, input, crew });
  const report = runResilienceStudy(starterNetwork, input, 30, [
    ...crew,
    { id: "crew-2", name: "Crew 2", availableAtMinute: 15 },
  ]);
  expect(report.cases).toHaveLength(6);
  expect(report.coverage.policyEvaluations).toBe(18);
  expect(report.assumptions.repairMinutesPerFault).toBe(30);
  expect(report.assumptions.crews).toHaveLength(2);
  expect(new Set(report.cases.map((item) => item.id)).size).toBe(6);
  expect(
    runResilienceStudy(
      starterNetwork,
      {
        ...input,
        candidates: [...input.candidates].reverse(),
      },
      30,
      [...crew, { id: "crew-2", name: "Crew 2", availableAtMinute: 15 }],
    ),
  ).toEqual(report);
  expect(JSON.stringify({ network: starterNetwork, input, crew })).toBe(before);
});

it("rejects bad assumptions and selected-pair workloads beyond existing limits", () => {
  expect(() =>
    runResilienceStudy(starterNetwork, { mode: "SINGLES" }, 0, crew),
  ).toThrow();
  expect(() =>
    runResilienceStudy(starterNetwork, { mode: "SINGLES" }, 60, []),
  ).toThrow();
  expect(() =>
    runResilienceStudy(starterNetwork, { mode: "SINGLES" }, 60, [
      crew[0],
      crew[0],
    ]),
  ).toThrow(/unique/);
  expect(() =>
    runResilienceStudy(
      starterNetwork,
      {
        mode: "SELECTED_PAIRS",
        candidates: Array.from({ length: 30 }, (_, i) => ({
          type: "ASSET" as const,
          id: `missing-${i}`,
        })),
      },
      60,
      crew,
    ),
  ).toThrow();
});
