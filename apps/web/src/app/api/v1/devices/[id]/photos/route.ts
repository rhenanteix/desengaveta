// POST /api/v1/devices/{id}/photos — upload multipart funcional:
// validação por magic bytes, limite de tamanho, REMOÇÃO DE EXIF no
// servidor, hash do arquivo limpo e storage (disco local ou S3 por env).
// GET lista as fotos do aparelho (paginado, sem bytes).
import {
  deviceForApiKey,
  paginate,
  parsePagination,
  requireApiKey,
  v1Err,
  v1ErrorResponse,
  v1Ok,
} from "@/lib/api-v1";
import {
  PHOTO_EXTENSION,
  PhotoProcessingError,
  processPhoto,
} from "@/lib/photo-processing";
import { photoStorage } from "@/lib/photo-storage";
import {
  MAX_PHOTOS_PER_DEVICE,
  addDevicePhoto,
  getSealChecklistForDevice,
  type PhotoCategory,
} from "@/lib/store";

export const dynamic = "force-dynamic";

const CATEGORIES: PhotoCategory[] = [
  "frente",
  "verso",
  "bordas",
  "tela-ligada",
  "imei",
  "evidencia-consulta",
  "outro",
];

function maxBytes(): number {
  const mb = Number(process.env.PHOTO_MAX_MB ?? 10);
  return (Number.isFinite(mb) && mb > 0 ? mb : 10) * 1024 * 1024;
}

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const auth = requireApiKey(req, "photos:write");
  if ("response" in auth) return auth.response;
  const found = deviceForApiKey(req, auth, params.id);
  if ("response" in found) return found.response;

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return v1Err(
      req,
      "validation_error",
      "Envie multipart/form-data com os campos file (arquivo) e category.",
      422,
    );
  }
  const category = String(form.get("category") ?? "") as PhotoCategory;
  if (!CATEGORIES.includes(category)) {
    return v1Err(
      req,
      "validation_error",
      `category inválida — use uma de: ${CATEGORIES.join(", ")}.`,
      422,
      { fields: { category: [`Use uma de: ${CATEGORIES.join(", ")}`] } },
    );
  }
  const file = form.get("file");
  if (!(file instanceof File)) {
    return v1Err(req, "validation_error", "Campo file (arquivo da foto) é obrigatório.", 422, {
      fields: { file: ["Obrigatório"] },
    });
  }
  if (file.size === 0) {
    return v1Err(req, "validation_error", "Arquivo vazio.", 422);
  }
  if (file.size > maxBytes()) {
    return v1Err(
      req,
      "payload_too_large",
      `Foto acima do limite de ${Math.round(maxBytes() / 1024 / 1024)} MB.`,
      413,
    );
  }
  if ((found.device.photos ?? []).length >= MAX_PHOTOS_PER_DEVICE) {
    return v1Err(
      req,
      "unprocessable",
      `Limite de ${MAX_PHOTOS_PER_DEVICE} fotos por aparelho atingido.`,
      422,
    );
  }

  try {
    const original = Buffer.from(await file.arrayBuffer());
    const processed = processPhoto(original);
    // Id gerado aqui para montar a chave; o store gera o id oficial —
    // usamos a chave com o hash para ser determinística e sem colisão.
    const storageKey = `${params.id}/${processed.sha256}.${PHOTO_EXTENSION[processed.format]}`;
    await photoStorage().put(storageKey, processed.data, processed.contentType);
    const photo = addDevicePhoto(
      params.id,
      {
        category,
        format: processed.format,
        contentType: processed.contentType,
        storageKey,
        sha256: processed.sha256,
        bytes: processed.cleanedBytes,
        metadataRemoved: processed.metadataRemoved,
        uploadedByOrgId: auth.key.orgId,
      },
      auth.user,
    );
    return v1Ok(
      req,
      {
        photo: { ...photo, url: `/api/v1/photos/${photo.id}` },
        exifRemoved: processed.metadataRemoved,
        originalBytes: processed.originalBytes,
        cleanedBytes: processed.cleanedBytes,
        checklist: getSealChecklistForDevice(params.id),
      },
      201,
    );
  } catch (e) {
    if (e instanceof PhotoProcessingError) {
      const status = e.code === "unsupported_media_type" ? 415 : 422;
      return v1Err(req, e.code, e.message, status);
    }
    return v1ErrorResponse(req, e);
  }
}

export async function GET(req: Request, { params }: { params: { id: string } }) {
  const auth = requireApiKey(req, "passport:read");
  if ("response" in auth) return auth.response;
  const found = deviceForApiKey(req, auth, params.id);
  if ("response" in found) return found.response;
  const photos = [...(found.device.photos ?? [])]
    .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))
    .map((ph) => ({ ...ph, url: `/api/v1/photos/${ph.id}` }));
  return v1Ok(req, paginate(photos, parsePagination(req)));
}
