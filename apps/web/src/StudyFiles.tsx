import { useRef, useState } from "react";
import {
  importedStudySchema,
  verifiedStudySchema,
  MAX_STUDY_BYTES,
  type StudyArchive,
} from "@infratwin/contracts/studies";
import { StudyReport, downloadStudy } from "./StudyReport";

export function StudyFiles() {
  const [archive, setArchive] = useState<StudyArchive>(),
    [recalculated, setRecalculated] = useState<StudyArchive>();
  const [status, setStatus] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const generation = useRef(0);
  async function open(file: File | undefined) {
    const token = ++generation.current;
    setArchive(undefined);
    setRecalculated(undefined);
    setError("");
    setStatus("");
    if (!file) return;
    if (file.size > MAX_STUDY_BYTES) {
      setError("Choose a study JSON file no larger than 1 MiB.");
      return;
    }
    setBusy(true);
    try {
      const payload: unknown = JSON.parse(await file.text());
      const response = await fetch("/api/v1/studies/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.message ?? "Study could not be opened.");
      const parsed = importedStudySchema.parse(data);
      if (token === generation.current) {
        setArchive(parsed.archive);
        setStatus("Imported stored results · not recalculated");
      }
    } catch (caught) {
      if (token === generation.current)
        setError(
          caught instanceof Error
            ? caught.message
            : "Choose a valid study JSON file.",
        );
    } finally {
      if (token === generation.current) setBusy(false);
    }
  }
  async function verify() {
    if (!archive) return;
    const token = ++generation.current;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/v1/studies/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(archive),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message ?? "Verification failed.");
      const parsed = verifiedStudySchema.parse(data);
      if (token === generation.current) {
        setStatus(
          parsed.matches
            ? "Verified: stored results match a new calculation with the current engine"
            : "Warning: stored results differ from a new calculation. Original results are retained below.",
        );
        setRecalculated(parsed.recalculated);
      }
    } catch (caught) {
      if (token === generation.current)
        setError(
          caught instanceof Error ? caught.message : "Verification failed.",
        );
    } finally {
      if (token === generation.current) setBusy(false);
    }
  }
  return (
    <section
      className="network-panel study-files"
      id="study-files"
      aria-label="Saved study files"
    >
      <h2>Reopen a saved study</h2>
      <p>
        Choose the JSON from Download complete study to view its original
        results. Opening does not rerun repair schedules or change your active
        scenario. Network-only files and older recovery reports are not complete
        study files. Files are not saved to a server database.
      </p>
      <label>
        Study JSON file
        <input
          type="file"
          accept=".json,application/json"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            void open(file);
            e.target.value = "";
          }}
        />
      </label>
      {busy && <p role="status">Processing study…</p>}
      {error && <p role="alert">{error}</p>}
      {archive && (
        <>
          <StudyReport archive={archive} status={status} />
          <div className="studio-actions">
            <button type="button" disabled={busy} onClick={() => void verify()}>
              Verify by recalculating
            </button>
            <button type="button" onClick={() => downloadStudy(archive)}>
              Download original study
            </button>
            {recalculated && (
              <button type="button" onClick={() => downloadStudy(recalculated)}>
                Download recalculated study
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
