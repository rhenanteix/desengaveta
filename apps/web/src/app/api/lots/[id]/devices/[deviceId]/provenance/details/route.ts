// POST .../provenance/details — IMEI 2 (dual SIM) e nota fiscal de
// entrada ou ausência declarada.
import { z } from "zod";
import { err, ok, readJsonBody } from "@/lib/api-utils";
import { guardProvenanceDevice } from "@/lib/provenance-api";
import {
  getSealChecklistForDevice,
  passportStatusOfDevice,
  updateDeviceProvenanceDetails,
} from "@/lib/store";

export const dynamic = "force-dynamic";

const schema = z.object({
  imei2: z.string().max(25).nullable().optional(),
  invoiceNumber: z.string().max(80).nullable().optional(),
  invoiceAbsentDeclared: z.boolean().optional(),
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
    const device = updateDeviceProvenanceDetails(params.deviceId, parsed.data, guard.user);
    return ok({
      device: {
        id: device.id,
        imei2: device.imei2 ?? null,
        invoiceNumber: device.invoiceNumber ?? null,
        invoiceAbsentDeclared: Boolean(device.invoiceAbsentDeclared),
        passport: passportStatusOfDevice(device),
      },
      checklist: getSealChecklistForDevice(params.deviceId),
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : "Não foi possível salvar.", 422);
  }
}
