import {
  generateNetwork,
  screenNetwork,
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
const started = performance.now();
const report = screenNetwork(network, { mode: "SINGLES" });
console.log(
  JSON.stringify({
    runtime: process.version,
    assets: network.nodes.length,
    connections: network.edges.length,
    cases: report.coverage.executedCases,
    milliseconds: Math.round(performance.now() - started),
    summaryBytes: Buffer.byteLength(JSON.stringify(report)),
  }),
);
