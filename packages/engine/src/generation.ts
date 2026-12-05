import {
  generatorConfigSchema,
  networkSchema,
  type GeneratorConfig,
  type Network,
  type Asset,
} from "@infratwin/contracts";

/** Mulberry32, with explicit unsigned 32-bit state. Never uses wall time/randomness. */
function random32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateNetwork(input: GeneratorConfig): Network {
  const config = generatorConfigSchema.parse(input);
  const {
    seed,
    feederCount,
    transformersPerFeeder,
    buildingsPerTransformer,
    minAccounts,
    maxAccounts,
    criticalSiteCount,
  } = config;
  const random = random32(seed);
  const buildingCount =
    feederCount * transformersPerFeeder * buildingsPerTransformer;
  const criticalIndices = Array.from({ length: buildingCount }, (_, i) => i);
  for (let i = criticalIndices.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [criticalIndices[i], criticalIndices[j]] = [
      criticalIndices[j],
      criticalIndices[i],
    ];
  }
  const critical = new Set(criticalIndices.slice(0, criticalSiteCount));
  const nodes: Asset[] = [];
  const edges: Network["edges"] = [];
  const add = (
    id: string,
    name: string,
    kind: Asset["kind"],
    x: number,
    y: number,
    customerCount = 0,
    buildingCategory: Asset["buildingCategory"] = null,
    isCritical = false,
  ) => {
    nodes.push({
      id,
      name,
      kind,
      source: kind === "SUBSTATION",
      customerCount,
      critical: isCritical,
      buildingCategory,
      position: { x, y },
    });
  };
  const connect = (from: string, to: string) =>
    edges.push({ id: `${from}-${to}`, from, to });
  add("G-SS-01", "Synthetic source", "SUBSTATION", 0.08, 0.5);
  let buildingIndex = 0;
  for (let f = 0; f < feederCount; f++) {
    const feeder = `G-F-${f + 1}`;
    add(
      feeder,
      `Synthetic feeder ${f + 1}`,
      "FEEDER",
      0.3,
      (f + 0.5) / feederCount,
    );
    connect("G-SS-01", feeder);
    for (let t = 0; t < transformersPerFeeder; t++) {
      const transformer = `G-T-${f + 1}-${t + 1}`;
      add(
        transformer,
        `Transformer ${f + 1}.${t + 1}`,
        "TRANSFORMER",
        0.55,
        (f * transformersPerFeeder + t + 0.5) /
          (feederCount * transformersPerFeeder),
      );
      connect(feeder, transformer);
      for (let b = 0; b < buildingsPerTransformer; b++) {
        const id = `G-B-${f + 1}-${t + 1}-${b + 1}`;
        const isCritical = critical.has(buildingIndex);
        const categories = ["RESIDENTIAL", "COMMERCIAL", "INDUSTRIAL"] as const;
        const category = isCritical
          ? "OTHER_CRITICAL"
          : categories[Math.floor(random() * categories.length)];
        const accounts =
          minAccounts + Math.floor(random() * (maxAccounts - minAccounts + 1));
        add(
          id,
          `Synthetic cluster ${buildingIndex + 1}`,
          "BUILDING",
          0.85,
          (buildingIndex + 0.5) / buildingCount,
          accounts,
          category,
          isCritical,
        );
        connect(transformer, id);
        buildingIndex++;
      }
    }
  }
  return networkSchema.parse({
    id: `generated-v1-${seed}-${feederCount}-${transformersPerFeeder}-${buildingsPerTransformer}-${minAccounts}-${maxAccounts}-${criticalSiteCount}`,
    version: 1,
    name: `Generated city · seed ${seed}`,
    synthetic: true,
    nodes,
    edges,
  });
}
