import { ok } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

export async function GET() {
  return ok({ status: "ok", service: "desengaveta-web", time: new Date().toISOString() });
}
