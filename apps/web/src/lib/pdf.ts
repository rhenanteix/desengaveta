// Geração de PDFs com pdf-lib: laudo de vistoria e certificado de
// apagamento/destinação (com código único, hash e URL de verificação).
// O QR code é gerado com o pacote `qrcode` e embutido como PNG.
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import QRCode from "qrcode";

const INK = rgb(0.17, 0.13, 0.09);
const MUTED = rgb(0.4, 0.36, 0.32);
const MINT_DARK = rgb(0.18, 0.49, 0.39);
const HONEY = rgb(0.79, 0.54, 0.29);

export interface InspectionPdfInput {
  lotCode: string;
  deviceLabel: string;
  imeiMasked: string;
  inspectorName: string;
  inspectedAt: string;
  grade: string;
  gradesByArea: Record<string, string>;
  tests: Record<string, boolean>;
  locks: { icloud: boolean; google: boolean; mdm: boolean };
  replacedParts: boolean;
  liquidDamage: boolean;
  wiped: boolean;
  notes?: string;
  reportHash: string;
}

export interface CertificatePdfInput {
  code: string;
  hash: string;
  lotCode: string;
  companyName: string;
  deviceCount: number;
  deviceLabels: string[];
  issuedAt: string;
  type: "wipe" | "destination";
  destination?: string;
  verifyUrl: string;
}

