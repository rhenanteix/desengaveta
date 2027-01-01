// Testes da API v1: EXIF JPEG/PNG/WebP, provedor IMEI fake
// (sucesso/erro/timeout/não-configurado), chaves/escopo/isolamento,
// idempotência, garantia (aceite/prazos/claim/PDF) e OpenAPI — exercitando
// os handlers de rota de verdade, não só o domínio.
import { createServer, type Server } from "http";
import fs from "fs";
import os from "os";
import path from "path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { detectPhotoFormat, processPhoto } from "./photo-processing";
import { ImeiProviderError, runImeiProviderCheck } from "./imei-provider";
import { OPENAPI_V1 } from "./openapi";
import { addMonths, loadWarrantyTerms, warrantyDeadlines, warrantyTermsHash } from "./warranty";
import {
  createApiKey,
  createLot,
  createOrg,
  findUserByEmail,
  importDevices,
  inviteUser,
  receiveDevices,
  resetStore,
  revokeApiKey,
  saveInspection,
  updateDeviceProvenanceDetails,
  type SessionUser,
} from "./store";
import { POST as checksPost } from "../app/api/v1/devices/[id]/provenance/checks/route";
import { POST as checksRunPost } from "../app/api/v1/devices/[id]/provenance/checks/run/route";
import { GET as checklistGet } from "../app/api/v1/devices/[id]/provenance/checklist/route";
import { POST as passportPost } from "../app/api/v1/devices/[id]/passport/route";
import { POST as photosPost } from "../app/api/v1/devices/[id]/photos/route";
import { GET as photoGet } from "../app/api/v1/photos/[id]/route";
import { POST as acceptPost } from "../app/api/v1/devices/[id]/warranty/accept/route";
import { POST as salePost } from "../app/api/v1/devices/[id]/warranty/sale/route";
import { GET as termGet } from "../app/api/v1/devices/[id]/warranty/term/route";
import { POST as claimsPost, GET as claimsGet } from "../app/api/v1/devices/[id]/warranty/claims/route";
import { GET as publicPassportGet } from "../app/api/v1/passports/[codigo]/route";

const IMEI = "490154203237518";
process.env.PHOTO_STORAGE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "dg-photos-"));
delete process.env.IMEI_PROVIDER_URL;
delete process.env.IMEI_PROVIDER_API_KEY;

// --- imagens sintéticas com EXIF de verdade --------------------------------
function jpegWithExif(): Buffer {
  const seg = (marker: number, payload: Buffer) => {
    const head = Buffer.alloc(4);
    head[0] = 0xff;
    head[1] = marker;
    head.writeUInt16BE(payload.length + 2, 2);
    return Buffer.concat([head, payload]);
  };
  return Buffer.concat([
    Buffer.from([0xff, 0xd8]),
    seg(0xe0, Buffer.from("JFIF\0\x01\x01\0\0\x01\0\x01\0\0", "binary")),
    seg(0xe1, Buffer.from("Exif\0\0GPS-23.5505,-46.6333-CAMERA-SECRETA", "binary")),
    seg(0xfe, Buffer.from("comentario com localizacao")),
    seg(0xda, Buffer.from([0x01, 0x01, 0x00, 0x00, 0x3f, 0x00])),
    Buffer.from([0x12, 0x34, 0x56, 0xff, 0xd9]),
  ]);
}

function pngChunk(type: string, data: Buffer): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, "ascii");
  return Buffer.concat([head, data, Buffer.alloc(4)]); // CRC dummy (não conferimos)
}

