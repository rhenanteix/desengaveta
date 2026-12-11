/**
 * Aplica as migrations SQL de ../migrations, em ordem, contra DATABASE_URL.
 *
 * As migrations deste repo são SQL escrito à mão (0001, 0002, 0003...),
 * então o runner é simples e idempotente: registra cada arquivo aplicado
 * em `schema_migrations` e pula os já aplicados. Cada comando roda
 * separado (ALTER TYPE ... ADD VALUE não pode rodar em bloco de transação
 * com outros comandos).
 *
 * Uso: `pnpm db:migrate` na raiz, com DATABASE_URL definido
 * (local: `pnpm db:up` sobe o Postgres do docker-compose).
 */
import { readdirSync, readFileSync } from "fs";
import { Client } from "pg";

const url =
  process.env.DATABASE_URL ?? "postgres://desengaveta:desengaveta@localhost:5432/desengaveta";

function statements(sql: string): string[] {
  return sql
    .split("\n")
    .map((line) => line.replace(/--.*$/, ""))
    .join("\n")
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean);
}

async function main(): Promise<void> {
  const client = new Client({
    connectionString: url,
    ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : undefined,
  });
  await client.connect();
  try {
    await client.query(
      `CREATE TABLE IF NOT EXISTS schema_migrations (
         name text PRIMARY KEY,
         applied_at timestamptz NOT NULL DEFAULT now()
       )`,
    );
    const applied = new Set(
      (await client.query("SELECT name FROM schema_migrations")).rows.map(
        (r: { name: string }) => r.name,
      ),
    );
    // Adoção (reconciliação PR #4 × main): bancos migrados pelo runner antigo
    // (journal do Drizzle, só 0001+0002_pilot) não têm schema_migrations.
    // Se as tabelas já existem, marcamos essas duas como aplicadas em vez
    // de tentar criá-las de novo.
    if (applied.size === 0) {
      const hasOrgs = (await client.query("SELECT to_regclass('public.organizations') AS t"))
        .rows[0]?.t;
      const hasPilot = (await client.query("SELECT to_regclass('public.pilot_rounds') AS t"))
        .rows[0]?.t;
      if (hasOrgs) {
        await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", ["0001_init.sql"]);
        applied.add("0001_init.sql");
        console.log("= 0001_init.sql (adotada — banco já migrado)");
        if (hasPilot) {
          await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [
            "0002_pilot.sql",
          ]);
          applied.add("0002_pilot.sql");
          console.log("= 0002_pilot.sql (adotada — banco já migrado)");
        }
      }
    }
    const dir = new URL("../migrations", import.meta.url).pathname;
    const files = readdirSync(dir)
      .filter((f) => f.endsWith(".sql"))
      .sort();
    for (const file of files) {
      if (applied.has(file)) {
        console.log(`= ${file} (já aplicada)`);
        continue;
      }
      const sql = readFileSync(`${dir}/${file}`, "utf8");
      for (const statement of statements(sql)) {
        await client.query(statement);
      }
      await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [file]);
      console.log(`+ ${file}`);
    }
    console.log("Migrations aplicadas.");
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error("Migration falhou:", error);
  process.exit(1);
});
