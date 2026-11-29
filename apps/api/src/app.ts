import Fastify from "fastify";
import { requestSchema } from "@infratwin/contracts";
import { network } from "@infratwin/fixtures";
import { simulate } from "@infratwin/engine";
export function buildApp() {
  const app = Fastify({ bodyLimit: 65536 });
  app.get("/api/v1/health", async () => ({ status: "ok", version: "0.1.0" }));
  app.get("/api/v1/networks", async () => [network]);
  app.post("/api/v1/simulate/outage", async (req, reply) => {
    const parsed = requestSchema.safeParse(req.body);
    if (!parsed.success)
      return reply.code(400).send({ message: "Invalid request" });
    if (parsed.data.networkId !== network.id)
      return reply.code(404).send({ message: "Network not found" });
    try {
      return simulate(network, parsed.data.failedNodeIds);
    } catch {
      return reply.code(422).send({ message: "Invalid scenario" });
    }
  });
  return app;
}
