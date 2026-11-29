import type { Network } from "@infratwin/contracts";
export const network: Network = {
  id: "starter-v1",
  nodes: [
    ["SS-01", "Substation", 0],
    ["F-01", "West feeder", 0],
    ["F-02", "East feeder", 0],
    ["B-01", "Residential", 120],
    ["B-02", "School", 30],
    ["B-03", "Hospital", 100],
    ["B-04", "Apartments", 250],
  ].map(([id, name, customers]) => ({
    id: String(id),
    name: String(name),
    customers: Number(customers),
    source: id === "SS-01",
    critical: id === "B-03",
  })),
  edges: [
    ["SS-01", "F-01"],
    ["SS-01", "F-02"],
    ["F-01", "B-01"],
    ["F-01", "B-02"],
    ["F-02", "B-03"],
    ["F-02", "B-04"],
  ].map(([from, to]) => ({ id: from + "-" + to, from, to })),
};
