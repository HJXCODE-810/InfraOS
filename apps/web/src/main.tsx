import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import type { Network, Result } from "@infratwin/contracts";
import "./style.css";
async function request<T>(url: string, body?: unknown): Promise<T> {
  const r = await fetch(
    "/api/v1" + url,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : undefined,
  );
  const data = await r.json();
  if (!r.ok) throw new Error(data.message);
  return data;
}
function App() {
  const [network, setNetwork] = useState<Network>();
  const [result, setResult] = useState<Result>();
  const [faults, setFaults] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(ids: string[]) {
    setBusy(true);
    setError("");
    try {
      setResult(
        await request<Result>("/simulate/outage", {
          networkId: "starter-v1",
          failedNodeIds: ids,
        }),
      );
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void request<Network[]>("/networks")
      .then((n) => {
        setNetwork(n[0]);
        void run([]);
      })
      .catch((e) => setError(String(e)));
  }, []);
  return (
    <main>
      <header>
        <small>INFRASTRUCTURE INTELLIGENCE</small>
        <h1>InfraTwin OS</h1>
        <p>Explore failures. Understand the impact.</p>
      </header>
      <aside>
        Synthetic electricity network · Topology simulation, not electrical
        power flow.
      </aside>
      {error && <p role="alert">{error}</p>}
      {!network && !error && <p>Loading…</p>}
      {network && (
        <>
          <section aria-live="polite" className="metrics">
            {[
              ["Customers", result?.totalCustomers],
              ["Affected", result?.affectedCustomers],
              ["Critical sites affected", result?.affectedCriticalFacilities],
            ].map(([label, value]) => (
              <article key={label}>
                <small>{label}</small>
                <strong>{value ?? "—"}</strong>
              </article>
            ))}
          </section>
          <section className="workspace">
            <div>
              <h2>Starter network</h2>
              <div className="assets">
                {network.nodes.map((n) => (
                  <article key={n.id}>
                    <small>{n.id}</small>
                    <h3>{n.name}</h3>
                    <p>
                      {n.customers} customers {n.critical ? "· Critical" : ""}
                    </p>
                    <b>
                      {result?.nodes.find((v) => v.id === n.id)?.status ??
                        "Awaiting result"}
                    </b>
                  </article>
                ))}
              </div>
              <h3>Connections</h3>
              <ul>
                {network.edges.map((e) => (
                  <li key={e.id}>
                    {e.from} → {e.to}
                  </li>
                ))}
              </ul>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void run(faults);
              }}
            >
              <h2>Inject faults</h2>
              <fieldset disabled={busy}>
                <legend>Select failed assets</legend>
                {network.nodes.map((n) => (
                  <label key={n.id}>
                    <input
                      type="checkbox"
                      checked={faults.includes(n.id)}
                      onChange={(e) =>
                        setFaults(
                          e.target.checked
                            ? [...faults, n.id]
                            : faults.filter((id) => id !== n.id),
                        )
                      }
                    />
                    {n.id} · {n.name}
                  </label>
                ))}
                <button>{busy ? "Calculating…" : "Simulate outage"}</button>
                <button
                  type="button"
                  onClick={() => {
                    setFaults([]);
                    void run([]);
                  }}
                >
                  Reset
                </button>
              </fieldset>
              <p>Metrics show the last completed simulation.</p>
            </form>
          </section>
        </>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
