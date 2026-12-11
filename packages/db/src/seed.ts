/**
 * Demo seed — idempotent.
 *
 * Creates 4 organizations (platform, company, partner, buyer), one user per
 * org, one demo lot with 3 devices, and 2 example leads. Safe to run twice:
 * every insert is guarded by `onConflictDoNothing` / existence checks.
 *
 * Usage: `pnpm db:seed` (repo root) — requires `pnpm db:migrate` first.
 * All data is fictional demo data; no real prices, people or devices.
 */
import { drizzle } from "drizzle-orm/node-postgres";
import { eq } from "drizzle-orm";
import { Client } from "pg";
import {
  certificates,
  devices,
  deviceDeclarations,
  events,
  leads,
  lots,
  memberships,
  organizations,
  users,
} from "./schema.js";

const url =
  process.env.DATABASE_URL ?? "postgres://desengaveta:desengaveta@localhost:5432/desengaveta";

const CONSENT_TEXT =
  "Autorizo o contato da Desengaveta sobre este cadastro, conforme a política de privacidade.";
const CONSENT_VERSION = "v0.1";

async function main(): Promise<void> {
  const client = new Client({ connectionString: url });
  await client.connect();
  const db = drizzle(client);
  try {
    const orgRows = [
      { type: "platform" as const, name: "Desengaveta (operador)", document: null },
      { type: "company" as const, name: "Empresa Exemplo Ltda", document: null },
      { type: "partner" as const, name: "Parceiro Técnico Exemplo", document: null },
      { type: "buyer" as const, name: "Recondicionador Exemplo", document: null },
    ];
    const orgs = [];
    for (const row of orgRows) {
      // organizations não tem constraint única em name: verificar antes de
      // inserir, para o seed continuar idempotente.
      const found = await db.select().from(organizations).where(eq(organizations.name, row.name));
      const org = found[0] ?? (await db.insert(organizations).values(row).returning())[0];
      orgs.push(org);
    }
    const [platform, company, partner, buyer] = orgs;
    if (!platform || !company || !partner || !buyer) throw new Error("seed: organizações demo incompletas");

    const userRows = [
      { email: "admin@desengaveta.exemplo", name: "Admin Demo" },
      { email: "empresa@exemplo.com", name: "Empresa Demo" },
      { email: "parceiro@exemplo.com", name: "Parceiro Demo" },
      { email: "comprador@exemplo.com", name: "Comprador Demo" },
    ];
    const usersCreated = [];
    for (const row of userRows) {
      // users não tem constraint única em email: verificar antes de inserir.
      const found = await db.select().from(users).where(eq(users.email, row.email));
      const u = found[0] ?? (await db.insert(users).values(row).returning())[0];
      usersCreated.push(u);
    }
    const roles = ["admin", "owner", "inspector", "member"] as const;
    for (let i = 0; i < 4; i += 1) {
      const seedUser = usersCreated[i];
      const seedOrg = orgs[i];
      const seedRole = roles[i];
      if (!seedUser || !seedOrg || !seedRole) throw new Error("seed: usuário/org demo incompleto");
      await db
        .insert(memberships)
        .values({ userId: seedUser.id, orgId: seedOrg.id, role: seedRole })
        .onConflictDoNothing();
    }

    // Demo lot (3 devices) for the company org.
    const existingLot = await db.select().from(lots).where(eq(lots.title, "Lote demo — frota 2026"));
    let lot = existingLot[0];
    if (!lot) {
      [lot] = await db
        .insert(lots)
        .values({ orgId: company.id, partnerOrgId: partner.id, buyerOrgId: buyer.id, title: "Lote demo — frota 2026", status: "DRAFT" })
        .returning();
      if (!lot) throw new Error("seed: lote demo não criado");
      const seedActor = usersCreated[1];
      if (!seedActor) throw new Error("seed: usuário demo incompleto");
      await db.insert(events).values({
        entityType: "lot",
        entityId: lot.id,
        actorId: seedActor.id,
        actorRole: "owner",
        orgId: company.id,
        fromState: null,
        toState: "DRAFT",
        payload: { source: "seed" },
      });
    }
    if (!lot) throw new Error("seed: lote demo ausente");

    const demoDevices = [
      { imei: "490154203237518", brand: "Marca A", model: "Modelo A 128GB", storageGb: 128, declaredGrade: "G2", mdmStatus: "unlocked" as const },
      { imei: "356938035643809", brand: "Marca B", model: "Modelo B 256GB", storageGb: 256, declaredGrade: "G3", mdmStatus: "unlocked" as const },
      { imei: "860523045678901", brand: "Marca A", model: "Modelo A 64GB", storageGb: 64, declaredGrade: "G4", mdmStatus: "locked" as const },
    ];
    for (const d of demoDevices) {
      const existing = await db.select().from(devices).where(eq(devices.imei, d.imei));
      let device = existing[0];
      if (!device) {
        [device] = await db
          .insert(devices)
          .values({ lotId: lot.id, orgId: company.id, imei: d.imei, brand: d.brand, model: d.model, storageGb: d.storageGb })
          .returning();
        if (!device) throw new Error("seed: aparelho demo não criado");
        await db.insert(deviceDeclarations).values({
          deviceId: device.id,
          orgId: company.id,
          declaredGrade: d.declaredGrade,
          mdmStatus: d.mdmStatus,
          accessories: [],
          answers: {},
        });
      }
    }

    // Example leads (waitlist + B2B).
    for (const lead of [
      { type: "waitlist" as const, name: "Pessoa Exemplo", email: "pessoa@exemplo.com", deviceModel: "Modelo A 128GB" },
      { type: "b2b" as const, name: "Gestora Exemplo", email: "gestora@exemplo.com", company: "Empresa Exemplo Ltda", quantity: 42, deviceType: "celulares corporativos" },
    ]) {
      const existing = await db.select().from(leads).where(eq(leads.email, lead.email));
      if (existing.length === 0) {
        await db.insert(leads).values({
          ...lead,
          consentText: CONSENT_TEXT,
          consentVersion: CONSENT_VERSION,
          consentedAt: new Date(),
        });
      }
    }

    // Example certificate row (demo code; the real certificate is generated in Fase 2.9).
    const certs = await db.select().from(certificates).where(eq(certificates.code, "DEMO-0001"));
    if (certs.length === 0) {
      const firstDevice = (await db.select().from(devices).where(eq(devices.lotId, lot.id)))[0];
      if (firstDevice) {
        await db.insert(certificates).values({
          deviceId: firstDevice.id,
          lotId: lot.id,
          orgId: platform.id,
          code: "DEMO-0001",
          hash: "demo-hash-placeholder",
          qrUrl: "/verificar/DEMO-0001",
          kind: "wipe",
        });
      }
    }

    console.log("Seed completed (idempotent). Demo orgs, users, lot, devices and leads are in place.");
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error("Seed failed:", error);
  process.exit(1);
});
