import Fastify from "fastify";
import { registerStudies } from "./studies.js";
import {
  legacyRequestSchema,
  outageRequestSchema,
  generatorConfigSchema,
  generatedOutageRequestSchema,
  screeningRequestSchema,
  recoveryRequestSchema,
  resilienceStudyRequestSchema,
  resilienceStudyReportSchema,
} from "@infratwin/contracts";
import { networks, starterNetwork, scenarioPresets } from "@infratwin/fixtures";
import {
  simulate,
  generateNetwork,
  screenNetwork,
  compareRecovery,
  runResilienceStudy,
} from "@infratwin/engine";
export function buildApp() {
  const app = Fastify({ bodyLimit: 65536 });
  registerStudies(app);
  app.get("/api/v1/health", async () => ({ status: "ok", version: "0.1.0" }));
  app.get("/api/v1/networks", async () => networks);
  app.get("/api/v1/scenario-presets", async () => scenarioPresets);
  app.post("/api/v1/simulate/recovery/compare", async (req, reply) => {
    const parsed = recoveryRequestSchema.safeParse(req.body);
    if (!parsed.success)
      return reply.code(400).send({
        message:
          "Use up to 30 faults and 1–8 crews with valid whole-minute repair and availability values.",
      });
    const data = parsed.data;
    const network =
      "config" in data
        ? generateNetwork(data.config)
        : networks.find((n) => n.id === data.networkId);
    if (!network) return reply.code(404).send({ message: "Network not found" });
    if ("networkVersion" in data && network.version !== data.networkVersion)
      return reply
        .code(409)
        .send({ message: "Network version does not match" });
    try {
      const results = compareRecovery(
        network,
        data.options.faults,
        data.options.crews,
      );
      const digest = await globalThis.crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(JSON.stringify(network)),
      );
      const networkHash = Array.from(new Uint8Array(digest), (v) =>
        v.toString(16).padStart(2, "0"),
      ).join("");
      return {
        model: "TOPOLOGY_RECOVERY",
        recoveryVersion: 1,
        networkSnapshot: network,
        networkHash,
        faults: data.options.faults,
        crews: data.options.crews,
        results,
      };
    } catch {
      return reply.code(422).send({
        message:
          "Cannot schedule this scenario. Check fault targets, duplicate IDs and crew settings.",
      });
    }
  });
  app.post("/api/v1/simulate/screening", async (req, reply) => {
    const parsed = screeningRequestSchema.safeParse(req.body);
    if (!parsed.success)
      return reply.code(400).send({
        message:
          "Invalid screening request. Pairs require 1–30 selected candidates.",
      });
    const data = parsed.data;
    const network =
      "config" in data
        ? generateNetwork(data.config)
        : networks.find((n) => n.id === data.networkId);
    if (!network) return reply.code(404).send({ message: "Network not found" });
    if ("networkVersion" in data && network.version !== data.networkVersion)
      return reply
        .code(409)
        .send({ message: "Network version does not match" });
    try {
      const report = screenNetwork(network, data.options);
      const hash = await globalThis.crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(JSON.stringify(network)),
      );
      const networkHash = Array.from(new Uint8Array(hash), (v) =>
        v.toString(16).padStart(2, "0"),
      ).join("");
      return { ...report, networkHash, networkSnapshot: network };
    } catch {
      return reply.code(422).send({
        message:
          "Screening requires valid unique targets and at most 600 cases. Use selected pairs for larger networks.",
      });
    }
  });
  app.post("/api/v1/simulate/resilience-study", async (req, reply) => {
    const parsed = resilienceStudyRequestSchema.safeParse(req.body);
    if (!parsed.success)
      return reply.code(400).send({
        message:
          "Use a valid network, repair duration, 1–8 crews and the supported screening scope.",
      });
    const data = parsed.data;
    const network =
      "config" in data
        ? generateNetwork(data.config)
        : networks.find((item) => item.id === data.networkId);
    if (!network) return reply.code(404).send({ message: "Network not found" });
    if ("networkVersion" in data && network.version !== data.networkVersion)
      return reply
        .code(409)
        .send({ message: "Network version does not match" });
    try {
      const report = runResilienceStudy(
        network,
        data.options,
        data.repairMinutes,
        data.crews,
      );
      const digest = await globalThis.crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(JSON.stringify(network)),
      );
      const networkHash = Array.from(new Uint8Array(digest), (value) =>
        value.toString(16).padStart(2, "0"),
      ).join("");
      return resilienceStudyReportSchema.parse({ ...report, networkHash });
    } catch {
      return reply.code(422).send({
        message:
          "This resilience study could not be completed. Check candidates, repair assumptions and network limits.",
      });
    }
  });
  app.post("/api/v1/networks/generate", async (req, reply) => {
    const parsed = generatorConfigSchema.safeParse(req.body);
    if (!parsed.success)
      return reply.code(400).send({
        message: "Invalid generator configuration",
        details: parsed.error.flatten(),
      });
    const network = generateNetwork(parsed.data);
    const bytes = new TextEncoder().encode(
      JSON.stringify({ config: parsed.data, network }),
    );
    const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
    const snapshotHash = Array.from(new Uint8Array(digest), (value) =>
      value.toString(16).padStart(2, "0"),
    ).join("");
    return { config: parsed.data, network, snapshotHash };
  });
  app.post("/api/v1/simulate/generated-outage", async (req, reply) => {
    const parsed = generatedOutageRequestSchema.safeParse(req.body);
    if (!parsed.success)
      return reply.code(400).send({ message: "Invalid generated scenario" });
    try {
      return simulate(generateNetwork(parsed.data.config), parsed.data.faults);
    } catch {
      return reply.code(422).send({ message: "Invalid scenario" });
    }
  });
  app.post("/api/v1/simulate/outage", async (req, reply) => {
    const current = outageRequestSchema.safeParse(req.body);
    if (current.success) {
      const selected = networks.find(
        (candidate) => candidate.id === current.data.networkId,
      );
      if (!selected)
        return reply.code(404).send({ message: "Network not found" });
      if (current.data.networkVersion !== selected.version)
        return reply
          .code(409)
          .send({ message: "Network version does not match" });
      try {
        return simulate(selected, current.data.faults);
      } catch {
        return reply.code(422).send({ message: "Invalid scenario" });
      }
    }

    if (
      typeof req.body === "object" &&
      req.body !== null &&
      ("faults" in req.body || "networkVersion" in req.body)
    )
      return reply.code(400).send({ message: "Invalid versioned request" });
    const legacy = legacyRequestSchema.safeParse(req.body);
    if (!legacy.success)
      return reply.code(400).send({ message: "Invalid request" });
    if (legacy.data.networkId !== starterNetwork.id)
      return reply.code(400).send({
        message: "Legacy requests are supported for the starter network only",
      });
    try {
      return simulate(starterNetwork, legacy.data.failedNodeIds);
    } catch {
      return reply.code(422).send({ message: "Invalid scenario" });
    }
  });
  return app;
}