function brl(n: number): string {
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

async function baseDoc(title: string): Promise<{
  doc: PDFDocument;
  page: ReturnType<PDFDocument["addPage"]>;
  font: Awaited<ReturnType<PDFDocument["embedFont"]>>;
  bold: Awaited<ReturnType<PDFDocument["embedFont"]>>;
  y: number;
}> {
  const doc = await PDFDocument.create();
  doc.setTitle(title);
  doc.setAuthor("Desengaveta / Aferi");
  const page = doc.addPage([595, 842]); // A4
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  return { doc, page, font, bold, y: 790 };
}

function line(
  page: ReturnType<PDFDocument["addPage"]>,
  font: Awaited<ReturnType<PDFDocument["embedFont"]>>,
  text: string,
  x: number,
  y: number,
  size = 11,
  color = INK,
): void {
  page.drawText(text, { x, y, size, font, color });
}

function maskedImei(imei: string): string {
  if (imei.length < 6) return "••••••";
  return `${imei.slice(0, 2)}•••••••••${imei.slice(-2)}`;
}

export async function generateInspectionPdf(
  input: InspectionPdfInput,
): Promise<Uint8Array> {
  const { doc, page, font, bold } = await baseDoc(
    `Laudo de vistoria — ${input.deviceLabel}`,
  );
  let y = 790;
  line(page, bold, "Desengaveta / Aferi — Laudo de vistoria", 48, y, 16, MINT_DARK);
  y -= 24;
  line(page, font, `Lote: ${input.lotCode}    Aparelho: ${input.deviceLabel}`, 48, y);
  y -= 18;
  line(page, font, `IMEI (mascarado): ${maskedImei(input.imeiMasked)}`, 48, y);
  y -= 18;
  line(page, font, `Avaliador: ${input.inspectorName}    Data: ${input.inspectedAt}`, 48, y);
  y -= 18;
  line(page, bold, `Grade constatada: ${input.grade}`, 48, y, 13, HONEY);
  y -= 28;
  line(page, bold, "Grade por área", 48, y, 12);
  y -= 18;
  for (const [area, grade] of Object.entries(input.gradesByArea)) {
    line(page, font, `• ${area}: ${grade}`, 56, y);
    y -= 16;
  }
  y -= 8;
  line(page, bold, "Testes funcionais", 48, y, 12);
  y -= 18;
  for (const [test, passed] of Object.entries(input.tests)) {
    line(page, font, `• ${test}: ${passed ? "aprovado" : "reprovado"}`, 56, y);
    y -= 16;
  }
  y -= 8;
  line(page, bold, "Bloqueios e condições", 48, y, 12);
  y -= 18;
  line(page, font, `• iCloud: ${input.locks.icloud ? "bloqueado" : "livre"}    Google: ${input.locks.google ? "bloqueado" : "livre"}    Gestão corporativa (MDM): ${input.locks.mdm ? "bloqueado" : "livre"}`, 56, y);
  y -= 16;
  line(page, font, `• Peças trocadas: ${input.replacedParts ? "sim" : "não"}    Dano por líquido: ${input.liquidDamage ? "sim" : "não"}`, 56, y);
  y -= 16;
  line(page, font, `• Apagamento de dados confirmado: ${input.wiped ? "sim" : "não"}`, 56, y);
  y -= 24;
  if (input.notes) {
    line(page, bold, "Observações", 48, y, 12);
    y -= 18;
    line(page, font, input.notes.slice(0, 300), 56, y);
    y -= 24;
  }
  line(page, font, `Assinatura do avaliador: ${input.inspectorName}`, 48, y);
  y -= 18;
  line(page, font, `Hash do laudo: ${input.reportHash}`, 48, y, 9, MUTED);
  y -= 16;
  line(page, font, "Laudo imutável após finalização. Qualquer alteração gera um novo laudo.", 48, y, 9, MUTED);
  return doc.save();
}

export async function generateCertificatePdf(
  input: CertificatePdfInput,
): Promise<Uint8Array> {
  const { doc, page, font, bold } = await baseDoc(
    `Certificado ${input.code}`,
  );
  let y = 790;
  line(page, bold, "Desengaveta / Aferi", 48, y, 16, MINT_DARK);
  y -= 24;
  line(
    page,
    bold,
    input.type === "wipe"
      ? "Certificado de apagamento de dados"
      : "Certificado de apagamento e destinação",
    48,
    y,
    14,
  );
  y -= 28;
  line(page, font, `Código: ${input.code}`, 48, y, 13);
  y -= 20;
  line(page, font, `Lote: ${input.lotCode}    Empresa: ${input.companyName}`, 48, y);
  y -= 18;
  line(page, font, `Aparelhos certificados: ${input.deviceCount}`, 48, y);
  y -= 18;
  if (input.destination) {
    line(page, font, `Destinação: ${input.destination}`, 48, y);
    y -= 18;
  }
  line(page, font, `Emitido em: ${input.issuedAt}`, 48, y);
  y -= 28;
  line(page, bold, "Aparelhos", 48, y, 12);
  y -= 18;
  for (const label of input.deviceLabels.slice(0, 20)) {
    line(page, font, `• ${label}`, 56, y);
    y -= 16;
  }
  y -= 12;
  line(page, font, `Hash: ${input.hash}`, 48, y, 9, MUTED);
  y -= 16;
  line(page, font, `Verifique a autenticidade em: ${input.verifyUrl}`, 48, y, 9, MUTED);

  // QR code apontando para a verificação pública.
  try {
    const dataUrl = await QRCode.toDataURL(input.verifyUrl, { width: 200 });
    const png = await doc.embedPng(dataUrl);
    page.drawImage(png, { x: 48, y: 90, width: 120, height: 120 });
    line(page, font, "Escaneie para verificar.", 48, 78, 9, MUTED);
  } catch {
    // Sem QR code, o certificado continua válido: código + hash bastam.
  }
  return doc.save();
}

export interface PassportPdfInput {
  code: string;
  hash: string;
  issuedAt: string;
  revokedAt?: string;
  revokeReason?: string;
  synthetic: boolean;
  deviceLabel: string;
  imeis: string[];
  gradeLabel: string;
  batteryHealthPct?: number;
  batteryCycles?: number;
  invoiceNumber?: string;
  invoiceAbsentDeclared: boolean;
  checks: {
    sourceLabel: string;
    imeiMasked: string;
    statusLabel: string;
    checkedAt: string | null;
    expired: boolean;
    synthetic: boolean;
  }[];
  repairs: { description: string; performedAt: string }[];
  warrantyText: string;
  passportUrl: string;
  officialLinks: { anatel: string; celularSeguro: string };
}

/** Quebra texto longo em linhas que cabem na largura (pdf-lib não quebra). */
function wrapText(
  text: string,
  font: Awaited<ReturnType<PDFDocument["embedFont"]>>,
  size: number,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [""];
}

/**
 * Certificado Digital de Procedência (PDF do passaporte). Honesto por
 * construção: registra as consultas manuais nos canais oficiais com
 * data/hora e avisa que "sem restrição na data" não é garantia absoluta —
 * o cliente pode (e deve) conferir ele mesmo pelos links oficiais.
 */
export async function generatePassportPdf(input: PassportPdfInput): Promise<Uint8Array> {
  const { doc, page, font, bold } = await baseDoc(
    `Certificado de procedência ${input.code}`,
  );
  let current = page;
  let y = 790;
  const ensureSpace = (needed: number) => {
    if (y - needed < 60) {
      current = doc.addPage([595, 842]);
      y = 790;
    }
  };
  const write = (
    text: string,
    opts: { size?: number; bold?: boolean; color?: typeof INK; gap?: number; x?: number } = {},
  ) => {
    const size = opts.size ?? 11;
    const f = opts.bold ? bold : font;
    for (const part of wrapText(text, f, size, 595 - 96 - ((opts.x ?? 48) - 48))) {
      ensureSpace(size + 6);
      line(current, f, part, opts.x ?? 48, y, size, opts.color ?? INK);
      y -= size + 6;
    }
    y -= opts.gap ?? 2;
  };

  write("Desengaveta / Aferi", { size: 16, bold: true, color: MINT_DARK, gap: 4 });
  write("Certificado Digital de Procedência", { size: 14, bold: true, gap: 6 });
  if (input.synthetic) {
    write("DEMONSTRAÇÃO — dados fictícios, não é consulta real nem aparelho real.", {
      bold: true,
      color: HONEY,
      gap: 6,
    });
  }
  if (input.revokedAt) {
    write(`PASSAPORTE REVOGADO em ${input.revokedAt}. ${input.revokeReason ?? ""}`, {
      bold: true,
      color: HONEY,
      gap: 6,
    });
  }
  write(`Aparelho: ${input.deviceLabel}`, { bold: true });
  write(`Grade: ${input.gradeLabel}`);
  for (const imei of input.imeis) write(`IMEI: ${imei}`);
  if (input.batteryHealthPct !== undefined) {
    write(
      `Saúde da bateria: ${input.batteryHealthPct}%${input.batteryCycles !== undefined ? ` (${input.batteryCycles} ciclos)` : ""}`,
    );
  }
  write(
    input.invoiceNumber
      ? `Nota fiscal de entrada: ${input.invoiceNumber}`
      : input.invoiceAbsentDeclared
        ? "Nota fiscal de entrada: ausência declarada por quem entregou o aparelho."
        : "Nota fiscal de entrada: não registrada.",
    { gap: 8 },
  );

  write("Consultas oficiais registradas (feitas manualmente nos canais oficiais)", {
    size: 12,
    bold: true,
    gap: 4,
  });
  for (const check of input.checks) {
    write(
      `• ${check.sourceLabel} — IMEI ${check.imeiMasked}: ${check.statusLabel}` +
        (check.checkedAt ? ` em ${check.checkedAt}` : "") +
        (check.expired ? " (validade vencida — reconsultar)" : "") +
        (check.synthetic ? " [demonstração]" : ""),
      { x: 56 },
    );
  }
  write(
    "Importante: \"sem restrição na data da consulta\" não é garantia absoluta de procedência. Confira você mesmo, gratuitamente, nos canais oficiais: Anatel Celular Legal e Celular Seguro/BNCR (login gov.br). Disque *#06# no aparelho para ver o IMEI na tela; em dual SIM, consulte os dois IMEIs.",
    { size: 9, color: MUTED, gap: 8 },
  );

  if (input.repairs.length > 0) {
    write("Reparos registrados", { size: 12, bold: true, gap: 4 });
    for (const repair of input.repairs) {
      write(`• ${repair.performedAt} — ${repair.description}`, { x: 56 });
    }
    y -= 6;
  }

  write("Garantia do selo", { size: 12, bold: true, gap: 4 });
  write(input.warrantyText, { gap: 8 });

  write(`Código do passaporte: ${input.code}`, { bold: true });
  write(`Emitido em: ${input.issuedAt}`);
  write(`Hash SHA-256 do snapshot de emissão: ${input.hash}`, { size: 9, color: MUTED });
  write(`Passaporte público: ${input.passportUrl}`, { size: 9, color: MUTED });
  write(`Anatel Celular Legal: ${input.officialLinks.anatel}`, { size: 9, color: MUTED });
  write(`Celular Seguro: ${input.officialLinks.celularSeguro}`, { size: 9, color: MUTED, gap: 10 });

  try {
    const dataUrl = await QRCode.toDataURL(input.passportUrl, { width: 200 });
    const png = await doc.embedPng(dataUrl);
    ensureSpace(150);
    current.drawImage(png, { x: 48, y: y - 120, width: 120, height: 120 });
    line(current, font, "Escaneie para abrir o passaporte.", 48, y - 136, 9, MUTED);
  } catch {
    // Sem QR code, o certificado continua válido: código + hash bastam.
  }
  return doc.save();
}

export { brl };

export interface WarrantyTermPdfInput {
  deviceLabel: string;
  imeisMasked: string[];
  passportCode?: string;
  passportUrl?: string;
  sellerLabel: string;
  termsVersion: string;
  termsHash: string;
  disclaimer: string;
  parties: string;
  clauses: { title: string; text: string }[];
  acceptedAt?: string;
  soldAt?: string;
  regretEndsAt?: string;
  warrantyEndsAt?: string;
  synthetic?: boolean;
}

/**
 * Termo de garantia do selo em PDF (por aparelho): cláusulas versionadas,
 * prazos calculados da venda registrada, aceite da vendedora parceira e QR
 * do passaporte. O disclaimer de modelo/revisão jurídica vai no documento.
 */
export async function generateWarrantyTermPdf(
  input: WarrantyTermPdfInput,
): Promise<Uint8Array> {
  const { doc, page, font, bold } = await baseDoc(
    `Termo de garantia — ${input.deviceLabel}`,
  );
  let current = page;
  let y = 790;
  const ensureSpace = (needed: number) => {
    if (y - needed < 60) {
      current = doc.addPage([595, 842]);
      y = 790;
    }
  };
  const write = (
    text: string,
    opts: { size?: number; bold?: boolean; color?: typeof INK; gap?: number; x?: number } = {},
  ) => {
    const size = opts.size ?? 11;
    const f = opts.bold ? bold : font;
    for (const part of wrapText(text, f, size, 595 - 96 - ((opts.x ?? 48) - 48))) {
      ensureSpace(size + 6);
      line(current, f, part, opts.x ?? 48, y, size, opts.color ?? INK);
      y -= size + 6;
    }
    y -= opts.gap ?? 2;
  };

  write("Desengaveta / Aferi", { size: 16, bold: true, color: MINT_DARK, gap: 4 });
  write("Termo de garantia do selo", { size: 14, bold: true, gap: 6 });
  if (input.synthetic) {
    write("DEMONSTRAÇÃO — dados fictícios.", { bold: true, color: HONEY, gap: 6 });
  }
  write(input.disclaimer, { size: 9, color: HONEY, gap: 8 });
  write(`Aparelho: ${input.deviceLabel}`, { bold: true });
  for (const imei of input.imeisMasked) write(`IMEI: ${imei}`);
  if (input.passportCode) write(`Passaporte digital: ${input.passportCode}`);
  write(`Empresa vendedora parceira (responsável pela garantia): ${input.sellerLabel}`);
  write(
    `Termos versão ${input.termsVersion} — hash SHA-256 ${input.termsHash}`,
    { size: 9, color: MUTED },
  );
  if (input.acceptedAt) write(`Aceite da vendedora registrado em: ${input.acceptedAt}`);
  if (input.soldAt) {
    write(`Venda registrada em: ${input.soldAt}`, { bold: true, gap: 2 });
    if (input.regretEndsAt) write(`Arrependimento sem burocracia até: ${input.regretEndsAt}`);
    if (input.warrantyEndsAt) write(`Garantia técnica até: ${input.warrantyEndsAt}`, { gap: 8 });
  } else {
    write(
      "Venda ainda não registrada: os prazos de 7 dias e 12 meses contam da data da venda registrada na plataforma.",
      { gap: 8 },
    );
  }
  write(input.parties, { gap: 8 });
  for (const clause of input.clauses) {
    write(clause.title, { size: 12, bold: true, gap: 2 });
    write(clause.text, { gap: 8 });
  }
  if (input.passportUrl) {
    write(`Passaporte público: ${input.passportUrl}`, { size: 9, color: MUTED, gap: 10 });
    try {
      const dataUrl = await QRCode.toDataURL(input.passportUrl, { width: 200 });
      const png = await doc.embedPng(dataUrl);
      ensureSpace(150);
      current.drawImage(png, { x: 48, y: y - 120, width: 120, height: 120 });
      line(current, font, "Escaneie para abrir o passaporte do aparelho.", 48, y - 136, 9, MUTED);
    } catch {
      // Sem QR, o termo continua válido: código + hash bastam.
    }
  }
  return doc.save();
}
