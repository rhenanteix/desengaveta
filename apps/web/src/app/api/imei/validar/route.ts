// POST /api/imei/validar — validador público de IMEI.
// Só formato/Luhn + links oficiais. NÃO consulta base oficial (não existe
// API pública: Anatel tem captcha, Celular Seguro exige gov.br) e NÃO
// armazena nem registra o IMEI digitado.
import { z } from "zod";
import { err, ok, rateLimitGuard, readJsonBody } from "@/lib/api-utils";
import { validateImeiInput } from "@/lib/provenance";
import { loadTrustPolicy } from "@/lib/trust-policy";

export const dynamic = "force-dynamic";

const schema = z.object({ imei: z.string().min(1).max(30) });

export async function POST(req: Request) {
  const limited = rateLimitGuard(req, 30);
  if (limited) return limited;
  const body = await readJsonBody<unknown>(req);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return err("Informe o IMEI (15 dígitos).", 422);
  const policy = loadTrustPolicy();
  const result = validateImeiInput(parsed.data.imei);
  return ok({
    valid: result.valid,
    masked: result.masked,
    message: result.message,
    officialLinks: policy.officialLinks,
    tutorial:
      "Disque *#06# no aparelho para ver o IMEI na tela. Em dual SIM, consulte os dois IMEIs. No Celular Seguro, entre com gov.br e use a opção \"Celulares com Restrição\".",
  });
}
