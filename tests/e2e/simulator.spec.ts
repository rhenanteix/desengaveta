import { expect, test } from "./fixtures.js";

test("simulador retorna faixa e cascata", async ({ page }) => {
  await page.goto("/simulador");
  await expect(
    page.getByRole("heading", { name: /simulador de cotação/i, level: 1 }),
  ).toBeVisible();

  await page.getByLabel(/marca/i).selectOption({ label: "Apple" });
  await page.getByLabel(/modelo/i).selectOption({ label: "iPhone 13" });
  await page.getByLabel(/capacidade/i).selectOption("128");
  await page.getByRole("button", { name: /avançar/i }).click();

  // Responde o questionário com a primeira opção de cada pergunta
  // (estado "sem marcas" / tudo funcionando).
  for (const group of await page.getByRole("radiogroup").all()) {
    await group.getByRole("button").first().click();
  }
  await page.getByRole("button", { name: /ver resultado/i }).click();

  await expect(page.getByText(/faixa estimada/i)).toBeVisible();
  await expect(page.getByText(/valor esperado de revenda/i)).toBeVisible();
  await expect(page.getByText(/logística/i)).toBeVisible();
  await expect(page.getByText(/valor oferecido/i)).toBeVisible();
  // Base de preços ainda não verificada: o aviso é obrigatório.
  await expect(page.getByText(/valores de exemplo/i).first()).toBeVisible();
});
