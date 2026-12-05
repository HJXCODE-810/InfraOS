import { expect, it } from "vitest";
import { generateNetwork, simulate } from "./index.js";
import {
  generatorConfigSchema,
  type GeneratorConfig,
} from "@infratwin/contracts";
const config: GeneratorConfig = {
  generatorVersion: 1,
  seed: 42,
  feederCount: 2,
  transformersPerFeeder: 2,
  buildingsPerTransformer: 3,
  minAccounts: 10,
  maxAccounts: 100,
  criticalSiteCount: 2,
};
it("generates byte-identical data without mutating configuration", () => {
  const before = JSON.stringify(config);
  expect(JSON.stringify(generateNetwork(config))).toBe(
    JSON.stringify(generateNetwork({ ...config })),
  );
  expect(JSON.stringify(config)).toBe(before);
  expect(generateNetwork({ ...config, seed: 43 })).not.toEqual(
    generateNetwork(config),
  );
});
it("matches a hand-counted network with fixed account ranges", () => {
  const network = generateNetwork({
    ...config,
    minAccounts: 20,
    maxAccounts: 20,
  });
  expect(network.nodes).toHaveLength(19);
  expect(network.edges).toHaveLength(18);
  const result = simulate(network, []);
  expect(result.totalCustomers).toBe(240);
  expect(result.affectedCustomers).toBe(0);
  expect(result.feederCustomers.map((f) => f.customerCount)).toEqual([
    120, 120,
  ]);
  expect(simulate(network, ["G-F-1"]).affectedCustomers).toBe(120);
  expect(simulate(network, ["G-SS-01"]).affectedCustomers).toBe(240);
});
it.each([0, 1, 42, 4294967295])(
  "validates full bounds and ownership for seed %s",
  (seed) => {
    const network = generateNetwork({
      ...config,
      seed,
      feederCount: 6,
      transformersPerFeeder: 4,
      buildingsPerTransformer: 10,
      criticalSiteCount: 240,
    });
    expect(network.nodes).toHaveLength(271);
    expect(new Set(network.nodes.map((n) => n.id)).size).toBe(271);
    expect(network.edges).toHaveLength(270);
    expect(network.nodes.filter((n) => n.critical)).toHaveLength(240);
    for (const node of network.nodes.filter((n) => !n.source))
      expect(network.edges.filter((e) => e.to === node.id)).toHaveLength(1);
    expect(
      network.nodes
        .filter((n) => n.kind !== "BUILDING")
        .every((n) => n.customerCount === 0),
    ).toBe(true);
    expect(
      simulate(network, []).nodes.every((n) => n.status === "ENERGIZED"),
    ).toBe(true);
  },
);
it("supports zero accounts and no critical sites", () => {
  const network = generateNetwork({
    ...config,
    minAccounts: 0,
    maxAccounts: 0,
    criticalSiteCount: 0,
  });
  expect(network.nodes.filter((n) => n.critical)).toHaveLength(0);
  expect(simulate(network, []).noCustomerLoad).toBe(true);
});
it("rejects invalid config at the pure engine boundary", () => {
  for (const invalid of [
    { seed: -1 },
    { seed: 1.2 },
    { feederCount: 7 },
    { minAccounts: 101, maxAccounts: 100 },
    { criticalSiteCount: 13 },
    { generatorVersion: 2 },
    { surprise: true },
  ]) {
    const input = { ...config, ...invalid };
    expect(generatorConfigSchema.safeParse(input).success).toBe(false);
    expect(() => generateNetwork(input as GeneratorConfig)).toThrow();
  }
});