function pngWithExif(): Buffer {
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", Buffer.alloc(13)),
    pngChunk("tEXt", Buffer.from("GPS\0-23.5505,-46.6333")),
    pngChunk("eXIf", Buffer.from("Exif\0\0GPS-SECRETO")),
    pngChunk("IDAT", Buffer.from([0x78, 0x9c, 0x01, 0x02])),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function webpChunk(fourcc: string, data: Buffer): Buffer {
  const head = Buffer.alloc(8);
  head.write(fourcc, 0, "ascii");
  head.writeUInt32LE(data.length, 4);
  return Buffer.concat([head, data, data.length % 2 ? Buffer.alloc(1) : Buffer.alloc(0)]);
}

function webpWithExif(): Buffer {
  const vp8x = Buffer.alloc(10);
  vp8x[0] = 0x0c; // flags EXIF + XMP
  const body = Buffer.concat([
    webpChunk("VP8X", vp8x),
    webpChunk("EXIF", Buffer.from("Exif\0\0GPS-SECRETO")),
    webpChunk("XMP ", Buffer.from("<x:xmpmeta>local</x:xmpmeta>")),
    webpChunk("VP8 ", Buffer.from([0x10, 0x20, 0x30, 0x40])),
  ]);
  const header = Buffer.alloc(12);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(4 + body.length, 4);
  header.write("WEBP", 8, "ascii");
  return Buffer.concat([header, body]);
}

afterAll(() => server?.close());

describe("foto: magic bytes e remoção de EXIF", () => {
  it("JPEG: remove APP1/EXIF e comentário, mantém imagem válida", () => {
    const out = processPhoto(jpegWithExif());
    expect(out.format).toBe("jpeg");
    expect(out.metadataRemoved).toBe(true);
    expect(out.data.toString("binary")).not.toContain("GPS");
    expect(out.data.toString("binary")).not.toContain("Exif");
    expect(detectPhotoFormat(out.data)).toBe("jpeg");
    expect(out.data.subarray(-2)).toEqual(Buffer.from([0xff, 0xd9]));
    expect(out.sha256).toMatch(/^[0-9a-f]{64}$/);
  });
  it("PNG: remove eXIf/tEXt, mantém IHDR/IDAT/IEND", () => {
    const out = processPhoto(pngWithExif());
    expect(out.metadataRemoved).toBe(true);
    expect(out.data.toString("binary")).not.toContain("GPS");
    expect(out.data.toString("binary")).toContain("IDAT");
    expect(detectPhotoFormat(out.data)).toBe("png");
  });
  it("WebP: remove EXIF/XMP e limpa flags do VP8X", () => {
    const out = processPhoto(webpWithExif());
    expect(out.metadataRemoved).toBe(true);
    expect(out.data.toString("binary")).not.toContain("GPS");
    expect(out.data.toString("binary")).not.toContain("xmpmeta");
    expect(detectPhotoFormat(out.data)).toBe("webp");
    expect(out.data.readUInt32LE(4)).toBe(out.data.length - 8);
  });
  it("rejeita arquivo que não é imagem pelo conteúdo", () => {
    expect(() => processPhoto(Buffer.from("isto nao e foto"))).toThrow(/Formato não aceito/);
  });
});

describe("garantia: termos e prazos", () => {
  it("termos versionados com hash e disclaimer de modelo", () => {
    const terms = loadWarrantyTerms();
    expect(terms.version).toBeTruthy();
    expect(terms.disclaimer).toContain("revisão jurídica");
    expect(warrantyTermsHash(terms)).toMatch(/^[0-9a-f]{64}$/);
    expect(terms.clauses.length).toBeGreaterThanOrEqual(5);
  });
  it("prazos: +7 dias e +12 meses (31/jan preserva fim de mês)", () => {
    const d = warrantyDeadlines("2027-01-31T12:00:00.000Z");
    expect(d.regretEndsAt.slice(0, 10)).toBe("2027-02-07");
    expect(d.warrantyEndsAt.slice(0, 10)).toBe("2028-01-31");
    expect(addMonths(new Date("2027-01-31T00:00:00Z"), 1).toISOString().slice(0, 10)).toBe(
      "2027-02-28",
    );
  });
});

// --- provedor fake ----------------------------------------------------------
let server: Server;
let providerUrl = "";
let providerMode: "ok" | "error" | "slow" | "invalid" = "ok";

async function startProvider() {
  server = createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      if (providerMode === "slow") {
        setTimeout(() => {
          res.writeHead(200, { "content-type": "application/json" });
          res.end(JSON.stringify({ status: "sem-restricao", externalId: "slow-1" }));
        }, 400);
        return;
      }
      if (providerMode === "error") {
        res.writeHead(500, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: "boom" }));
        return;
      }
      if (providerMode === "invalid") {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ resultado: "talvez" }));
        return;
      }
      const parsed = JSON.parse(body) as { imei: string; source: string };
      res.writeHead(200, { "content-type": "application/json" });
      res.end(
        JSON.stringify({
          status: "sem-restricao",
          checkedAt: new Date().toISOString(),
          externalId: `fake-${parsed.source}-1`,
        }),
      );
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address() as { port: number };
  providerUrl = `http://127.0.0.1:${addr.port}/check`;
}

