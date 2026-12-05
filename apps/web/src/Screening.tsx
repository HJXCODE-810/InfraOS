import { useEffect, useRef, useState } from "react";
import {
  resilienceStudyReportSchema,
  type Network,
  type GeneratorConfig,
  type Fault,
  type ResilienceStudyReport,
  type ResilienceStudyCase,
  type RecoveryStrategy,
  type Crew,
} from "@infratwin/contracts";

const policyNames: Record<RecoveryStrategy, string> = {
  CRITICAL_FIRST: "Critical facilities first",
  CUSTOMER_RECOVERY: "Customers restored per repair minute",
  SHORTEST_REPAIR: "Shortest repair first",
};
type RankBy =
  "critical-sites" | "customers" | "customer-minutes" | "critical-minutes";

function rankedImpact(item: ResilienceStudyCase, rankBy: RankBy): number {
  if (rankBy === "critical-sites") return item.affectedCriticalFacilities;
  if (rankBy === "customers") return item.affectedCustomers;
  const metric =
    rankBy === "customer-minutes"
      ? "customerInterruptionMinutes"
      : "criticalInterruptionMinutes";
  return Math.max(...item.strategies.map((strategy) => strategy[metric]));
}

function tiedPolicyNames(
  item: ResilienceStudyCase,
  metric: "customerInterruptionMinutes" | "criticalInterruptionMinutes",
): string {
  const value = Math.min(
    ...item.strategies.map((strategy) => strategy[metric]),
  );
  const names = item.strategies
    .filter((strategy) => strategy[metric] === value)
    .map((strategy) => policyNames[strategy.strategy]);
  return names.length === 3 ? "All three priorities tie" : names.join(" and ");
}

