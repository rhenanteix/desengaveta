import { expect, test } from "./fixtures.js";

test("landing apresenta produto sem overflow e abre contato no celular", async ({
  page,
  isMobile,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("potencial em movimento");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  if (isMobile) {
    const menu = page.getByRole("button", { name: "Abrir menu" });
    await menu.click();
    await expect(page.getByRole("button", { name: "Fechar menu" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await page
      .getByRole("navigation", { name: "Navegação móvel" })
      .getByRole("link", { name: /vamos conversar/i })
      .click();
    await expect(page.getByRole("button", { name: "Abrir menu" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  } else {
    await page
      .getByRole("link", { name: /vamos conversar/i })
      .first()
      .click();
  }
  const form = page.locator("#interesse-b2b form");
  await form.getByLabel(/empresa/i).fill("Operação de teste");
  await form.getByLabel(/e-mail/i).fill("landing@exemplo.com");
  await form.getByLabel(/telefone/i).fill("11999990000");
  await form.getByRole("button", { name: "Enviar", exact: true }).click();
  await expect(form.getByRole("checkbox")).not.toBeChecked();
  await expect(form).toBeVisible();
  await form.getByRole("checkbox").check();
  const response = page.waitForResponse(
    (r) => r.url().endsWith("/api/leads") && r.request().method() === "POST",
  );
  await form.getByRole("button", { name: "Enviar", exact: true }).click();
  expect((await response).status()).toBe(201);
  await expect(page.locator("#interesse-b2b").getByRole("status")).toContainText(
    "Recebemos seu contato",
  );
});

test("preferência por movimento reduzido mantém o conteúdo acessível", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".reveal-pending")).toHaveCount(0);
  expect(
    await page.locator(".product-window").evaluate((el) => getComputedStyle(el).animationName),
  ).toBe("none");
  await page.locator("summary").filter({ hasText: "O que é Aferi?" }).click();
  await expect(page.getByText(/É o nome da tecnologia B2B/)).toBeVisible();
});
