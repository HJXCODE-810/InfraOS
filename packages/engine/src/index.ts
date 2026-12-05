import {
  legacyNetworkSchema,
  networkSchema,
  outageRequestSchema,
  type Fault,
  type LegacyNetwork,
  type Network,
  type Result,
} from "@infratwin/contracts";
import { explainBuildings } from "./explanations.js";
export { generateNetwork } from "./generation.js";
export { screenNetwork } from "./screening.js";
export { runResilienceStudy } from "./resilienceStudy.js";
export { simulateRecovery, compareRecovery } from "./recovery.js";
export {
  compareImprovements,
  validateImprovementInput,
} from "./improvements.js";

function validateCanonicalNetwork(network: Network): void {
  const nodeIds = new Set(network.nodes.map((node) => node.id));
  const edgeIds = new Set(network.edges.map((edge) => edge.id));
  if (nodeIds.size !== network.nodes.length)
    throw new Error("Duplicate asset ID");
  if (edgeIds.size !== network.edges.length)
    throw new Error("Duplicate connection ID");

  const sources = network.nodes.filter((node) => node.source);
  if (!sources.length || sources.some((node) => node.kind !== "SUBSTATION"))
    throw new Error("Network must have a source substation");
  const assetsById = new Map(network.nodes.map((node) => [node.id, node]));
  for (const node of network.nodes) {
    if (node.kind === "BUILDING") {
      if (node.source || node.buildingCategory === null)
        throw new Error("Buildings need a category and cannot be a source");
    } else if (
      node.customerCount !== 0 ||
      node.critical ||
      node.buildingCategory !== null
    ) {
      throw new Error(
        "Customer counts and critical designation belong on buildings",
      );
    }
  }

  const adjacency = new Map(
    network.nodes.map((node) => [node.id, [] as string[]]),
  );
  const indegree = new Map(network.nodes.map((node) => [node.id, 0]));
  for (const edge of network.edges) {
    const from = assetsById.get(edge.from);
    const to = assetsById.get(edge.to);
    if (!from || !to) throw new Error("Unknown connection endpoint");
    if (edge.from === edge.to)
      throw new Error("Self-connections are not allowed");
    const allowed =
      (from.kind === "SUBSTATION" && to.kind === "FEEDER") ||
      (from.kind === "FEEDER" &&
        (to.kind === "TRANSFORMER" || to.kind === "BUILDING")) ||
      (from.kind === "TRANSFORMER" && to.kind === "BUILDING");
    if (!allowed)
      throw new Error("Connection violates the distribution asset hierarchy");
    adjacency.get(edge.from)!.push(edge.to);
    indegree.set(edge.to, indegree.get(edge.to)! + 1);
  }
  const queue = [...indegree]
    .filter(([, count]) => count === 0)
    .map(([id]) => id);
  for (let head = 0; head < queue.length; head++) {
    for (const next of adjacency.get(queue[head])!) {
      indegree.set(next, indegree.get(next)! - 1);
      if (indegree.get(next) === 0) queue.push(next);
    }
  }
  if (queue.length !== network.nodes.length)
    throw new Error("Network must be acyclic");

  const energized = walk(network, new Set(), new Set());
  if (energized.size !== network.nodes.length)
    throw new Error("Every asset must be reachable in the healthy baseline");
}

function walk(
  network: Network,
  failedNodes: Set<string>,
  failedEdges: Set<string>,
): Set<string> {
  const adjacency = new Map(
    network.nodes.map((node) => [node.id, [] as { id: string; to: string }[]]),
  );
  for (const edge of network.edges) {
    if (!failedEdges.has(edge.id))
      adjacency.get(edge.from)?.push({ id: edge.id, to: edge.to });
  }
  const queue = network.nodes
    .filter((node) => node.source && !failedNodes.has(node.id))
    .map((node) => node.id);
  const energized = new Set(queue);
  for (let head = 0; head < queue.length; head++) {
    for (const edge of adjacency.get(queue[head])!) {
      if (!failedNodes.has(edge.to) && !energized.has(edge.to)) {
        energized.add(edge.to);
        queue.push(edge.to);
      }
    }
  }
  return energized;
}

function calculateFeederTotals(network: Network): Result["feederCustomers"] {
  const children = new Map(
    network.nodes.map((node) => [node.id, [] as string[]]),
  );
  for (const edge of network.edges) children.get(edge.from)?.push(edge.to);
  return network.nodes
    .filter((node) => node.kind === "FEEDER")
    .map((feeder) => {
      const seen = new Set<string>([feeder.id]);
      const queue = [feeder.id];
      for (let head = 0; head < queue.length; head++) {
        for (const child of children.get(queue[head])!) {
          if (!seen.has(child)) {
            seen.add(child);
            queue.push(child);
          }
        }
      }
      return {
        feederId: feeder.id,
        customerCount: network.nodes
          .filter((node) => node.kind === "BUILDING" && seen.has(node.id))
          .reduce((sum, node) => sum + node.customerCount, 0),
      };
    })
    .sort((a, b) =>
      a.feederId < b.feederId ? -1 : a.feederId > b.feederId ? 1 : 0,
    );
}

