import { readFileSync, existsSync } from "node:fs";
import { parseEnv } from "node:util";

// Match Vite's development-file precedence without printing credentials or URLs.
const web = new URL("../apps/web/", import.meta.url);
let environment = {};
for (const name of [".env", ".env.local", ".env.development", ".env.development.local"]) {
  const path = new URL(name, web);
  if (existsSync(path)) environment = {...environment, ...parseEnv(readFileSync(path, "utf8"))};
}
const key = (process.env.VITE_MAPTILER_API_KEY ?? environment.VITE_MAPTILER_API_KEY ?? "").trim();
if (!key || key === "your_maptiler_key_here") {
  console.log("MapTiler key: missing/empty in apps/web environment files. Set VITE_MAPTILER_API_KEY in apps/web/.env.local.");
  const root = new URL("../.env", import.meta.url);
  if (existsSync(root)) console.log(`Root .env has MapTiler variable: ${Boolean(parseEnv(readFileSync(root,"utf8")).VITE_MAPTILER_API_KEY)}. Vite runs from apps/web; root .env is not loaded by this app.`);
  process.exitCode = 1;
} else {
  console.log("MapTiler key: configured (value hidden)");
  async function probe(label, path, valid) {
    try {
      const url = new URL(path,"https://api.maptiler.com");
      url.searchParams.set("key",key);
      const response = await fetch(url,{signal:AbortSignal.timeout(15000)});
      const data = await response.json().catch(()=>null);
      const passed = response.ok && valid(data);
      console.log(`${label}: HTTP ${response.status}; ${passed ? "PASS" : "FAIL"}`);
      if (!passed) process.exitCode = 1;
    } catch {
      console.log(`${label}: NETWORK/TIMEOUT FAILURE (details suppressed to protect key)`);
      process.exitCode = 1;
    }
  }
  await probe("Geocoding (Paris, limit=1)","/geocoding/Paris.json?limit=1", data=>data?.type === "FeatureCollection" && data.features?.length > 0);
  await probe("Streets style", "/maps/streets-v2/style.json",data=>data?.version === 8 && Array.isArray(data.layers) && data.layers.length > 0);
}
