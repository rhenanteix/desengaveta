// GET /api/v1/devices/{id}/provenance/checklist — checklist do selo.
import { deviceForApiKey, requireApiKey, v1Ok } from "@/lib/api-v1";
import { getSealChecklistForDevice } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: { id: string } }) {
  const auth = requireApiKey(req, "passport:read");
  if ("response" in auth) return auth.response;
  const found = deviceForApiKey(req, auth, params.id);
  if ("response" in found) return found.response;
  return v1Ok(req, { deviceId: params.id, checklist: getSealChecklistForDevice(params.id) });
}
