// GET /api/v1/photos/{id} — serve a foto já sem EXIF. Pública por id
// (UUID não adivinhável; é a URL que vai no passaporte público), com
// content-type correto, cache imutável e ETag = hash do arquivo limpo.
import { requestIdOf, v1Err, v1RateLimitIp } from "@/lib/api-v1";
import { photoStorage } from "@/lib/photo-storage";
import { findDevicePhoto } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: { id: string } }) {
  const limited = v1RateLimitIp(req, 300);
  if (limited) return limited;
  const found = findDevicePhoto(params.id);
  if (!found) return v1Err(req, "not_found", "Foto não encontrada.", 404);
  const { photo } = found;
  const etag = `"${photo.sha256}"`;
  if (req.headers.get("if-none-match") === etag) {
    return new Response(null, {
      status: 304,
      headers: { ETag: etag, "X-Request-Id": requestIdOf(req) },
    });
  }
  const data = await photoStorage().get(photo.storageKey);
  if (!data) return v1Err(req, "not_found", "Arquivo da foto não encontrado no storage.", 404);
  return new Response(new Uint8Array(data), {
    status: 200,
    headers: {
      "Content-Type": photo.contentType,
      "Content-Length": String(data.length),
      "Cache-Control": "public, max-age=31536000, immutable",
      ETag: etag,
      "X-Request-Id": requestIdOf(req),
    },
  });
}
