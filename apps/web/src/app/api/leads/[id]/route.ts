// DELETE /api/leads/[id] — exclusão de lead a pedido do titular.
import { deleteLead } from "@/lib/store";
import { err, ok } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

export async function DELETE(
  _req: Request,
  { params }: { params: { id: string } },
) {
  const removed = deleteLead(params.id);
  if (!removed) return err("Lead não encontrado.", 404);
  return ok({ deleted: true });
}
