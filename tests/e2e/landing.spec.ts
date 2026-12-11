import { expect, test } from "./fixtures.js";

// Marco A (posicionamento sem vitrine): a landing apresenta avaliação com
// padrão aberto e orientação — nunca venda própria, nunca login/cadastro
// promovidos. Os formulários da landing são contato e newsletter.
test("landing sem vitrine: posicionamento, sem login, contato no celular", async ({
  page,
  isMobile,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("vale mais");
  // Frase-guia do posicionamento visível na landing.
  await expect(page.getByText(/não compramos nem vendemos/i).first()).toBeVisible();
  // Nenhuma promoção de login/cadastro na landing.
  await expect(page.getByRole("link", { name: /^entrar$/i })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /cadastr/i })).toHaveCount(0);
  // Nenhuma linguagem de vitrine/loja própria.
  const bodyText = (await page.locator("body").innerText()).toLowerCase();
  expect(bodyText).not.toContain("comprar agora");
  expect(bodyText).not.toContain("nossa loja");
  expect(bodyText).not.toContain("vitrine");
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
      .getByRole("link", { name: /falar com a gente/i })
      .click();
    await expect(page.getByRole("button", { name: "Abrir menu" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  }
  await expect(page.locator("#contato")).toBeVisible();
  await expect(page.locator("#newsletter")).toBeVisible();
});

test("preferência por movimento reduzido mantém o conteúdo acessível", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  // Marquee decorativo para de se mover; o conteúdo continua legível.
  expect(
    await page
      .locator(".dg-marquee-track")
      .first()
      .evaluate((el) => getComputedStyle(el).animationName),
  ).toBe("none");
  await page.locator("summary").filter({ hasText: "Vocês compram o meu lote?" }).click();
  await expect(page.getByText(/Nós não compramos celulares/)).toBeVisible();
});
