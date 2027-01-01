// Guard compartilhado das rotas de procedência do parceiro/admin:
// sessão com papel partner|admin + acesso ao lote + aparelho do lote.
import type { NextResponse } from "next/server";
import { err, rateLimitGuard, requireAuth } from "./api-utils";
import {
  canAccessLot,
  getDevicesOfLot,
  getLot,
  type Lot,
  type LotDevice,
  type SessionUser,
} from "./store";

export type ProvenanceGuard =
  | { user: SessionUser; lot: Lot; device: LotDevice }
  | { response: NextResponse };

export function guardProvenanceDevice(
  req: Request,
  lotId: string,
  deviceId: string,
  opts: { rateLimit?: number } = {},
): ProvenanceGuard {
  if (opts.rateLimit) {
    const limited = rateLimitGuard(req, opts.rateLimit);
    if (limited) return { response: limited };
  }
  const auth = requireAuth(req, ["partner", "admin"]);
  if ("response" in auth) return auth;
  const lot = getLot(lotId);
  if (!lot) return { response: err("Lote não encontrado.", 404) };
  if (!canAccessLot(auth.user, lot)) return { response: err("Sem permissão.", 403) };
  const device = getDevicesOfLot(lot.id).find((d) => d.id === deviceId);
  if (!device) return { response: err("Aparelho não encontrado.", 404) };
  return { user: auth.user, lot, device };
}
