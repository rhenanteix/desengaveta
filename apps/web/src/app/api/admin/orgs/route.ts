// GET/POST /api/admin/orgs — listar e criar organizações.
import { z } from "zod";
import { createOrg, listOrgs } from "@/lib/store";
import { err, ok, rateLimitGuard, readJsonBody, requireAuth } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

const orgSchema = z.object({
  name: z.string().min(2).max(120),
  type: z.enum(["platform", "company", "partner", "buyer"]),
  email: z.string().email(),
});

export async function GET(req: Request) {
  const auth = requireAuth(req, ["admin"]);
  if ("response" in auth) return auth.response;
  return ok({ orgs: listOrgs() });
}

export async function POST(req: Request) {
  const auth = requireAuth(req, ["admin"]);
  if ("response" in auth) return auth.response;
  const limited = rateLimitGuard(req, 20);
  if (limited) return limited;
  const body = await readJsonBody<unknown>(req);
  const parsed = orgSchema.safeParse(body);
  if (!parsed.success) return err("Dados inválidos.", 422, parsed.error.flatten());
  const org = createOrg(parsed.data.name, parsed.data.type, parsed.data.email);
  return ok({ org }, 201);
}
