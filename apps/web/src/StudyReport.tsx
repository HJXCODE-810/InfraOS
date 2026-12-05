import { useRef } from "react";
import type { Crew, Fault } from "@infratwin/contracts";
import type {
  ImprovementChange,
  StudyArchive,
} from "@infratwin/contracts/studies";

export function changeDescription(
  change: ImprovementChange,
  faults: Fault[],
  crews: Crew[],
): string {
  if (change.kind === "EXTRA_CREW")
    return `Add ${change.crew.name}, available at minute ${change.crew.availableAtMinute}`;
  if (change.kind === "EARLIER_CREW")
    return `${crews.find((crew) => crew.id === change.crewId)?.name ?? change.crewId} available at minute ${change.availableAtMinute}`;
  return `Repair ${faults.find((fault) => fault.id === change.faultId)?.target.id ?? change.faultId} in ${change.repairMinutes} minutes`;
}
export function downloadStudy(archive: StudyArchive) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(archive, null, 2)], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "infratwin-study.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function StudyReport({
  archive,
  status,
}: {
  archive: StudyArchive;
  status: string;
}) {
  const reportRef = useRef<HTMLDivElement>(null);
  const report = archive.report,
    input = report.input;
  function print() {
    if (!reportRef.current) return;
    const copy = reportRef.current.cloneNode(true) as HTMLElement;
    copy.classList.add("print-study");
    copy.querySelectorAll("details").forEach((item) => {
      item.open = true;
    });
    copy.querySelectorAll("button").forEach((item) => item.remove());
    document.body.appendChild(copy);
    try {
      window.print();
    } finally {
      copy.remove();
    }
  }
  const rows = [
    { id: "baseline", name: "Unchanged baseline", result: report.baseline },
    ...report.alternatives.map((item) => ({
      id: item.id,
      name: changeDescription(item.change, input.faults, input.crews),
      result: item.result,
    })),
  ];
  const objective =
    input.objective === "CUSTOMER_INTERRUPTION"
      ? "customer interruption"
      : "critical-facility interruption";
  return (
    <div className="study-report" ref={reportRef}>
      <h3>Study report · {input.network.name}</h3>
      <p>
        <b>{status}</b>
      </p>
      <p>
        Goal: reduce {objective}. Scheduling priority:{" "}
        {input.strategy.replaceAll("_", " ").toLowerCase()}. Every alternative
        changes one assumption independently from the same baseline.
      </p>
      <p>
        {report.bestAlternativeIds.length
          ? `Best among the tested alternatives for this goal: ${report.bestAlternativeIds.map((id) => changeDescription(report.alternatives.find((item) => item.id === id)!.change, input.faults, input.crews)).join("; ")}.`
          : "None of the tested alternatives improves the selected goal."}{" "}
        These are heuristic schedules, not globally optimal plans.
      </p>
      <p className="footnote">
        On a narrow screen, scroll the comparison table sideways to read every
        measure.
      </p>
      <div
        className="screening-table"
        tabIndex={0}
        role="region"
        aria-label="Scrollable improvement comparison"
      >
        <table>
          <caption>Improvement comparison</caption>
          <thead>
            <tr>
              <th scope="col">Arrangement</th>
              <th scope="col">Customer interruption (connection-min)</th>
              <th scope="col">Critical interruption (facility-min)</th>
              <th scope="col">Customer supply restored (min)</th>
              <th scope="col">Critical supply restored (min)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <th scope="row">{row.name}</th>
                <td>
                  {row.result.metrics.customerInterruptionMinutes.toLocaleString()}
                </td>
                <td>
                  {row.result.metrics.criticalInterruptionMinutes.toLocaleString()}
                </td>
                <td>{row.result.metrics.fullCustomerRestorationMinute}</td>
                <td>{row.result.metrics.fullCriticalRestorationMinute}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {report.alternatives.map((item) => (
        <p key={item.id}>
          <b>{item.id}:</b>{" "}
          {item.delta.customerInterruptionMinutes.toLocaleString()}{" "}
          connection-min saved
          {item.delta.customerImprovementPercent === null
            ? " (percentage unavailable for a zero-interruption baseline)"
            : ` (${item.delta.customerImprovementPercent.toFixed(1)}%)`}
          ; {item.delta.criticalInterruptionMinutes} facility-min saved;
          critical restoration {item.delta.fullCriticalRestorationMinute}{" "}
          minutes earlier. Negative savings mean a worse result.{" "}
          {item.tradeOff
            ? "Trade-off: at least one interruption or restoration measure worsens."
            : "No reported interruption or restoration measure worsens."}
        </p>
      ))}
      <details>
        <summary>Inputs, assumptions and full repair timelines</summary>
        <dl className="study-provenance">
          <dt>Mapped data</dt>
          <dd>None in this study.</dd>
          <dt>Assumed</dt>
          <dd>
            Fictional supply topology, customer accounts, critical designations,
            repair times and crew availability. A shorter repair is a
            hypothetical input, not a prediction of achievable work.
          </dd>
          <dt>Calculated</dt>
          <dd>
            Source reachability, repair schedules and exact interruption totals.
            No voltage, current, equipment capacity, travel, crew skills or
            switching safety calculations.
          </dd>
        </dl>
        <div className="screening-table">
          <table>
            <caption>Baseline fault assumptions</caption>
            <thead>
              <tr>
                <th>Reference</th>
                <th>Target</th>
                <th>Repair minutes</th>
              </tr>
            </thead>
            <tbody>
              {input.faults.map((fault) => (
                <tr key={fault.id}>
                  <td>{fault.id}</td>
                  <td>
                    {fault.target.type}: {fault.target.id}
                  </td>
                  <td>{fault.repairMinutes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="screening-table">
          <table>
            <caption>Baseline crew assumptions</caption>
            <thead>
              <tr>
                <th>Crew</th>
                <th>Available at minute</th>
              </tr>
            </thead>
            <tbody>
              {input.crews.map((crew) => (
                <tr key={crew.id}>
                  <td>
                    {crew.name} ({crew.id})
                  </td>
                  <td>{crew.availableAtMinute}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.map((row) => (
          <section key={row.id}>
            <h4>{row.name}</h4>
            <div className="screening-table">
              <table>
                <caption>{row.name} · repair schedule</caption>
                <thead>
                  <tr>
                    <th>Fault</th>
                    <th>Crew</th>
                    <th>Start</th>
                    <th>Finish</th>
                  </tr>
                </thead>
                <tbody>
                  {row.result.assignments.map((a) => (
                    <tr key={a.faultId}>
                      <td>{a.faultId}</td>
                      <td>{a.crewId}</td>
                      <td>{a.startMinute}</td>
                      <td>{a.endMinute}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="screening-table">
              <table>
                <caption>{row.name} · restoration events</caption>
                <thead>
                  <tr>
                    <th>Minute</th>
                    <th>Completed faults</th>
                    <th>Accounts without supply</th>
                    <th>Critical sites without supply</th>
                  </tr>
                </thead>
                <tbody>
                  {row.result.snapshots.map((s) => (
                    <tr key={s.minute}>
                      <td>{s.minute}</td>
                      <td>
                        {s.completedFaultIds.join(", ") || "Initial outage"}
                      </td>
                      <td>{s.affectedCustomers}</td>
                      <td>{s.affectedCriticalFacilities}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </details>
      <p className="footnote">
        {archive.engineVersion} · archive v{archive.archiveVersion} · SHA-256{" "}
        {archive.checksum}. The checksum detects file changes; it is not proof
        of authorship or engineering correctness.
      </p>
      <button type="button" onClick={print}>
        Print study report
      </button>
    </div>
  );
}
