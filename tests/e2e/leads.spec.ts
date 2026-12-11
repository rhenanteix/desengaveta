import { expect, test } from "./fixtures.js";

test("lista de espera grava lead com consentimento", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /entrar na lista de espera/i }).first().click();
  // A landing tem os dois formulários na mesma página: isola o da lista.
  const form = page.locator("form").filter({ has: page.getByLabel(/modelo do aparelho/i) });
  await form.getByLabel(/nome/i).fill("Pessoa Teste");
  await form.getByLabel(/e-mail/i).fill("pessoa-teste@exemplo.com");
  await form.getByLabel(/modelo do aparelho/i).fill("Modelo Teste 128GB");
  await form.getByLabel(/concordo/i).check();
  await form.getByRole("button", { name: /enviar/i }).click();
  await expect(page.getByText(/recebemos seu contato|obrigado/i)).toBeVisible();
});

test("interesse B2B grava lead", async ({ page }) => {
  await page.goto("/empresas");
  await expect(page.getByRole("heading", { name: /para empresas/i })).toBeVisible();
  await page.getByLabel(/empresa/i).fill("Empresa Teste Ltda");
  await page.getByLabel(/cargo/i).fill("Gerente de TI");
  await page.getByLabel(/e-mail/i).fill("b2b-teste@exemplo.com");
  await page.getByLabel(/telefone/i).fill("(11) 99999-0000");
  await page.getByLabel(/quantidade aproximada/i).fill("42");
  await page.getByLabel(/tipo de aparelho/i).fill("celulares corporativos");
  await page.getByLabel(/concordo/i).check();
  await page.getByRole("button", { name: /enviar/i }).click();
  await expect(page.getByText(/recebemos seu contato|obrigado/i)).toBeVisible();
});

test("lead sem consentimento é recusado pela API", async ({ page }) => {
  const res = await page.request.post("/api/leads", {
    data: {
      kind: "waitlist",
      name: "Sem Consentimento",
      email: "sem-consentimento@exemplo.com",
    },
  });
  expect(res.status()).toBe(422);
});
