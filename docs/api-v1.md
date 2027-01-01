# API v1 de parceiro — procedência verificável

API externa para empresas parceiras disponibilizarem o selo Desengaveta nos
seus sistemas: consulta de IMEI registrada, fotos sem EXIF, passaporte
digital e garantia no papel. Especificação máquina: `GET /api/v1/openapi.json`
(OpenAPI 3.1). Página humana: `/documentacao/api`.

A Desengaveta é **intermediário neutro**: avalia, registra a procedência e
emite o passaporte. Quem vende e responde pela garantia é a **empresa
vendedora parceira**.

## A verdade sobre consulta de IMEI (leia antes)

**Não existe API oficial pública** da Anatel (Celular Legal, com captcha)
nem do Celular Seguro/BNCR (login gov.br). Raspar, contornar captcha ou
automatizar login gov.br é proibido e não é feito aqui. Os dois caminhos
legítimos:

1. **Provedor manual assistido (funciona hoje)** — a parceira consulta no
   canal oficial e registra fonte/status/data/evidência:
   `POST /api/v1/devices/{id}/provenance/checks`.
2. **Provedor externo autorizado/contratado** — adaptador HTTP genérico
   configurado por env (`IMEI_PROVIDER_URL`, `IMEI_PROVIDER_API_KEY`,
   `IMEI_PROVIDER_TIMEOUT_MS`) para um serviço com acesso legítimo às
   bases, contratado pela Desengaveta. Sem configuração,
   `POST .../checks/run` responde **501 `provider_not_configured`** com as
   instruções manuais. Nenhum resultado é inventado, nunca.

Contrato esperado do provedor externo:

```http
POST {IMEI_PROVIDER_URL}
Authorization: Bearer {IMEI_PROVIDER_API_KEY}
Content-Type: application/json

{ "imei": "490154203237518", "source": "anatel" }
```

```json
{
  "status": "sem-restricao",
  "checkedAt": "2027-01-01T20:00:00.000Z",
  "externalId": "prov-123",
  "note": "opcional"
}
```

`status` ∈ `sem-restricao | com-restricao | inconclusivo`;
`source` ∈ `anatel | celular-seguro`. Timeout, HTTP de erro ou resposta
fora do contrato → erro tratado (`provider_timeout`, `provider_error`,
`provider_invalid_response`, 502) e **nada é registrado**.

## Autenticação, escopos e isolamento

Chaves são criadas pelo admin logado (`POST /api/admin/api-keys`, segredo
exibido uma vez, guardado só como hash SHA-256; `GET` lista sem segredo;
`DELETE /api/admin/api-keys/{id}` revoga). Na v1:

```http
Authorization: Bearer dg_live_...
```

Escopos: `provenance:write`, `photos:write`, `warranty:write`,
`passport:read`. A chave pertence a uma organização e só acessa aparelhos
de lotes dela ou atribuídos a ela — aparelho de outra organização responde
404. Rate limit por chave (300/min) e por IP. Toda resposta traz
`X-Request-Id`. Erros: `{ "error": { "code", "message", "details?" } }`
com `code` estável.

POSTs que criam registro aceitam `Idempotency-Key`: mesma chave + mesmo
corpo devolve a mesma resposta (`Idempotency-Replayed: true`); corpo
diferente → 409 `idempotency_conflict`. Listagens aceitam
`?page=&pageSize=` (máx. 100).

## Fluxo completo (curl)

