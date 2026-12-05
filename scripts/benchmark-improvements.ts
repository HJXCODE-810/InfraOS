import { generateNetwork, compareImprovements } from "@infratwin/engine";
const network = generateNetwork({
  generatorVersion: 1,
  seed: 42,
  feederCount: 6,
  transformersPerFeeder: 4,
  buildingsPerTransformer: 10,
  minAccounts: 10,
  maxAccounts: 100,
  criticalSiteCount: 2,
});
const faults = network.nodes
  .slice(0, 30)
  .map((node, i) => ({
    id: `fault-${i}`,
    target: { type: "ASSET" as const, id: node.id },
    repairMinutes: 30 + i,
  }));
const start = performance.now();
const report = compareImprovements({
  network,
  faults,
  crews: [{ id: "c1", name: "Crew", availableAtMinute: 10 }],
  strategy: "CRITICAL_FIRST",
  objective: "CUSTOMER_INTERRUPTION",
  changes: [
    {
      id: "extra",
      kind: "EXTRA_CREW",
      crew: { id: "c2", name: "Additional crew", availableAtMinute: 0 },
    },
    { id: "earlier", kind: "EARLIER_CREW", crewId: "c1", availableAtMinute: 0 },
    {
      id: "shorter",
      kind: "FASTER_REPAIR",
      faultId: "fault-0",
      repairMinutes: 15,
    },
  ],
});
console.log(
  JSON.stringify({
    node: process.version,
    assets: network.nodes.length,
    faults: faults.length,
    alternatives: report.alternatives.length,
    elapsedMs: Math.round(performance.now() - start),
    bytes: Buffer.byteLength(JSON.stringify(report)),
  }),
);
