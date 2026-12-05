import {
  scenarioPresetSchema,
  type ScenarioPreset,
} from "@infratwin/contracts";

function presets(
  networkId: string,
  prefix: string,
  criticalId: string,
): ScenarioPreset[] {
  const f1 = `${prefix}F-01`,
    f2 = `${prefix}F-02`,
    source = `${prefix}SS-01`;
  return [
    { id: "single", name: "Single feeder fault", targets: [f2] },
    { id: "independent", name: "Independent feeder faults", targets: [f1, f2] },
    {
      id: "nested",
      name: "Nested source and feeder faults",
      targets: [source, f2],
    },
    {
      id: "connection",
      name: "Source-to-feeder connection fault",
      targets: [`${source}-${f1}`],
    },
    { id: "source", name: "Source substation fault", targets: [source] },
    { id: "critical", name: "Critical site fault", targets: [criticalId] },
  ].map((p) =>
    scenarioPresetSchema.parse({
      id: `${networkId}-${p.id}`,
      name: p.name,
      networkId,
      networkVersion: 1,
      faults: p.targets.map((id, index) => ({
        id: `${p.id}-${index + 1}`,
        target: { type: p.id === "connection" ? "CONNECTION" : "ASSET", id },
        repairMinutes: 60,
      })),
    }),
  );
}
export const scenarioPresets: ScenarioPreset[] = [
  ...presets("starter-v1", "", "B-03"),
  ...presets("navapur-v1", "NV-", "NV-C-03"),
];
