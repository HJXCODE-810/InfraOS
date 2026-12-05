import type {
  BuildingExplanation,
  Connection,
  Fault,
  Network,
} from "@infratwin/contracts";

/** Unique upstream paths only. Multiple paths need a separate cut-set analysis. */
export function explainBuildings(
  network: Network,
  faults: Fault[],
): BuildingExplanation[] {
  const parents = new Map<string, Connection[]>();
  for (const edge of network.edges) {
    const edges = parents.get(edge.to) ?? [];
    edges.push(edge);
    parents.set(edge.to, edges);
  }
  const faultByAsset = new Map(
    faults
      .filter((f) => f.target.type === "ASSET")
      .map((f) => [f.target.id, f.id]),
  );
  const faultByConnection = new Map(
    faults
      .filter((f) => f.target.type === "CONNECTION")
      .map((f) => [f.target.id, f.id]),
  );
  return network.nodes
    .filter((n) => n.kind === "BUILDING")
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map((building) => {
      const path = [building.id];
      const connections: Connection[] = [];
      let current = building.id;
      while (parents.has(current)) {
        const incoming = parents.get(current)!;
        if (incoming.length !== 1)
          return {
            assetId: building.id,
            mode: "MULTIPLE_PATHS",
            supplyPathAssetIds: [],
            supplyPathConnectionIds: [],
            blockingFaultIds: [],
          };
        const edge = incoming[0];
        connections.push(edge);
        path.push(edge.from);
        current = edge.from;
      }
      path.reverse();
      connections.reverse();
      const blockers: string[] = [];
      path.forEach((id, index) => {
        const assetFault = faultByAsset.get(id);
        if (assetFault) blockers.push(assetFault);
        const connectionFault =
          connections[index] && faultByConnection.get(connections[index].id);
        if (connectionFault) blockers.push(connectionFault);
      });
      return {
        assetId: building.id,
        mode: "RADIAL_PATH",
        supplyPathAssetIds: path,
        supplyPathConnectionIds: connections.map((e) => e.id),
        blockingFaultIds: blockers,
      };
    });
}
