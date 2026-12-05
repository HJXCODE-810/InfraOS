import type { Asset } from "@infratwin/contracts";

export const equipmentNames: Record<Asset["kind"], string> = {
  SUBSTATION: "Supply source",
  FEEDER: "Main supply branch",
  TRANSFORMER: "Transformer",
  BUILDING: "Customer group",
};

export function equipmentDisplayName(asset: Pick<Asset, "name">): string {
  return asset.name
    .replace(/^Synthetic feeder /, "Supply branch ")
    .replace(/^Synthetic cluster /, "Customer group ")
    .replace(/^Synthetic source$/, "Supply source")
    .replace(/ feeder$/, " branch");
}

/** Illustrative UI symbols, not a standards-compliant electrical drawing. */
export function equipmentSvg(
  asset: Pick<Asset, "kind" | "buildingCategory">,
): string {
  const drawing =
    asset.kind === "SUBSTATION"
      ? '<path d="M6 26V10h20v16M3 26h26M10 10V5m6 5V5m6 5V5M18 13l-5 7h5l-3 6"/>'
      : asset.kind === "FEEDER"
        ? '<path d="M4 16h11m0-10v20m0-15h12m-4-4 4 4-4 4M15 23h12m-4-4 4 4-4 4"/>'
        : asset.kind === "TRANSFORMER"
          ? '<circle cx="12" cy="16" r="7"/><circle cx="21" cy="16" r="7"/><path d="M1 16h4m23 0h3"/>'
          : asset.buildingCategory === "HOSPITAL"
            ? '<path d="M6 28V8h20v20M12 8V4h8v4M16 12v10m-5-5h10M3 28h26"/>'
            : asset.buildingCategory === "SCHOOL"
              ? '<path d="m3 13 13-9 13 9M6 12v16h20V12M13 28v-8h6v8M10 15h1m10 0h1"/>'
              : '<path d="M3 28V13h11v15m0-21h14v21M7 17h3m-3 5h3m8-11h5m-5 5h5m-5 5h5M1 28h30"/>';
  return `<svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${drawing}</svg>`;
}
