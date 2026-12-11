// Persistência do MVP no Postgres (quando DATABASE_URL está presente).
//
// Como funciona: o domínio continua no store em memória (lib/store.ts),
// mas o estado completo (organizações, usuários, leads, lotes, aparelhos,
// vistorias, propostas, acertos, certificados, lances, eventos) e as
// sessões/tokens de login são gravados como snapshot JSONB na tabela
// `app_state` via Drizzle (packages/db), com autosave a cada 2s quando
// algo muda e flush no encerramento do processo. Ao subir, o servidor
// restaura o snapshot antes de atender (src/instrumentation.ts).
// Leads também são espelhados na tabela relacional `leads`, para consulta
// e exportação direto no banco.
//
// Sem DATABASE_URL: modo memória (dev/demo), sinalizado no /api/health e
// no log de subida. Dados somem ao reiniciar — só para desenvolvimento.
//
// Limite conhecido (ADR 0010): snapshot é last-write-wins e assume uma
// instância do app. A migração entidade a entidade para as tabelas
// relacionais de packages/db é o passo seguinte, antes de escalar.
import { createHash } from "crypto";
import { eq, notInArray } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { appState, leads as leadsTable } from "@desengaveta/db";
import { serializeStore, restoreStore, type Lead, type StoreSnapshot } from "./store";
import { serializeAuth, restoreAuth, type AuthSnapshot } from "./auth";

export type PersistenceMode = "postgres" | "memory" | "postgres-error";

const STORE_KEY = "web-store-v1";
const AUTH_KEY = "web-auth-v1";
const AUTOSAVE_MS = 2000;

interface PersistenceState {
  mode: PersistenceMode;
  db: NodePgDatabase | null;
  pool: Pool | null;
  lastHash: string;
  timer: ReturnType<typeof setInterval> | null;
  saving: boolean;
  lastSavedAt: string | null;
  lastError: string | null;
}

const globalPersistence = globalThis as unknown as {
  __desengavetaPersistence?: PersistenceState;
};

const state: PersistenceState =
  globalPersistence.__desengavetaPersistence ??
  (globalPersistence.__desengavetaPersistence = {
    mode: "memory",
    db: null,
    pool: null,
    lastHash: "",
    timer: null,
    saving: false,
    lastSavedAt: null,
    lastError: null,
  });

export function persistenceMode(): PersistenceMode {
  return state.mode;
}

export function persistenceStatus(): {
  mode: PersistenceMode;
  lastSavedAt: string | null;
  lastError: string | null;
} {
  return {
    mode: state.mode,
    lastSavedAt: state.lastSavedAt,
    lastError: state.lastError,
  };
}

/** Linha relacional de um lead (espelho consultável no banco). */
export function leadRow(lead: Lead): typeof leadsTable.$inferInsert {
  return {
    id: lead.id,
    type: lead.kind,
    name: lead.name ?? lead.company ?? "",
    email: lead.email,
    whatsapp: lead.whatsapp ?? null,
    deviceModel: lead.model ?? null,
    company: lead.company ?? null,
    role: lead.role ?? null,
    phone: lead.phone ?? null,
    quantity: lead.quantity ?? null,
    deviceType: lead.deviceType ?? null,
    notes: lead.notes ?? null,
    audience: lead.audience ?? null,
    message: lead.kind === "contact" ? (lead.notes ?? null) : null,
    consentText: lead.consent.text,
    consentVersion: lead.consent.version,
    consentedAt: new Date(lead.consent.at),
    createdAt: new Date(lead.createdAt),
  };
}

async function mirrorLeads(snapshot: StoreSnapshot): Promise<void> {
  if (!state.db) return;
  const rows = snapshot.leads.map(leadRow);
  if (rows.length > 0) {
    await state.db
      .insert(leadsTable)
      .values(rows)
      .onConflictDoUpdate({
        target: leadsTable.id,
        set: {
          type: leadsTable.type,
          name: leadsTable.name,
          email: leadsTable.email,
          notes: leadsTable.notes,
          audience: leadsTable.audience,
          message: leadsTable.message,
        },
      });
    await state.db.delete(leadsTable).where(
      notInArray(
        leadsTable.id,
        rows.map((r) => r.id as string),
      ),
    );
  } else {
    await state.db.delete(leadsTable);
  }
}

