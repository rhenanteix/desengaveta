// Sobe a persistência antes de atender requisições: com DATABASE_URL,
// restaura o estado do Postgres; sem, modo memória (dev/demo).
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { initPersistence } = await import("./lib/persistence");
    await initPersistence();
  }
}
