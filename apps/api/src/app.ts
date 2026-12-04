import Fastify from "fastify";
import { legacyRequestSchema, outageRequestSchema } from "@infratwin/contracts";
import { networks, starterNetwork } from "@infratwin/fixtures";
import { simulate } from "@infratwin/engine";
export function buildApp() {
  const app = Fastify({ bodyLimit: 65536 });
  app.get("/api/v1/health", async () => ({ status: "ok", version: "0.1.0" }));
  app.get("/api/v1/networks", async () => networks);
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
