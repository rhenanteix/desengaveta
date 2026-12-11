import { test as base, expect, type Page } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** CSV de exemplo para importação de lote (3 aparelhos, IMEIs válidos por Luhn). */
export const DEMO_LOT_CSV = `imei,brand,model,storage_gb,acquired_year,declared_grade,accessories,mdm_status,asset_tag,cost_center
490154203237518,Apple,iPhone 13,128,2022,G2,carregador,unlocked,TI-001,TI
356938035643809,Apple,iPhone 12,64,2021,G3,,unlocked,TI-002,TI
860523045678901,Samsung,Galaxy S22,128,2022,G4,,locked,TI-003,TI`;

export interface DemoCompany {
  lotCsvPath: string;
}

export const test = base.extend<{ demoCompany: DemoCompany }>({
  // O Playwright exige desestruturação no primeiro argumento da fixture.
  // eslint-disable-next-line no-empty-pattern
  demoCompany: async ({}, use) => {
    const lotCsvPath = join(tmpdir(), `desengaveta-lote-${Date.now()}.csv`);
    writeFileSync(lotCsvPath, DEMO_LOT_CSV, "utf-8");
    await use({ lotCsvPath });
  },
});

/** Contas de demonstração (seed). */
export const DEMO_ACCOUNTS = {
  admin: "admin@desengaveta.dev",
  company: "company@exemplo.com.br",
  partner: "parceiro@exemplo.com.br",
  buyer: "comprador@exemplo.com.br",
} as const;

/** Recria os dados de demonstração (apaga o estado atual — chamar 1x por teste). */
export async function seedDemo(page: Page): Promise<void> {
  const res = await page.request.post("/api/demo/seed", { data: {} });
  expect(res.ok(), "seed de demonstração").toBeTruthy();
}

/** Entra com o link mágico de dev do usuário (sem recriar o seed). */
export async function loginAs(page: Page, email: string): Promise<void> {
  const res = await page.request.post("/api/auth/request", {
    data: { email },
  });
  const body = await res.json();
  expect(body.devLink, `link mágico de dev para ${email}`).toBeTruthy();
  await page.goto(body.devLink as string);
}

export { expect };
