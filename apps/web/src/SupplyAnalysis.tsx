import type { Fault, FaultTarget, Network, Result } from "@infratwin/contracts";
import { equipmentDisplayName } from "./equipmentSymbols";

export function SupplyAnalysis({
  network,
  result,
  faults,
  selected,
  onInspect,
}: {
  network: Network;
  result: Result | undefined;
  faults: Fault[];
  selected: FaultTarget | undefined;
  onInspect: (target: FaultTarget) => void;
}) {
  const selectedNode =
    selected?.type === "ASSET"
      ? network.nodes.find((node) => node.id === selected.id)
      : undefined;
  const selectedEdge =
    selected?.type === "CONNECTION"
      ? network.edges.find((edge) => edge.id === selected.id)
      : undefined;
  const status = selectedNode
    ? result?.nodes.find((node) => node.id === selectedNode.id)?.status
    : result?.edges.find((edge) => edge.id === selectedEdge?.id)?.status;
  const explanation =
    result?.explanations.find((item) => item.assetId === selectedNode?.id) ??
    result?.explanations.find(
      (item) =>
        result.nodes.find((node) => node.id === item.assetId)?.status !==
        "ENERGIZED",
    ) ??
    result?.explanations[0];
  const group = network.nodes.find((node) => node.id === explanation?.assetId);
  const name = (id: string) => {
    const node = network.nodes.find((item) => item.id === id);
    return node ? `${equipmentDisplayName(node)} (${id})` : id;
  };
  return (
    <section className="supply-analysis" aria-label="Supply reasoning">
      <h3>What happened and why</h3>
      {!result ? (
        <p role="status">Waiting for the current outage calculation.</p>
      ) : (
        <>
          {result.affectedCustomers === 0 &&
          result.affectedCriticalFacilities === 0 ? (
            <p>
              All customer accounts have an available supply path. Click an
              equipment symbol to try a failure.
            </p>
          ) : (
            <p>
              <b>
                {result.affectedCustomers.toLocaleString()} customer accounts
              </b>{" "}
              and{" "}
              <b>
                {result.affectedCriticalFacilities} critical{" "}
                {result.affectedCriticalFacilities === 1
                  ? "facility"
                  : "facilities"}
              </b>{" "}
              have no supply path.
            </p>
          )}
          {(selectedNode || selectedEdge) && (
            <p className="inspected-item">
              <b>
                Inspecting:{" "}
                {selectedNode
                  ? name(selectedNode.id)
                  : `${selectedEdge!.from} → ${selectedEdge!.to}`}
              </b>
              <br />
              {status === "FAILED"
                ? "This item has a simulated fault."
                : status === "DISCONNECTED"
                  ? "This item has no local fault, but no available source path reaches it."
                  : status === "ENERGIZED"
                    ? "This item has an available supply path in this model."
                    : "Status unavailable."}
            </p>
          )}
          {explanation && group && (faults.length > 0 || selected) && (
            <>
              <label>
                Explain supply to
                <select
                  value={group.id}
                  onChange={(event) =>
                    onInspect({ type: "ASSET", id: event.target.value })
                  }
                >
                  {result.explanations.map((item) => (
                    <option key={item.assetId} value={item.assetId}>
                      {name(item.assetId)}
                    </option>
                  ))}
                </select>
              </label>
              {explanation.mode === "MULTIPLE_PATHS" ? (
                <p>
                  This group has multiple possible supply paths. A single-path
                  explanation is unavailable; use its calculated status rather
                  than assuming there are no blocking faults.
                </p>
              ) : (
                <>
                  <p>
                    <b>Supply path:</b>{" "}
                    {explanation.supplyPathAssetIds.map(name).join(" → ")}
                  </p>
                  {explanation.blockingFaultIds.length ? (
                    <>
                      <p>
                        <b>Failures blocking this group:</b>
                      </p>
                      <ul>
                        {explanation.blockingFaultIds.map((id) => {
                          const fault = faults.find((item) => item.id === id);
                          const edge =
                            fault?.target.type === "CONNECTION"
                              ? network.edges.find(
                                  (item) => item.id === fault.target.id,
                                )
                              : undefined;
                          return (
                            <li key={id}>
                              {fault?.target.type === "ASSET"
                                ? name(fault.target.id)
                                : edge
                                  ? `${edge.from} → ${edge.to}`
                                  : id}{" "}
                              <small>· reference {id}</small>
                            </li>
                          );
                        })}
                      </ul>
                      <p>
                        <b>Next check:</b> inspect every blocking failure above.
                        Removing one may leave another in the same path. Compare
                        repair plans below to see how repair order changes
                        interruption time.
                      </p>
                    </>
                  ) : (
                    <p>
                      No selected fault blocks this group's modeled supply path.
                    </p>
                  )}
                </>
              )}
            </>
          )}
        </>
      )}
      <p className="footnote">
        Calculated supply paths, not an AI prediction or electrical diagnosis. A
        supply path does not prove sufficient equipment capacity.
      </p>
    </section>
  );
}