/** Grava o snapshot agora (se mudou). Retorna true se gravou. */
export async function flushPersistence(force = false): Promise<boolean> {
  if (!state.db || state.saving) return false;
  const snapshot = serializeStore();
  const auth = serializeAuth();
  const payload = JSON.stringify({ snapshot, auth });
  const hash = createHash("sha256").update(payload).digest("hex");
  if (!force && hash === state.lastHash) return false;
  state.saving = true;
  try {
    await state.db
      .insert(appState)
      .values([
        {
          key: STORE_KEY,
          payload: snapshot as unknown as Record<string, unknown>,
          updatedAt: new Date(),
        },
        {
          key: AUTH_KEY,
          payload: auth as unknown as Record<string, unknown>,
          updatedAt: new Date(),
        },
      ])
      .onConflictDoNothing({ target: appState.key });
    // Garante o payload novo em cada chave (insert acima só cria a linha).
    for (const [key, value] of [
      [STORE_KEY, snapshot],
      [AUTH_KEY, auth],
    ] as const) {
      await state.db
        .update(appState)
        .set({
          payload: value as unknown as Record<string, unknown>,
          updatedAt: new Date(),
        })
        .where(eq(appState.key, key));
    }
    await mirrorLeads(snapshot);
    state.lastHash = hash;
    state.lastSavedAt = new Date().toISOString();
    state.lastError = null;
    return true;
  } catch (error) {
    state.lastError = error instanceof Error ? error.message : String(error);
    console.error("[persistence] falha ao gravar snapshot:", state.lastError);
    return false;
  } finally {
    state.saving = false;
  }
}

/**
 * Liga a persistência. Chamado uma vez na subida do servidor
 * (instrumentation). Sem DATABASE_URL, fica em modo memória.
 */
export async function initPersistence(): Promise<PersistenceMode> {
  const url = process.env.DATABASE_URL;
  if (!url) {
    state.mode = "memory";
    console.warn(
      "[persistence] DATABASE_URL ausente: modo MEMÓRIA (dev/demo). " +
        "Dados somem ao reiniciar. Defina DATABASE_URL para persistir.",
    );
    return state.mode;
  }
  if (state.db) return state.mode;

  try {
    const pool = new Pool({
      connectionString: url,
      ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : undefined,
      max: 5,
    });
    state.pool = pool;
    state.db = drizzle(pool);
    state.mode = "postgres";

    const rows = await state.db.select().from(appState);
    const storeRow = rows.find((r) => r.key === STORE_KEY);
    const authRow = rows.find((r) => r.key === AUTH_KEY);
    if (storeRow) {
      restoreStore(storeRow.payload as unknown as StoreSnapshot);
      console.log("[persistence] estado restaurado do Postgres.");
    } else {
      console.log(
        "[persistence] Postgres ligado, sem snapshot anterior: seed inicial será gravado.",
      );
    }
    if (authRow) restoreAuth(authRow.payload as unknown as AuthSnapshot);

    await flushPersistence(true);
  } catch (e) {
    // Falha de banco NÃO pode derrubar o servidor (instrumentation): degrada
    // para memória, fecha o pool e sinaliza em /api/health (postgres-error).
    // Correção do gate do Marco A — antes, banco sem migrations = 500 em tudo.
    const raw = e instanceof Error ? e.message : String(e);
    state.lastError = raw.split(url).join("[database-url]");
    console.error(
      `[persistence] FALHA ao inicializar Postgres (${state.lastError}). ` +
        "Servindo em memória (dados somem ao reiniciar). Rode `pnpm db:migrate` neste banco.",
    );
    state.mode = "postgres-error";
    state.db = null;
    await state.pool?.end().catch(() => undefined);
    state.pool = null;
    return state.mode;
  }

  if (!state.timer) {
    state.timer = setInterval(() => {
      void flushPersistence();
    }, AUTOSAVE_MS);
    state.timer.unref?.();
    const flushAndExit = () => {
      void flushPersistence(true).finally(() => process.exit(0));
    };
    process.once("SIGTERM", flushAndExit);
    process.once("SIGINT", flushAndExit);
  }
  return state.mode;
}
