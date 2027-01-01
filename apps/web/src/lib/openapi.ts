// OpenAPI 3.1 da API v1 de parceiro, servido em /api/v1/openapi.json.
// Descreve TODAS as rotas v1, auth Bearer por chave com escopos, envelope
// de erro e a verdade sobre consulta de IMEI (sem API oficial pública).
const errorResponse = (description: string) => ({
  description,
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/Error" },
      example: {
        error: { code: "validation_error", message: "Dados inválidos — veja details por campo." },
      },
    },
  },
});

const jsonBody = (schema: unknown, example?: unknown) => ({
  required: true,
  content: { "application/json": { schema, ...(example ? { example } : {}) } },
});

const deviceIdParam = {
  name: "id",
  in: "path",
  required: true,
  schema: { type: "string", format: "uuid" },
  description: "ID do aparelho (da organização da chave ou atribuído a ela)",
};

const idempotencyHeader = {
  name: "Idempotency-Key",
  in: "header",
  required: false,
  schema: { type: "string", maxLength: 200 },
  description:
    "Mesma chave + mesmo corpo = mesma resposta (replay); corpo diferente = 409 idempotency_conflict.",
};

export const OPENAPI_V1 = {
  openapi: "3.1.0",
  info: {
    title: "Desengaveta API v1 — procedência verificável",
    version: "1.0.0",
    description: [
      "API de parceiro do Desengaveta (intermediário neutro: avalia, registra procedência e emite o passaporte; quem vende e garante é a empresa parceira).",
      "",
      "**Consulta de IMEI — leia antes de integrar:** não existe API oficial pública da Anatel (Celular Legal, captcha) nem do Celular Seguro/BNCR (login gov.br). É proibido raspar/contornar captcha ou automatizar login gov.br. Dois caminhos legítimos: (1) registro manual assistido — a parceira consulta no canal oficial e registra via POST /devices/{id}/provenance/checks; (2) provedor externo autorizado/contratado configurado no servidor (IMEI_PROVIDER_URL/API_KEY) via POST .../checks/run — sem configuração, responde 501 provider_not_configured com instruções manuais. Nenhum resultado é inventado.",
      "",
      "Erros seguem { error: { code, message, details? } } com code estável. Toda resposta traz X-Request-Id.",
    ].join("\n"),
  },
  servers: [{ url: "/api/v1", description: "Mesma origem do site" }],
  tags: [
    { name: "IMEI", description: "Validação e consultas registradas" },
    { name: "Passaporte", description: "Checklist, emissão e leitura pública" },
    { name: "Fotos", description: "Upload com remoção de EXIF" },
    { name: "Garantia", description: "Termos, aceite, venda, termo PDF e acionamentos" },
  ],
  paths: {
    "/imei/validate": {
      post: {
        tags: ["IMEI"],
        summary: "Valida formato/Luhn do IMEI (não armazena, não consulta base oficial)",
        security: [],
        requestBody: jsonBody(
          {
            type: "object",
            required: ["imei"],
            properties: { imei: { type: "string", example: "490154203237518" } },
          },
          { imei: "490154203237518" },
        ),
        responses: {
          "200": { description: "Resultado da validação + links oficiais + instruções manuais" },
          "422": errorResponse("Dados inválidos"),
          "429": errorResponse("Rate limit"),
        },
      },
    },
    "/devices/{id}/provenance/checks": {
      parameters: [deviceIdParam],
      post: {
        tags: ["IMEI"],
        summary: "Registra consulta feita manualmente no canal oficial",
        parameters: [idempotencyHeader],
        requestBody: jsonBody(
          {
            type: "object",
            required: ["imei", "source", "status"],
            properties: {
              imei: { type: "string" },
              source: { type: "string", enum: ["anatel", "celular-seguro"] },
              status: {
                type: "string",
                enum: ["sem-restricao", "com-restricao", "inconclusivo"],
              },
              checkedAt: { type: "string", format: "date-time" },
              evidenceUrl: { type: "string", format: "uri" },
              evidencePhotoId: { type: "string", format: "uuid" },
              note: { type: "string", maxLength: 500 },
            },
          },
          { imei: "490154203237518", source: "anatel", status: "sem-restricao" },
        ),
        responses: {
          "201": { description: "Consulta registrada + checklist atualizado" },
          "401": errorResponse("Chave ausente/inválida/revogada"),
          "403": errorResponse("Sem escopo provenance:write"),
          "404": errorResponse("Aparelho não encontrado (ou de outra organização)"),
          "409": errorResponse("Idempotency-Key reusada com corpo diferente"),
          "422": errorResponse("Validação/domínio (ex.: IMEI de outro aparelho)"),
        },
      },
      get: {
        tags: ["IMEI"],
        summary: "Lista consultas registradas do aparelho (paginado)",
        responses: { "200": { description: "Página de consultas" } },
      },
    },
    "/devices/{id}/provenance/checks/run": {
      parameters: [deviceIdParam],
      post: {
        tags: ["IMEI"],
        summary: "Executa consulta no provedor externo contratado (se configurado)",
        description:
          "Sem IMEI_PROVIDER_URL/API_KEY no servidor: 501 provider_not_configured + instruções do registro manual. Com provedor: chama, valida o contrato e registra com origin=provider.",
        parameters: [idempotencyHeader],
        requestBody: jsonBody({
          type: "object",
          required: ["imei", "source"],
          properties: {
            imei: { type: "string" },
            source: { type: "string", enum: ["anatel", "celular-seguro"] },
          },
        }),
        responses: {
          "201": { description: "Consulta do provedor registrada + checklist" },
          "501": errorResponse("provider_not_configured — use o registro manual"),
          "502": errorResponse("provider_timeout / provider_error / provider_invalid_response"),
        },
      },
    },
    "/devices/{id}/provenance/checklist": {
      parameters: [deviceIdParam],
      get: {
        tags: ["Passaporte"],
        summary: "Checklist do selo (itens, faltantes legíveis)",
        responses: { "200": { description: "Checklist completo/incompleto" } },
      },
    },
    "/devices/{id}/passport": {
      parameters: [deviceIdParam],
      post: {
        tags: ["Passaporte"],
        summary: "Emite o passaporte (só com checklist completo, incl. aceite da garantia)",
        parameters: [idempotencyHeader],
        responses: {
          "201": { description: "Passaporte emitido (código, hash, URLs) + DTO público" },
          "422": errorResponse("seal_checklist_incomplete com details.missing"),
        },
      },
    },
    "/passports/{codigo}": {
      parameters: [
        { name: "codigo", in: "path", required: true, schema: { type: "string" } },
      ],
      get: {
        tags: ["Passaporte"],
        summary: "Passaporte público por código, sem PII",
        security: [],
        responses: {
          "200": { description: "DTO público do passaporte" },
          "404": errorResponse("Passaporte não encontrado"),
        },
      },
    },
    "/devices/{id}/photos": {
      parameters: [deviceIdParam],
      post: {
        tags: ["Fotos"],
        summary: "Upload de foto (multipart) com remoção de EXIF no servidor",
        description:
          "Campos: file (JPEG/PNG/WebP, conferido por magic bytes) e category (frente|verso|bordas|tela-ligada|imei|evidencia-consulta|outro). EXIF/GPS removidos antes de gravar; resposta traz sha256 do arquivo limpo.",
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                required: ["file", "category"],
                properties: {
                  file: { type: "string", format: "binary" },
                  category: {
                    type: "string",
                    enum: ["frente", "verso", "bordas", "tela-ligada", "imei", "evidencia-consulta", "outro"],
                  },
                },
              },
            },
          },
        },
        responses: {
          "201": { description: "Foto gravada (limpa) + checklist" },
          "413": errorResponse("Acima do limite de tamanho"),
          "415": errorResponse("Formato não aceito (magic bytes)"),
          "422": errorResponse("Categoria/arquivo inválido ou limite de fotos"),
        },
      },
      get: {
        tags: ["Fotos"],
        summary: "Lista fotos do aparelho (paginado)",
        responses: { "200": { description: "Página de fotos" } },
      },
    },
    "/photos/{id}": {
      parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
      get: {
        tags: ["Fotos"],
        summary: "Serve a foto já sem EXIF (ETag = sha256, cache imutável)",
        security: [],
        responses: {
          "200": {
            description: "Bytes da imagem limpa",
            content: { "image/jpeg": {}, "image/png": {}, "image/webp": {} },
          },
          "304": { description: "Não modificada (If-None-Match)" },
          "404": errorResponse("Foto não encontrada"),
        },
      },
    },
    "/warranty/terms": {
      get: {
        tags: ["Garantia"],
        summary: "Termos vigentes da garantia do selo (versão + hash + cláusulas)",
        security: [],
        responses: { "200": { description: "Termos + disclaimer de modelo/revisão jurídica" } },
      },
    },
    "/devices/{id}/warranty/accept": {
      parameters: [deviceIdParam],
      post: {
        tags: ["Garantia"],
        summary: "Aceite imutável dos termos vigentes pela vendedora parceira",
        parameters: [idempotencyHeader],
        requestBody: jsonBody({
          type: "object",
          properties: { termsVersion: { type: "string", example: "1.0.0-modelo" } },
        }),
        responses: {
          "201": { description: "Aceite registrado + checklist" },
          "422": errorResponse("Versão de termos desatualizada"),
        },
      },
    },
    "/devices/{id}/warranty/sale": {
      parameters: [deviceIdParam],
      post: {
        tags: ["Garantia"],
        summary: "Registra a venda e calcula prazos (7 dias / 12 meses)",
        parameters: [idempotencyHeader],
        requestBody: jsonBody({
          type: "object",
          properties: { soldAt: { type: "string", format: "date-time" } },
        }),
        responses: {
          "201": { description: "Venda com regretEndsAt e warrantyEndsAt" },
          "422": errorResponse("Sem aceite prévio ou venda já registrada"),
        },
      },
    },
    "/devices/{id}/warranty/term": {
      parameters: [deviceIdParam],
      get: {
        tags: ["Garantia"],
        summary: "Termo de garantia em PDF do aparelho",
        responses: {
          "200": {
            description: "PDF do termo (cláusulas, prazos, QR do passaporte)",
            content: { "application/pdf": {} },
          },
        },
      },
    },
    "/devices/{id}/warranty/claims": {
      parameters: [deviceIdParam],
      post: {
        tags: ["Garantia"],
        summary: "Abre acionamento (arrependimento ou garantia técnica)",
        parameters: [idempotencyHeader],
        requestBody: jsonBody(
          {
            type: "object",
            required: ["kind", "description"],
            properties: {
              kind: { type: "string", enum: ["arrependimento", "garantia-tecnica"] },
              description: { type: "string", maxLength: 2000 },
            },
          },
          { kind: "garantia-tecnica", description: "Alto-falante parou de funcionar." },
        ),
        responses: {
          "201": { description: "Claim aberto com withinDeadline calculado" },
          "422": errorResponse("Sem venda registrada"),
        },
      },
      get: {
        tags: ["Garantia"],
        summary: "Lista acionamentos (paginado)",
        responses: { "200": { description: "Página de claims" } },
      },
      patch: {
        tags: ["Garantia"],
        summary: "Atualiza status/resolução do acionamento",
        requestBody: jsonBody({
          type: "object",
          required: ["claimId", "status"],
          properties: {
            claimId: { type: "string", format: "uuid" },
            status: {
              type: "string",
              enum: ["aberto", "em-atendimento", "resolvido", "negado", "cancelado"],
            },
            resolution: { type: "string", maxLength: 2000 },
          },
        }),
        responses: { "200": { description: "Claim atualizado" } },
      },
    },
  },
  components: {
    securitySchemes: {
      bearerApiKey: {
        type: "http",
        scheme: "bearer",
        description:
          "Chave de API da organização parceira (dg_live_...), criada pelo admin em POST /api/admin/api-keys. Escopos: provenance:write, photos:write, warranty:write, passport:read.",
      },
    },
    schemas: {
      Error: {
        type: "object",
        required: ["error"],
        properties: {
          error: {
            type: "object",
            required: ["code", "message"],
            properties: {
              code: {
                type: "string",
                description:
                  "Código estável: unauthorized, insufficient_scope, not_found, validation_error, invalid_json, idempotency_conflict, rate_limited, payload_too_large, unsupported_media_type, invalid_image, seal_checklist_incomplete, provider_not_configured, provider_timeout, provider_error, provider_invalid_response, provider_unreachable, unprocessable.",
              },
              message: { type: "string" },
              details: {},
            },
          },
        },
      },
    },
  },
  security: [{ bearerApiKey: [] }],
} as const;
