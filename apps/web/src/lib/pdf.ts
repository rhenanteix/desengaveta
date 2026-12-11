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

export { brl };
