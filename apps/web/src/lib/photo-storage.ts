// Storage das fotos atrás de interface:
// - padrão: disco local em PHOTO_STORAGE_DIR (default .data/uploads,
//   fora do git) — funciona sem nenhuma chave;
// - S3-compatível por env (S3_ENDPOINT/S3_BUCKET/S3_ACCESS_KEY_ID/
//   S3_SECRET_ACCESS_KEY/S3_REGION), assinatura SigV4 com fetch, sem SDK.
//   Implementado, mas NÃO validado contra serviço real neste ambiente —
//   validar contra o bucket contratado antes de ligar em produção.
// A chave do objeto é derivada de ids (deviceId/photoId.ext): nunca vem
// do cliente, então não há path traversal pela API.
import { createHash, createHmac } from "crypto";
import fs from "fs/promises";
import path from "path";

export interface PhotoStorage {
  kind: "local" | "s3";
  put(key: string, data: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<Buffer | null>;
}

const SAFE_KEY = /^[A-Za-z0-9][A-Za-z0-9/_.-]*$/;

export function assertSafePhotoKey(key: string): void {
  if (!SAFE_KEY.test(key) || key.includes("..") || key.includes("//")) {
    throw new Error("Chave de foto inválida.");
  }
}

function localDir(): string {
  return path.resolve(
    process.env.PHOTO_STORAGE_DIR ?? path.join(process.cwd(), ".data", "uploads"),
  );
}

const localStorage: PhotoStorage = {
  kind: "local",
  async put(key, data) {
    assertSafePhotoKey(key);
    const file = path.join(localDir(), key);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, data);
  },
  async get(key) {
    assertSafePhotoKey(key);
    try {
      return await fs.readFile(path.join(localDir(), key));
    } catch {
      return null;
    }
  },
};

// --- S3-compatível (SigV4, path-style) ------------------------------------
interface S3Config {
  endpoint: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  region: string;
}

function s3ConfigFromEnv(): S3Config | null {
  const endpoint = process.env.S3_ENDPOINT;
  const bucket = process.env.S3_BUCKET;
  const accessKeyId = process.env.S3_ACCESS_KEY_ID;
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY;
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) return null;
  // PHOTO_STORAGE=s3 força; sem a flag, só usa S3 se explicitamente pedido
  // para não trocar o comportamento de quem já tem as envs do MinIO local.
  if (process.env.PHOTO_STORAGE !== "s3") return null;
  return {
    endpoint: endpoint.replace(/\/$/, ""),
    bucket,
    accessKeyId,
    secretAccessKey,
    region: process.env.S3_REGION ?? "us-east-1",
  };
}

function hmac(key: Buffer | string, data: string): Buffer {
  return createHmac("sha256", key).update(data).digest();
}

function signedS3Request(
  cfg: S3Config,
  method: "PUT" | "GET",
  key: string,
  body: Buffer | null,
  contentType?: string,
): { url: string; headers: Record<string, string> } {
  const url = new URL(`${cfg.endpoint}/${cfg.bucket}/${key}`);
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = createHash("sha256").update(body ?? Buffer.alloc(0)).digest("hex");
  const headers: Record<string, string> = {
    host: url.host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
  };
  if (contentType) headers["content-type"] = contentType;
  const signedHeaders = Object.keys(headers).sort().join(";");
  const canonicalHeaders = Object.keys(headers)
    .sort()
    .map((h) => `${h}:${headers[h].trim()}\n`)
    .join("");
  const canonicalRequest = [
    method,
    url.pathname,
    "",
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");
  const scope = `${dateStamp}/${cfg.region}/s3/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    scope,
    createHash("sha256").update(canonicalRequest).digest("hex"),
  ].join("\n");
  const kDate = hmac(`AWS4${cfg.secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, cfg.region);
  const kService = hmac(kRegion, "s3");
  const kSigning = hmac(kService, "aws4_request");
  const signature = createHmac("sha256", kSigning).update(stringToSign).digest("hex");
  headers.authorization =
    `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${scope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`;
  return { url: url.toString(), headers };
}

function s3Storage(cfg: S3Config): PhotoStorage {
  return {
    kind: "s3",
    async put(key, data, contentType) {
      assertSafePhotoKey(key);
      const { url, headers } = signedS3Request(cfg, "PUT", key, data, contentType);
      const res = await fetch(url, { method: "PUT", headers, body: new Uint8Array(data) });
      if (!res.ok) throw new Error(`Falha ao gravar foto no S3 (HTTP ${res.status}).`);
    },
    async get(key) {
      assertSafePhotoKey(key);
      const { url, headers } = signedS3Request(cfg, "GET", key, null);
      const res = await fetch(url, { method: "GET", headers });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`Falha ao ler foto do S3 (HTTP ${res.status}).`);
      return Buffer.from(await res.arrayBuffer());
    },
  };
}

export function photoStorage(): PhotoStorage {
  const cfg = s3ConfigFromEnv();
  return cfg ? s3Storage(cfg) : localStorage;
}
