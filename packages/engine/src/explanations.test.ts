import { expect, it } from "vitest";
import {
  scenarioPresets,
  networks,
  starterNetwork as network,
} from "@infratwin/fixtures";
import { simulate } from "./index.js";
import { scenarioPresetSchema, type Fault } from "@infratwin/contracts";
const fault = (
  id: string,
  targetId: string,
  type: "ASSET" | "CONNECTION" = "ASSET",
): Fault => ({ id, target: { type, id: targetId }, repairMinutes: 60 });
it("traces radial paths and all nested blockers in supply order", () => {
  const faults = [
    fault("leaf", "B-03"),
    fault("branch", "F-02"),
    fault("link", "F-02-B-03", "CONNECTION"),
    fault("source", "SS-01"),
  ];
  const before = JSON.stringify({ network, faults });
  const result = simulate(network, faults);
  expect(result.explanations.find((e) => e.assetId === "B-03")).toEqual({
    assetId: "B-03",
    mode: "RADIAL_PATH",
    supplyPathAssetIds: ["SS-01", "F-02", "B-03"],
    supplyPathConnectionIds: ["SS-01-F-02", "F-02-B-03"],
    blockingFaultIds: ["source", "branch", "link", "leaf"],
  });
  expect(
    simulate(
      {
        ...network,
        nodes: [...network.nodes].reverse(),
        edges: [...network.edges].reverse(),
      },
      [...faults].reverse(),
    ),
  ).toEqual(result);
  expect(JSON.stringify({ network, faults })).toBe(before);
});
it("has no blockers on healthy branches", () => {
  const result = simulate(network, [fault("f", "F-02")]);
  expect(
    result.explanations.find((e) => e.assetId === "B-01")?.blockingFaultIds,
  ).toEqual([]);
});
it("does not invent a unique path in a multiply supplied branch", () => {
  const multi = {
    ...network,
    edges: [...network.edges, { id: "alternate", from: "F-01", to: "B-03" }],
  };
  expect(
    simulate(multi, [fault("f", "F-02")]).explanations.find(
      (e) => e.assetId === "B-03",
    ),
  ).toEqual({
    assetId: "B-03",
    mode: "MULTIPLE_PATHS",
    supplyPathAssetIds: [],
    supplyPathConnectionIds: [],
    blockingFaultIds: [],
  });
});
it("validates and simulates every fixed preset", () => {
  expect(scenarioPresets).toHaveLength(12);
  expect(new Set(scenarioPresets.map((p) => p.id)).size).toBe(12);
  for (const preset of scenarioPresets) {
    expect(scenarioPresetSchema.parse(preset)).toEqual(preset);
    const selected = networks.find((n) => n.id === preset.networkId)!;
    expect(selected.version).toBe(preset.networkVersion);
    expect(simulate(selected, preset.faults).affectedCustomers).toBeGreaterThan(
      0,
    );
  }
});
