import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import type { Fault, Network, Result } from "@infratwin/contracts";
import "./style.css";
import { NetworkMap } from "./NetworkMap";

async function request<T>(url: string, body?: unknown): Promise<T> {
  const response = await fetch(
    "/api/v1" + url,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : undefined,
  );
  const data = await response.json();
  if (!response.ok) throw new Error(data.message ?? "The request failed.");
  return data;
}

function App() {
  const [availableNetworks, setAvailableNetworks] = useState<Network[]>([]);
  const [networkId, setNetworkId] = useState("");
  const [result, setResult] = useState<Result>();
  const [faults, setFaults] = useState<Fault[]>([]);
  const [repairMinutes, setRepairMinutes] = useState(60);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const requestGeneration = useRef(0);
  const network = useMemo(
    () => availableNetworks.find((candidate) => candidate.id === networkId),
    [availableNetworks, networkId],
  );

  async function run(selectedNetwork: Network, selectedFaults: Fault[]) {
    const generation = ++requestGeneration.current;
    setBusy(true);
    setError("");
    try {
      const nextResult = await request<Result>("/simulate/outage", {
        networkId: selectedNetwork.id,
        networkVersion: selectedNetwork.version,
        faults: selectedFaults,
      });
      if (generation === requestGeneration.current) setResult(nextResult);
    } catch (caught) {
      if (generation === requestGeneration.current)
        setError(
          caught instanceof Error ? caught.message : "The simulation failed.",
        );
    } finally {
      if (generation === requestGeneration.current) setBusy(false);
    }
  }

  function toggleFault(target: Fault["target"], checked: boolean) {
    if (!network) return;
    const key = `${target.type}:${target.id}`;
    const next = checked
      ? [
          ...faults,
          {
            id: `fault-${target.type.toLowerCase()}-${target.id}`,
            target,
            repairMinutes,
          },
        ]
      : faults.filter(
          (fault) => `${fault.target.type}:${fault.target.id}` !== key,
        );
    setFaults(next);
    void run(network, next);
  }

  useEffect(() => {
    void request<Network[]>("/networks")
      .then((loaded) => {
        setAvailableNetworks(loaded);
        if (loaded[0]) setNetworkId(loaded[0].id);
      })
      .catch((caught) =>
        setError(
          caught instanceof Error ? caught.message : "Could not load networks.",
        ),
      );
  }, []);

  useEffect(() => {
    if (network) void run(network, faults);
    // Network changes intentionally start from a healthy baseline.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [networkId]);

  function reset() {
    if (!network) return;
    setFaults([]);
    void run(network, []);
  }

  return (
    <main className="shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="InfraTwin OS home">
          <span className="brand-mark" aria-hidden="true">
            I
          </span>
          <span>
            InfraTwin <b>OS</b>
          </span>
        </a>
        <span className="header-tag">
          RESILIENCE LAB <i />
        </span>
      </header>

      <section className="intro" id="top">
        <div>
          <p className="eyebrow">SYNTHETIC DISTRIBUTION NETWORKS</p>
          <h1>
            Explore the impact.
            <br />
            <em>Plan the response.</em>
          </h1>
          <p className="lede">
            Introduce a hypothetical fault and trace which service areas lose
            their connection to a source.
          </p>
        </div>
        <div className="model-note">
          <span className="note-icon" aria-hidden="true">
            ↗
          </span>
          <div>
            <b>Model boundary</b>
            <p>
              Topology reachability only. This is not electrical power flow or
              operational guidance.
            </p>
          </div>
        </div>
      </section>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {!network && !error && (
        <p className="loading">Loading synthetic networks…</p>
      )}
      {network && (
        <>
          <section className="control-strip" aria-label="Scenario settings">
            <label className="select-field">
              Network
              <select
                value={network.id}
                onChange={(event) => {
                  ++requestGeneration.current;
                  setNetworkId(event.target.value);
                  setFaults([]);
                  setResult(undefined);
                }}
              >
                {availableNetworks.map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>
                    {candidate.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="duration-field">
              Default repair duration
              <span>
                <input
                  type="number"
                  min={1}
                  max={100000}
                  step={1}
                  value={repairMinutes}
                  onChange={(event) => {
                    const duration = Math.min(
                      100000,
                      Math.max(1, Number(event.target.value) || 1),
                    );
                    setRepairMinutes(duration);
                    setFaults((current) =>
                      current.map((fault) => ({
                        ...fault,
                        repairMinutes: duration,
                      })),
                    );
                  }}
                />{" "}
                min
              </span>
            </label>
            <div className="control-meta">
              <span className="synthetic-pill">
                <i /> Synthetic data
              </span>
              <span>Network v{network.version}</span>
            </div>
            <button
              className="quiet-button"
              type="button"
              disabled={busy || faults.length === 0}
              onClick={reset}
            >
              Reset scenario
            </button>
          </section>

          <section className="metric-grid" aria-live="polite" aria-busy={busy}>
            <article className="metric-card">
              <span>Affected customers</span>
              <strong>
                {result?.affectedCustomers.toLocaleString() ?? "—"}
                <small>
                  {" "}
                  / {result?.totalCustomers.toLocaleString() ?? "—"}
                </small>
              </strong>
              <div className="metric-foot">Synthetic service accounts</div>
            </article>
            <article className="metric-card">
              <span>Customer availability</span>
              <strong>
                {result
                  ? result.noCustomerLoad
                    ? "No load"
                    : `${result.availabilityPercent.toFixed(1)}%`
                  : "—"}
              </strong>
              <div className="metric-foot">Reachable from a healthy source</div>
            </article>
            <article className="metric-card">
              <span>Critical sites affected</span>
              <strong>{result?.affectedCriticalFacilities ?? "—"}</strong>
              <div className="metric-foot">
                Hospitals, schools, and other flagged sites
              </div>
            </article>
            <article className="metric-card metric-state">
              <span>Scenario state</span>
              <strong>
                {busy
                  ? "Calculating"
                  : faults.length
                    ? "Fault active"
                    : "Healthy"}
              </strong>
              <div className="metric-foot">
                {faults.length} fault{faults.length === 1 ? "" : "s"} applied
              </div>
            </article>
          </section>

          <div className="section-heading">
            <div>
              <p className="eyebrow">NETWORK WORKSPACE</p>
              <h2>{network.name}</h2>
            </div>
            <span className="topology-count">
              {network.nodes.length} assets <b>·</b> {network.edges.length}{" "}
              connections
            </span>
          </div>

          <section className="workspace">
            <div className="network-panel">
              <NetworkMap network={network} result={result} />
              <div className="panel-heading">
                <div>
                  <h3>Topology assets</h3>
                  <p>Choose an asset to model a failure.</p>
                </div>
                <span className="legend">
                  <i className="legend-live" /> Energized{" "}
                  <i className="legend-failed" /> Failed{" "}
                  <i className="legend-off" /> Disconnected
                </span>
              </div>
              <div className="asset-grid">
                {network.nodes.map((node) => {
                  const selected = faults.some(
                    (fault) =>
                      fault.target.type === "ASSET" &&
                      fault.target.id === node.id,
                  );
                  const status =
                    result?.nodes.find((item) => item.id === node.id)?.status ??
                    "—";
                  const serviceAccounts =
                    node.kind === "FEEDER"
                      ? (result?.feederCustomers.find(
                          (item) => item.feederId === node.id,
                        )?.customerCount ?? 0)
                      : node.customerCount;
                  return (
                    <label
                      className={`asset-card ${selected ? "is-selected" : ""}`}
                      key={node.id}
                    >
                      <input
                        type="checkbox"
                        checked={selected}
                        disabled={busy}
                        onChange={(event) =>
                          toggleFault(
                            { type: "ASSET", id: node.id },
                            event.target.checked,
                          )
                        }
                      />
                      <div className="asset-top">
                        <span className="asset-kind">{node.kind}</span>
                        <span
                          className={`status status-${status.toLowerCase()}`}
                        >
                          {status}
                        </span>
                      </div>
                      <b>{node.name}</b>
                      <small>
                        {node.id}
                        {node.critical ? " · Critical" : ""}
                      </small>
                      {node.kind === "FEEDER" ? (
                        <span className="asset-customers">
                          {serviceAccounts.toLocaleString()}{" "}
                          <small>downstream accounts</small>
                        </span>
                      ) : node.kind === "BUILDING" ? (
                        <span className="asset-customers">
                          {serviceAccounts.toLocaleString()}{" "}
                          <small>service accounts</small>
                        </span>
                      ) : (
                        <span className="asset-customers asset-neutral">
                          {node.kind === "TRANSFORMER"
                            ? "Transformer"
                            : "Source node"}
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
              <div className="connections-block">
                <div className="panel-heading">
                  <div>
                    <h3>Connections</h3>
                    <p>Fault a connection to isolate its downstream branch.</p>
                  </div>
                </div>
                <div className="connection-list">
                  {network.edges.map((edge) => {
                    const selected = faults.some(
                      (fault) =>
                        fault.target.type === "CONNECTION" &&
                        fault.target.id === edge.id,
                    );
                    const status =
                      result?.edges.find((item) => item.id === edge.id)
                        ?.status ?? "—";
                    return (
                      <label
                        className={`connection-row ${selected ? "is-selected" : ""}`}
                        key={edge.id}
                      >
                        <input
                          type="checkbox"
                          checked={selected}
                          disabled={busy}
                          onChange={(event) =>
                            toggleFault(
                              { type: "CONNECTION", id: edge.id },
                              event.target.checked,
                            )
                          }
                        />
                        <span>{edge.from}</span>
                        <span className="connection-line" aria-hidden="true" />
                        <span>{edge.to}</span>
                        <small>{status}</small>
                      </label>
                    );
                  })}
                </div>
              </div>
              <p className="footnote">
                Each building represents a synthetic service cluster. Customer
                counts are counted at buildings; feeder and transformer totals
                are derived from connected clusters.
              </p>
            </div>

            <aside className="scenario-panel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">CURRENT SCENARIO</p>
                  <h3>Fault register</h3>
                </div>
              </div>
              {faults.length === 0 ? (
                <div className="empty-state">
                  <span aria-hidden="true">＋</span>
                  <b>No faults selected</b>
                  <p>
                    Select an asset or connection to calculate a hypothetical
                    outage.
                  </p>
                </div>
              ) : (
                <ul className="fault-list">
                  {faults.map((fault) => (
                    <li key={fault.id}>
                      <span className="fault-symbol" aria-hidden="true">
                        !
                      </span>
                      <span>
                        <b>{fault.target.id}</b>
                        <small>
                          {fault.target.type.toLowerCase()} ·{" "}
                          {fault.repairMinutes} min repair
                        </small>
                      </span>
                      <button
                        type="button"
                        aria-label={`Remove fault at ${fault.target.id}`}
                        onClick={() => toggleFault(fault.target, false)}
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="calculation-note">
                <b>Calculation</b>
                <p>
                  Healthy source substations seed a directed reachability walk.
                  Failed assets and connections are skipped during traversal.
                  Repair durations are recorded for recovery planning.
                </p>
                <span>MODEL · TOPOLOGY REACHABILITY</span>
              </div>
              <div className="limits-note">
                <b>For planning education</b>
                <p>
                  Results omit voltage, current, capacity, protection, and
                  power-flow calculations.
                </p>
              </div>
            </aside>
          </section>
        </>
      )}
      <footer>
        <span>
          InfraTwin OS <b>·</b> Fictional network resilience lab
        </span>
        <span>
          Deterministic calculations · No live infrastructure connection
        </span>
      </footer>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
