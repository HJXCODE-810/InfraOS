import {
  recoveryOptionsSchema,
  recoveryStrategySchema,
  type Network,
  type Fault,
  type Crew,
  type RecoveryResult,
  type RecoveryStrategy,
} from "@infratwin/contracts";
import { simulate } from "./index.js";

const order = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
export function simulateRecovery(
  network: Network,
  faultInput: Fault[],
  crewInput: Crew[],
  strategyInput: RecoveryStrategy,
): RecoveryResult {
  const { faults, crews } = recoveryOptionsSchema.parse({
    faults: faultInput,
    crews: crewInput,
  });
  const strategy = recoveryStrategySchema.parse(strategyInput);
  if (new Set(crews.map((c) => c.id)).size !== crews.length)
    throw new Error("Duplicate crew ID");
  const baseline = simulate(network, faults);
  const remaining = new Map(faults.map((f) => [f.id, f]));
  const unassigned = new Set(faults.map((f) => f.id));
  const assignments: RecoveryResult["assignments"] = [];
  let active: RecoveryResult["assignments"] = [];
  const snapshot = (minute: number, completedFaultIds: string[]) => {
    const result =
      minute === 0 ? baseline : simulate(network, [...remaining.values()]);
    return {
      minute,
      completedFaultIds,
      affectedCustomers: result.affectedCustomers,
      affectedCriticalFacilities: result.affectedCriticalFacilities,
      availabilityPercent: result.availabilityPercent,
    };
  };
  const snapshots = [snapshot(0, [])];
  let minute = 0;
  while (remaining.size) {
    for (const crew of [...crews].sort((a, b) => order(a.id, b.id))) {
      if (
        crew.availableAtMinute > minute ||
        active.some((a) => a.crewId === crew.id) ||
        !unassigned.size
      )
        continue;
      const committed = new Set(active.map((a) => a.faultId));
      const projected = [...remaining.values()].filter(
        (f) => !committed.has(f.id),
      );
      const context = simulate(network, projected);
      const scores = [...unassigned].map((id) => {
        const fault = remaining.get(id)!;
        const after = simulate(
          network,
          projected.filter((f) => f.id !== id),
        );
        return {
          fault,
          customers: context.affectedCustomers - after.affectedCustomers,
          critical:
            context.affectedCriticalFacilities -
            after.affectedCriticalFacilities,
        };
      });
      scores.sort((a, b) => {
        if (strategy === "CRITICAL_FIRST")
          return (
            b.critical - a.critical ||
            b.customers - a.customers ||
            a.fault.repairMinutes - b.fault.repairMinutes ||
            order(a.fault.id, b.fault.id)
          );
        if (strategy === "CUSTOMER_RECOVERY")
          return (
            b.customers * a.fault.repairMinutes -
              a.customers * b.fault.repairMinutes ||
            b.critical - a.critical ||
            a.fault.repairMinutes - b.fault.repairMinutes ||
            order(a.fault.id, b.fault.id)
          );
        return (
          a.fault.repairMinutes - b.fault.repairMinutes ||
          b.customers - a.customers ||
          b.critical - a.critical ||
          order(a.fault.id, b.fault.id)
        );
      });
      const fault = scores[0].fault;
      const assignment = {
        faultId: fault.id,
        crewId: crew.id,
        startMinute: minute,
        endMinute: minute + fault.repairMinutes,
      };
      assignments.push(assignment);
      active.push(assignment);
      unassigned.delete(fault.id);
    }
    const future = [
      ...active.map((a) => a.endMinute),
      ...crews
        .filter(
          (c) =>
            unassigned.size &&
            c.availableAtMinute > minute &&
            !active.some((a) => a.crewId === c.id),
        )
        .map((c) => c.availableAtMinute),
    ];
    if (!future.length) throw new Error("No progress possible");
    minute = Math.min(...future);
    const completed = active
      .filter((a) => a.endMinute === minute)
      .map((a) => a.faultId)
      .sort(order);
    completed.forEach((id) => remaining.delete(id));
    active = active.filter((a) => a.endMinute !== minute);
    if (completed.length) snapshots.push(snapshot(minute, completed));
  }
  let customerInterruptionMinutes = 0,
    criticalInterruptionMinutes = 0;
  for (let i = 0; i < snapshots.length - 1; i++) {
    const duration = snapshots[i + 1].minute - snapshots[i].minute;
    customerInterruptionMinutes += snapshots[i].affectedCustomers * duration;
    criticalInterruptionMinutes +=
      snapshots[i].affectedCriticalFacilities * duration;
  }
  const repairCompletionMinute = minute;
  const crewBusyMinutes = assignments.reduce(
    (sum, a) => sum + a.endMinute - a.startMinute,
    0,
  );
  const availableCrewMinutes = crews.reduce(
    (sum, c) => sum + Math.max(0, minute - c.availableAtMinute),
    0,
  );
  return {
    strategy,
    assignments,
    snapshots,
    metrics: {
      customerInterruptionMinutes,
      criticalInterruptionMinutes,
      fullCustomerRestorationMinute: snapshots.find(
        (s) => s.affectedCustomers === 0,
      )!.minute,
      fullCriticalRestorationMinute: snapshots.find(
        (s) => s.affectedCriticalFacilities === 0,
      )!.minute,
      repairCompletionMinute,
      crewBusyMinutes,
      availableCrewMinutes,
      crewUtilizationPercent: availableCrewMinutes
        ? (100 * crewBusyMinutes) / availableCrewMinutes
        : 0,
    },
  };
}
export function compareRecovery(
  network: Network,
  faults: Fault[],
  crews: Crew[],
): RecoveryResult[] {
  return (
    ["CRITICAL_FIRST", "CUSTOMER_RECOVERY", "SHORTEST_REPAIR"] as const
  ).map((strategy) => simulateRecovery(network, faults, crews, strategy));
}
