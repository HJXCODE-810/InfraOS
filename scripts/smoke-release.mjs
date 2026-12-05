import { spawn } from "node:child_process";
import { createServer } from "node:net";
const server = createServer();
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const port = server.address().port;
await new Promise((resolve, reject) =>
  server.close((error) => (error ? reject(error) : resolve())),
);
const child = spawn(
  process.execPath,
  ["--import", "tsx", "apps/api/src/server.ts"],
  {
    env: { ...process.env, PORT: String(port), HOST: "127.0.0.1" },
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  },
);
let startup = "";
child.stderr.on("data", (chunk) => {
  startup += chunk.toString();
});
const base = `http://127.0.0.1:${port}`;
try {
  let ready = false;
  for (let attempt = 0; attempt < 80; attempt++) {
    if (child.exitCode !== null)
      throw new Error(`Server exited: ${startup.slice(0, 500)}`);
    try {
      if ((await fetch(`${base}/api/v1/health`)).ok) {
        ready = true;
        break;
      }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  if (!ready) throw new Error("Server did not become ready");
  const home = await fetch(base);
  if (!home.ok || !(await home.text()).includes('id="root"'))
    throw new Error("Built frontend not served");
  const networks = await (await fetch(`${base}/api/v1/networks`)).json();
  const preanalysis = await fetch(`${base}/api/v1/simulate/resilience-study`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      networkId: "starter-v1",
      networkVersion: 1,
      options: { mode: "SINGLES" },
      repairMinutes: 60,
      crews: [{ id: "crew-1", name: "Crew 1", availableAtMinute: 0 }],
    }),
  });
  if (!preanalysis.ok) throw new Error("Recovery-aware pre-analysis failed");
  const preanalysisReport = await preanalysis.json();
  const eastCase = preanalysisReport.cases.find((item) =>
    item.faults.some((fault) => fault.target.id === "F-02"),
  );
  if (
    preanalysisReport.coverage.policyEvaluations !== 39 ||
    eastCase?.affectedCustomers !== 350 ||
    eastCase?.strategies[0]?.customerInterruptionMinutes !== 21000
  )
    throw new Error("Recovery-aware pre-analysis result differs");
  const payload = {
    network: networks.find((n) => n.id === "starter-v1"),
    faults: [
      { id: "east", target: { type: "ASSET", id: "F-02" }, repairMinutes: 60 },
    ],
    crews: [{ id: "c1", name: "Crew", availableAtMinute: 0 }],
    strategy: "CRITICAL_FIRST",
    objective: "CUSTOMER_INTERRUPTION",
    changes: [],
  };
  const post = async (action, body) => {
    const response = await fetch(`${base}/api/v1/studies/${action}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok)
      throw new Error(`Study ${action} failed: ${response.status}`);
    return response.json();
  };
  const archive = await post("compare", payload);
  if (archive.report.baseline.metrics.customerInterruptionMinutes !== 21000)
    throw new Error("Golden study result differs");
  await post("import", archive);
  if (!(await post("verify", archive)).matches)
    throw new Error("Study replay verification differs");
  console.log(
    "PASS: built frontend, health, recovery-aware pre-analysis (13 cases/39 plans), study export/import/verification; 21,000 connection-min golden result.",
  );
} finally {
  child.kill();
  await new Promise((resolve) => {
    if (child.exitCode !== null) resolve();
    else child.once("exit", resolve);
  });
}
