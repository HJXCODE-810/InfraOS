import { z } from "zod";

export const assetKindSchema = z.enum([
  "SUBSTATION",
  "FEEDER",
  "TRANSFORMER",
  "BUILDING",
]);
export const buildingCategorySchema = z.enum([
  "RESIDENTIAL",
  "COMMERCIAL",
  "INDUSTRIAL",
  "SCHOOL",
  "HOSPITAL",
  "OTHER_CRITICAL",
]);

/** Schematic canvas coordinates only; they are never geographic coordinates. */
export const layoutPositionSchema = z.object({
  x: z.number().finite().min(0).max(1),
  y: z.number().finite().min(0).max(1),
});

export const assetSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().min(1).max(120),
  kind: assetKindSchema,
  source: z.boolean(),
  customerCount: z.number().int().nonnegative(),
  critical: z.boolean(),
  buildingCategory: buildingCategorySchema.nullable(),
  position: layoutPositionSchema,
});
export const connectionSchema = z.object({
  id: z.string().min(1).max(100),
  from: z.string().min(1).max(80),
  to: z.string().min(1).max(80),
});
export const networkSchema = z.object({
  id: z.string().min(1).max(80),
  version: z.number().int().positive(),
  name: z.string().min(1).max(120),
  synthetic: z.literal(true),
  nodes: z.array(assetSchema).min(1).max(500),
  edges: z.array(connectionSchema).max(1000),
});

export const faultTargetSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("ASSET"), id: z.string().min(1).max(80) }),
  z.object({ type: z.literal("CONNECTION"), id: z.string().min(1).max(100) }),
]);
export const faultSchema = z.object({
  id: z.string().min(1).max(100),
  target: faultTargetSchema,
  repairMinutes: z.number().int().positive().max(100_000),
});
export const crewSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().min(1).max(120),
  availableAtMinute: z.number().int().nonnegative().max(100_000),
});
export const scenarioSchema = z.object({
  id: z.string().min(1).max(80),
  networkId: z.string().min(1).max(80),
  networkVersion: z.number().int().positive(),
  faults: z.array(faultSchema).max(100),
  crews: z.array(crewSchema).max(100),
});

export const outageRequestSchema = z.object({
  networkId: z.string().min(1).max(80),
  networkVersion: z.number().int().positive(),
  faults: z.array(faultSchema).max(100),
});
export const scenarioPresetSchema = outageRequestSchema.extend({
  id: z.string().min(1).max(100),
  name: z.string().min(1).max(120),
});
export type ScenarioPreset = z.infer<typeof scenarioPresetSchema>;
export const buildingExplanationSchema = z.object({
  assetId: z.string(),
  mode: z.enum(["RADIAL_PATH", "MULTIPLE_PATHS"]),
  supplyPathAssetIds: z.array(z.string()),
  supplyPathConnectionIds: z.array(z.string()),
  blockingFaultIds: z.array(z.string()),
});
export type BuildingExplanation = z.infer<typeof buildingExplanationSchema>;
export const generatorConfigSchema = z
  .object({
    generatorVersion: z.literal(1),
    seed: z.number().int().min(0).max(4294967295),
    feederCount: z.number().int().min(1).max(6),
    transformersPerFeeder: z.number().int().min(1).max(4),
    buildingsPerTransformer: z.number().int().min(1).max(10),
    minAccounts: z.number().int().min(0).max(1000),
    maxAccounts: z.number().int().min(0).max(1000),
    criticalSiteCount: z.number().int().min(0).max(240),
  })
  .strict()
  .superRefine((config, ctx) => {
    if (config.minAccounts > config.maxAccounts)
      ctx.addIssue({
        code: "custom",
        path: ["maxAccounts"],
        message: "Maximum accounts must be at least minimum accounts",
      });
    if (
      config.criticalSiteCount >
      config.feederCount *
        config.transformersPerFeeder *
        config.buildingsPerTransformer
    )
      ctx.addIssue({
        code: "custom",
        path: ["criticalSiteCount"],
        message: "Critical sites cannot exceed buildings",
      });
  });
export type GeneratorConfig = z.infer<typeof generatorConfigSchema>;
export const generatedOutageRequestSchema = z
  .object({
    config: generatorConfigSchema,
    faults: z.array(faultSchema).max(100),
  })
  .strict();
