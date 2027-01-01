// Processamento de fotos no servidor, sem dependência nova:
// - detecção por magic bytes (JPEG/PNG/WebP) — extensão/MIME declarados
//   pelo cliente NÃO são confiados;
// - remoção de EXIF/metadados preservando a imagem válida:
//   JPEG: remove segmentos APP1 (EXIF/XMP), APP13 (Photoshop/IPTC) e COM;
//   PNG: remove chunks eXIf, tEXt, iTXt, zTXt, tIME;
//   WebP: remove chunks EXIF e XMP (e limpa os flags no VP8X, se houver);
// - SHA-256 do arquivo já limpo (é esse hash que fica registrado).
// GPS/localização do EXIF nunca chega ao storage nem à página pública.
import { createHash } from "crypto";

export type PhotoFormat = "jpeg" | "png" | "webp";

export const PHOTO_CONTENT_TYPE: Record<PhotoFormat, string> = {
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

export const PHOTO_EXTENSION: Record<PhotoFormat, string> = {
  jpeg: "jpg",
  png: "png",
  webp: "webp",
};

export function detectPhotoFormat(buf: Buffer): PhotoFormat | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "jpeg";
  }
  if (
    buf.length >= 8 &&
    buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return "png";
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "webp";
  }
  return null;
}

export interface ProcessedPhoto {
  format: PhotoFormat;
  contentType: string;
  /** Bytes já sem EXIF/metadados. */
  data: Buffer;
  sha256: string;
  originalBytes: number;
  cleanedBytes: number;
  /** true se algum segmento/chunk de metadado foi removido. */
  metadataRemoved: boolean;
}

export class PhotoProcessingError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "PhotoProcessingError";
    this.code = code;
  }
}

// --- JPEG -----------------------------------------------------------------
// Estrutura: SOI (FFD8), segmentos FFxx + tamanho(2B BE, inclui o tamanho),
// SOS (FFDA) seguido dos dados de varredura até o EOI (FFD9). Removemos
// APP1/APP13/COM antes do SOS; o restante é copiado byte a byte.
function stripJpeg(buf: Buffer): { data: Buffer; removed: boolean } {
  const out: Buffer[] = [buf.subarray(0, 2)];
  let removed = false;
  let i = 2;
  while (i + 4 <= buf.length) {
    if (buf[i] !== 0xff) {
      throw new PhotoProcessingError("invalid_image", "JPEG inválido: segmento malformado.");
    }
    const marker = buf[i + 1];
    // SOS: daqui em diante são dados da imagem — copia o resto inteiro.
    if (marker === 0xda) {
      out.push(buf.subarray(i));
      return { data: Buffer.concat(out), removed };
    }
    // Marcadores sem payload (RSTn, SOI, EOI, TEM).
    if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      out.push(buf.subarray(i, i + 2));
      i += 2;
      continue;
    }
    const len = buf.readUInt16BE(i + 2);
    if (len < 2 || i + 2 + len > buf.length) {
      throw new PhotoProcessingError("invalid_image", "JPEG inválido: tamanho de segmento fora do arquivo.");
    }
    const isApp1 = marker === 0xe1; // EXIF / XMP
    const isApp13 = marker === 0xed; // Photoshop IRB / IPTC
    const isComment = marker === 0xfe;
    if (isApp1 || isApp13 || isComment) {
      removed = true;
    } else {
      out.push(buf.subarray(i, i + 2 + len));
    }
    i += 2 + len;
  }
  throw new PhotoProcessingError("invalid_image", "JPEG inválido: sem dados de imagem (SOS).");
}

// --- PNG ------------------------------------------------------------------
// Assinatura 8B + chunks [tamanho 4B BE][tipo 4B][dados][CRC 4B].
const PNG_METADATA_CHUNKS = new Set(["eXIf", "tEXt", "iTXt", "zTXt", "tIME"]);
function stripPng(buf: Buffer): { data: Buffer; removed: boolean } {
  const out: Buffer[] = [buf.subarray(0, 8)];
  let removed = false;
  let i = 8;
  let sawIend = false;
  while (i + 12 <= buf.length) {
    const len = buf.readUInt32BE(i);
    const type = buf.subarray(i + 4, i + 8).toString("ascii");
    const total = 12 + len;
    if (i + total > buf.length) {
      throw new PhotoProcessingError("invalid_image", "PNG inválido: chunk fora do arquivo.");
    }
    if (PNG_METADATA_CHUNKS.has(type)) {
      removed = true;
    } else {
      out.push(buf.subarray(i, i + total));
    }
    i += total;
    if (type === "IEND") {
      sawIend = true;
      break;
    }
  }
  if (!sawIend) throw new PhotoProcessingError("invalid_image", "PNG inválido: sem IEND.");
  return { data: Buffer.concat(out), removed };
}

// --- WebP -----------------------------------------------------------------
// RIFF: "RIFF" + tamanho(4B LE) + "WEBP" + chunks [FourCC 4B][tamanho 4B LE]
// [dados][pad se ímpar]. Remove EXIF/XMP e limpa flags E/X do VP8X.
function stripWebp(buf: Buffer): { data: Buffer; removed: boolean } {
  const chunks: Buffer[] = [];
  let removed = false;
  let i = 12;
  while (i + 8 <= buf.length) {
    const fourcc = buf.subarray(i, i + 4).toString("ascii");
    const len = buf.readUInt32LE(i + 4);
    const total = 8 + len + (len % 2);
    if (i + total > buf.length) {
      throw new PhotoProcessingError("invalid_image", "WebP inválido: chunk fora do arquivo.");
    }
    if (fourcc === "EXIF" || fourcc === "XMP ") {
      removed = true;
    } else if (fourcc === "VP8X" && len >= 1) {
      const copy = Buffer.from(buf.subarray(i, i + total));
      // Byte de flags do VP8X: bit 3 (0x08) = XMP, bit 2 (0x04) = EXIF.
      copy[8] = copy[8] & ~0x08 & ~0x04;
      chunks.push(copy);
    } else {
      chunks.push(buf.subarray(i, i + total));
    }
    i += total;
  }
  if (chunks.length === 0) {
    throw new PhotoProcessingError("invalid_image", "WebP inválido: sem chunks de imagem.");
  }
  const body = Buffer.concat(chunks);
  const header = Buffer.alloc(12);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(4 + body.length, 4);
  header.write("WEBP", 8, "ascii");
  return { data: Buffer.concat([header, body]), removed };
}

/**
 * Valida (magic bytes + estrutura) e devolve a foto sem EXIF/metadados.
 * Lança PhotoProcessingError com código estável em arquivo inválido.
 */
export function processPhoto(input: Buffer): ProcessedPhoto {
  const format = detectPhotoFormat(input);
  if (!format) {
    throw new PhotoProcessingError(
      "unsupported_media_type",
      "Formato não aceito: envie JPEG, PNG ou WebP (conferido pelo conteúdo do arquivo, não pela extensão).",
    );
  }
  const { data, removed } =
    format === "jpeg" ? stripJpeg(input) : format === "png" ? stripPng(input) : stripWebp(input);
  // A imagem limpa precisa continuar detectável pelo mesmo formato.
  if (detectPhotoFormat(data) !== format) {
    throw new PhotoProcessingError("invalid_image", "A imagem ficou inválida após remover metadados.");
  }
  return {
    format,
    contentType: PHOTO_CONTENT_TYPE[format],
    data,
    sha256: createHash("sha256").update(data).digest("hex"),
    originalBytes: input.length,
    cleanedBytes: data.length,
    metadataRemoved: removed,
  };
}
