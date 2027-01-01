// POST .../provenance/checks — registra consulta feita MANUALMENTE no
// canal oficial (Anatel Celular Legal / Celular Seguro-BNCR). Não existe
// API pública: o sistema registra fonte, status, data/hora, quem consultou
// e evidência opcional. "Com restrição" revoga passaporte vigente.
import { z } from "zod";
import { err, ok, readJsonBody } from "@/lib/api-utils";
import { guardProvenanceDevice } from "@/lib/provenance-api";
import { getSealChecklistForDevice, recordProvenanceCheck } from "@/lib/store";

export const dynamic = "force-dynamic";

const schema = z.object({
  imei: z.string().min(15).max(25),
  source: z.enum(["anatel", "celular-seguro"]),
  status: z.enum(["sem-restricao", "com-restricao", "inconclusivo"]),
  checkedAt: z.string().max(40).optional(),
  evidenceUrl: z.string().url().max(500).optional(),
  note: z.string().max(500).optional(),
});

export async function POST(
  req: Request,
  { params }: { params: { id: string; deviceId: string } },
) {
  const guard = guardProvenanceDevice(req, params.id, params.deviceId, { rateLimit: 30 });
  if ("response" in guard) return guard.response;
  const body = await readJsonBody<unknown>(req);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return err("Dados inválidos.", 422, parsed.error.flatten());
  try {
    const result = recordProvenanceCheck(params.deviceId, parsed.data, guard.user);
    return ok(
      { ...result, checklist: getSealChecklistForDevice(params.deviceId) },
      201,
    );
  } catch (e) {
    return err(e instanceof Error ? e.message : "Não foi possível registrar.", 422);
  }
}