export const generatedNetworkSchema = z.object({
  config: generatorConfigSchema,
  network: networkSchema,
  snapshotHash: z.string().regex(/^[a-f0-9]{64}$/),
});
export type GeneratedNetwork = z.infer<typeof generatedNetworkSchema>;
export const recoveryStrategySchema = z.enum([
  "CRITICAL_FIRST",
  "CUSTOMER_RECOVERY",
  "SHORTEST_REPAIR",
]);
export type RecoveryStrategy = z.infer<typeof recoveryStrategySchema>;
export const screeningOptionsSchema = z
  .object({
    mode: z.enum(["SINGLES", "SELECTED_PAIRS"]),
    candidates: z.array(faultTargetSchema).min(1).max(30).optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.mode === "SELECTED_PAIRS" && !value.candidates)
      ctx.addIssue({
        code: "custom",
        message: "Select up to 30 candidate faults for pair screening",
      });
    if (value.mode === "SINGLES" && value.candidates)
      ctx.addIssue({
        code: "custom",
        message: "Single screening includes every eligible fault",
      });
  });
export type ScreeningOptions = z.infer<typeof screeningOptionsSchema>;
export const screeningRequestSchema = z.union([
  z
    .object({
      networkId: z.string().min(1).max(80),
      networkVersion: z.number().int().positive(),
      options: screeningOptionsSchema,
    })
    .strict(),
  z
    .object({ config: generatorConfigSchema, options: screeningOptionsSchema })
    .strict(),
]);
export const screeningCaseSchema = z.object({
  id: z.string(),
  faults: z.array(faultSchema).min(1).max(2),
  affectedCustomers: z.number().int().nonnegative(),
  affectedCriticalFacilities: z.number().int().nonnegative(),
  availabilityPercent: z.number().min(0).max(100),
});
export type ScreeningCase = z.infer<typeof screeningCaseSchema>;
export const screeningReportSchema = z.object({
  networkSnapshot: networkSchema,
  candidates: z.array(faultTargetSchema).max(600),
  model: z.literal("TOPOLOGY_CONTINGENCY_SCREENING"),
  screeningVersion: z.literal(1),
  networkId: z.string(),
  networkVersion: z.number().int(),
  networkHash: z.string().regex(/^[a-f0-9]{64}$/),
  mode: z.enum(["SINGLES", "SELECTED_PAIRS"]),
  coverage: z.object({
    eligibleTargets: z.number().int(),
    selectedTargets: z.number().int(),
    excludedTargets: z.number().int(),
    requestedCases: z.number().int(),
    executedCases: z.number().int(),
    omittedCases: z.number().int(),
    baselineEvaluations: z.literal(1),
  }),
  worst: z.object({
    affectedCustomers: z.number().int(),
    customerCaseIds: z.array(z.string()),
    affectedCriticalFacilities: z.number().int(),
    criticalCaseIds: z.array(z.string()),
  }),
  cases: z.array(screeningCaseSchema).max(600),
});
export type ScreeningReport = z.infer<typeof screeningReportSchema>;
export const resilienceStudyRequestSchema = z.union([
  z
    .object({
      networkId: z.string().min(1).max(80),
      networkVersion: z.number().int().positive(),
      options: screeningOptionsSchema,
      repairMinutes: z.number().int().positive().max(100000),
      crews: z.array(crewSchema.strict()).min(1).max(8),
    })
    .strict(),
  z
    .object({
      config: generatorConfigSchema,
      options: screeningOptionsSchema,
      repairMinutes: z.number().int().positive().max(100000),
      crews: z.array(crewSchema.strict()).min(1).max(8),
    })
    .strict(),
]);
export const resilienceStrategyMetricsSchema = z
  .object({
    strategy: recoveryStrategySchema,
    customerInterruptionMinutes: z.number().nonnegative(),
    criticalInterruptionMinutes: z.number().nonnegative(),
    fullCustomerRestorationMinute: z.number().int().nonnegative(),
    fullCriticalRestorationMinute: z.number().int().nonnegative(),
    repairCompletionMinute: z.number().int().nonnegative(),
  })
  .strict();
export const resilienceStudyCaseSchema = z
  .object({
    id: z.string(),
    faults: z.array(faultSchema).min(1).max(2),
    affectedCustomers: z.number().int().nonnegative(),
    affectedCriticalFacilities: z.number().int().nonnegative(),
    availabilityPercent: z.number().finite().min(0).max(100),
    strategies: z.array(resilienceStrategyMetricsSchema).length(3),
  })
  .strict();
