import { networkSchema, type Network, type Result } from "@infratwin/contracts";
export function simulate(input: Network, failedIds: string[]): Result {
  const n = networkSchema.parse(input);
  const ids = new Set(n.nodes.map((v) => v.id));
  const failed = new Set(failedIds);
  if (
    ids.size !== n.nodes.length ||
    failed.size !== failedIds.length ||
    failedIds.some((id) => !ids.has(id))
  )
    throw new Error("Duplicate or unknown asset");
  const adjacency = new Map(n.nodes.map((v) => [v.id, [] as string[]]));
  const degree = new Map(n.nodes.map((v) => [v.id, 0]));
  if (new Set(n.edges.map((e) => e.id)).size !== n.edges.length)
    throw new Error("Duplicate edge");
  for (const e of n.edges) {
    if (!ids.has(e.from) || !ids.has(e.to))
      throw new Error("Unknown edge endpoint");
    adjacency.get(e.from)!.push(e.to);
    degree.set(e.to, degree.get(e.to)! + 1);
  }
  const sorted = [...degree].filter(([, d]) => !d).map(([id]) => id);
  for (let i = 0; i < sorted.length; i++)
    for (const to of adjacency.get(sorted[i])!) {
      degree.set(to, degree.get(to)! - 1);
      if (!degree.get(to)) sorted.push(to);
    }
  if (sorted.length !== ids.size) throw new Error("Cyclic network");
  function walk(blocked: Set<string>) {
    const queue = n.nodes
      .filter((v) => v.source && !blocked.has(v.id))
      .map((v) => v.id);
    const seen = new Set(queue);
    for (let i = 0; i < queue.length; i++)
      for (const to of adjacency.get(queue[i])!)
        if (!blocked.has(to) && !seen.has(to)) {
          seen.add(to);
          queue.push(to);
        }
    return seen;
  }
  if (walk(new Set()).size !== ids.size)
    throw new Error("Network is not source-reachable");
  const seen = walk(failed);
  return {
    totalCustomers: n.nodes.reduce((s, v) => s + v.customers, 0),
    affectedCustomers: n.nodes
      .filter((v) => !seen.has(v.id))
      .reduce((s, v) => s + v.customers, 0),
    affectedCriticalFacilities: n.nodes.filter(
      (v) => v.critical && !seen.has(v.id),
    ).length,
    nodes: [...n.nodes]
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((v) => ({
        id: v.id,
        status: failed.has(v.id)
          ? "FAILED"
          : seen.has(v.id)
            ? "ENERGIZED"
            : "DISCONNECTED",
      })),
  };
}
