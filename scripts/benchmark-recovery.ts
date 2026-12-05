import {
  generateNetwork,
  compareRecovery,
} from "../packages/engine/src/index.js";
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
    id: `f-${i}`,
    target: { type: "ASSET" as const, id: node.id },
    repairMinutes: 30 + i,
  }));
const crews = [{ id: "crew-1", name: "Crew 1", availableAtMinute: 0 }];
const started = performance.now();
const results = compareRecovery(network, faults, crews);
console.log(
  JSON.stringify({
    runtime: process.version,
    assets: network.nodes.length,
    faults: faults.length,
    crews: crews.length,
    strategies: results.length,
    milliseconds: Math.round(performance.now() - started),
    resultBytes: Buffer.byteLength(JSON.stringify(results)),
  }),
);
