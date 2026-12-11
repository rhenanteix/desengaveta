import { DEMO_ACCOUNTS, expect, loginAs, seedDemo, test } from "./fixtures.js";

/**
 * Fluxo B2B completo (Aferi Lotes), na UI real:
 * criar lote > importar CSV > enviar > pré-avaliar > aceitar >
 * coleta (admin) > recebimento com IMEI (admin) > atribuir parceiro >
 * vistoriar 3 aparelhos (parceiro) > proposta final > aceitar tudo >
 * acerto (admin) > certificado > verificação pública.
 * O seed é recriado 1x no início; cada login troca de papel sem resetar.
 */
test("fluxo B2B completo", async ({ page, demoCompany }, testInfo) => {
  // O fluxo usa o store em memória compartilhado do dev server e o seed o
  // reseta: duas instâncias em paralelo (chromium + mobile) se atrapalham.
  // Roda só no projeto chromium; o mobile é coberto por simulador e leads.
  test.skip(
    testInfo.project.name !== "chromium",
    "Fluxo B2B com estado compartilhado: roda só em chromium.",
  );
  // O <select> de lotes rotula a opção como "CÓDIGO — nome (estado)":
  // seleciona pelo valor, achando a opção cujo texto contém o nome.
  const selectLotByName = async (name: string) => {
    const lotSelect = page.locator("select").first();
    const value = await lotSelect.evaluate((sel, n) => {
      const opt = [...sel.options].find((o) => o.text.includes(n));
      return opt?.value ?? "";
    }, name);
    expect(value).not.toBe("");
    await lotSelect.selectOption(value);
  };

  await seedDemo(page);

  // 1. Empresa cria o lote e importa o CSV.
  await loginAs(page, DEMO_ACCOUNTS.company);
  await expect(page.getByRole("heading", { name: /portal da empresa/i })).toBeVisible();
  await page.getByLabel(/nome do lote/i).fill("Lote e2e TI");
  await page.getByRole("button", { name: "Criar lote", exact: true }).click();
  await expect(page.getByText(/lote criado/i)).toBeVisible();
  await page
    .getByRole("row", { name: /Lote e2e TI/ })
    .getByRole("button", { name: "Ver" })
    .click();
  await page.getByLabel(/arquivo csv do lote/i).setInputFiles(demoCompany.lotCsvPath);
  await expect(page.getByText(/importados 3 aparelhos/i)).toBeVisible();

  // 2. Enviar + pré-avaliar + aceitar (o preço travado passa a valer).
  await page.getByRole("button", { name: /enviar lote para pré-avaliação/i }).click();
  await expect(page.getByText(/ação registrada/i)).toBeVisible();
  await page.getByRole("button", { name: /gerar pré-avaliação/i }).click();
  await expect(page.getByText(/total estimado/i)).toBeVisible();
  await page.getByRole("button", { name: /aceitar pré-avaliação/i }).click();
  await expect(page.getByText(/ação registrada/i)).toBeVisible();

  // 3. Admin: coleta, recebimento com conferência de IMEI, parceiro.
  await loginAs(page, DEMO_ACCOUNTS.admin);
  await page.goto("/admin/lotes");
  await page.getByRole("tab", { name: /lotes e operação/i }).click();
  await selectLotByName("Lote e2e TI");
  await page.getByPlaceholder(/nº de lacre/i).fill("E2E-LACRE-001");
  await page.getByRole("button", { name: /agendar coleta/i }).click();
  await expect(page.getByText(/ação registrada/i)).toBeVisible();
  await page.getByRole("button", { name: /marcar recebimento/i }).click();
  await expect(page.getByText(/recebimento registrado/i)).toBeVisible();
  await page.locator("select").nth(1).selectOption({ label: "Vistoria Parceira" });
  await page.getByRole("button", { name: /atribuir parceiro/i }).click();
  await expect(page.getByText(/ação registrada/i)).toBeVisible();

  // 4. Parceiro vistoria os 3 aparelhos (grade G2 padrão = igual ou
  // melhor que o declarado, então o preço fica travado).
  await loginAs(page, DEMO_ACCOUNTS.partner);
  await expect(page.getByRole("heading", { name: /portal do parceiro/i })).toBeVisible();
  for (let i = 0; i < 3; i++) {
    await page.getByRole("button", { name: /iniciar vistoria/i }).first().click();
    const imeiText = await page.getByText(/IMEI informado:/).innerText();
    const imei = imeiText.match(/\d{15}/)?.[0] ?? "";
    expect(imei).toMatch(/^\d{15}$/);
    await page.getByLabel(/IMEI lido/i).fill(imei);
    await page
      .getByPlaceholder(/URL da foto 1/i)
      .fill("https://example.com/foto-frente.jpg");
    await page.getByLabel(/apagamento de dados confirmado/i).check();
    await page.getByLabel(/nome do avaliador/i).fill("Avaliador E2E");
    await page.getByRole("button", { name: /finalizar laudo/i }).click();
    await expect(page.getByText(/laudo finalizado/i)).toBeVisible();
  }

  // 5. Admin gera a proposta final.
  await loginAs(page, DEMO_ACCOUNTS.admin);
  await page.goto("/admin/lotes");
  await page.getByRole("tab", { name: /lotes e operação/i }).click();
  await selectLotByName("Lote e2e TI");
  await page.getByRole("button", { name: /gerar proposta final/i }).click();
  await expect(page.getByText(/ação registrada/i)).toBeVisible();

  // 6. Empresa vê o preço travado e aceita tudo.
  await loginAs(page, DEMO_ACCOUNTS.company);
  await page
    .getByRole("row", { name: /Lote e2e TI/ })
    .getByRole("button", { name: "Ver" })
    .click();
  await expect(page.getByText(/sim — travado/i).first()).toBeVisible();
  await page.getByRole("button", { name: /aceitar tudo/i }).click();
  await expect(page.getByText(/ação registrada/i)).toBeVisible();

  // 7. Admin registra o acerto (pagamento manual).
  await loginAs(page, DEMO_ACCOUNTS.admin);
  await page.goto("/admin/lotes");
  await page.getByRole("tab", { name: /lotes e operação/i }).click();
  await selectLotByName("Lote e2e TI");
  await page.getByPlaceholder(/referência do pagamento/i).fill("E2E-PAG-001");
  await page.getByRole("button", { name: /registrar acerto/i }).click();
  await expect(page.getByText(/ação registrada/i)).toBeVisible();

  // 8. Certificado + verificação pública (sem dados pessoais no resultado).
  const lotsRes = await page.request.get("/api/lots");
  const lots = await lotsRes.json();
  const lot = lots.lots.find((l: { name: string }) => l.name === "Lote e2e TI");
  expect(lot?.id).toBeTruthy();
  const certRes = await page.request.get(`/api/lots/${lot.id}/certificate`);
  expect(certRes.status()).toBe(200);
  const disposition = certRes.headers()["content-disposition"] ?? "";
  const code = /DG-[A-Z0-9]+/.exec(disposition)?.[0];
  expect(code, `código do certificado em ${disposition}`).toBeTruthy();

  await page.goto(`/verificar/${code}`);
  await page.getByRole("button", { name: /verificar/i }).click();
  await expect(page.getByText(/certificado autêntico/i)).toBeVisible();
  const result = page.getByRole("status");
  await expect(result.getByText(/@/)).toHaveCount(0);
});
