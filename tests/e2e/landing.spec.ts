import { expect, test } from "./fixtures.js";

// Landing UX Pilot (violeta/lavanda): simulador real no hero, grading
// interativo, empresas/lotes, FAQ — sem vitrine; quem compra são empresas.
test("landing apresenta o serviço sem overflow e abre contato", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Seu celular parado vale dinheiro.",
  );
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBe(true);
  // Posicionamento Marco A: sem vitrine, sem login/cadastro promovidos.
  await expect(page.getByRole("link", { name: /^entrar$/i })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /cadastr/i })).toHaveCount(0);
  const bodyText = (await page.locator("body").innerText()).toLowerCase();
  expect(bodyText).not.toContain("comprar agora");
  expect(bodyText).not.toContain("nossa loja");
  expect(bodyText).not.toContain("vitrine");
  // FAQ responde o posicionamento: não compramos nem vendemos.
  await page.locator("summary").filter({ hasText: /vocês compram meu lote/i }).click();
  await expect(page.getByText(/não compramos nem vendemos/i).first()).toBeVisible();
  // Simulador do hero cota de verdade via /api/simulate.
  await expect(page.locator("#simulador-hero")).toContainText(/R\$\s[\d.]+/);
  await page.getByRole("link", { name: /fale com a gente/i }).first().click();
  await expect(page.locator("#contato")).toBeVisible();
  await expect(page.locator("#newsletter")).toBeVisible();
});

test("preferência por movimento reduzido mantém o conteúdo acessível", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /como funciona/i }),
  ).toBeVisible();
  const summary = page.locator("summary").first();
  await summary.click();
  await expect(page.locator("details[open]")).toHaveCount(1);
});
