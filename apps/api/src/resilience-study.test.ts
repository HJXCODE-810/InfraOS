import { expect, it } from "vitest";
import { resilienceStudyReportSchema } from "@infratwin/contracts";
import { buildApp } from "./app.js";

it("returns repeatable outage and recovery evidence for fixed and generated networks", async () => {
  const app = buildApp();
  const assumptions = {
    options: { mode: "SINGLES" },
    repairMinutes: 60,
    crews: [{ id: "crew-1", name: "Crew 1", availableAtMinute: 0 }],
  };
  const post = (body: object) =>
    app.inject({
      method: "POST",
      url: "/api/v1/simulate/resilience-study",
      payload: body,
    });
  try {
    const request = {
      networkId: "starter-v1",
      networkVersion: 1,
      ...assumptions,
    };
    const response = await post(request);
    expect(response.statusCode).toBe(200);
    const report = resilienceStudyReportSchema.parse(response.json());
    expect(report.coverage).toMatchObject({
      requestedCases: 13,
      executedCases: 13,
      policyEvaluations: 39,
    });
    const east = report.cases.find((item) =>
      item.faults.some((fault) => fault.target.id === "F-02"),
    )!;
    expect(east.affectedCustomers).toBe(350);
    expect(east.affectedCriticalFacilities).toBe(1);
    expect(east.strategies.map((item) => item.strategy)).toEqual([
      "CRITICAL_FIRST",
      "CUSTOMER_RECOVERY",
      "SHORTEST_REPAIR",
    ]);
    expect((await post(request)).json()).toEqual(report);
    expect(
      (
        await post({
          ...request,
          crews: [assumptions.crews[0], assumptions.crews[0]],
        })
      ).statusCode,
    ).toBe(422);
    expect((await post({ ...request, networkVersion: 2 })).statusCode).toBe(
      409,
    );
    expect((await post({ ...request, repairMinutes: 0 })).statusCode).toBe(400);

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
      ...assumptions,
    });
    expect(generated.statusCode).toBe(200);
    expect(
      resilienceStudyReportSchema.parse(generated.json()).coverage
        .policyEvaluations,
    ).toBe(21);
  } finally {
    await app.close();
  }
});
