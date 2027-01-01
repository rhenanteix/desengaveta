// POST /api/lots/[id]/devices/[deviceId]/inspect — salva rascunho ou
// finaliza o laudo (imutável). GET — baixa o laudo em PDF.
import { z } from "zod";
import {
  canAccessLot,
  getInspection,
  getLot,
  saveInspection,
  getDevicesOfLot,
} from "@/lib/store";
import { generateInspectionPdf } from "@/lib/pdf";
import { validateInspection } from "@/lib/spec-validate";
import { err, ok, readJsonBody, requireAuth } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

const GRADE = z.enum(["G1", "G2", "G3", "G4", "G5"]);

const inspectSchema = z.object({
  gradesByArea: z.record(GRADE),
  tests: z.record(z.boolean()),
  photos: z
    .array(z.string().url().max(500))
    .max(8)
    .refine(
      (photos) => photos.every((p) => /\.(jpg|jpeg|png|webp)(\?.*)?$/i.test(p)),
      { message: "Fotos devem ser JPG, PNG ou WebP." },
    ),
  imeiRead: z.string().regex(/^\d{15}$/, "IMEI lido deve ter 15 dígitos."),
  locks: z.object({
    icloud: z.boolean(),
    google: z.boolean(),
    mdm: z.boolean(),
  }),
  replacedParts: z.boolean(),
  replacedPartsDetail: z.string().max(500).optional(),
  liquidDamage: z.boolean(),
  wiped: z.boolean(),
  batteryHealthPct: z.number().int().min(0).max(100).optional(),
  batteryCycles: z.number().int().min(0).max(100000).optional(),
  imeiPhotoUrl: z
    .string()
    .url()
    .max(500)
    .refine((u) => /\.(jpg|jpeg|png|webp)(\?.*)?$/i.test(u), {
      message: "A foto do IMEI deve ser JPG, PNG ou WebP.",
    })
    .optional(),
  originalParts: z.boolean().optional(),
  wipeMethod: z
    .enum(["nist-800-88-purge", "nist-800-88-clear", "factory-reset", "other"])
    .optional(),
  notes: z.string().max(2000).optional(),
  inspectorName: z.string().min(2).max(120),
  finalize: z.boolean(),
});

export async function POST(
  req: Request,
  { params }: { params: { id: string; deviceId: string } },
) {
  const auth = requireAuth(req, ["partner", "admin"]);
  if ("response" in auth) return auth.response;
  const lot = getLot(params.id);
  if (!lot) return err("Lote não encontrado.", 404);
  if (!canAccessLot(auth.user, lot)) return err("Sem permissão.", 403);
  const device = getDevicesOfLot(lot.id).find((d) => d.id === params.deviceId);
  if (!device) return err("Aparelho não encontrado.", 404);
  const body = await readJsonBody<unknown>(req);
  const parsed = inspectSchema.safeParse(body);
  if (!parsed.success) {
    return err("Dados inválidos.", 422, parsed.error.flatten());
  }
  const input = parsed.data;
  if (input.finalize) {
    if (input.photos.length < 1) {
      return err("O laudo final precisa de ao menos uma foto.", 422);
    }
    if (input.imeiRead !== device.imei) {
      return err(
        "IMEI lido diverge do IMEI informado — registre a pendência antes de finalizar.",
        422,
      );
    }
    if (!input.wiped) {
      return err("Confirme o apagamento de dados para finalizar o laudo.", 422);
    }
    const validation = await validateInspection({
      lotCode: lot.code,
      deviceLabel: `${device.brand} ${device.model} ${device.storageGb}GB`,
      imeiMasked: device.imei,
      inspectorName: input.inspectorName,
      grade: input.gradesByArea.screen ?? "G3",
      gradesByArea: input.gradesByArea,
      wiped: input.wiped,
      locks: input.locks,
      replacedParts: input.replacedParts,
      liquidDamage: input.liquidDamage,
    });
    if (!validation.valid) {
      return err("Laudo inválido.", 422, validation.errors);
    }
  }
  try {
    const inspection = saveInspection(params.deviceId, input, auth.user, input.finalize);
    return ok({ inspection });
  } catch (e) {
    return err(e instanceof Error ? e.message : "Não foi possível salvar.", 409);
  }
}

export async function GET(
  req: Request,
  { params }: { params: { id: string; deviceId: string } },
) {
  const auth = requireAuth(req);
  if ("response" in auth) return auth.response;
  const lot = getLot(params.id);
  if (!lot) return err("Lote não encontrado.", 404);
  if (!canAccessLot(auth.user, lot)) return err("Sem permissão.", 403);
  const device = getDevicesOfLot(lot.id).find((d) => d.id === params.deviceId);
  const inspection = getInspection(params.deviceId);
  if (!device || !inspection) return err("Laudo não encontrado.", 404);
  const pdf = await generateInspectionPdf({
    lotCode: lot.code,
    deviceLabel: `${device.brand} ${device.model} ${device.storageGb}GB`,
    imeiMasked: device.imei,
    inspectorName: inspection.inspectorName,
    inspectedAt: inspection.finalizedAt ?? inspection.createdAt,
    grade: inspection.grade,
    gradesByArea: inspection.gradesByArea,
    tests: inspection.tests,
    locks: inspection.locks,
    replacedParts: inspection.replacedParts,
    liquidDamage: inspection.liquidDamage,
    wiped: inspection.wiped,
    notes: inspection.notes,
    reportHash: inspection.reportHash ?? "rascunho",
  });
  return new Response(pdf as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="laudo-${device.id.slice(0, 8)}.pdf"`,
    },
  });
}
