import { ok } from "@/lib/api-utils";
import { persistenceStatus } from "@/lib/persistence";

export const dynamic = "force-dynamic";

export async function GET() {
  const persistence = persistenceStatus();
  return ok({
    status: "ok",
    service: "desengaveta-web",
    time: new Date().toISOString(),
    persistence: persistence.mode,
    lastSavedAt: persistence.lastSavedAt,
    ...(persistence.lastError
      ? { persistenceError: persistence.lastError }
      : {}),
  });
}
