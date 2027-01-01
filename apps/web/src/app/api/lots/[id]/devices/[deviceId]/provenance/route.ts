// GET /api/lots/[id]/devices/[deviceId]/provenance — estado de procedência
// do aparelho para o parceiro/admin: checklist do selo com faltantes,
// consultas registradas, reparos e status do passaporte.
import { ok } from "@/lib/api-utils";
import { guardProvenanceDevice } from "@/lib/provenance-api";
import { getSealChecklistForDevice, passportStatusOfDevice } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  { params }: { params: { id: string; deviceId: string } },
) {
  const guard = guardProvenanceDevice(req, params.id, params.deviceId);
  if ("response" in guard) return guard.response;
  const { device } = guard;
  return ok({
    device: {
      id: device.id,
      lotId: device.lotId,
      imei: device.imei,
      imei2: device.imei2 ?? null,
      invoiceNumber: device.invoiceNumber ?? null,
      invoiceAbsentDeclared: Boolean(device.invoiceAbsentDeclared),
      passport: passportStatusOfDevice(device),
    },
    checklist: getSealChecklistForDevice(device.id),
    checks: device.provenanceChecks ?? [],
    repairs: device.repairs ?? [],
  });
}
