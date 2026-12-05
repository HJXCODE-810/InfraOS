import {
  resilienceStudyRequestSchema,
  type Network,
  type ResilienceStudyReport,
  type ScreeningOptions,
  type Crew,
} from "@infratwin/contracts";
import { screenNetwork } from "./screening.js";
import { simulateRecovery } from "./recovery.js";

const strategies = [
  "CRITICAL_FIRST",
  "CUSTOMER_RECOVERY",
  "SHORTEST_REPAIR",
] as const;

/**
 * Join the existing consequence screen and recovery policies into one bounded,
 * deterministic study. Detailed event schedules are calculated on demand when
 * a user opens a case in the recovery workspace.
 */
export function runResilienceStudy(
  network: Network,
  options: ScreeningOptions,
  repairMinutes: number,
  crews: Crew[],
): Omit<ResilienceStudyReport, "networkHash"> {
  resilienceStudyRequestSchema.parse({
    networkId: network.id,
    networkVersion: network.version,
    options,
    repairMinutes,
    crews,
  });
  if (new Set(crews.map((crew) => crew.id)).size !== crews.length)
    throw new Error("Crew IDs must be unique");
  const screened = screenNetwork(network, options);
  const cases = screened.cases.map((item) => {
    const faults = item.faults.map((fault) => ({
      ...fault,
      repairMinutes,
      target: { ...fault.target },
    }));
    const caseCrews = crews.map((crew) => ({ ...crew }));
    const policyResults = strategies.map((strategy) => {
      const result = simulateRecovery(network, faults, caseCrews, strategy);
      return {
        strategy,
        customerInterruptionMinutes: result.metrics.customerInterruptionMinutes,
        criticalInterruptionMinutes: result.metrics.criticalInterruptionMinutes,
        fullCustomerRestorationMinute:
          result.metrics.fullCustomerRestorationMinute,
        fullCriticalRestorationMinute:
          result.metrics.fullCriticalRestorationMinute,
        repairCompletionMinute: result.metrics.repairCompletionMinute,
      };
    });
    return {
      id: item.id,
      faults,
      affectedCustomers: item.affectedCustomers,
      affectedCriticalFacilities: item.affectedCriticalFacilities,
      availabilityPercent: item.availabilityPercent,
      strategies: policyResults,
    };
  });
  return {
    model: "TOPOLOGY_RESILIENCE_PREANALYSIS",
    studyVersion: 1,
    networkSnapshot: network,
    mode: options.mode,
    assumptions: {
      repairMinutesPerFault: repairMinutes,
      crews: crews.map((crew) => ({ ...crew })),
      policiesCompared: 3,
    },
    coverage: {
      eligibleTargets: screened.coverage.eligibleTargets,
      selectedTargets: screened.coverage.selectedTargets,
      excludedTargets: screened.coverage.excludedTargets,
      requestedCases: screened.coverage.requestedCases,
      executedCases: cases.length,
      omittedCases: screened.coverage.omittedCases,
      baselineEvaluations: 1,
      policyEvaluations: cases.length * strategies.length,
    },
    cases,
  };
}
