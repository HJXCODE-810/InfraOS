import { expect, it } from "vitest";
import { createHash } from "node:crypto";
import {
  generatedNetworkSchema,
  simulationResultSchema,
} from "@infratwin/contracts";
import { buildApp } from "./app.js";
it("generates, hashes, exports and simulates without server storage", async () => {
  const app = buildApp();
  const config = {
    generatorVersion: 1,
    seed: 42,
    feederCount: 2,
    transformersPerFeeder: 2,
    buildingsPerTransformer: 3,
    minAccounts: 20,
    maxAccounts: 20,
    criticalSiteCount: 2,
  };
  const post = (url: string, payload: object) =>
    app.inject({ method: "POST", url: `/api/v1${url}`, payload });
  try {
    const response = await post("/networks/generate", config);
    expect(response.statusCode).toBe(200);
    const snapshot = generatedNetworkSchema.parse(response.json());
    expect(snapshot.snapshotHash).toBe(
      createHash("sha256")
        .update(
          JSON.stringify({
            config: snapshot.config,
            network: snapshot.network,
          }),
        )
        .digest("hex"),
    );
    expect((await post("/networks/generate", config)).json()).toEqual(snapshot);
    const outage = await post("/simulate/generated-outage", {
      config,
      faults: [
        { id: "f", target: { type: "ASSET", id: "G-F-1" }, repairMinutes: 30 },
      ],
    });
    expect(outage.statusCode).toBe(200);
    expect(simulationResultSchema.parse(outage.json()).affectedCustomers).toBe(
      120,
    );
    expect(
      (
        await post("/simulate/generated-outage", {
          config,
          faults: [
            {
              id: "f",
              target: { type: "ASSET", id: "missing" },
              repairMinutes: 30,
            },
          ],
        })
      ).statusCode,
    ).toBe(422);
    expect(
      (await post("/networks/generate", { ...config, criticalSiteCount: 13 }))
        .statusCode,
    ).toBe(400);
    expect(
      (
        await post("/simulate/generated-outage", {
          config: { ...config, seed: -1 },
          faults: [],
        })
      ).statusCode,
    ).toBe(400);
    expect((await app.inject("/api/v1/networks")).json()).toHaveLength(2);
  } finally {
    await app.close();
  }
});
