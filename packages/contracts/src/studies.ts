import { z } from "zod";
import {
  networkSchema,
  recoveryOptionsSchema,
  recoveryStrategySchema,
  recoveryResultSchema,
  crewSchema,
} from "./index.js";

export const MAX_STUDY_BYTES = 1_048_576;
const id = z.string().min(1).max(80);
export const improvementChangeSchema = z.discriminatedUnion("kind", [
  z.object({ id, kind: z.literal("EXTRA_CREW"), crew: crewSchema }).strict(),
  z
    .object({
      id,
      kind: z.literal("EARLIER_CREW"),
      crewId: id,
      availableAtMinute: z.number().int().min(0).max(100000),
    })
    .strict(),
  z
    .object({
      id,
      kind: z.literal("FASTER_REPAIR"),
      faultId: z.string().min(1).max(100),
      repairMinutes: z.number().int().min(1).max(100000),
    })
    .strict(),
]);
export const improvementInputSchema = recoveryOptionsSchema
  .extend({
    network: networkSchema,
    strategy: recoveryStrategySchema,
    objective: z.enum(["CUSTOMER_INTERRUPTION", "CRITICAL_INTERRUPTION"]),
    changes: z.array(improvementChangeSchema).max(3),
  })
  .strict()
  .superRefine((input, ctx) => {
    const customers = input.network.nodes.reduce(
      (sum, node) => sum + node.customerCount,
      0,
    );
    // Any supported availability is <=100,000; parallel work cannot exceed the serial repair sum.
    const horizonBound = input.faults.length
      ? 100000 +
        input.faults.reduce((sum, fault) => sum + fault.repairMinutes, 0)
      : 0;
    if (
      !Number.isSafeInteger(customers) ||
      !Number.isSafeInteger(customers * horizonBound)
    )
      ctx.addIssue({
        code: "custom",
        message:
          "Customer counts and repair times exceed exact-integer study limits",
      });
  });
const deltaSchema = z
  .object({
    customerInterruptionMinutes: z.number().finite(),
    criticalInterruptionMinutes: z.number().finite(),
    fullCustomerRestorationMinute: z.number().finite(),
    fullCriticalRestorationMinute: z.number().finite(),
    repairCompletionMinute: z.number().finite(),
    customerImprovementPercent: z.number().finite().nullable(),
  })
  .strict();
const boundedRecoverySchema = recoveryResultSchema
  .extend({
    assignments: recoveryResultSchema.shape.assignments.max(30),
    snapshots: recoveryResultSchema.shape.snapshots.min(1).max(31),
  })
  .strict();
export const improvementReportSchema = z
  .object({
    model: z.literal("TOPOLOGY_IMPROVEMENTS"),
    modelVersion: z.literal(1),
    input: improvementInputSchema,
    baseline: boundedRecoverySchema,
    alternatives: z
      .array(
        z
          .object({
            id,
            change: improvementChangeSchema,
            result: boundedRecoverySchema,
            delta: deltaSchema,
            tradeOff: z.boolean(),
          })
          .strict(),
      )
      .max(3),
    bestAlternativeIds: z.array(id).max(3),
  })
  .strict()
  .superRefine((report, ctx) => {
    const ids = report.alternatives.map((item) => item.id);
    const changes = new Map(
      report.input.changes.map((change) => [change.id, change]),
    );
    if (
      ids.length !== changes.size ||
      new Set(ids).size !== ids.length ||
      report.alternatives.some(
        (item) =>
          item.id !== item.change.id ||
          canonicalJson(item.change) !==
            canonicalJson(changes.get(item.id) ?? null),
      )
    )
      ctx.addIssue({
        code: "custom",
        message: "Alternatives do not match the input changes",
      });
    if (
      new Set(report.bestAlternativeIds).size !==
        report.bestAlternativeIds.length ||
      report.bestAlternativeIds.some((id) => !ids.includes(id))
    )
      ctx.addIssue({
        code: "custom",
        message: "Best alternative references must exist and be unique",
      });
    if (
      report.baseline.strategy !== report.input.strategy ||
      report.alternatives.some(
        (item) => item.result.strategy !== report.input.strategy,
      )
    )
      ctx.addIssue({
        code: "custom",
        message: "All schedules must use the same priority",
      });
  });
export const studyArchiveSchema = z
  .object({
    format: z.literal("INFRATWIN_STUDY"),
    archiveVersion: z.literal(1),
    engineVersion: z.literal("topology-recovery-v1"),
    checksum: z.string().regex(/^[a-f0-9]{64}$/),
    report: improvementReportSchema,
  })
  .strict();
export type ImprovementChange = z.infer<typeof improvementChangeSchema>;
export type ImprovementInput = z.infer<typeof improvementInputSchema>;
export type ImprovementReport = z.infer<typeof improvementReportSchema>;
export type StudyArchive = z.infer<typeof studyArchiveSchema>;
export const importedStudySchema = z
  .object({
    archive: studyArchiveSchema,
    verification: z.literal("NOT_RECALCULATED"),
  })
  .strict();
export const verifiedStudySchema = z
  .object({ matches: z.boolean(), recalculated: studyArchiveSchema })
  .strict();

/** Canonical JSON for checksums; this is not a digital signature. */
export function canonicalJson(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (typeof value === "string" || typeof value === "boolean")
    return JSON.stringify(value);
  if (typeof value === "number" && Number.isFinite(value))
    return JSON.stringify(value);
  if (typeof value === "object")
    return `{${Object.keys(value)
      .sort()
      .map(
        (key) =>
          `${JSON.stringify(key)}:${canonicalJson((value as Record<string, unknown>)[key])}`,
      )
      .join(",")}}`;
  throw new Error("Expected JSON data");
}
