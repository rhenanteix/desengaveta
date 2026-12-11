/* eslint-disable no-console -- CLI de operação: a saída em stdout é o produto. */
/**
 * Backup do Postgres com pg_dump (formato customizado).
 *
 * Uso: `pnpm ops:backup` (raiz) ou `pnpm backup` em packages/db.
 * Requer DATABASE_URL e os binários `pg_dump` no PATH (no host ou via
 * Postgres 16+). Saída em BACKUP_DIR (padrão ./backups), fora do git.
 * Segredos são lidos só do ambiente — nunca imprima a URL nem dados.
 * Ver docs/deploy.md ("Backup e restauração").
 */
import { execFile, spawn } from "child_process";
import { createWriteStream, mkdirSync, statSync } from "fs";
import { join, resolve } from "path";
import { promisify } from "util";

const execFileAsync = promisify(execFile);

function databaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL não definida (não vou commitar nem adivinhar segredos).");
  return url;
}

/** Fallback de dev local: pg_dump dentro do container Postgres 16 do
 * compose (o pg_dump do host pode ser de outra versão maior/menor). */
async function dockerDump(url: string, outFile: string): Promise<void> {
  const u = new URL(url);
  const user = decodeURIComponent(u.username || "desengaveta");
  const db = u.pathname.replace("/", "") || "desengaveta";
  await new Promise<void>((resolvePromise, reject) => {
    const child = spawn(
      "docker",
      ["compose", "exec", "-T", "postgres", "pg_dump", "--format=custom", "-U", user, "-d", db],
      { stdio: ["ignore", "pipe", "pipe"] },
    );
    const out = createWriteStream(outFile);
    let stderr = "";
    child.stderr.on("data", (d: Buffer) => {
      stderr += d.toString();
    });
    child.stdout.pipe(out);
    child.on("error", reject);
    child.on("close", (code) => {
      out.end();
      if (code === 0) resolvePromise();
      else reject(new Error(stderr.trim() || `docker pg_dump saiu com código ${code}`));
    });
  });
}

export async function dumpToFile(url: string, outFile: string): Promise<void> {
  const pgDump = process.env.PG_DUMP_BIN ?? "pg_dump";
  try {
    await execFileAsync(pgDump, ["--format=custom", "--file=" + outFile, url]);
  } catch (e) {
    const code = (e as NodeJS.ErrnoException)?.code;
    const host = (() => {
      try {
        return new URL(url).hostname;
      } catch {
        return "";
      }
    })();
    if (host === "localhost" || host === "127.0.0.1") {
      // Dev local: tenta o pg_dump do container antes de desistir.
      try {
        await dockerDump(url, outFile);
        return;
      } catch {
        /* cai para o erro do host abaixo */
      }
    }
    if (code === "ENOENT") {
      throw new Error(
        `Binário ${pgDump} não encontrado no PATH. Instale postgresql-client 16+ ou defina PG_DUMP_BIN.`,
      );
    }
    throw e;
  }
}

async function main(): Promise<void> {
  const url = databaseUrl();
  const dir = resolve(process.env.BACKUP_DIR ?? "backups");
  mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const outFile = join(dir, `desengaveta-${stamp}.dump`);
  await dumpToFile(url, outFile);
  const size = statSync(outFile).size;
  console.log(JSON.stringify({ backup: outFile, bytes: size, at: new Date().toISOString() }));
}

const isMain =
  process.argv[1] !== undefined &&
  new URL(import.meta.url).pathname.endsWith(process.argv[1].split("/").pop() ?? "");

if (isMain) {
  main().catch((error: unknown) => {
    console.error(
      JSON.stringify({ error: error instanceof Error ? error.message : String(error) }),
    );
    process.exit(1);
  });
}
