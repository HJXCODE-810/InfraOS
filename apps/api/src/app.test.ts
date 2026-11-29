import { it, expect } from "vitest";
import { buildApp } from "./app.js";
it("API workflow", async () => {
  const app = buildApp();
  try {
    expect((await app.inject("/api/v1/health")).statusCode).toBe(200);
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/v1/simulate/outage",
          payload: { networkId: "starter-v1", failedNodeIds: ["F-02"] },
        })
      ).json().affectedCustomers,
    ).toBe(350);
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/v1/simulate/outage",
          payload: {},
        })
      ).statusCode,
    ).toBe(400);
  } finally {
    await app.close();
  }
});
