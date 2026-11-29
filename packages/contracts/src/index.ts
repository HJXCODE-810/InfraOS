import { z } from "zod";
export const networkSchema = z.object({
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
export const requestSchema = z.object({
  networkId: z.string(),
  failedNodeIds: z.array(z.string()).max(100),
});
export type Network = z.infer<typeof networkSchema>;
export interface Result {
  totalCustomers: number;
  affectedCustomers: number;
  affectedCriticalFacilities: number;
  nodes: { id: string; status: "ENERGIZED" | "FAILED" | "DISCONNECTED" }[];
}
