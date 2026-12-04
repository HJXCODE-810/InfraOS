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
  feederCustomers: { feederId: string; customerCount: number }[];
  nodes: { id: string; status: AssetStatus }[];
  edges: { id: string; status: ConnectionStatus }[];
}