export type ResilienceStudyCase = z.infer<typeof resilienceStudyCaseSchema>;
export const resilienceStudyReportSchema = z
  .object({
    model: z.literal("TOPOLOGY_RESILIENCE_PREANALYSIS"),
    studyVersion: z.literal(1),
    networkSnapshot: networkSchema,
    networkHash: z.string().regex(/^[a-f0-9]{64}$/),
    mode: z.enum(["SINGLES", "SELECTED_PAIRS"]),
    assumptions: z
      .object({
        repairMinutesPerFault: z.number().int().positive(),
        crews: z.array(crewSchema.strict()).min(1).max(8),
        policiesCompared: z.literal(3),
      })
      .strict(),
    coverage: z
      .object({
        eligibleTargets: z.number().int().nonnegative(),
        selectedTargets: z.number().int().nonnegative(),
        excludedTargets: z.number().int().nonnegative(),
        requestedCases: z.number().int().nonnegative().max(600),
        executedCases: z.number().int().nonnegative().max(600),
        omittedCases: z.number().int().nonnegative(),
        baselineEvaluations: z.literal(1),
        policyEvaluations: z.number().int().nonnegative().max(1800),
      })
      .strict(),
    cases: z.array(resilienceStudyCaseSchema).max(600),
  })
  .strict()
  .superRefine((report, ctx) => {
    if (
      report.coverage.requestedCases !==
      report.coverage.executedCases + report.coverage.omittedCases
    )
      ctx.addIssue({
        code: "custom",
        path: ["coverage"],
        message: "Requested cases must equal executed plus omitted cases",
      });
    if (report.coverage.executedCases !== report.cases.length)
      ctx.addIssue({
        code: "custom",
        path: ["cases"],
        message: "Case count does not match coverage",
      });
    if (report.coverage.policyEvaluations !== report.coverage.executedCases * 3)
      ctx.addIssue({
        code: "custom",
        path: ["coverage", "policyEvaluations"],
        message: "Each case must include three policy evaluations",
      });
    if (
      new Set(report.assumptions.crews.map((crew) => crew.id)).size !==
      report.assumptions.crews.length
    )
      ctx.addIssue({
        code: "custom",
        path: ["assumptions", "crews"],
        message: "Crew IDs must be unique",
      });
    const caseIds = new Set<string>();
    const expectedStrategies = [
      "CRITICAL_FIRST",
      "CUSTOMER_RECOVERY",
      "SHORTEST_REPAIR",
    ];
    report.cases.forEach((item, index) => {
      if (caseIds.has(item.id))
        ctx.addIssue({
          code: "custom",
          path: ["cases", index, "id"],
          message: "Case IDs must be unique",
        });
      caseIds.add(item.id);
      const actual = item.strategies.map((result) => result.strategy);
      if (
        new Set(actual).size !== 3 ||
        expectedStrategies.some(
          (value) => !actual.includes(value as (typeof actual)[number]),
        )
      )
        ctx.addIssue({
          code: "custom",
          path: ["cases", index, "strategies"],
          message: "Each case must include every recovery policy exactly once",
        });
      if (
        item.faults.some(
          (fault) =>
            fault.repairMinutes !== report.assumptions.repairMinutesPerFault,
        )
      )
        ctx.addIssue({
          code: "custom",
          path: ["cases", index, "faults"],
          message: "Fault repair times must match the study assumption",
        });
    });
  });
export type ResilienceStudyReport = z.infer<typeof resilienceStudyReportSchema>;
export const simulationResultSchema = z.object({
  model: z.literal("TOPOLOGY_REACHABILITY"),
  networkId: z.string().min(1),
  networkVersion: z.number().int().positive(),
  totalCustomers: z.number().int().nonnegative(),
  affectedCustomers: z.number().int().nonnegative(),
  energizedCustomers: z.number().int().nonnegative(),
  availabilityPercent: z.number().finite().min(0).max(100),
  noCustomerLoad: z.boolean(),
  affectedCriticalFacilities: z.number().int().nonnegative(),
  explanations: z.array(buildingExplanationSchema),
  feederCustomers: z.array(
    z.object({
      feederId: z.string(),
      customerCount: z.number().int().nonnegative(),
    }),
  ),
  nodes: z.array(
    z.object({
      id: z.string(),
      status: z.enum(["ENERGIZED", "FAILED", "DISCONNECTED"]),
    }),
  ),
  edges: z.array(
    z.object({
      id: z.string(),
      status: z.enum(["ENERGIZED", "FAILED", "DISCONNECTED"]),
    }),
  ),
});