```bash
BASE=http://localhost:3000
KEY=dg_live_...        # chave da organização parceira
DEVICE=<uuid-do-aparelho>

# 1. Validar IMEI (público, não armazena)
curl -X POST "$BASE/api/v1/imei/validate" -H 'Content-Type: application/json' \
  -d '{"imei":"490154203237518"}'

# 2. Subir fotos reais + foto do IMEI + evidência (EXIF removido no servidor)
curl -X POST "$BASE/api/v1/devices/$DEVICE/photos" \
  -H "Authorization: Bearer $KEY" \
  -F category=frente -F file=@frente.jpg
curl -X POST "$BASE/api/v1/devices/$DEVICE/photos" \
  -H "Authorization: Bearer $KEY" \
  -F category=imei -F file=@imei-na-tela.jpg
curl -X POST "$BASE/api/v1/devices/$DEVICE/photos" \
  -H "Authorization: Bearer $KEY" \
  -F category=evidencia-consulta -F file=@print-anatel.png
# -> { photo: { id, url, sha256, ... }, exifRemoved, checklist }

# 3. Registrar as consultas feitas nos canais oficiais (manual assistido)
curl -X POST "$BASE/api/v1/devices/$DEVICE/provenance/checks" \
  -H "Authorization: Bearer $KEY" -H 'Content-Type: application/json' \
  -H 'Idempotency-Key: anatel-001' \
  -d '{"imei":"490154203237518","source":"anatel","status":"sem-restricao","evidencePhotoId":"<id-da-foto>"}'
curl -X POST "$BASE/api/v1/devices/$DEVICE/provenance/checks" \
  -H "Authorization: Bearer $KEY" -H 'Content-Type: application/json' \
  -d '{"imei":"490154203237518","source":"celular-seguro","status":"sem-restricao"}'

#    ...ou, com provedor contratado configurado:
curl -X POST "$BASE/api/v1/devices/$DEVICE/provenance/checks/run" \
  -H "Authorization: Bearer $KEY" -H 'Content-Type: application/json' \
  -d '{"imei":"490154203237518","source":"anatel"}'
#    sem provedor: 501 provider_not_configured + instruções manuais

# 4. Aceitar os termos de garantia vigentes (exigido para o selo)
curl "$BASE/api/v1/warranty/terms"
curl -X POST "$BASE/api/v1/devices/$DEVICE/warranty/accept" \
  -H "Authorization: Bearer $KEY" -H 'Content-Type: application/json' \
  -d '{"termsVersion":"1.0.0-modelo"}'

# 5. Checklist e emissão do passaporte
curl "$BASE/api/v1/devices/$DEVICE/provenance/checklist" -H "Authorization: Bearer $KEY"
curl -X POST "$BASE/api/v1/devices/$DEVICE/passport" -H "Authorization: Bearer $KEY"
# -> { passport: { code, hash, url, apiUrl }, public: {...} }

# 6. Passaporte público (sem chave, sem PII)
curl "$BASE/api/v1/passports/DG-XXXXXXXXXX"

# 7. Venda, termo em PDF e acionamento
curl -X POST "$BASE/api/v1/devices/$DEVICE/warranty/sale" \
  -H "Authorization: Bearer $KEY" -H 'Content-Type: application/json' -d '{}'
# -> { sale: { soldAt, regretEndsAt (+7d), warrantyEndsAt (+12m) } }
curl "$BASE/api/v1/devices/$DEVICE/warranty/term" \
  -H "Authorization: Bearer $KEY" -o termo-garantia.pdf
curl -X POST "$BASE/api/v1/devices/$DEVICE/warranty/claims" \
  -H "Authorization: Bearer $KEY" -H 'Content-Type: application/json' \
  -d '{"kind":"garantia-tecnica","description":"Alto-falante parou."}'
curl "$BASE/api/v1/devices/$DEVICE/warranty/claims" -H "Authorization: Bearer $KEY"
```

## Fotos

`POST /devices/{id}/photos` (multipart: `file` + `category` ∈
`frente|verso|bordas|tela-ligada|imei|evidencia-consulta|outro`).
Validação por **magic bytes** (JPEG/PNG/WebP), limite de tamanho
(`PHOTO_MAX_MB`, padrão 10) e de quantidade (24/aparelho). O servidor
**remove EXIF/metadados antes de gravar** (JPEG: APP1/APP13/COM; PNG:
eXIf/tEXt/iTXt/zTXt/tIME; WebP: EXIF/XMP) e registra o SHA-256 do arquivo
limpo. Storage atrás de interface: disco local (`.data/uploads`, fora do
git) por padrão; `PHOTO_STORAGE=s3` usa S3-compatível por env (SigV4 sem
SDK — **implementado, não validado contra serviço real**; validar contra o
bucket contratado antes de ligar). `GET /api/v1/photos/{id}` serve a foto
limpa com ETag e cache imutável. Fotos enviadas contam para o checklist
(fotos reais e foto do IMEI); URL antiga no laudo continua aceita.

## Garantia no papel

Termos versionados em `data/warranty-terms.json` (versão + hash SHA-256
em `GET /api/v1/warranty/terms`): 12 meses de garantia técnica + 7 dias de
arrependimento, obrigações da vendedora, exclusões e como acionar.
**Texto modelo — requer revisão jurídica** antes de uso comercial; o
disclaimer acompanha API e PDF. Decisão: **o selo só emite com aceite
vigente registrado** (quem/quando/IP/user-agent/hash, imutável). A venda
registrada calcula `regretEndsAt` e `warrantyEndsAt`; claims registram
`withinDeadline` e têm ciclo aberto → em-atendimento → resolvido/negado.

## Limites honestos

- Provedor de IMEI: adaptador pronto, **sem contrato real** — hoje o
  caminho funcional é o manual assistido.
- S3: implementado, **sem validação contra serviço real** neste ambiente.
- Termos de garantia: **modelo sem revisão de advogado**.
- Persistência: store em memória + snapshot Postgres (assume 1 instância).
- Deploy/domínio: ainda não feito.
