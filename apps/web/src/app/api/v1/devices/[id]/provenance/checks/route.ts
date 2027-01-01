// POST /api/v1/devices/{id}/provenance/checks — registro MANUAL ASSISTIDO
// da consulta feita no canal oficial (Anatel/Celular Seguro). Não existe
// API oficial: quem consultou declara fonte/status/data/evidência.
// GET lista as consultas registradas do aparelho (paginado).
import { z } from "zod";
import {
  deviceForApiKey,
  paginate,
  parsePagination,
  parseV1Body,
  requireApiKey,
  v1ErrorResponse,
  v1Ok,
  withIdempotency,
} from "@/lib/api-v1";
import { getSealChecklistForDevice, recordProvenanceCheck } from "@/lib/store";

export const dynamic = "force-dynamic";

const schema = z.object({
  imei: z.string().min(15).max(25),
  source: z.enum(["anatel", "celular-seguro"]),
  status: z.enum(["sem-restricao", "com-restricao", "inconclusivo"]),
  checkedAt: z.string().max(40).optional(),
  evidenceUrl: z.string().url().max(500).optional(),
  evidencePhotoId: z.string().uuid().optional(),
  note: z.string().max(500).optional(),
});

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const auth = requireApiKey(req, "provenance:write");
  if ("response" in auth) return auth.response;
  const found = deviceForApiKey(req, auth, params.id);
  if ("response" in found) return found.response;
  const parsed = await parseV1Body(req, schema);
  if ("response" in parsed) return parsed.response;
  try {
    return await withIdempotency(req, auth, parsed.raw, async () => {
      const result = recordProvenanceCheck(
        params.id,
        { ...parsed.data, origin: "manual" },
        auth.user,
      );
      return {
        status: 201,
        body: { ...result, checklist: getSealChecklistForDevice(params.id) },
      };
    });
  } catch (e) {
    return v1ErrorResponse(req, e);
  }
}

export async function GET(req: Request, { params }: { params: { id: string } }) {
  const auth = requireApiKey(req, "passport:read");
  if ("response" in auth) return auth.response;
  const found = deviceForApiKey(req, auth, params.id);
  if ("response" in found) return found.response;
  const checks = [...(found.device.provenanceChecks ?? [])].sort((a, b) =>
    b.checkedAt.localeCompare(a.checkedAt),
  );
  return v1Ok(req, paginate(checks, parsePagination(req)));
}
