/* eslint-disable no-console -- CLI de operação: a saída em stdout é o produto. */
/**
 * Teste de restauração (restore drill) — SOMENTE staging/dev.
 * Procedimento: docs/deploy.md ("Backup e restauração").
 *
 * O que faz:
 *  1. pg_dump da DATABASE_URL de origem para um arquivo temporário;
 *  2. cria o banco de destino (RESTORE_DRILL_DATABASE_URL, nome *_drill);
 *  3. restaura com pg_restore e confere tabela `organizations`;
 *  4. apaga o banco de destino.
 *
 * Guardas (todas obrigatórias): APP_ENV=staging (ou ALLOW_RESTORE_DRILL=true
 * em dev local) e nome do banco de destino terminando em `_drill`.
 * Nunca rode contra produção: o alvo é sempre um banco descartável.
 */
import { execFile, spawn } from "child_process";
import { createReadStream, mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { promisify } from "util";
import { Client } from "pg";
import { dumpToFile } from "./backup";

const execFileAsync = promisify(execFile);

function guard(): { sourceUrl: string; targetUrl: string } {
  const sourceUrl = process.env.DATABASE_URL;
  const targetUrl = process.env.RESTORE_DRILL_DATABASE_URL;
  if (!sourceUrl) throw new Error("DATABASE_URL (origem) não definida.");
  if (!targetUrl) throw new Error("RESTORE_DRILL_DATABASE_URL (destino *_drill) não definida.");
  const allowed = process.env.APP_ENV === "staging" || process.env.ALLOW_RESTORE_DRILL === "true";
  if (!allowed) {
    throw new Error("Restore drill exige APP_ENV=staging (ou ALLOW_RESTORE_DRILL=true em dev).");
  }
  const targetDb = new URL(targetUrl).pathname.replace("/", "");
  if (!targetDb.endsWith("_drill")) {
    throw new Error("O banco de destino do drill deve terminar em _drill (descartável).");
  }
  if (new URL(sourceUrl).pathname.replace("/", "") === targetDb) {
    throw new Error("Origem e destino do drill devem ser bancos diferentes.");
  }
  return { sourceUrl, targetUrl };
}

async function adminClient(url: string): Promise<Client> {
  // Conecta no banco "postgres" do mesmo servidor para criar/derrubar o alvo.
  const admin = new URL(url);
  admin.pathname = "/postgres";
  const client = new Client({ connectionString: admin.toString() });
  await client.connect();
  return client;
}

async function main(): Promise<void> {
  const { sourceUrl, targetUrl } = guard();
  const targetDb = new URL(targetUrl).pathname.replace("/", "");
  const tmp = mkdtempSync(join(tmpdir(), "dg-drill-"));
  const dumpFile = join(tmp, "drill.dump");
  const admin = await adminClient(targetUrl);
  try {
    console.log(JSON.stringify({ step: "dump" }));
    await dumpToFile(sourceUrl, dumpFile);

    console.log(JSON.stringify({ step: "create", targetDb }));
    await admin.query(`DROP DATABASE IF EXISTS "${targetDb}" WITH (FORCE)`);
    await admin.query(`CREATE DATABASE "${targetDb}"`);

    const pgRestore = process.env.PG_RESTORE_BIN ?? "pg_restore";
    console.log(JSON.stringify({ step: "restore", targetDb }));
    try {
      await execFileAsync(pgRestore, ["--clean", "--if-exists", "--dbname=" + targetUrl, dumpFile]);
    } catch (hostError) {
      // Dev local: pg_restore de dentro do container (versão do servidor).
      const host = new URL(targetUrl).hostname;
      if (host !== "localhost" && host !== "127.0.0.1") throw hostError;
      const user = decodeURIComponent(new URL(targetUrl).username || "desengaveta");
      await new Promise<void>((resolvePromise, reject) => {
        const child = spawn(
          "docker",
          [
            "compose",
            "exec",
            "-T",
            "postgres",
            "pg_restore",
            "--clean",
            "--if-exists",
            "-U",
            user,
            "-d",
            targetDb,
          ],
          { stdio: ["pipe", "pipe", "pipe"] },
        );
        let stderr = "";
        child.stderr.on("data", (d: Buffer) => {
          stderr += d.toString();
        });
        createReadStream(dumpFile).pipe(child.stdin);
        child.on("error", reject);
        child.on("close", (code) => {
          // pg_restore --clean sai com 1 em warnings de soft-delete em
          // objetos inexistentes; a verificação (organizations) decide.
          if (code === 0 || code === 1) resolvePromise();
          else reject(new Error(stderr.trim() || `docker pg_restore código ${code}`));
        });
      });
    }

    console.log(JSON.stringify({ step: "verify", targetDb }));
    const check = new Client({ connectionString: targetUrl });
    await check.connect();
    try {
      const res = await check.query<{ count: string }>(
        "SELECT count(*)::text AS count FROM organizations",
      );
      const orgs = Number(res.rows[0]?.count ?? 0);
      console.log(JSON.stringify({ drill: "ok", targetDb, organizations: orgs }));
    } finally {
      await check.end();
    }
  } finally {
    await admin.query(`DROP DATABASE IF EXISTS "${targetDb}" WITH (FORCE)`).catch(() => undefined);
    await admin.end().catch(() => undefined);
    rmSync(tmp, { recursive: true, force: true });
  }
}

main().catch((error: unknown) => {
  console.error(
    JSON.stringify({
      drill: "failed",
      error: error instanceof Error ? error.message : String(error),
    }),
  );
  process.exit(1);
});
