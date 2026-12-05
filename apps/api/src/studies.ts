import type { FastifyInstance } from "fastify";
import {
  canonicalJson,
  improvementInputSchema,
  improvementReportSchema,
  studyArchiveSchema,
  MAX_STUDY_BYTES,
  type StudyArchive,
  type ImprovementReport,
} from "@infratwin/contracts/studies";
import {
  compareImprovements,
  validateImprovementInput,
} from "@infratwin/engine";

async function checksum(report: ImprovementReport): Promise<string> {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(canonicalJson(report)),
  );
  return Array.from(new Uint8Array(hash), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("");
}
async function seal(report: ImprovementReport): Promise<StudyArchive> {
  const normalized = improvementReportSchema.parse(report);
  return {
    format: "INFRATWIN_STUDY",
    archiveVersion: 1,
    engineVersion: "topology-recovery-v1",
    checksum: await checksum(normalized),
    report: normalized,
  };
}
export function registerStudies(app: FastifyInstance) {
  app.post(
    "/api/v1/studies/compare",
    { bodyLimit: MAX_STUDY_BYTES },
    async (req, reply) => {
      const input = improvementInputSchema.safeParse(req.body);
      if (!input.success)
        return reply.code(400).send({
          message:
            "Use a synthetic network, up to 30 faults, 1–8 crews and at most three valid alternatives.",
        });
      try {
        return await seal(compareImprovements(input.data));
      } catch {
        return reply.code(422).send({
          message:
            "Check unique IDs, fault targets, crew limits and that each alternative is an earlier crew or a shorter repair.",
        });
      }
    },
  );
  for (const action of ["import", "verify"] as const) {
    app.post(
      `/api/v1/studies/${action}`,
      { bodyLimit: MAX_STUDY_BYTES },
      async (req, reply) => {
        const parsed = studyArchiveSchema.safeParse(req.body);
        if (!parsed.success)
          return reply.code(400).send({
            message:
              "Unsupported or invalid study file. Use an InfraTwin OS version-1 study.",
          });
        const archive = parsed.data;
        if ((await checksum(archive.report)) !== archive.checksum)
          return reply.code(422).send({
            message:
              "Study checksum does not match. The file may be incomplete or changed.",
          });
        try {
          validateImprovementInput(archive.report.input);
          if (action === "import")
            return { archive, verification: "NOT_RECALCULATED" };
          const recalculated = await seal(
            compareImprovements(archive.report.input),
          );
          return {
            matches: archive.checksum === recalculated.checksum,
            recalculated,
          };
        } catch {
          return reply.code(422).send({
            message: "Study contains invalid topology or scenario assumptions.",
          });
        }
      },
    );
  }
}
