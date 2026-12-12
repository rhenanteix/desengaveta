import { expect, test } from "./fixtures.js";

test("simulador retorna faixa e cascata", async ({ page }) => {
  await page.goto("/simulador");
  await expect(
    page.getByRole("heading", { name: /quanto vale seu aparelho/i, level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /categorias disponíveis para avaliação/i, level: 2 }),
  ).toBeVisible();

  // Categoria (card estilo Trocafone) → identificação do aparelho.
  await page.getByRole("button", { name: /avaliar smartphone/i }).click();
  await page.getByLabel(/marca/i).selectOption({ label: "Apple" });
  await page.getByLabel(/modelo/i).selectOption({ label: "iPhone 13" });
  await page.getByRole("radio", { name: /128 GB/i }).click();
  await page.getByRole("button", { name: /continuar: condições/i }).click();

  // Condições em cards: primeira opção (melhor estado) de cada grupo.
  for (const group of await page.getByRole("radiogroup").all()) {
    await group.getByRole("radio").first().click();
  }
  await page.getByRole("button", { name: /ver raio-x de preço/i }).click();

  await expect(page.getByText(/a conta, linha a linha/i)).toBeVisible();
  await expect(page.getByText(/estimativa justa/i)).toBeVisible();
  await expect(page.getByText(/logística/i)).toBeVisible();
  await expect(page.getByText(/nosso índice/i)).toBeVisible();
  // Base de preços ainda não verificada: o aviso é obrigatório.
  await expect(page.getByText(/valores de exemplo/i).first()).toBeVisible();
});
