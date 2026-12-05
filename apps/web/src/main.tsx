import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import type {
  Fault,
  Network,
  Result,
  ScenarioPreset,
  GeneratorConfig,
  GeneratedNetwork,
  FaultTarget,
  Crew,
} from "@infratwin/contracts";
import "./style.css";
import "./simulation.css";
const NetworkMap = React.lazy(() =>
  import("./NetworkMap").then((module) => ({ default: module.NetworkMap })),
);
import { CityStudio } from "./CityStudio";
import { generatedNetworkSchema } from "@infratwin/contracts";
import { Home } from "./Home";
import { Screening } from "./Screening";
import { Recovery } from "./Recovery";
import { LearningGuide } from "./LearningGuide";
import { SupplyAnalysis } from "./SupplyAnalysis";
import { StudyFiles } from "./StudyFiles";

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
  const [crews, setCrews] = useState<Crew[]>([
    { id: "crew-1", name: "Crew 1", availableAtMinute: 0 },
  ]);
  const [inspected, setInspected] = useState<FaultTarget>();
  const [presets, setPresets] = useState<ScenarioPreset[]>([]);
  const [presetError, setPresetError] = useState("");
  const [loadingPresets, setLoadingPresets] = useState(false);
  const [presetId, setPresetId] = useState("");
  const [repairMinutes, setRepairMinutes] = useState(60);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const requestGeneration = useRef(0);
  const [generated, setGenerated] = useState<GeneratedNetwork>();
  const generatedRef = useRef<GeneratedNetwork | undefined>(undefined);
  const setupDisclosure = useRef<HTMLDetailsElement>(null);
  const network = useMemo(
    () => availableNetworks.find((candidate) => candidate.id === networkId),
    [availableNetworks, networkId],
  );

  async function run(selectedNetwork: Network, selectedFaults: Fault[]) {
    const generation = ++requestGeneration.current;
    setBusy(true);
    setError("");
    setResult(undefined);
    try {
      const generatedConfig =
        generatedRef.current?.network.id === selectedNetwork.id
          ? generatedRef.current.config
          : undefined;
      const nextResult = await request<Result>(
        generatedConfig ? "/simulate/generated-outage" : "/simulate/outage",
        generatedConfig
          ? { config: generatedConfig, faults: selectedFaults }
          : {
              networkId: selectedNetwork.id,
              networkVersion: selectedNetwork.version,
              faults: selectedFaults,
            },
      );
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
    if (!network || busy) return;
    setPresetId("");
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

  async function loadPresets() {
    setLoadingPresets(true);
    setPresetError("");
    try {
      setPresets(await request<ScenarioPreset[]>("/scenario-presets"));
    } catch {
      setPresetError(
        "Could not load incident presets. Manual faults remain available.",
      );
    } finally {
      setLoadingPresets(false);
    }
  }

  useEffect(() => {
    void loadPresets();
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
    setInspected(undefined);
    if (network) void run(network, faults);
    if (generatedRef.current?.network.id === networkId)
      document
        .getElementById("manual-incidents")
        ?.scrollIntoView({ block: "start" });
    // Network changes intentionally start from a healthy baseline.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [networkId]);

  function reset() {
    if (!network) return;
    setPresetId("");
    setFaults([]);
    void run(network, []);
  }

  async function generate(config: GeneratorConfig) {
    const generation = ++requestGeneration.current;
    setBusy(true);
    setError("");
    try {
      const snapshot = generatedNetworkSchema.parse(
        await request<GeneratedNetwork>("/networks/generate", config),
      );
      if (generation !== requestGeneration.current) return;
      generatedRef.current = snapshot;
      setGenerated(snapshot);
      setAvailableNetworks((current) => [
        ...current.filter((n) => !n.id.startsWith("generated-")),
        snapshot.network,
      ]);
      setFaults([]);
      setPresetId("");
      setResult(undefined);
      if (setupDisclosure.current) setupDisclosure.current.open = false;
      if (networkId === snapshot.network.id) {
        void run(snapshot.network, []);
        document
          .getElementById("manual-incidents")
          ?.scrollIntoView({ block: "start" });
      } else setNetworkId(snapshot.network.id);
    } catch (caught) {
      if (generation === requestGeneration.current)
        setError(
          caught instanceof Error ? caught.message : "Generation failed",
        );
    } finally {
      if (generation === requestGeneration.current) setBusy(false);
    }
  }

  return (
    <main className="shell simulation-shell">
      <header className="topbar">
        <a className="brand" href="#home" aria-label="InfraTwin OS home">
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
          <p className="eyebrow">DISTRIBUTION NETWORK SIMULATION</p>
          <h1 tabIndex={-1}>Understand your supply network.</h1>
          <p className="lede">
            Start with the example below. Click equipment to try a failure, see
            who loses supply, then compare ways to restore it.
          </p>
        </div>
        <div className="model-note">
          <span className="note-icon" aria-hidden="true">
            ↗
          </span>
          <div>
            <b>What this model assesses</b>
            <p>
              Supply connectivity in a fictional network. Results do not assess
              electrical operating conditions or provide live switching
              guidance.
            </p>
          </div>
        </div>
      </section>

      {error && (
        <div className="error" role="alert">
          <p>{error}</p>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              network ? void run(network, faults) : window.location.reload()
            }
          >
            {network ? "Retry outage calculation" : "Reload workspace"}
          </button>
        </div>
      )}
      {!network && !error && (
        <p className="loading">Loading synthetic networks…</p>
      )}
      {presetError && (
        <div className="error" role="alert">
          <p>{presetError}</p>
          <button
            type="button"
            disabled={loadingPresets}
            onClick={() => void loadPresets()}
          >
            Retry incident presets
          </button>
        </div>
      )}
      {network && (
        <>
          <LearningGuide />
          <details className="optional-setup" ref={setupDisclosure}>
            <summary>Create a different practice network (optional)</summary>
            <CityStudio
              busy={busy}
              snapshot={generated}
              onGenerate={generate}
            />
          </details>
          <section
            className="control-strip"
            aria-label="Scenario settings"
            id="scenario-settings"
            tabIndex={-1}
          >
            <div className="control-strip-heading">
              <h2>Incident controls</h2>
              <span>Choose a network and a starting scenario</span>
            </div>
            <label className="select-field">
              Network
              <select
                value={network.id}
                onChange={(event) => {
                  ++requestGeneration.current;
                  setNetworkId(event.target.value);
                  setPresetId("");
                  setFaults([]);
                  setResult(undefined);
                }}
              >
                {availableNetworks.map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>
                    {candidate.id.startsWith("generated-")
                      ? "Your practice network"
                      : candidate.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="select-field">
              Incident preset
              <select
                value={presetId}
                disabled={busy || loadingPresets}
                onChange={(event) => {
                  setPresetId(event.target.value);
                  const preset = presets.find(
                    (p) => p.id === event.target.value,
                  );
                  const next = preset
                    ? preset.faults.map((f) => ({
                        ...f,
                        target: { ...f.target },
                      }))
                    : [];
                  setFaults(next);
                  void run(network, next);
                }}
              >
                <option value="">Manual selection / no preset</option>
                {presets
                  .filter(
                    (p) =>
                      p.networkId === network.id &&
                      p.networkVersion === network.version,
                  )
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </select>
            </label>
            <label className="duration-field">
              Repair time for all selected faults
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
                      Math.max(1, Math.floor(Number(event.target.value) || 1)),
                    );
                    setRepairMinutes(duration);
                    setPresetId("");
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
              <small>
                Updates all selected faults and sets the time for new faults.
              </small>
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
              <span>Customers without supply</span>
              <strong>
                {result?.affectedCustomers.toLocaleString() ?? "—"}
                <small>
                  {" "}
                  / {result?.totalCustomers.toLocaleString() ?? "—"}
                </small>
              </strong>
              <div className="metric-foot">Synthetic service connections</div>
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
              <div className="metric-foot">
                Customers connected to an available source
              </div>
            </article>
            <article className="metric-card">
              <span>Critical facilities without supply</span>
              <strong>{result?.affectedCriticalFacilities ?? "—"}</strong>
              <div className="metric-foot">
                Facilities designated critical in this exercise
              </div>
            </article>
            <article className="metric-card metric-state">
              <span>Incident status</span>
              <strong>
                {busy
                  ? "Calculating"
                  : !result
                    ? "Result unavailable"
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
              <h2>
                {network.id.startsWith("generated-")
                  ? "Your practice network"
                  : network.name}
              </h2>
            </div>
            <span className="topology-count">
              <span>{network.nodes.length} assets</span>
              <span>{network.edges.length} connections</span>
            </span>
          </div>

          <section
            className="workspace"
            id="manual-incidents"
            tabIndex={-1}
            aria-label="Manual incident investigation"
          >
            <div className="network-panel">
              <React.Suspense fallback={<p>Loading network schematic…</p>}>
                <NetworkMap
                  key={network.id}
                  network={network}
                  result={result}
                  faults={faults}
                  busy={busy}
                  onToggle={toggleFault}
                  onInspect={setInspected}
                />
              </React.Suspense>
              <details className="optional-asset-list">
                <summary>
                  Asset and connection list (alternative controls)
                </summary>
                <div className="panel-heading">
                  <div>
                    <h3>Network assets</h3>
                    <p>
                      Select an asset to apply a fault. Clear it to remove the
                      fault.
                    </p>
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
                      result?.nodes.find((item) => item.id === node.id)
                        ?.status ?? "—";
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
                          <span className="asset-kind">
                            {
                              {
                                SUBSTATION: "Substation",
                                FEEDER: "Feeder",
                                TRANSFORMER: "Transformer",
                                BUILDING: "Customer group",
                              }[node.kind]
                            }
                          </span>
                          <span
                            className={`status status-${status.toLowerCase()}`}
                          >
                            {status === "—"
                              ? "Awaiting result"
                              : status.charAt(0) +
                                status.slice(1).toLowerCase()}
                          </span>
                        </div>
                        <b>{node.name}</b>
                        {result?.explanations
                          ?.filter((e) => e.assetId === node.id)
                          .map((explanation) => (
                            <details
                              key={explanation.assetId}
                              className="explanation"
                              onClick={(event) => event.stopPropagation()}
                            >
                              <summary>Supply explanation</summary>
                              {explanation.mode === "MULTIPLE_PATHS" ? (
                                <p>
                                  This customer group has more than one supply
                                  path. A single-path explanation is
                                  unavailable.
                                </p>
                              ) : (
                                <>
                                  <p>
                                    Supply path:{" "}
                                    {explanation.supplyPathAssetIds.join(" → ")}
                                  </p>
                                  <p>
                                    {explanation.blockingFaultIds.length
                                      ? `Fault references: ${explanation.blockingFaultIds.join(", ")}`
                                      : "No selected fault blocks this supply path."}
                                  </p>
                                </>
                              )}
                            </details>
                          ))}
                        <small>
                          {node.id}
                          {node.critical ? " · Critical" : ""}
                        </small>
                        {node.kind === "FEEDER" ? (
                          <span className="asset-customers">
                            {serviceAccounts.toLocaleString()}{" "}
                            <small>downstream service connections</small>
                          </span>
                        ) : node.kind === "BUILDING" ? (
                          <span className="asset-customers">
                            {serviceAccounts.toLocaleString()}{" "}
                            <small>service connections</small>
                          </span>
                        ) : (
                          <span className="asset-customers asset-neutral">
                            {node.kind === "TRANSFORMER"
                              ? "Transformer"
                              : "Supply source"}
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
                      <p>
                        Select a connection to model its loss. Other available
                        paths may maintain supply.
                      </p>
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
                          <span
                            className="connection-line"
                            aria-hidden="true"
                          />
                          <span>{edge.to}</span>
                          <small>
                            {status === "—"
                              ? "Awaiting result"
                              : status.charAt(0) +
                                status.slice(1).toLowerCase()}
                          </small>
                        </label>
                      );
                    })}
                  </div>
                </div>
                <p className="footnote">
                  Customer counts represent fictional service connections and
                  are counted once per customer group. Feeder totals show the
                  groups downstream in the healthy layout.
                </p>
              </details>
            </div>

            <aside className="scenario-panel">
              <SupplyAnalysis
                network={network}
                result={result}
                faults={faults}
                selected={inspected}
                onInspect={setInspected}
              />
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">CURRENT SCENARIO</p>
                  <h3>Selected faults</h3>
                </div>
              </div>
              {faults.length === 0 ? (
                <div className="empty-state">
                  <span aria-hidden="true">＋</span>
                  <b>No faults selected</b>
                  <p>
                    Select an asset or connection, choose an incident preset, or
                    open a scenario from the screening results.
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
                          {fault.target.type === "ASSET"
                            ? "Asset"
                            : "Connection"}{" "}
                          · {fault.repairMinutes} min assumed repair ·
                          Reference: {fault.id}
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
              <details className="calculation-note">
                <summary>How supply status is determined</summary>
                <p>
                  Supply is traced from available source substations through
                  assets and connections without faults. A customer group is
                  disconnected when no available path reaches it. Repair-time
                  assumptions do not change this immediate outage result.
                </p>
                <span>METHOD · NETWORK CONNECTIVITY</span>
              </details>
              <details className="limits-note">
                <summary>Study limits</summary>
                <p>
                  This model does not calculate voltage, current, equipment
                  loading or protection operation. Energized means connected to
                  a source in this model, not verified electrical service.
                </p>
              </details>
            </aside>
          </section>
          <Screening
            key={network.id}
            network={network}
            config={
              generated?.network.id === network.id
                ? generated.config
                : undefined
            }
            faults={faults}
            crews={crews}
            onCrewsChange={setCrews}
            onOpen={(next) => {
              setFaults(next);
              setPresetId("");
              void run(network, next);
              document
                .getElementById("manual-incidents")
                ?.scrollIntoView({ behavior: "auto" });
            }}
          />
          <Recovery
            key={`recovery-${network.id}`}
            network={network}
            config={
              generated?.network.id === network.id
                ? generated.config
                : undefined
            }
            faults={faults}
            crews={crews}
            onCrewsChange={setCrews}
            onDurationChange={(id, minutes) => {
              setPresetId("");
              setFaults((current) =>
                current.map((fault) =>
                  fault.id === id
                    ? { ...fault, repairMinutes: minutes }
                    : fault,
                ),
              );
            }}
          />
          <StudyFiles />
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

function Router() {
  const [hash, setHash] = useState(window.location.hash);
  const [visitedSimulation, setVisitedSimulation] = useState(() =>
    window.location.hash.startsWith("#simulation"),
  );
  useEffect(() => {
    const navigate = () => {
      const next = window.location.hash;
      if (next.startsWith("#simulation")) setVisitedSimulation(true);
      setHash(next);
    };
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  const simulation = hash.startsWith("#simulation");
  useEffect(() => {
    document.title = simulation
      ? "Simulation | InfraTwin OS"
      : "Welcome | InfraTwin OS";
    window.scrollTo(0, 0);
    document
      .querySelector<HTMLElement>(
        simulation ? ".simulation-shell h1" : ".home-shell h1",
      )
      ?.focus();
  }, [simulation]);
  return (
    <>
      {!simulation && <Home />}
      {(visitedSimulation || simulation) && (
        <div hidden={!simulation}>
          <App />
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<Router />);