describe("provedor de IMEI", () => {
  beforeEach(async () => {
    if (!providerUrl) await startProvider();
    providerMode = "ok";
  });

  it("sem configuração: provider_not_configured com instruções manuais", async () => {
    await expect(
      runImeiProviderCheck({ imei: IMEI, source: "anatel" }, { config: null }),
    ).rejects.toMatchObject({ code: "provider_not_configured", httpStatus: 501 });
    try {
      await runImeiProviderCheck({ imei: IMEI, source: "anatel" }, { config: null });
    } catch (e) {
      const err = e as ImeiProviderError;
      expect(JSON.stringify(err.details)).toContain("manual-assistido");
      expect(JSON.stringify(err.details)).toContain("gov.br");
    }
  });
  it("com provedor fake: sucesso validado", async () => {
    const result = await runImeiProviderCheck(
      { imei: IMEI, source: "anatel" },
      { config: { url: providerUrl, apiKey: "fake", timeoutMs: 2000 } },
    );
    expect(result.status).toBe("sem-restricao");
    expect(result.externalId).toBe("fake-anatel-1");
  });
  it("erro, timeout e resposta inválida viram erro tratado", async () => {
    providerMode = "error";
    await expect(
      runImeiProviderCheck(
        { imei: IMEI, source: "anatel" },
        { config: { url: providerUrl, apiKey: "fake", timeoutMs: 2000 } },
      ),
    ).rejects.toMatchObject({ code: "provider_error" });
    providerMode = "invalid";
    await expect(
      runImeiProviderCheck(
        { imei: IMEI, source: "anatel" },
        { config: { url: providerUrl, apiKey: "fake", timeoutMs: 2000 } },
      ),
    ).rejects.toMatchObject({ code: "provider_invalid_response" });
    providerMode = "slow";
    await expect(
      runImeiProviderCheck(
        { imei: IMEI, source: "anatel" },
        { config: { url: providerUrl, apiKey: "fake", timeoutMs: 100 } },
      ),
    ).rejects.toMatchObject({ code: "provider_timeout" });
  });
});

// --- fluxo completo pelas rotas ---------------------------------------------
function adminUser(): SessionUser {
  return findUserByEmail("admin@desengaveta.dev")!;
}

function makeDeviceWithKey() {
  const org = createOrg("Loja Parceira", "partner", "loja@exemplo.com.br");
  const company = createOrg("Frota Dona", "company", "frota@exemplo.com.br");
  const companyUser = inviteUser(company.id, "Frota", "frota@exemplo.com.br", "company")!;
  const lot = createLot(company.id, "Lote API", companyUser);
  lot.partnerOrgId = org.id;
  const { deviceIds } = importDevices(
    lot.id,
    [{ imei: IMEI, brand: "Apple", model: "iPhone 13", storageGb: 128, mdmStatus: "unlocked" }],
    companyUser,
  );
  receiveDevices(lot.id, adminUser(), [{ deviceId: deviceIds[0], imeiRead: IMEI }]);
  const { secret } = createApiKey(
    {
      orgId: org.id,
      name: "integração loja",
      scopes: ["provenance:write", "photos:write", "warranty:write", "passport:read"],
    },
    adminUser(),
  );
  return { org, deviceId: deviceIds[0], secret };
}