export function Screening({
  network,
  config,
  faults,
  crews,
  onCrewsChange,
  onOpen,
}: {
  network: Network;
  config: GeneratorConfig | undefined;
  faults: Fault[];
  crews: Crew[];
  onCrewsChange: (crews: Crew[]) => void;
  onOpen: (faults: Fault[]) => void;
}) {
  const [report, setReport] = useState<ResilienceStudyReport>();
  const [mode, setMode] = useState("SINGLES");
  const [sort, setSort] = useState<RankBy>("critical-sites");
  const [page, setPage] = useState(0);
  const [repairMinutes, setRepairMinutes] = useState(60);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const controller = useRef<AbortController | undefined>(undefined);
  const generation = useRef(0);
  const candidateKey =
    mode === "SELECTED_PAIRS"
      ? JSON.stringify(
          faults
            .map((fault) => `${fault.target.type}:${fault.target.id}`)
            .sort(),
        )
      : "";
  useEffect(() => {
    ++generation.current;
    controller.current?.abort();
    setReport(undefined);
    setBusy(false);
    setError("");
    setPage(0);
    return () => {
      ++generation.current;
      controller.current?.abort();
    };
  }, [network, mode, candidateKey, crews, repairMinutes]);

  async function run() {
    const token = ++generation.current;
    controller.current?.abort();
    const abort = new AbortController();
    controller.current = abort;
    setBusy(true);
    setError("");
    setReport(undefined);
    setPage(0);
    try {
      const options =
        mode === "SINGLES"
          ? { mode }
          : { mode, candidates: faults.map((fault) => fault.target) };
      const response = await fetch("/api/v1/simulate/resilience-study", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          config
            ? { config, options, repairMinutes, crews }
            : {
                networkId: network.id,
                networkVersion: network.version,
                options,
                repairMinutes,
                crews,
              },
        ),
        signal: abort.signal,
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(
          data.message ??
            "Pre-analysis could not be completed. Please try again.",
        );
      const parsed = resilienceStudyReportSchema.parse(data);
      if (
        parsed.networkSnapshot.id !== network.id ||
        parsed.networkSnapshot.version !== network.version
      )
        throw new Error(
          "These results do not match the selected network. Please run the study again.",
        );
      if (token === generation.current) setReport(parsed);
    } catch (caught) {
      if (token === generation.current && !abort.signal.aborted)
        setError(
          caught instanceof Error
            ? caught.message
            : "Pre-analysis could not be completed. Please try again.",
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
    const link = document.createElement("a");
    link.href = url;
    link.download = `${report.networkSnapshot.id}-resilience-study.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const sorted = report
    ? [...report.cases].sort(
        (a, b) =>
          rankedImpact(b, sort) - rankedImpact(a, sort) ||
          b.affectedCriticalFacilities - a.affectedCriticalFacilities ||
          b.affectedCustomers - a.affectedCustomers ||
          (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
      )
    : [];
  const invalidPair =
    mode === "SELECTED_PAIRS" && (faults.length === 0 || faults.length > 30);

  return (
    <section
      className="network-panel screening-panel"
      aria-label="Automatic contingency screening"
      id="screening-study"
      tabIndex={-1}
    >
      <div className="screening-heading">
        <div>
          <p className="eyebrow">OPTIONAL NETWORK CHECK</p>
          <h2>Pre-analyze failures and recovery</h2>
          <p>
            Check how each modeled fault affects supply, then compare three
            repair priorities before choosing a case to inspect.
          </p>
        </div>
        <span className="scope-badge">Healthy baseline</span>
      </div>
      <div className="screening-controls">
        <label>
          Study scope
          <select
            disabled={busy}
            value={mode}
            onChange={(event) => setMode(event.target.value)}
          >
            <option value="SINGLES">
              Each asset or connection fault, tested individually
            </option>
            <option value="SELECTED_PAIRS">
              Individual faults and pairs from your selection
            </option>
          </select>
        </label>
        <label>
          Repair crews
          <select
            aria-label="Repair crews for pre-analysis"
            disabled={busy}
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
            {Array.from({ length: 8 }, (_, index) => (
              <option key={index + 1} value={index + 1}>
                {index + 1}
              </option>
            ))}
          </select>
        </label>
        <label>
          Assumed repair time per fault
          <span>
            <input
              aria-label="Assumed repair time per fault"
              type="number"
              min={1}
              max={100000}
              step={1}
              disabled={busy}
              value={repairMinutes}
              onChange={(event) =>
                setRepairMinutes(
                  Math.min(
                    100000,
                    Math.max(1, Math.floor(Number(event.target.value) || 1)),
                  ),
                )
              }
            />{" "}
            min
          </span>
        </label>
        <button
          type="button"
          className="quiet-button button-primary"
          disabled={busy || invalidPair}
          onClick={() => void run()}
        >
          {busy ? "Pre-analyzing scenarios…" : "Run complete pre-analysis"}
        </button>
        {busy && (
          <button
            type="button"
            className="quiet-button"
            onClick={() => {
              ++generation.current;
              controller.current?.abort();
              setBusy(false);
            }}
          >
            Cancel study
          </button>
        )}
      </div>
      <p className="footnote">
        Pre-analysis uses the crew count and availability set below in Recovery
        planning, plus the assumed repair time above.
      </p>
      {mode === "SELECTED_PAIRS" && (
        <p>
          Select 1–30 assets or connections in the supply network above.
          Selected: {faults.length}. Only these targets are included.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <div aria-live="polite">
        {busy && (
          <p>Checking supply impact and repair outcomes for each case…</p>
        )}
        {report && (
          <>
            <p>
              <b>
                {report.coverage.executedCases}{" "}
                {report.coverage.executedCases === 1 ? "scenario" : "scenarios"}{" "}
                and {report.coverage.policyEvaluations} recovery plans evaluated
              </b>{" "}
              · {report.coverage.selectedTargets} of{" "}
              {report.coverage.eligibleTargets} available fault targets included
              · {report.coverage.excludedTargets} targets excluded.
            </p>
            <p>
              Assumptions:{" "}
              {report.assumptions.crews
                .map(
                  (crew) =>
                    `${crew.name} ready at minute ${crew.availableAtMinute}`,
                )
                .join("; ")}
              ; {report.assumptions.repairMinutesPerFault} minutes per fault.
              Each case starts from the healthy network.
            </p>
            <label>
              Rank cases by
              <select
                value={sort}
                onChange={(event) => {
                  setSort(event.target.value as RankBy);
                  setPage(0);
                }}
              >
                <option value="critical-sites">
                  Critical facilities affected
                </option>
                <option value="customers">Customers without supply</option>
                <option value="customer-minutes">
                  Highest customer interruption across policies
                </option>
                <option value="critical-minutes">
                  Highest critical interruption across policies
                </option>
              </select>
            </label>
            <div className="screening-table resilience-results">
              <table>
                <caption>Outage and repair outcomes · {network.name}</caption>
                <thead>
                  <tr>
                    <th scope="col">Fault location</th>
                    <th scope="col">Service connections without supply</th>
                    <th scope="col">Critical facilities without supply</th>
                    <th scope="col">Recovery comparison</th>
                    <th scope="col">Investigate</th>
                  </tr>
                </thead>
                <tbody>
                  {sorted.slice(page * 10, page * 10 + 10).map((item) => {
                    const customerOrdered = [...item.strategies].sort(
                      (a, b) =>
                        a.customerInterruptionMinutes -
                          b.customerInterruptionMinutes ||
                        (a.strategy < b.strategy ? -1 : 1),
                    );
                    const criticalOrdered = [...item.strategies].sort(
                      (a, b) =>
                        a.criticalInterruptionMinutes -
                          b.criticalInterruptionMinutes ||
                        (a.strategy < b.strategy ? -1 : 1),
                    );
                    const worstCustomer = [...item.strategies].sort(
                      (a, b) =>
                        b.customerInterruptionMinutes -
                          a.customerInterruptionMinutes ||
                        (a.strategy < b.strategy ? -1 : 1),
                    )[0];
                    const worstCritical = [...item.strategies].sort(
                      (a, b) =>
                        b.criticalInterruptionMinutes -
                          a.criticalInterruptionMinutes ||
                        (a.strategy < b.strategy ? -1 : 1),
                    )[0];
                    return (
                      <tr key={item.id}>
                        <td>
                          {item.faults
                            .map(
                              (fault) =>
                                `${fault.target.type === "ASSET" ? "Equipment" : "Connection"}: ${fault.target.id}`,
                            )
                            .join(" + ")}
                        </td>
                        <td>{item.affectedCustomers.toLocaleString()}</td>
                        <td>{item.affectedCriticalFacilities}</td>
                        <td>
                          <span>
                            Customer interruption:{" "}
                            {customerOrdered[0].customerInterruptionMinutes.toLocaleString()}
                            –
                            {worstCustomer.customerInterruptionMinutes.toLocaleString()}{" "}
                            service-connection minutes
                          </span>
                          <small>
                            Lowest tested:{" "}
                            {tiedPolicyNames(
                              item,
                              "customerInterruptionMinutes",
                            )}
                          </small>
                          <span>
                            Critical interruption:{" "}
                            {criticalOrdered[0].criticalInterruptionMinutes.toLocaleString()}
                            –
                            {worstCritical.criticalInterruptionMinutes.toLocaleString()}{" "}
                            critical-facility minutes
                          </span>
                          <small>
                            Lowest tested:{" "}
                            {tiedPolicyNames(
                              item,
                              "criticalInterruptionMinutes",
                            )}
                          </small>
                          <details>
                            <summary>Compare all three policies</summary>
                            <ul>
                              {item.strategies.map((strategy) => (
                                <li key={strategy.strategy}>
                                  {policyNames[strategy.strategy]}:{" "}
                                  {strategy.customerInterruptionMinutes.toLocaleString()}{" "}
                                  service-connection minutes;{" "}
                                  {strategy.criticalInterruptionMinutes.toLocaleString()}{" "}
                                  critical-facility minutes
                                </li>
                              ))}
                            </ul>
                          </details>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="quiet-button"
                            onClick={() =>
                              onOpen(
                                item.faults.map((fault) => ({
                                  ...fault,
                                  target: { ...fault.target },
                                })),
                              )
                            }
                          >
                            Open scenario
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="screening-controls">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage(page - 1)}
              >
                Previous cases
              </button>
              <span>
                Page {page + 1} of {Math.max(1, Math.ceil(sorted.length / 10))}
              </span>
              <button
                type="button"
                disabled={(page + 1) * 10 >= sorted.length}
                onClick={() => setPage(page + 1)}
              >
                Next cases
              </button>
              <button type="button" onClick={download}>
                Download full pre-analysis
              </button>
            </div>
          </>
        )}
      </div>
      <details className="study-assumptions">
        <summary>What these results mean</summary>
        <p className="footnote">
          The model traces connections from a source; it does not calculate
          electrical loading, voltage, protection, or how likely a fault is.
          Interruption values are calculated from your synthetic repair-time and
          crew assumptions. They are not field repair promises. One
          service-connection minute means one modeled connection without supply
          for one minute. One critical-facility minute means one modeled
          critical site without supply for one minute.
        </p>
        <p className="footnote">
          The three repair priorities are heuristics, not guaranteed optimal
          plans. Results do not change your selected faults until you choose
          Open scenario. Detailed assignments and timelines are available in
          Compare recovery plans.
        </p>
      </details>
    </section>
  );
}
