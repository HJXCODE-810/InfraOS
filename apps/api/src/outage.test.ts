import { expect, it } from "vitest";
import { buildApp } from "./app.js";
import { simulationResultSchema } from "@infratwin/contracts";
it("validates versioned network/API workflow and safe errors", async () => {
  const app = buildApp();
  const payload = {
    networkId: "navapur-v1",
    networkVersion: 1,
    faults: [
      { id: "f", target: { type: "ASSET", id: "NV-F-02" }, repairMinutes: 60 },
    ],
  };
  const post = (body: unknown) =>
    app.inject({
      method: "POST",
      url: "/api/v1/simulate/outage",
      payload: body as object,
    });
  try {
    expect((await app.inject("/api/v1/networks")).json()).toHaveLength(2);
    expect((await app.inject("/api/v1/scenario-presets")).json()).toHaveLength(
      12,
    );
    const valid = await post(payload);
    expect(valid.statusCode).toBe(200);
    expect(simulationResultSchema.parse(valid.json()).affectedCustomers).toBe(
      800,
    );
    expect((await post({ ...payload, networkVersion: 2 })).statusCode).toBe(
      409,
    );
    expect((await post({ ...payload, networkId: "missing" })).statusCode).toBe(
      404,
    );
    expect(
      (
        await post({
          ...payload,
          faults: [{ ...payload.faults[0], repairMinutes: 0 }],
        })
      ).statusCode,
    ).toBe(400);
    expect(
      (await post({ ...payload, faults: "bad", failedNodeIds: [] })).statusCode,
    ).toBe(400);
    const invalid = await post({
      ...payload,
      faults: [
        { ...payload.faults[0], target: { type: "ASSET", id: "missing" } },
      ],
    });
    expect(invalid.statusCode).toBe(422);
    expect(invalid.json()).toEqual({ message: "Invalid scenario" });
    expect(
      (await post({ ...payload, faults: Array(101).fill(payload.faults[0]) }))
        .statusCode,
    ).toBe(400);
  } finally {
    await app.close();
  }
});
