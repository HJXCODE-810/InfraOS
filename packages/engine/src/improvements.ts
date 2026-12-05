import {
  improvementInputSchema,
  type ImprovementInput,
  type ImprovementChange,
  type ImprovementReport,
} from "@infratwin/contracts/studies";
import type { Crew, Fault } from "@infratwin/contracts";
import { simulate } from "./index.js";
import { simulateRecovery } from "./recovery.js";

const order = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
function applyChange(
  input: ImprovementInput,
  change: ImprovementChange,
): { faults: Fault[]; crews: Crew[] } {
  const faults = input.faults.map((fault) => ({
    ...fault,
    target: { ...fault.target },
  }));
  const crews = input.crews.map((crew) => ({ ...crew }));
  if (change.kind === "EXTRA_CREW") {
    if (crews.length >= 8 || crews.some((crew) => crew.id === change.crew.id))
      throw new Error(
        "Extra crew must have a new ID and keep the total at eight or fewer",
      );
    crews.push({ ...change.crew });
  } else if (change.kind === "EARLIER_CREW") {
    const crew = crews.find((item) => item.id === change.crewId);
    if (!crew || change.availableAtMinute >= crew.availableAtMinute)
      throw new Error(
        "Choose an existing crew and an earlier availability minute",
      );
    crew.availableAtMinute = change.availableAtMinute;
  } else {
    const fault = faults.find((item) => item.id === change.faultId);
    if (!fault || change.repairMinutes >= fault.repairMinutes)
      throw new Error("Choose an existing fault and a shorter repair time");
    fault.repairMinutes = change.repairMinutes;
  }
  return { faults, crews };
}
/** Validates imported study inputs without running stored repair schedules. */
export function validateImprovementInput(raw: unknown): ImprovementInput {
  const input = improvementInputSchema.parse(raw);
  simulate(input.network, input.faults);
  if (new Set(input.crews.map((crew) => crew.id)).size !== input.crews.length)
    throw new Error("Duplicate crew ID");
  if (
    new Set(input.changes.map((change) => change.id)).size !==
    input.changes.length
  )
    throw new Error("Duplicate alternative ID");
  input.changes.forEach((change) => applyChange(input, change));
  return input;
}
export function compareImprovements(raw: ImprovementInput): ImprovementReport {
  const input = validateImprovementInput(raw);
  input.changes.sort((a, b) => order(a.id, b.id));
  const baseline = simulateRecovery(
    input.network,
    input.faults,
    input.crews,
    input.strategy,
  );
  const alternatives = input.changes.map((change) => {
    const candidate = applyChange(input, change);
    const result = simulateRecovery(
      input.network,
      candidate.faults,
      candidate.crews,
      input.strategy,
    );
    const b = baseline.metrics,
      r = result.metrics;
    const delta = {
      customerInterruptionMinutes:
        b.customerInterruptionMinutes - r.customerInterruptionMinutes,
      criticalInterruptionMinutes:
        b.criticalInterruptionMinutes - r.criticalInterruptionMinutes,
      fullCustomerRestorationMinute:
        b.fullCustomerRestorationMinute - r.fullCustomerRestorationMinute,
      fullCriticalRestorationMinute:
        b.fullCriticalRestorationMinute - r.fullCriticalRestorationMinute,
      repairCompletionMinute:
        b.repairCompletionMinute - r.repairCompletionMinute,
      customerImprovementPercent: b.customerInterruptionMinutes
        ? (100 *
            (b.customerInterruptionMinutes - r.customerInterruptionMinutes)) /
          b.customerInterruptionMinutes
        : null,
    };
    return {
      id: change.id,
      change,
      result,
      delta,
      tradeOff: [
        delta.customerInterruptionMinutes,
        delta.criticalInterruptionMinutes,
        delta.fullCustomerRestorationMinute,
        delta.fullCriticalRestorationMinute,
        delta.repairCompletionMinute,
      ].some((value) => value < 0),
    };
  });
  const metric =
    input.objective === "CUSTOMER_INTERRUPTION"
      ? "customerInterruptionMinutes"
      : "criticalInterruptionMinutes";
  const best = Math.min(
    baseline.metrics[metric],
    ...alternatives.map((item) => item.result.metrics[metric]),
  );
  const bestAlternativeIds =
    best < baseline.metrics[metric]
      ? alternatives
          .filter((item) => item.result.metrics[metric] === best)
          .map((item) => item.id)
      : [];
  return {
    model: "TOPOLOGY_IMPROVEMENTS",
    modelVersion: 1,
    input,
    baseline,
    alternatives,
    bestAlternativeIds,
  };
}
