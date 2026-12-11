import { expect, test } from "./fixtures.js";

test("landing não promove login nem cadastro", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: /^entrar$/i })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /cadastr/i })).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: /nossos produtos/i }),
  ).toBeVisible();
});

test("formulário de contato grava lead com consentimento", async ({ page }) => {
  await page.goto("/#contato");
  const form = page.locator("form").filter({ has: page.getByLabel(/sua mensagem/i) });
  await form.getByLabel(/^nome/i).fill("Pessoa Teste");
  await form.getByLabel(/^e-mail/i).fill("contato-teste@exemplo.com");
  await form.getByLabel(/eu sou/i).selectOption("company");
  await form.getByLabel(/sua mensagem/i).fill("Temos celulares parados na empresa.");
  await form.getByLabel(/concordo/i).check();
  await form.getByRole("button", { name: /enviar mensagem/i }).click();
  await expect(page.getByText(/mensagem recebida/i)).toBeVisible();
});

test("newsletter grava lead só com e-mail e consentimento", async ({ page }) => {
  await page.goto("/#newsletter");
  const form = page
    .locator("form")
    .filter({ has: page.getByRole("button", { name: /quero receber/i }) });
  await form.getByLabel(/^e-mail/i).fill("newsletter-teste@exemplo.com");
  await form.getByLabel(/concordo/i).check();
  await form.getByRole("button", { name: /quero receber/i }).click();
  await expect(page.getByText(/você entrou/i)).toBeVisible();
});

test("interesse B2B grava lead", async ({ page }) => {
  await page.goto("/empresas");
  await expect(page.getByRole("heading", { name: /para empresas/i })).toBeVisible();
  await page.getByLabel(/empresa/i).fill("Empresa Teste Ltda");
  await page.getByLabel(/cargo/i).fill("Gerente de TI");
  await page.getByLabel(/^e-mail/i).fill("b2b-teste@exemplo.com");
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

test("newsletter sem consentimento é recusada pela API", async ({ page }) => {
  const res = await page.request.post("/api/leads", {
    data: { kind: "newsletter", email: "sem-consentimento@exemplo.com" },
  });
  expect(res.status()).toBe(422);
});

test("contato sem nome é recusado pela API", async ({ page }) => {
  const res = await page.request.post("/api/leads", {
    data: {
      kind: "contact",
      email: "sem-nome@exemplo.com",
      consent: {
        text: "Concordo com o uso dos meus dados para contato sobre o Desengaveta.",
        version: "2026-12-11-v1",
        at: new Date().toISOString(),
      },
    },
  });
  expect(res.status()).toBe(422);
});