function req(path: string, secret: string, init: RequestInit = {}): Request {
  return new Request(`http://localhost${path}`, {
    ...init,
    headers: { authorization: `Bearer ${secret}`, ...(init.headers ?? {}) },
  });
}

function jsonReq(path: string, secret: string, body: unknown, headers = {}): Request {
  return req(path, secret, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

async function uploadPhoto(deviceId: string, secret: string, category: string, data: Buffer) {
  const form = new FormData();
  form.set("category", category);
  form.set("file", new File([new Uint8Array(data)], "foto.jpg", { type: "image/jpeg" }));
  return photosPost(req(`/api/v1/devices/${deviceId}/photos`, secret, { method: "POST", body: form }), {
    params: { id: deviceId },
  });
}

describe("API v1: fluxo completo pelas rotas", () => {
  beforeEach(() => {
    resetStore();
    delete process.env.IMEI_PROVIDER_URL;
    delete process.env.IMEI_PROVIDER_API_KEY;
  });

  it("chave → foto EXIF limpa → consulta → checklist → passaporte → garantia → PDF → claim", async () => {
    const { deviceId, secret } = makeDeviceWithKey();
    const partner = findUserByEmail("parceiro@exemplo.com.br")!;
    saveInspection(
      deviceId,
      {
        gradesByArea: { screen: "G2", body: "G2", edges: "G2", cameras: "G2", battery: "G2", functions: "G2", accessories: "G2" },
        tests: { touch: true, wifi: true },
        photos: [],
        imeiRead: IMEI,
        locks: { icloud: false, google: false, mdm: false },
        replacedParts: false,
        liquidDamage: false,
        wiped: true,
        batteryHealthPct: 91,
        batteryCycles: 300,
        originalParts: true,
        wipeMethod: "nist-800-88-purge",
        inspectorName: "Avaliadora",
      },
      partner,
      true,
    );
    updateDeviceProvenanceDetails(deviceId, { invoiceNumber: "NF-42" }, partner);

    // Fotos com EXIF: sobem e voltam limpas
    let evidencePhotoId = "";
    for (const category of ["frente", "verso", "bordas", "tela-ligada", "imei", "evidencia-consulta"]) {
      const res = await uploadPhoto(deviceId, secret, category, jpegWithExif());
      expect(res.status).toBe(201);
      const body = await res.json();
      expect(body.exifRemoved).toBe(true);
      expect(body.photo.sha256).toMatch(/^[0-9a-f]{64}$/);
      if (category === "evidencia-consulta") evidencePhotoId = body.photo.id;
      const served = await photoGet(
        new Request(`http://localhost/api/v1/photos/${body.photo.id}`),
        { params: { id: body.photo.id } },
      );
      expect(served.status).toBe(200);
      expect(served.headers.get("content-type")).toBe("image/jpeg");
      const bytes = Buffer.from(await served.arrayBuffer());
      expect(bytes.toString("binary")).not.toContain("GPS");
    }

    // Consulta manual assistida + idempotência
    const checkBody = {
      imei: IMEI,
      source: "anatel",
      status: "sem-restricao",
      evidencePhotoId,
    };
    const first = await checksPost(
      jsonReq(`/api/v1/devices/${deviceId}/provenance/checks`, secret, checkBody, {
        "idempotency-key": "anatel-1",
      }),
      { params: { id: deviceId } },
    );
    expect(first.status).toBe(201);
    expect(first.headers.get("x-request-id")).toBeTruthy();
    const replay = await checksPost(
      jsonReq(`/api/v1/devices/${deviceId}/provenance/checks`, secret, checkBody, {
        "idempotency-key": "anatel-1",
      }),
      { params: { id: deviceId } },
    );
    expect(replay.headers.get("idempotency-replayed")).toBe("true");
    const conflict = await checksPost(
      jsonReq(
        `/api/v1/devices/${deviceId}/provenance/checks`,
        secret,
        { ...checkBody, status: "inconclusivo" },
        { "idempotency-key": "anatel-1" },
      ),
      { params: { id: deviceId } },
    );
    expect(conflict.status).toBe(409);
    expect((await conflict.json()).error.code).toBe("idempotency_conflict");

    const second = await checksPost(
      jsonReq(`/api/v1/devices/${deviceId}/provenance/checks`, secret, {
        imei: IMEI,
        source: "celular-seguro",
        status: "sem-restricao",
      }),
      { params: { id: deviceId } },
    );
    expect(second.status).toBe(201);

    // Sem aceite da garantia, checklist incompleto e emissão bloqueada
    const checklistRes = await checklistGet(
      req(`/api/v1/devices/${deviceId}/provenance/checklist`, secret),
      { params: { id: deviceId } },
    );
    const checklistBody = await checklistRes.json();
    expect(checklistBody.checklist.complete).toBe(false);
    expect(checklistBody.checklist.missing.join(" ")).toContain("Garantia");
    const blocked = await passportPost(
      req(`/api/v1/devices/${deviceId}/passport`, secret, { method: "POST" }),
      { params: { id: deviceId } },
    );
    expect(blocked.status).toBe(422);
    expect((await blocked.json()).error.code).toBe("seal_checklist_incomplete");

    // Aceite + emissão
    const accept = await acceptPost(
      jsonReq(`/api/v1/devices/${deviceId}/warranty/accept`, secret, {
        termsVersion: loadWarrantyTerms().version,
      }),
      { params: { id: deviceId } },
    );
    expect(accept.status).toBe(201);
    const issued = await passportPost(
      req(`/api/v1/devices/${deviceId}/passport`, secret, { method: "POST" }),
      { params: { id: deviceId } },
    );
    expect(issued.status).toBe(201);
    const issuedBody = await issued.json();
    expect(issuedBody.passport.code).toMatch(/^DG-/);
    expect(issuedBody.public.photos.length).toBeGreaterThanOrEqual(4);
    expect(issuedBody.public.warranty.termsVersion).toBe(loadWarrantyTerms().version);

    const pub = await publicPassportGet(
      new Request(`http://localhost/api/v1/passports/${issuedBody.passport.code}`),
      { params: { codigo: issuedBody.passport.code } },
    );
    expect(pub.status).toBe(200);

    // Venda, termo PDF e claim
    const sale = await salePost(
      jsonReq(`/api/v1/devices/${deviceId}/warranty/sale`, secret, {}),
      { params: { id: deviceId } },
    );
    expect(sale.status).toBe(201);
    const saleBody = await sale.json();
    expect(saleBody.sale.regretEndsAt > saleBody.sale.soldAt).toBe(true);
    expect(saleBody.sale.warrantyEndsAt > saleBody.sale.regretEndsAt).toBe(true);

    const term = await termGet(req(`/api/v1/devices/${deviceId}/warranty/term`, secret), {
      params: { id: deviceId },
    });
    expect(term.status).toBe(200);
    expect(term.headers.get("content-type")).toBe("application/pdf");
    const pdf = Buffer.from(await term.arrayBuffer());
    expect(pdf.subarray(0, 4).toString()).toBe("%PDF");

    const claim = await claimsPost(
      jsonReq(`/api/v1/devices/${deviceId}/warranty/claims`, secret, {
        kind: "garantia-tecnica",
        description: "Alto-falante parou de funcionar.",
      }),
      { params: { id: deviceId } },
    );
    expect(claim.status).toBe(201);
    const claimBody = await claim.json();
    expect(claimBody.claim.withinDeadline).toBe(true);
    const claims = await claimsGet(req(`/api/v1/devices/${deviceId}/warranty/claims`, secret), {
      params: { id: deviceId },
    });
    expect((await claims.json()).pagination.total).toBe(1);
  });

  it("escopo, isolamento multi-tenant e revogação", async () => {
    const { deviceId, secret, org } = makeDeviceWithKey();
    // Outra organização: aparelho invisível (404)
    const other = createOrg("Outra Loja", "partner", "outra@exemplo.com.br");
    const { secret: otherSecret } = createApiKey(
      { orgId: other.id, name: "outra", scopes: ["provenance:write", "passport:read"] },
      adminUser(),
    );
    const cross = await checklistGet(
      req(`/api/v1/devices/${deviceId}/provenance/checklist`, otherSecret),
      { params: { id: deviceId } },
    );
    expect(cross.status).toBe(404);
    // Escopo insuficiente: 403
    const { secret: readOnly } = createApiKey(
      { orgId: org.id, name: "leitura", scopes: ["passport:read"] },
      adminUser(),
    );
    const forbidden = await checksPost(
      jsonReq(`/api/v1/devices/${deviceId}/provenance/checks`, readOnly, {
        imei: IMEI,
        source: "anatel",
        status: "sem-restricao",
      }),
      { params: { id: deviceId } },
    );
    expect(forbidden.status).toBe(403);
    expect((await forbidden.json()).error.code).toBe("insufficient_scope");
    // Sem chave: 401; revogada: 401
    const noKey = await checklistGet(
      new Request(`http://localhost/api/v1/devices/${deviceId}/provenance/checklist`),
      { params: { id: deviceId } },
    );
    expect(noKey.status).toBe(401);
    const { record, secret: toRevoke } = createApiKey(
      { orgId: org.id, name: "revogar", scopes: ["passport:read"] },
      adminUser(),
    );
    expect(revokeApiKey(record.id)).toBe(true);
    const revoked = await checklistGet(
      req(`/api/v1/devices/${deviceId}/provenance/checklist`, toRevoke),
      { params: { id: deviceId } },
    );
    expect(revoked.status).toBe(401);
    void secret;
  });

  it("checks/run sem provedor = 501 claro; com provedor fake registra origin=provider", async () => {
    const { deviceId, secret } = makeDeviceWithKey();
    const noProvider = await checksRunPost(
      jsonReq(`/api/v1/devices/${deviceId}/provenance/checks/run`, secret, {
        imei: IMEI,
        source: "anatel",
      }),
      { params: { id: deviceId } },
    );
    expect(noProvider.status).toBe(501);
    const noProviderBody = await noProvider.json();
    expect(noProviderBody.error.code).toBe("provider_not_configured");
    expect(JSON.stringify(noProviderBody.error.details)).toContain("manual-assistido");

    if (!providerUrl) await startProvider();
    providerMode = "ok";
    process.env.IMEI_PROVIDER_URL = providerUrl;
    process.env.IMEI_PROVIDER_API_KEY = "fake-key";
    try {
      const run = await checksRunPost(
        jsonReq(`/api/v1/devices/${deviceId}/provenance/checks/run`, secret, {
          imei: IMEI,
          source: "celular-seguro",
        }),
        { params: { id: deviceId } },
      );
      const runBody = await run.json();
      expect(run.status, JSON.stringify(runBody)).toBe(201);
      expect(runBody.check.origin).toBe("provider");
      expect(runBody.check.providerExternalId).toBe("fake-celular-seguro-1");
    } finally {
      delete process.env.IMEI_PROVIDER_URL;
      delete process.env.IMEI_PROVIDER_API_KEY;
    }
  });

  it("OpenAPI 3.1 cobre todas as rotas v1", () => {
    expect(OPENAPI_V1.openapi).toBe("3.1.0");
    const paths = Object.keys(OPENAPI_V1.paths);
    expect(paths).toHaveLength(13);
    expect(JSON.stringify(OPENAPI_V1)).toContain("provider_not_configured");
    expect(JSON.stringify(OPENAPI_V1)).toContain("bearerApiKey");
  });
});
