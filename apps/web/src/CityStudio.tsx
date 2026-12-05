import { useState } from "react";
import type { GeneratorConfig, GeneratedNetwork } from "@infratwin/contracts";
import { generatorConfigSchema } from "@infratwin/contracts";

const small: GeneratorConfig = {
  generatorVersion: 1,
  seed: 42,
  feederCount: 2,
  transformersPerFeeder: 2,
  buildingsPerTransformer: 3,
  minAccounts: 10,
  maxAccounts: 100,
  criticalSiteCount: 2,
};
const medium: GeneratorConfig = {
  ...small,
  feederCount: 3,
  transformersPerFeeder: 3,
  buildingsPerTransformer: 5,
};
export function CityStudio({
  busy,
  snapshot,
  onGenerate,
}: {
  busy: boolean;
  snapshot: GeneratedNetwork | undefined;
  onGenerate: (config: GeneratorConfig) => Promise<void>;
}) {
  const [config, setConfig] = useState(small);
  const [issues, setIssues] = useState<string[]>([]);
  const fields = [
    ["feederCount", "Main supply branches (feeders)", 1, 6],
    ["transformersPerFeeder", "Local transformers per supply branch", 1, 4],
    ["buildingsPerTransformer", "Customer groups per transformer", 1, 10],
    ["minAccounts", "Minimum service connections per customer group", 0, 1000],
    ["maxAccounts", "Maximum service connections per customer group", 0, 1000],
    ["criticalSiteCount", "Critical facilities", 0, 240],
  ] as const;
  function exportSnapshot() {
    if (!snapshot) return;
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(snapshot, null, 2)], {
        type: "application/json",
      }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `${snapshot.network.id}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <section
      aria-label="Synthetic City Studio"
      className="network-panel city-studio"
      style={{ marginBottom: 16 }}
    >
      <p className="eyebrow">NETWORK SETUP</p>
      <h2>Build your exercise network</h2>
      <p>
        Start with a layout below, or adjust the supply and customer
        assumptions.
      </p>
      <p className="footnote">
        Optional: the Starter Network is already loaded. Create a new layout
        only when you want a different exercise.
      </p>
      <form
        id="city-studio-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          const validated = generatorConfigSchema.safeParse(config);
          if (!validated.success) {
            setIssues(
              validated.error.issues.map((issue) => {
                if (issue.path[0] === "maxAccounts")
                  return "Maximum service connections must be a whole number from 0 to 1,000 and at least the minimum.";
                if (issue.path[0] === "criticalSiteCount")
                  return "Critical facilities must be a whole number from 0 up to the number of customer groups.";
                if (issue.path[0] === "seed")
                  return "Layout reference must be a whole number from 0 to 4,294,967,295.";
                const field = fields.find(([key]) => key === issue.path[0]);
                return field
                  ? `${field[1]} must be a whole number from ${field[2]} to ${field[3]}.`
                  : "Check the network settings and try again.";
              }),
            );
            return;
          }
          setIssues([]);
          void onGenerate(validated.data);
        }}
      >
        {!!issues.length && (
          <div className="error" role="alert">
            <b>Check these settings before creating the network:</b>
            <ul>
              {issues.map((issue, index) => (
                <li key={index}>{issue}</li>
              ))}
            </ul>
          </div>
        )}
        <fieldset disabled={busy} style={{ border: 0, padding: 0 }}>
          <legend>Choose a training network</legend>
          <div className="studio-presets">
            <button
              type="button"
              className="preset-choice"
              aria-pressed={Object.entries(small).every(
                ([key, value]) =>
                  config[key as keyof GeneratorConfig] === value,
              )}
              onClick={() => {
                setConfig(small);
                setIssues([]);
              }}
            >
              <b>Local distribution area</b>
              <span>
                2 supply branches · 4 transformers · 12 customer groups
              </span>
            </button>
            <button
              type="button"
              className="preset-choice"
              aria-pressed={Object.entries(medium).every(
                ([key, value]) =>
                  config[key as keyof GeneratorConfig] === value,
              )}
              onClick={() => {
                setConfig(medium);
                setIssues([]);
              }}
            >
              <b>Larger distribution area</b>
              <span>
                3 supply branches · 9 transformers · 45 customer groups
              </span>
            </button>
          </div>
          <dl className="layout-summary" aria-label="Current layout settings">
            <div>
              <dt>Supply sources</dt>
              <dd>1</dd>
            </div>
            <div>
              <dt>Main branches (feeders)</dt>
              <dd>{config.feederCount}</dd>
            </div>
            <div>
              <dt>Transformers / branch</dt>
              <dd>{config.transformersPerFeeder}</dd>
            </div>
            <div>
              <dt>Groups / transformer</dt>
              <dd>{config.buildingsPerTransformer}</dd>
            </div>
            <div>
              <dt>Customer accounts / group</dt>
              <dd>
                {config.minAccounts}–{config.maxAccounts}
              </dd>
            </div>
            <div>
              <dt>Critical facilities</dt>
              <dd>{config.criticalSiteCount}</dd>
            </div>
          </dl>
          <details>
            <summary>Adjust supply layout and customer assumptions</summary>
            <p>
              A customer group represents a building or a cluster of service
              connections. These counts describe customers served, not demand in
              kW. Critical facilities are part of the layout, not additional
              groups.
            </p>
            <div className="studio-fields">
              {fields.map(([key, label, min, max]) => (
                <label key={key}>
                  {label}
                  <input
                    required
                    type="number"
                    min={min}
                    max={max}
                    step={1}
                    value={Number.isFinite(config[key]) ? config[key] : ""}
                    onChange={(event) =>
                      setConfig({
                        ...config,
                        [key]: event.target.valueAsNumber,
                      })
                    }
                  />
                </label>
              ))}
            </div>
          </details>
          <details>
            <summary>Repeat a previous exercise layout</summary>
            <p>
              Use the same layout reference and settings to recreate the same
              fictional network. This reference identifies the exercise layout;
              it is not an equipment rating or electrical parameter.
            </p>
            <label className="duration-field">
              Layout reference
              <input
                required
                type="number"
                min={0}
                max={4294967295}
                step={1}
                value={Number.isFinite(config.seed) ? config.seed : ""}
                onChange={(event) =>
                  setConfig({ ...config, seed: event.target.valueAsNumber })
                }
              />
            </label>
          </details>
        </fieldset>
      </form>
      <div className="studio-actions">
        <button
          type="submit"
          form="city-studio-form"
          disabled={busy}
          className="quiet-button button-primary"
        >
          Create exercise network
        </button>
        <button
          type="button"
          className="quiet-button"
          disabled={!snapshot}
          onClick={exportSnapshot}
        >
          Download network model
        </button>
        <span className="action-hint">
          Fictional network · One source · Repeatable layout
        </span>
      </div>
      {snapshot && (
        <p className="explanation">
          Network model ready to download. Layout reference:{" "}
          {snapshot.config.seed}. The file contains the network and settings for
          this exercise.
        </p>
      )}
    </section>
  );
}
