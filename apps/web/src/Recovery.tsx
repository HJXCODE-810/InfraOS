import { useEffect, useRef, useState } from "react";
import { StudyWorkbench } from "./StudyWorkbench";
import {
  recoveryReportSchema,
  type Crew,
  type Fault,
  type GeneratorConfig,
  type Network,
  type RecoveryReport,
  type RecoveryStrategy,
  type RecoveryResult,
} from "@infratwin/contracts";
const labels: Record<RecoveryStrategy, string> = {
  CRITICAL_FIRST: "Critical facilities first",
  CUSTOMER_RECOVERY: "Customers restored per repair minute",
  SHORTEST_REPAIR: "Shortest repair first",
};
function RecoveryCurve({ result }: { result: RecoveryResult }) {
  if (result.snapshots[0].affectedCustomers === 0)
    return (
      <figure className="recovery-curve">
        <figcaption>Customers without supply over time</figcaption>
        <p>
          No customer service connections are interrupted in this plan. See the
          timeline for any critical-facility impact.
        </p>
      </figure>
    );
  const end = Math.max(1, result.metrics.repairCompletionMinute);
  const peak = Math.max(1, result.snapshots[0].affectedCustomers);
  const x = (minute: number) => 50 + (450 * minute) / end;
  const y = (affected: number) => 160 - (130 * affected) / peak;
  const path = result.snapshots
    .map((snapshot, i) =>
      i === 0
        ? `M ${x(snapshot.minute)} ${y(snapshot.affectedCustomers)}`
        : `H ${x(snapshot.minute)} V ${y(snapshot.affectedCustomers)}`,
    )
    .join(" ");
  return (
    <figure className="recovery-curve">
      <figcaption>Customers without supply over time</figcaption>
      <svg
        viewBox="0 0 550 205"
        role="img"
        aria-label="Restoration curve from calculated repair completion events"
      >
        <path d="M50 25V160H505" fill="none" stroke="#496573" />
        <path
          d={`${path} L ${x(result.metrics.repairCompletionMinute)} 160 L 50 160 Z`}
          fill="#4bd2bd18"
        />
        <path d={path} fill="none" stroke="#70dfc6" strokeWidth="3" />
        {result.snapshots.map((snapshot) => (
          <circle
            key={snapshot.minute}
            cx={x(snapshot.minute)}
            cy={y(snapshot.affectedCustomers)}
            r="3"
            fill="#a7f0dd"
          >
            <title>
              Minute {snapshot.minute}: {snapshot.affectedCustomers} customers
              without supply
            </title>
          </circle>
        ))}
        <text x="42" y="30" textAnchor="end">
          {result.snapshots[0].affectedCustomers}
        </text>
        <text x="42" y="164" textAnchor="end">
          0
        </text>
        <text x="50" y="187">
          0 min
        </text>
        <text x="500" y="187" textAnchor="end">
          {result.metrics.repairCompletionMinute} min
        </text>
      </svg>
    </figure>
  );
}
export function Recovery({
  network,
  config,
  faults,
  crews,
  onCrewsChange,
  onDurationChange,
}: {
  network: Network;
  config: GeneratorConfig | undefined;
  faults: Fault[];
  crews: Crew[];
  onCrewsChange: (crews: Crew[]) => void;
  onDurationChange: (id: string, minutes: number) => void;
}) {
  const [report, setReport] = useState<RecoveryReport>();
  const [strategy, setStrategy] = useState<RecoveryStrategy>("CRITICAL_FIRST");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const generation = useRef(0),
    controller = useRef<AbortController | undefined>(undefined);
  useEffect(() => {
    ++generation.current;
    controller.current?.abort();
    setReport(undefined);
    setError("");
    setBusy(false);
    return () => {
      ++generation.current;
      controller.current?.abort();
    };
  }, [network, faults, crews]);
  async function compare() {
    const token = ++generation.current;
    const abort = new AbortController();
    controller.current?.abort();
    controller.current = abort;
    setBusy(true);
    setError("");
    setReport(undefined);
    try {
      const options = { faults, crews };
      const response = await fetch("/api/v1/simulate/recovery/compare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          config
            ? { config, options }
            : {
                networkId: network.id,
                networkVersion: network.version,
                options,
              },
        ),
        signal: abort.signal,
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(
          data.message ?? "Recovery comparison could not be completed.",
        );
      const parsed = recoveryReportSchema.parse(data);
      if (
        parsed.networkSnapshot.id !== network.id ||
        parsed.networkSnapshot.version !== network.version
      )
        throw new Error("The network changed. Run the comparison again.");
      if (token === generation.current) setReport(parsed);
    } catch (caught) {
      if (token === generation.current && !abort.signal.aborted)
        setError(
          caught instanceof Error
            ? caught.message
            : "Recovery comparison failed.",
        );
    } finally {
      if (token === generation.current) setBusy(false);
    }
  }
  function download() {
    if (!report) return;
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `${network.id}-recovery.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const selected = report?.results.find(
    (result) => result.strategy === strategy,
  );
  return (
    <section
      className="network-panel screening-panel recovery-panel"
      aria-label="Recovery planning"
      id="recovery-study"
      tabIndex={-1}
    >
      <p className="eyebrow">REPAIR AND RESTORATION</p>
      <h2>Compare recovery plans</h2>
      <p>
        Use the selected faults to compare three repair priorities. Every plan
        starts with the same network, faults and crew availability.
      </p>
      {!faults.length && (
        <p>
          Select faults in the incident workspace, or open a screening result,
          to plan repairs.
        </p>
      )}
      {faults.length > 30 && (
        <p role="alert">Select no more than 30 faults for a recovery study.</p>
      )}
      <fieldset disabled={busy} className="recovery-settings">
        <legend>Crew and repair assumptions</legend>
        <p className="footnote">
          A crew is a virtual repair team. Available at minute 0 means ready
          immediately; minute 15 means ready 15 minutes after the outage starts.
        </p>
        <label>
          Repair crews
          <select
            value={crews.length}
            onChange={(event) =>
              onCrewsChange(
                Array.from(
                  { length: Number(event.target.value) },
                  (_, i) =>
                    crews[i] ?? {
                      id: `crew-${i + 1}`,
                      name: `Crew ${i + 1}`,
                      availableAtMinute: 0,
                    },
                ),
              )
            }
          >
            {Array.from({ length: 8 }, (_, i) => (
              <option key={i} value={i + 1}>
                {i + 1}
              </option>
            ))}
          </select>
        </label>
        <div className="studio-fields">
          {crews.map((crew, i) => (
            <label key={crew.id}>
              {crew.name} available at minute
              <input
                type="number"
                min={0}
                max={100000}
                step={1}
                value={crew.availableAtMinute}
                onChange={(event) =>
                  onCrewsChange(
                    crews.map((c, j) =>
                      j === i
                        ? {
                            ...c,
                            availableAtMinute: Math.min(
                              100000,
                              Math.max(
                                0,
                                Math.floor(Number(event.target.value) || 0),
                              ),
                            ),
                          }
                        : c,
                    ),
                  )
                }
              />
            </label>
          ))}
        </div>
        {!!faults.length && (
          <details>
            <summary>Adjust individual repair durations</summary>
            <div className="studio-fields">
              {faults.map((fault) => (
                <label key={fault.id}>
                  Repair {fault.target.id} (minutes)
                  <input
                    type="number"
                    min={1}
                    max={100000}
                    step={1}
                    value={fault.repairMinutes}
                    onChange={(event) =>
                      onDurationChange(
                        fault.id,
                        Math.min(
                          100000,
                          Math.max(
                            1,
                            Math.floor(Number(event.target.value) || 1),
                          ),
                        ),
                      )
                    }
                  />
                </label>
              ))}
            </div>
          </details>
        )}
      </fieldset>
      <button
        type="button"
        className="quiet-button button-primary"
        disabled={busy || !faults.length || faults.length > 30}
        onClick={() => void compare()}
      >
        {busy ? "Comparing repair plans…" : "Compare recovery plans"}
      </button>
      {error && <p role="alert">{error}</p>}
      <div aria-live="polite">
        {report && (
          <>
            <div className="screening-table">
              <table>
                <caption>Recovery policy comparison</caption>
                <thead>
                  <tr>
                    <th scope="col">Repair priority</th>
                    <th scope="col">Customer interruption (connection-min)</th>
                    <th scope="col">Critical interruption (facility-min)</th>
                    <th scope="col">Customer supply restored (min)</th>
                    <th scope="col">Last repair (min)</th>
                  </tr>
                </thead>
                <tbody>
                  {report.results.map((result) => (
                    <tr key={result.strategy}>
                      <th scope="row">{labels[result.strategy]}</th>
                      <td>
                        {result.metrics.customerInterruptionMinutes.toLocaleString()}
                      </td>
                      <td>
                        {result.metrics.criticalInterruptionMinutes.toLocaleString()}
                      </td>
                      <td>{result.metrics.fullCustomerRestorationMinute}</td>
                      <td>{result.metrics.repairCompletionMinute}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <label>
              Inspect repair priority
              <select
                value={strategy}
                onChange={(event) =>
                  setStrategy(event.target.value as RecoveryStrategy)
                }
              >
                {report.results.map((result) => (
                  <option key={result.strategy} value={result.strategy}>
                    {labels[result.strategy]}
                  </option>
                ))}
              </select>
            </label>
            {selected && (
              <>
                <RecoveryCurve result={selected} />
                <p>
                  Crew utilization:{" "}
                  {selected.metrics.crewUtilizationPercent.toFixed(1)}% of
                  available crew time up to the last repair. All critical
                  facilities restored at minute{" "}
                  {selected.metrics.fullCriticalRestorationMinute}.
                </p>
                <div className="screening-table">
                  <table>
                    <caption>Repair assignments</caption>
                    <thead>
                      <tr>
                        <th scope="col">Fault</th>
                        <th scope="col">Crew</th>
                        <th scope="col">Start minute</th>
                        <th scope="col">Finish minute</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selected.assignments.map((assignment) => (
                        <tr key={assignment.faultId}>
                          <td>
                            {
                              report.faults.find(
                                (f) => f.id === assignment.faultId,
                              )?.target.id
                            }
                          </td>
                          <td>
                            {
                              report.crews.find(
                                (c) => c.id === assignment.crewId,
                              )?.name
                            }
                          </td>
                          <td>{assignment.startMinute}</td>
                          <td>{assignment.endMinute}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="screening-table">
                  <table>
                    <caption>Restoration timeline</caption>
                    <thead>
                      <tr>
                        <th scope="col">Minute</th>
                        <th scope="col">Repairs completed</th>
                        <th scope="col">Customers without supply</th>
                        <th scope="col">Critical facilities without supply</th>
                        <th scope="col">Customer availability</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selected.snapshots.map((snapshot) => (
                        <tr key={snapshot.minute}>
                          <th scope="row">{snapshot.minute}</th>
                          <td>
                            {snapshot.completedFaultIds
                              .map(
                                (id) =>
                                  report.faults.find((f) => f.id === id)?.target
                                    .id,
                              )
                              .join(", ") || "Initial outage"}
                          </td>
                          <td>{snapshot.affectedCustomers}</td>
                          <td>{snapshot.affectedCriticalFacilities}</td>
                          <td>{snapshot.availabilityPercent.toFixed(1)}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
            <button type="button" className="quiet-button" onClick={download}>
              Download recovery report
            </button>
          </>
        )}
      </div>
      <StudyWorkbench
        network={network}
        faults={faults}
        crews={crews}
        strategy={strategy}
      />
      <details className="study-assumptions">
        <summary>How the comparison works</summary>
        <p>
          Repair priorities are greedy heuristics, not globally optimal plans.
          Scores anticipate repairs already assigned to busy crews; the timeline
          restores supply only after repairs finish. Repairs finishing at the
          same minute are applied together. Customer interruption sums affected
          service connections multiplied by minutes without supply.
        </p>
        <p>
          Times are simulated minutes from the initial outage. Travel, crew
          skills, electrical capacity and switching safety are not modeled. This
          comparison does not change the manual outage result.
        </p>
      </details>
    </section>
  );
}
