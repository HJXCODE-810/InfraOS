import { useMemo, useState } from "react";
import type { Fault, FaultTarget, Network, Result } from "@infratwin/contracts";
import {
  equipmentDisplayName,
  equipmentNames,
  equipmentSvg,
} from "./equipmentSymbols";

const stateText = {
  ENERGIZED: "Supply connected",
  FAILED: "Failure applied",
  DISCONNECTED: "No supply path",
  UNKNOWN: "Awaiting result",
};

/** Topology filtering and layout only. Fault propagation stays in the server engine. */
function visibleAssets(network: Network, branch: string) {
  if (branch === "ALL") return new Set(network.nodes.map((node) => node.id));
  const ids = new Set([branch]);
  for (const direction of ["from", "to"] as const) {
    const seen = new Set([branch]);
    const queue = [branch];
    for (let i = 0; i < queue.length; i++) {
      for (const edge of network.edges) {
        if (edge[direction] !== queue[i]) continue;
        const next = direction === "from" ? edge.to : edge.from;
        if (!seen.has(next)) {
          seen.add(next);
          ids.add(next);
          queue.push(next);
        }
      }
    }
  }
  return ids;
}

export function NetworkMap({
  network,
  result,
  faults,
  busy,
  onToggle,
  onInspect,
}: {
  network: Network;
  result: Result | undefined;
  faults: Fault[];
  busy: boolean;
  onToggle: (target: FaultTarget, checked: boolean) => void;
  onInspect: (target: FaultTarget) => void;
}) {
  const branches = network.nodes.filter((node) => node.kind === "FEEDER");
  const [branch, setBranch] = useState(() =>
    network.nodes.filter((node) => node.kind === "BUILDING").length > 8
      ? (branches[0]?.id ?? "ALL")
      : "ALL",
  );
  const visible = useMemo(
    () => visibleAssets(network, branch),
    [network, branch],
  );
  const nodes = network.nodes.filter((node) => visible.has(node.id));
  const edges = network.edges.filter(
    (edge) => visible.has(edge.from) && visible.has(edge.to),
  );
  const kinds = (
    ["SUBSTATION", "FEEDER", "TRANSFORMER", "BUILDING"] as const
  ).filter((kind) => nodes.some((node) => node.kind === kind));
  const largestColumn = Math.max(
    ...kinds.map((kind) => nodes.filter((node) => node.kind === kind).length),
  );
  const height = Math.max(460, largestColumn * 112 + 112);
  const width = kinds.length * 224;
  const positions = new Map(
    nodes.map((node) => {
      const column = nodes
        .filter((item) => item.kind === node.kind)
        .sort(
          (a, b) => a.position.y - b.position.y || a.id.localeCompare(b.id),
        );
      const rank = column.findIndex((item) => item.id === node.id);
      return [
        node.id,
        {
          x: kinds.indexOf(node.kind) * 224 + 112,
          y: 56 + ((rank + 0.5) * (height - 112)) / column.length,
        },
      ];
    }),
  );
  const selected = (target: FaultTarget) =>
    faults.some(
      (fault) =>
        fault.target.type === target.type && fault.target.id === target.id,
    );
  function toggle(target: FaultTarget) {
    if (!busy) {
      onInspect(target);
      onToggle(target, !selected(target));
    }
  }
  const assetName = equipmentDisplayName;
  return (
    <section aria-label="Synthetic supply schematic" data-ready="true">
      <div className="supply-board-heading">
        <div>
          <h3>Your supply network</h3>
          <p>
            Follow the supply from left to right. Click a symbol to simulate a
            failure; click again to remove it.
          </p>
        </div>
        <label>
          Area to view
          <select
            value={branch}
            onChange={(event) => setBranch(event.target.value)}
          >
            <option value="ALL">Whole network</option>
            {branches.map((node) => (
              <option key={node.id} value={node.id}>
                {assetName(node)} · {node.id}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="schematic-legend" aria-label="Supply status legend">
        <span>
          <i className="legend-live" />
          Supply connected
        </span>
        <span>
          <i className="legend-failed" />
          Failure applied
        </span>
        <span>
          <i className="legend-off" />
          No supply path
        </span>
      </div>
      <div
        className="supply-board-scroll"
        tabIndex={0}
        role="region"
        aria-label="Scrollable supply diagram"
      >
        <div
          className="supply-stage-labels"
          style={{ width, gridTemplateColumns: `repeat(${kinds.length}, 1fr)` }}
        >
          {kinds.map((kind, index) => (
            <div key={kind}>
              <span>0{index + 1}</span>
              {equipmentNames[kind]}
            </div>
          ))}
        </div>
        <div className="supply-board" style={{ width, height }}>
          <svg
            className="supply-links"
            width={width}
            height={height}
            aria-label="Supply connections"
          >
            {edges.map((edge) => {
              const from = positions.get(edge.from)!,
                to = positions.get(edge.to)!;
              const middle = (from.x + to.x) / 2;
              const d = `M${from.x + 78} ${from.y}C${middle} ${from.y} ${middle} ${to.y} ${to.x - 78} ${to.y}`;
              const status =
                result?.edges.find((item) => item.id === edge.id)?.status ??
                "UNKNOWN";
              const target: FaultTarget = { type: "CONNECTION", id: edge.id };
              return (
                <g
                  key={edge.id}
                  data-connection-id={edge.id}
                  data-status={status}
                >
                  <path className="supply-wire" d={d} />
                  <path
                    className="supply-wire-hit"
                    d={d}
                    role="button"
                    tabIndex={busy ? -1 : 0}
                    aria-disabled={busy}
                    aria-pressed={selected(target)}
                    aria-label={`Connection ${edge.from} to ${edge.to}: ${stateText[status]}. ${selected(target) ? "Remove" : "Add"} simulated fault`}
                    onFocus={() => onInspect(target)}
                    onClick={() => toggle(target)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        toggle(target);
                      }
                    }}
                  />
                </g>
              );
            })}
          </svg>
          {nodes.map((node) => {
            const position = positions.get(node.id)!;
            const status =
              result?.nodes.find((item) => item.id === node.id)?.status ??
              "UNKNOWN";
            const target: FaultTarget = { type: "ASSET", id: node.id };
            return (
              <button
                key={node.id}
                type="button"
                className="supply-equipment"
                data-asset-id={node.id}
                data-kind={node.kind}
                data-status={status}
                style={{ left: position.x, top: position.y }}
                disabled={busy}
                aria-pressed={selected(target)}
                aria-label={`${equipmentNames[node.kind]} ${assetName(node)} (${node.id}): ${stateText[status]}. ${selected(target) ? "Remove" : "Add"} simulated fault`}
                onFocus={() => onInspect(target)}
                onClick={() => toggle(target)}
              >
                <span
                  className="supply-equipment-icon"
                  aria-hidden="true"
                  dangerouslySetInnerHTML={{ __html: equipmentSvg(node) }}
                />
                <span className="supply-equipment-name">{assetName(node)}</span>
                <small>
                  {node.kind === "BUILDING"
                    ? `${node.customerCount} accounts`
                    : node.id}
                  {node.critical ? " · Critical" : ""}
                </small>
                <span className="supply-equipment-state">
                  {stateText[status]}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <p className="footnote">
        {branch === "ALL"
          ? "Whole network shown."
          : `Showing ${nodes.length} of ${network.nodes.length} assets in one branch; impact totals cover the whole network.`}{" "}
        Removing a local failure may leave an upstream failure blocking supply.
        Symbols are illustrative; this is a fictional connectivity diagram.
      </p>
    </section>
  );
}
