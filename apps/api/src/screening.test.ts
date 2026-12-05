import { expect, it } from "vitest";
import { screeningReportSchema } from "@infratwin/contracts";
import { buildApp } from "./app.js";
it("validates fixed/generated screening requests and returns bounded evidence", async () => {
  const app = buildApp();
  const payload = {
    networkId: "starter-v1",
    networkVersion: 1,
    options: { mode: "SINGLES" },
  };
  const post = (body: object) =>
    app.inject({
      method: "POST",
      url: "/api/v1/simulate/screening",
      payload: body,
    });
  try {
    const response = await post(payload);
    expect(response.statusCode).toBe(200);
    const report = screeningReportSchema.parse(response.json());
    expect(report.networkSnapshot.id).toBe("starter-v1");
    expect(report.candidates).toHaveLength(13);
    expect(report.coverage.executedCases).toBe(13);
    expect((await post(payload)).json()).toEqual(report);
    expect((await post({ ...payload, networkVersion: 2 })).statusCode).toBe(
      409,
    );
    expect((await post({ ...payload, networkId: "missing" })).statusCode).toBe(
      404,
    );
    expect(
      (await post({ ...payload, options: { mode: "SELECTED_PAIRS" } }))
        .statusCode,
    ).toBe(400);
    expect(
      (
        await post({
          ...payload,
          options: {
            mode: "SELECTED_PAIRS",
            candidates: [{ type: "ASSET", id: "missing" }],
          },
        })
      ).statusCode,
    ).toBe(422);
    const generated = await post({
      config: {
        generatorVersion: 1,
        seed: 42,
        feederCount: 1,
        transformersPerFeeder: 1,
        buildingsPerTransformer: 1,
        minAccounts: 10,
        maxAccounts: 10,
        criticalSiteCount: 1,
      },
      options: { mode: "SINGLES" },
    });
    expect(generated.statusCode).toBe(200);
    expect(
      screeningReportSchema.parse(generated.json()).coverage.executedCases,
    ).toBe(7);
  } finally {
    await app.close();
  }
});
