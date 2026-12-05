import { expect, it } from "vitest";
import { recoveryReportSchema } from "@infratwin/contracts";
import { buildApp } from "./app.js";
it("compares fixed/generated recovery scenarios and validates boundaries", async () => {
  const app = buildApp();
  const options = {
    faults: [
      { id: "f", target: { type: "ASSET", id: "F-02" }, repairMinutes: 60 },
    ],
    crews: [{ id: "c", name: "Crew", availableAtMinute: 10 }],
  };
  const payload = { networkId: "starter-v1", networkVersion: 1, options };
  const post = (body: object) =>
    app.inject({
      method: "POST",
      url: "/api/v1/simulate/recovery/compare",
      payload: body,
    });
  try {
    const response = await post(payload);
    expect(response.statusCode).toBe(200);
    const report = recoveryReportSchema.parse(response.json());
    expect(report.results[0].metrics.customerInterruptionMinutes).toBe(
      350 * 70,
    );
    expect((await post(payload)).json()).toEqual(report);
    expect(
      (await post({ ...payload, options: { ...options, crews: [] } }))
        .statusCode,
    ).toBe(400);
    expect(
      (
        await post({
          ...payload,
          options: { ...options, crews: [options.crews[0], options.crews[0]] },
        })
      ).statusCode,
    ).toBe(422);
    expect((await post({ ...payload, networkVersion: 2 })).statusCode).toBe(
      409,
    );
    expect((await post({ ...payload, networkId: "missing" })).statusCode).toBe(
      404,
    );
    const generated = await post({
      config: {
        generatorVersion: 1,
        seed: 42,
        feederCount: 1,
        transformersPerFeeder: 1,
        buildingsPerTransformer: 1,
        minAccounts: 10,
        maxAccounts: 10,
        criticalSiteCount: 0,
      },
      options: {
        ...options,
        faults: [
          { ...options.faults[0], target: { type: "ASSET", id: "G-SS-01" } },
        ],
      },
    });
    expect(generated.statusCode).toBe(200);
    expect(
      recoveryReportSchema.parse(generated.json()).results[0].metrics
        .customerInterruptionMinutes,
    ).toBe(700);
  } finally {
    await app.close();
  }
});
