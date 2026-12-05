import { expect, it } from "vitest";
import { starterNetwork as network } from "@infratwin/fixtures";
import {
  studyArchiveSchema,
  canonicalJson,
  MAX_STUDY_BYTES,
} from "@infratwin/contracts/studies";
import { buildApp } from "./app.js";
it("exports, imports and explicitly verifies a bounded, versioned study", async () => {
  const app = buildApp();
  const post = (action: string, payload: object) =>
    app.inject({ method: "POST", url: `/api/v1/studies/${action}`, payload });
  try {
    const response = await post("compare", {
      network,
      faults: [
        {
          id: "east",
          target: { type: "ASSET", id: "F-02" },
          repairMinutes: 60,
        },
      ],
      crews: [{ id: "c1", name: "Crew 1", availableAtMinute: 0 }],
      strategy: "CRITICAL_FIRST",
      objective: "CUSTOMER_INTERRUPTION",
      changes: [],
    });
    expect(response.statusCode).toBe(200);
    const archive = studyArchiveSchema.parse(response.json());
    expect(archive.report.baseline.metrics.customerInterruptionMinutes).toBe(
      21000,
    );
    expect((await post("import", archive)).json()).toEqual({
      archive,
      verification: "NOT_RECALCULATED",
    });
    expect((await post("verify", archive)).json().matches).toBe(true);
    const corrupt = structuredClone(archive);
    corrupt.report.baseline.metrics.customerInterruptionMinutes = 1;
    expect((await post("import", corrupt)).statusCode).toBe(422);
    const hash = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(canonicalJson(corrupt.report)),
    );
    corrupt.checksum = Buffer.from(hash).toString("hex");
    expect((await post("import", corrupt)).statusCode).toBe(200);
    expect((await post("verify", corrupt)).json().matches).toBe(false);
    expect(
      (await post("import", { ...archive, archiveVersion: 2 })).statusCode,
    ).toBe(400);
    expect(
      (
        await post("compare", {
          ...archive.report.input,
          changes: Array(4).fill({}),
        })
      ).statusCode,
    ).toBe(400);
    const oversized = await app.inject({
      method: "POST",
      url: "/api/v1/studies/import",
      headers: { "content-type": "application/json" },
      payload: JSON.stringify({ padding: "x".repeat(MAX_STUDY_BYTES) }),
    });
    expect(oversized.statusCode).toBe(413);
  } finally {
    await app.close();
  }
});
