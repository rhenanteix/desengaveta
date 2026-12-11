// POST /api/leads — contato, newsletter, lista de espera e interesse B2B.
// Consentimento LGPD obrigatório e registrado; honeypot anti-bot;
// rate limit por IP; validação com Zod.
import { z } from "zod";
import { createLead } from "@/lib/store";
import { err, ok, rateLimitGuard, readJsonBody } from "@/lib/api-utils";
import { notifyLeadCreated } from "@/lib/notify";

export const dynamic = "force-dynamic";

const consentSchema = z.object({
  text: z.string().min(10),
  version: z.string().min(1),
  at: z.string().min(1),
});

const leadSchema = z
  .object({
    kind: z.enum(["waitlist", "b2b", "contact", "newsletter"]),
    audience: z.enum(["person", "company", "buyer", "partner"]).optional(),
    name: z.string().min(1).max(120).optional(),
    company: z.string().min(1).max(120).optional(),
    role: z.string().max(120).optional(),
    email: z.string().email(),
    phone: z.string().max(30).optional(),
    whatsapp: z.string().max(30).optional(),
    model: z.string().max(120).optional(),
    quantity: z.number().int().positive().max(100000).optional(),
    deviceType: z.string().max(200).optional(),
    notes: z.string().max(2000).optional(),
    consent: consentSchema,
    // Honeypot: se preenchido, é bot — descarta silenciosamente.
    website: z.string().optional(),
  })
  .refine(
    (v) =>
      v.kind === "b2b"
        ? !!v.company
        : v.kind === "newsletter"
          ? true
          : !!v.name,
    {
      message:
        "Nome (contato/lista de espera) ou empresa (B2B) é obrigatório.",
    },
  );

export async function POST(req: Request) {
  const limited = rateLimitGuard(req, 20);
  if (limited) return limited;
  const body = await readJsonBody<Record<string, unknown>>(req);
  if (!body) return err("Corpo inválido.", 400);
  if (typeof body.website === "string" && body.website.trim() !== "") {
    // Bot: finge sucesso sem gravar nada.
    return ok({ received: true });
  }
  const parsed = leadSchema.safeParse(body);
  if (!parsed.success) {
    return err("Dados inválidos.", 422, parsed.error.flatten());
  }
  const lead = createLead(parsed.data);
  await notifyLeadCreated(lead);
  return ok({ received: true, id: lead.id }, 201);
}
