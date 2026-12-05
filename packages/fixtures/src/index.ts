import {
  legacyNetworkSchema,
  networkSchema,
  type LegacyNetwork,
  type Network,
} from "@infratwin/contracts";

function asset(
  id: string,
  name: string,
  kind: Network["nodes"][number]["kind"],
  x: number,
  y: number,
  customerCount = 0,
  buildingCategory: Network["nodes"][number]["buildingCategory"] = null,
  critical = false,
  source = false,
): Network["nodes"][number] {
  return {
    id,
    name,
    kind,
    source,
    customerCount,
    critical,
    buildingCategory,
    position: { x, y },
  };
}

const starter: Network = {
  id: "starter-v1",
  version: 1,
  name: "Starter Network",
  synthetic: true,
  nodes: [
    asset("SS-01", "Substation", "SUBSTATION", 0.1, 0.5, 0, null, false, true),
    asset("F-01", "West feeder", "FEEDER", 0.35, 0.25),
    asset("F-02", "East feeder", "FEEDER", 0.35, 0.75),
    asset("B-01", "Residential", "BUILDING", 0.75, 0.1, 120, "RESIDENTIAL"),
    asset("B-02", "School", "BUILDING", 0.75, 0.35, 30, "SCHOOL"),
    asset("B-03", "Hospital", "BUILDING", 0.75, 0.65, 100, "HOSPITAL", true),
    asset("B-04", "Apartments", "BUILDING", 0.75, 0.9, 250, "RESIDENTIAL"),
  ],
  edges: [
    ["SS-01", "F-01"],
    ["SS-01", "F-02"],
    ["F-01", "B-01"],
    ["F-01", "B-02"],
    ["F-02", "B-03"],
    ["F-02", "B-04"],
  ].map(([from, to]) => ({ id: `${from}-${to}`, from, to })),
};

const navapurNodes: Network["nodes"] = [
  asset(
    "NV-SS-01",
    "Navapur synthetic substation",
    "SUBSTATION",
    0.08,
    0.5,
    0,
    null,
    false,
    true,
  ),
  asset("NV-F-01", "North feeder", "FEEDER", 0.3, 0.18),
  asset("NV-F-02", "Central feeder", "FEEDER", 0.3, 0.5),
  asset("NV-F-03", "South feeder", "FEEDER", 0.3, 0.82),
  asset("NV-T-01", "North transformer A", "TRANSFORMER", 0.55, 0.08),
  asset("NV-T-02", "North transformer B", "TRANSFORMER", 0.55, 0.28),
  asset("NV-T-03", "Central transformer A", "TRANSFORMER", 0.55, 0.4),
  asset("NV-T-04", "Central transformer B", "TRANSFORMER", 0.55, 0.6),
  asset("NV-T-05", "South transformer A", "TRANSFORMER", 0.55, 0.72),
  asset("NV-T-06", "South transformer B", "TRANSFORMER", 0.55, 0.92),
  asset("NV-C-01", "North homes 1", "BUILDING", 0.86, 0.02, 80, "RESIDENTIAL"),
  asset("NV-C-02", "North shops", "BUILDING", 0.86, 0.12, 70, "COMMERCIAL"),
  asset(
    "NV-C-03",
    "North hospital",
    "BUILDING",
    0.86,
    0.22,
    90,
    "HOSPITAL",
    true,
  ),
  asset("NV-C-04", "North homes 2", "BUILDING", 0.86, 0.32, 60, "RESIDENTIAL"),
  asset(
    "NV-C-05",
    "Central homes 1",
    "BUILDING",
    0.86,
    0.39,
    200,
    "RESIDENTIAL",
  ),
  asset(
    "NV-C-06",
    "Central industry",
    "BUILDING",
    0.86,
    0.46,
    200,
    "INDUSTRIAL",
  ),
  asset(
    "NV-C-07",
    "Central homes 2",
    "BUILDING",
    0.86,
    0.54,
    200,
    "RESIDENTIAL",
  ),
  asset(
    "NV-C-08",
    "Central school",
    "BUILDING",
    0.86,
    0.61,
    200,
    "SCHOOL",
    true,
  ),
  asset("NV-C-09", "South homes 1", "BUILDING", 0.86, 0.69, 110, "RESIDENTIAL"),
  asset(
    "NV-C-10",
    "South workshops",
    "BUILDING",
    0.86,
    0.77,
    120,
    "INDUSTRIAL",
  ),
  asset("NV-C-11", "South homes 2", "BUILDING", 0.86, 0.85, 130, "RESIDENTIAL"),
  asset("NV-C-12", "South market", "BUILDING", 0.86, 0.96, 120, "COMMERCIAL"),
];

const navapurPairs: [string, string][] = [
  ["NV-SS-01", "NV-F-01"],
  ["NV-SS-01", "NV-F-02"],
  ["NV-SS-01", "NV-F-03"],
  ["NV-F-01", "NV-T-01"],
  ["NV-F-01", "NV-T-02"],
  ["NV-F-02", "NV-T-03"],
  ["NV-F-02", "NV-T-04"],
  ["NV-F-03", "NV-T-05"],
  ["NV-F-03", "NV-T-06"],
  ["NV-T-01", "NV-C-01"],
  ["NV-T-01", "NV-C-02"],
  ["NV-T-02", "NV-C-03"],
  ["NV-T-02", "NV-C-04"],
  ["NV-T-03", "NV-C-05"],
  ["NV-T-03", "NV-C-06"],
  ["NV-T-04", "NV-C-07"],
  ["NV-T-04", "NV-C-08"],
  ["NV-T-05", "NV-C-09"],
  ["NV-T-05", "NV-C-10"],
  ["NV-T-06", "NV-C-11"],
  ["NV-T-06", "NV-C-12"],
];

export const starterNetwork = networkSchema.parse(starter);
export const navapurNetwork: Network = networkSchema.parse({
  id: "navapur-v1",
  version: 1,
  name: "Navapur Fictional Distribution Network",
  synthetic: true,
  nodes: navapurNodes,
  edges: navapurPairs.map(([from, to]) => ({ id: `${from}-${to}`, from, to })),
});

// Legacy fixture stays exported for Day 1 callers while the contract/API/UI
// transition is completed. No production or user data uses this shape.
export const network: LegacyNetwork = legacyNetworkSchema.parse({
  id: starterNetwork.id,
  nodes: starterNetwork.nodes.map((node) => ({
    id: node.id,
    name: node.name,
    source: node.source,
    customers: node.customerCount,
    critical: node.critical,
  })),
  edges: starterNetwork.edges,
});

export const networks: Network[] = [starterNetwork, navapurNetwork];
export { scenarioPresets } from "./presets.js";
