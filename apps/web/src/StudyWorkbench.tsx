import { useEffect, useRef, useState } from "react";
import type {
  Crew,
  Fault,
  Network,
  RecoveryStrategy,
} from "@infratwin/contracts";
import {
  studyArchiveSchema,
  type ImprovementChange,
  type StudyArchive,
} from "@infratwin/contracts/studies";
import { StudyReport, downloadStudy } from "./StudyReport";

export function StudyWorkbench({
  network,
  faults,
  crews,
  strategy,
}: {
  network: Network;
  faults: Fault[];
  crews: Crew[];
  strategy: RecoveryStrategy;
}) {
  const [extra, setExtra] = useState(true),
    [earlier, setEarlier] = useState(false),
    [faster, setFaster] = useState(false);
  const [crewId, setCrewId] = useState(""),
    [faultId, setFaultId] = useState("");
  const [extraMinute, setExtraMinute] = useState(0),
    [earlierMinute, setEarlierMinute] = useState(0),
    [repairMinutes, setRepairMinutes] = useState(1);
  const [objective, setObjective] = useState("CUSTOMER_INTERRUPTION");
  const [archive, setArchive] = useState<StudyArchive>(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const controller = useRef<AbortController | undefined>(undefined),
    generation = useRef(0);
  const delayedCrews = crews.filter((crew) => crew.availableAtMinute > 0);
  const repairable = faults.filter((fault) => fault.repairMinutes > 1);
  const chosenCrew =
    delayedCrews.find((crew) => crew.id === crewId) ?? delayedCrews[0];
  const chosenFault =
    repairable.find((fault) => fault.id === faultId) ?? repairable[0];
  useEffect(() => {
    ++generation.current;
    controller.current?.abort();
    setBusy(false);
    setArchive(undefined);
    setError("");
    return () => {
      ++generation.current;
      controller.current?.abort();
    };
  }, [
    network,
    faults,
    crews,
    strategy,
    extra,
    earlier,
    faster,
    crewId,
    faultId,
    extraMinute,
    earlierMinute,
    repairMinutes,
    objective,
  ]);
  async function compare() {
    const token = ++generation.current;
    controller.current?.abort();
    const abort = new AbortController();
    controller.current = abort;
    const changes: ImprovementChange[] = [];
    let extraId = "additional-crew";
    while (crews.some((crew) => crew.id === extraId)) extraId += "-1";
    if (extra && crews.length < 8)
      changes.push({
        id: "extra-crew",
        kind: "EXTRA_CREW",
        crew: {
          id: extraId,
          name: "Additional crew",
          availableAtMinute: extraMinute,
        },
      });
    if (earlier && chosenCrew)
      changes.push({
        id: "earlier-crew",
        kind: "EARLIER_CREW",
        crewId: chosenCrew.id,
        availableAtMinute: earlierMinute,
      });
    if (faster && chosenFault)
      changes.push({
        id: "shorter-repair",
        kind: "FASTER_REPAIR",
        faultId: chosenFault.id,
        repairMinutes,
      });
    setBusy(true);
    setError("");
    setArchive(undefined);
    try {
      const response = await fetch("/api/v1/studies/compare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          network,
          faults,
          crews,
          strategy,
          objective,
          changes,
        }),
        signal: abort.signal,
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.message ?? "Comparison could not be completed.");
      const parsed = studyArchiveSchema.parse(data);
      if (token === generation.current) setArchive(parsed);
    } catch (caught) {
      if (token === generation.current && !abort.signal.aborted)
        setError(
          caught instanceof Error ? caught.message : "Comparison failed.",
        );
    } finally {
      if (token === generation.current) setBusy(false);
    }
  }
  const number = (value: string) =>
    Math.min(100000, Math.max(0, Math.floor(Number(value) || 0)));
  return (
    <details className="improvement-workbench">
      <summary>Compare possible improvements and save a study</summary>
      <p>
        Test one change at a time against the current faults, crew assumptions
        and selected repair priority. Every alternative starts independently
        from the unchanged baseline.
      </p>
      <fieldset disabled={busy}>
        <legend>Comparison assumptions</legend>
        <label>
          Goal
          <select
            value={objective}
            onChange={(e) => setObjective(e.target.value)}
          >
            <option value="CUSTOMER_INTERRUPTION">
              Reduce customer interruption
            </option>
            <option value="CRITICAL_INTERRUPTION">
              Reduce critical-facility interruption
            </option>
          </select>
        </label>
        <label className="check-option">
          <input
            type="checkbox"
            checked={extra && crews.length < 8}
            disabled={crews.length >= 8}
            onChange={(e) => setExtra(e.target.checked)}
          />
          Add one repair crew
        </label>
        {extra && crews.length < 8 && (
          <label>
            Additional crew available at minute
            <input
              type="number"
              min={0}
              max={100000}
              value={extraMinute}
              onChange={(e) => setExtraMinute(number(e.target.value))}
            />
          </label>
        )}
        <label className="check-option">
          <input
            type="checkbox"
            checked={earlier && !!chosenCrew}
            disabled={!chosenCrew}
            onChange={(e) => setEarlier(e.target.checked)}
          />
          Make an existing crew available earlier
        </label>
        {!chosenCrew && (
          <p className="footnote">
            All current crews are already available at minute 0.
          </p>
        )}
        {earlier && chosenCrew && (
          <>
            <label>
              Crew to bring forward
              <select
                value={chosenCrew.id}
                onChange={(e) => setCrewId(e.target.value)}
              >
                {delayedCrews.map((crew) => (
                  <option key={crew.id} value={crew.id}>
                    {crew.name} · currently minute {crew.availableAtMinute}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Earlier availability minute
              <input
                type="number"
                min={0}
                max={chosenCrew.availableAtMinute - 1}
                value={earlierMinute}
                onChange={(e) => setEarlierMinute(number(e.target.value))}
              />
            </label>
          </>
        )}
        <label className="check-option">
          <input
            type="checkbox"
            checked={faster && !!chosenFault}
            disabled={!chosenFault}
            onChange={(e) => setFaster(e.target.checked)}
          />
          Test a shorter repair assumption
        </label>
        {faster && chosenFault && (
          <>
            <label>
              Fault to repair sooner
              <select
                value={chosenFault.id}
                onChange={(e) => setFaultId(e.target.value)}
              >
                {repairable.map((fault) => (
                  <option key={fault.id} value={fault.id}>
                    {fault.target.id} · currently {fault.repairMinutes} min
                  </option>
                ))}
              </select>
            </label>
            <label>
              Shorter repair minutes
              <input
                type="number"
                min={1}
                max={chosenFault.repairMinutes - 1}
                value={repairMinutes}
                onChange={(e) =>
                  setRepairMinutes(Math.max(1, number(e.target.value)))
                }
              />
            </label>
          </>
        )}
      </fieldset>
      <button
        type="button"
        className="button-primary"
        disabled={busy || !faults.length || faults.length > 30}
        onClick={() => void compare()}
      >
        {busy ? "Comparing alternatives…" : "Compare improvement options"}
      </button>
      {error && <p role="alert">{error}</p>}
      {archive && (
        <>
          <StudyReport
            archive={archive}
            status="Calculated from the current study inputs"
          />
          <button type="button" onClick={() => downloadStudy(archive)}>
            Download complete study
          </button>
        </>
      )}
    </details>
  );
}