function normalizeLegacy(network: LegacyNetwork): Network {
  return {
    id: network.id,
    version: 1,
    name: network.id,
    synthetic: true,
    nodes: network.nodes.map((node, index) => ({
      ...node,
      kind: node.source
        ? "SUBSTATION"
        : node.customers > 0
          ? "BUILDING"
          : "FEEDER",
      customerCount: node.customers,
      buildingCategory:
        node.customers > 0
          ? node.critical
            ? "OTHER_CRITICAL"
            : "RESIDENTIAL"
          : null,
      position: { x: index / Math.max(1, network.nodes.length - 1), y: 0.5 },
    })),
    edges: network.edges,
  };
}

export function simulate(
  input: Network,
  faultInput: string[] | Fault[],
): Result;
export function simulate(
  input: LegacyNetwork,
  faultInput: string[] | Fault[],
): Result;
export function simulate(
  input: Network | LegacyNetwork,
  faultInput: string[] | Fault[],
): Result {
  const parsed =
    "version" in input || "synthetic" in input
      ? networkSchema.parse(input)
      : normalizeLegacy(legacyNetworkSchema.parse(input));
  validateCanonicalNetwork(parsed);

  const suppliedFaults: Fault[] =
    typeof faultInput[0] === "string"
      ? (faultInput as string[]).map((id, index) => ({
          id: `legacy-fault-${index + 1}`,
          target: { type: "ASSET", id },
          repairMinutes: 1,
        }))
      : (faultInput as Fault[]);
  const faults = outageRequestSchema.parse({
    networkId: parsed.id,
    networkVersion: parsed.version,
    faults: suppliedFaults,
  }).faults;
  const faultIds = new Set<string>();
  const targets = new Set<string>();
  const nodeIds = new Set(parsed.nodes.map((node) => node.id));
  const edgeIds = new Set(parsed.edges.map((edge) => edge.id));
  const failedNodes = new Set<string>();
  const failedEdges = new Set<string>();
  for (const fault of faults) {
    const key = `${fault.target.type}:${fault.target.id}`;
    if (faultIds.has(fault.id)) throw new Error("Duplicate fault ID");
    if (targets.has(key)) throw new Error("Duplicate fault target");
    if (!Number.isSafeInteger(fault.repairMinutes) || fault.repairMinutes <= 0)
      throw new Error("Repair duration must be a positive integer");
    if (fault.target.type === "ASSET") {
      if (!nodeIds.has(fault.target.id)) throw new Error("Unknown fault asset");
      failedNodes.add(fault.target.id);
    } else {
      if (!edgeIds.has(fault.target.id))
        throw new Error("Unknown fault connection");
      failedEdges.add(fault.target.id);
    }
    faultIds.add(fault.id);
    targets.add(key);
  }

  const energized = walk(parsed, failedNodes, failedEdges);
  const totalCustomers = parsed.nodes.reduce(
    (sum, node) => sum + node.customerCount,
    0,
  );
  const affectedCustomers = parsed.nodes
    .filter((node) => !energized.has(node.id))
    .reduce((sum, node) => sum + node.customerCount, 0);
  const affectedCriticalFacilities = parsed.nodes.filter(
    (node) => node.critical && !energized.has(node.id),
  ).length;
  return {
    model: "TOPOLOGY_REACHABILITY",
    networkId: parsed.id,
    networkVersion: parsed.version,
    totalCustomers,
    affectedCustomers,
    energizedCustomers: totalCustomers - affectedCustomers,
    availabilityPercent:
      totalCustomers === 0
        ? 100
        : (100 * (totalCustomers - affectedCustomers)) / totalCustomers,
    noCustomerLoad: totalCustomers === 0,
    affectedCriticalFacilities,
    explanations: explainBuildings(parsed, faults),
    feederCustomers: calculateFeederTotals(parsed),
    nodes: [...parsed.nodes]
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
      .map((node) => ({
        id: node.id,
        status: failedNodes.has(node.id)
          ? "FAILED"
          : energized.has(node.id)
            ? "ENERGIZED"
            : "DISCONNECTED",
      })),
    edges: [...parsed.edges]
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
      .map((edge) => ({
        id: edge.id,
        status: failedEdges.has(edge.id)
          ? "FAILED"
          : energized.has(edge.from) && energized.has(edge.to)
            ? "ENERGIZED"
            : "DISCONNECTED",
      })),
  };
}