// Day 1 compatibility types remain local to the prototype until saved data
// exists and the API/UI transition is complete.
export const legacyNetworkSchema = z.object({
  id: z.string(),
  nodes: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      source: z.boolean(),
      customers: z.number().int().nonnegative(),
      critical: z.boolean(),
    }),
  ),
  edges: z.array(
    z.object({ id: z.string(), from: z.string(), to: z.string() }),
  ),
});
export const legacyRequestSchema = z.object({
  networkId: z.string(),
  failedNodeIds: z.array(z.string()).max(100),
});

export type Asset = z.infer<typeof assetSchema>;
export type Connection = z.infer<typeof connectionSchema>;
export type Network = z.infer<typeof networkSchema>;
export type Fault = z.infer<typeof faultSchema>;
export type Crew = z.infer<typeof crewSchema>;
export type Scenario = z.infer<typeof scenarioSchema>;
export type LegacyNetwork = z.infer<typeof legacyNetworkSchema>;
export type FaultTarget = z.infer<typeof faultTargetSchema>;

export type AssetStatus = "ENERGIZED" | "FAILED" | "DISCONNECTED";
export type ConnectionStatus = "ENERGIZED" | "FAILED" | "DISCONNECTED";
export const recoveryOptionsSchema = z
  .object({
    faults: z.array(faultSchema).max(30),
    crews: z.array(crewSchema).min(1).max(8),
  })
  .strict();
export const recoveryRequestSchema = z.union([
  z
    .object({
      networkId: z.string().min(1).max(80),
      networkVersion: z.number().int().positive(),
      options: recoveryOptionsSchema,
    })
    .strict(),
  z
    .object({ config: generatorConfigSchema, options: recoveryOptionsSchema })
    .strict(),
]);
export const recoverySnapshotSchema = z.object({
  minute: z.number().int().nonnegative(),
  completedFaultIds: z.array(z.string()),
  affectedCustomers: z.number().int().nonnegative(),
  affectedCriticalFacilities: z.number().int().nonnegative(),
  availabilityPercent: z.number().min(0).max(100),
});
export const recoveryResultSchema = z.object({
  strategy: recoveryStrategySchema,
  assignments: z.array(
    z.object({
      faultId: z.string(),
      crewId: z.string(),
      startMinute: z.number().int().nonnegative(),
      endMinute: z.number().int().positive(),
    }),
  ),
  snapshots: z.array(recoverySnapshotSchema),
  metrics: z.object({
    customerInterruptionMinutes: z.number().nonnegative(),
    criticalInterruptionMinutes: z.number().nonnegative(),
    fullCustomerRestorationMinute: z.number().int().nonnegative(),
    fullCriticalRestorationMinute: z.number().int().nonnegative(),
    repairCompletionMinute: z.number().int().nonnegative(),
    crewBusyMinutes: z.number().nonnegative(),
    availableCrewMinutes: z.number().nonnegative(),
    crewUtilizationPercent: z.number().min(0).max(100),
  }),
});
export type RecoveryResult = z.infer<typeof recoveryResultSchema>;
export const recoveryReportSchema = z.object({
  model: z.literal("TOPOLOGY_RECOVERY"),
  recoveryVersion: z.literal(1),
  networkSnapshot: networkSchema,
  networkHash: z.string().regex(/^[a-f0-9]{64}$/),
  faults: z.array(faultSchema),
  crews: z.array(crewSchema),
  results: z.array(recoveryResultSchema).length(3),
});
export type RecoveryReport = z.infer<typeof recoveryReportSchema>;
export interface Result {
  model: "TOPOLOGY_REACHABILITY";
  networkId: string;
  networkVersion: number;
  totalCustomers: number;
  affectedCustomers: number;
  energizedCustomers: number;
  availabilityPercent: number;
  noCustomerLoad: boolean;
  affectedCriticalFacilities: number;
  explanations: BuildingExplanation[];
  feederCustomers: { feederId: string; customerCount: number }[];
  nodes: { id: string; status: AssetStatus }[];
  edges: { id: string; status: ConnectionStatus }[];
}
