// Rodadas do piloto (Fase 3.3): listar/criar (admin). Criar exige a
// descrição da mudança; a configuração vigente é copiada como snapshot.
import { err, ok, readJsonBody, requireAuth } from "@/lib/api-utils";
import { createPilotRound, listPilotRounds } from "@/lib/store";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { logger } from "@/lib/log";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = requireAuth(req, ["admin"]);
  if ("response" in auth) return auth.response;
  if (!isFeatureEnabled("pilotRounds"))
    return err("Módulo de rodadas desligado (FEATURE_PILOT_ROUNDS).", 503);
  return ok({ rounds: listPilotRounds() });
}

export async function POST(req: Request) {
  const auth = requireAuth(req, ["admin"]);
  if ("response" in auth) return auth.response;
  if (!isFeatureEnabled("pilotRounds"))
    return err("Módulo de rodadas desligado (FEATURE_PILOT_ROUNDS).", 503);
  const body = await readJsonBody<{
    name?: string;
    objective?: string;
    hypothesis?: string;
    owner?: string;
    changeDescription?: string;
    periodStart?: string;
    periodEnd?: string;
    basedOnRoundId?: string;
    isSynthetic?: boolean;
  }>(req);
  if (!body?.name || !body?.changeDescription) {
    return err("Nome e descrição da mudança são obrigatórios para criar a rodada.", 422);
  }
  try {
    const round = createPilotRound(
      {
        name: body.name,
        objective: body.objective ?? "",
        hypothesis: body.hypothesis ?? "",
        owner: body.owner ?? auth.user.email,
        changeDescription: body.changeDescription,
        periodStart: body.periodStart,
        periodEnd: body.periodEnd,
        basedOnRoundId: body.basedOnRoundId,
        isSynthetic: body.isSynthetic ?? false,
      },
      auth.user,
    );
    logger.info("pilot_round_created", { roundId: round.id, synthetic: round.isSynthetic });
    return ok({ round }, 201);
  } catch (e) {
    return err(e instanceof Error ? e.message : "Erro ao criar rodada.", 422);
  }
}
