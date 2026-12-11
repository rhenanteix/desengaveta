// POST /api/demo/seed — recria os dados de demonstração.
// Só em desenvolvimento (ou com DEMO_MODE=true).
import { resetStore } from "@/lib/store";
import { err, ok } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

export async function POST() {
  if (process.env.NODE_ENV === "production" && process.env.DEMO_MODE !== "true") {
    return err("Disponível apenas em desenvolvimento.", 403);
  }
  resetStore();
  return ok({
    seeded: true,
    accounts: [
      "admin@desengaveta.dev",
      "company@exemplo.com.br",
      "parceiro@exemplo.com.br",
      "comprador@exemplo.com.br",
    ],
  });
}
