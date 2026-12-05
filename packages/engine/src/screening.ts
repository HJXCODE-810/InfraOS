import {
  screeningOptionsSchema,
  type Network,
  type ScreeningOptions,
  type ScreeningCase,
} from "@infratwin/contracts";
import { simulate } from "./index.js";

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
export function screenNetwork(network: Network, input: ScreeningOptions) {
  const options = screeningOptionsSchema.parse(input);
  simulate(network, []); // Validated healthy baseline, independent of manual faults.
  const eligible = [
    ...network.nodes.map((n) => ({ type: "ASSET" as const, id: n.id })),
    ...network.edges.map((e) => ({ type: "CONNECTION" as const, id: e.id })),
  ];
  const key = (target: { type: string; id: string }) =>
    JSON.stringify([target.type, target.id]);
  const valid = new Set(eligible.map(key));
  const targets = [
    ...(options.mode === "SINGLES" ? eligible : options.candidates!),
  ].sort((a, b) => compare(key(a), key(b)));
  if (
    new Set(targets.map(key)).size !== targets.length ||
    targets.some((t) => !valid.has(key(t)))
  )
    throw new Error("Duplicate or unknown screening target");
  const count =
    targets.length +
    (options.mode === "SELECTED_PAIRS"
      ? (targets.length * (targets.length - 1)) / 2
      : 0);
  if (count > 600)
    throw new Error(
      "Screening exceeds 600 cases; use a bounded selected-candidate study",
    );
  const cases: ScreeningCase[] = [];
  const evaluate = (indices: number[]) => {
    const faults = indices.map((i) => ({
      id: `screen-fault-${i + 1}`,
      target: { ...targets[i] },
      repairMinutes: 60,
    }));
    const result = simulate(network, faults);
    cases.push({
      id: `case-${indices.map((i) => i + 1).join("-")}`,
      faults,
      affectedCustomers: result.affectedCustomers,
      affectedCriticalFacilities: result.affectedCriticalFacilities,
      availabilityPercent: result.availabilityPercent,
    });
  };
  for (let i = 0; i < targets.length; i++) evaluate([i]);
  if (options.mode === "SELECTED_PAIRS")
    for (let i = 0; i < targets.length; i++)
      for (let j = i + 1; j < targets.length; j++) evaluate([i, j]);
  cases.sort(
    (a, b) =>
      b.affectedCriticalFacilities - a.affectedCriticalFacilities ||
      b.affectedCustomers - a.affectedCustomers ||
      compare(a.id, b.id),
  );
  const affectedCustomers = Math.max(
    0,
    ...cases.map((c) => c.affectedCustomers),
  );
  const affectedCriticalFacilities = Math.max(
    0,
    ...cases.map((c) => c.affectedCriticalFacilities),
  );
  return {
    model: "TOPOLOGY_CONTINGENCY_SCREENING" as const,
    screeningVersion: 1 as const,
    networkId: network.id,
    networkVersion: network.version,
    mode: options.mode,
    candidates: targets,
    coverage: {
      eligibleTargets: eligible.length,
      selectedTargets: targets.length,
      excludedTargets: eligible.length - targets.length,
      requestedCases: count,
      executedCases: cases.length,
      omittedCases: 0,
      baselineEvaluations: 1 as const,
    },
    worst: {
      affectedCustomers,
      customerCaseIds: cases
        .filter((c) => c.affectedCustomers === affectedCustomers)
        .map((c) => c.id),
      affectedCriticalFacilities,
      criticalCaseIds: cases
        .filter(
          (c) => c.affectedCriticalFacilities === affectedCriticalFacilities,
        )
        .map((c) => c.id),
    },
    cases,
  };
}
