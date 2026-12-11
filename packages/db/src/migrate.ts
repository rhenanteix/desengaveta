/**
 * Runs Drizzle migrations against DATABASE_URL.
 *
 * Usage: `pnpm db:migrate` (from the repo root) or `pnpm migrate` (in packages/db).
 * Requires the Postgres service from `docker-compose.yml` (see `pnpm db:up`).
 */
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";

const url =
  process.env.DATABASE_URL ?? "postgres://desengaveta:desengaveta@localhost:5432/desengaveta";

async function main(): Promise<void> {
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    const db = drizzle(client);
    await migrate(db, { migrationsFolder: new URL("../migrations", import.meta.url).pathname });
    console.log("Migrations applied successfully.");
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error("Migration failed:", error);
  process.exit(1);
});
