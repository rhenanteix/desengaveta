# Modelo de dados — Desengaveta / Aferi

Fonte de verdade: `packages/db/src/schema.ts` (Drizzle) e
`packages/db/migrations/0001_init.sql`. Este documento explica as entidades e
os relacionamentos; em caso de divergência, vale o schema.

## Entidades

### Tenancy e identidade

| Tabela | Campos principais | Relacionamentos |
| --- | --- | --- |
| `organizations` | `id`, `type` (company\|partner\|buyer\|platform), `name`, `document` | — |
| `users` | `id`, `email`, `name` | — |
| `memberships` | `user_id`, `org_id`, `role` (owner\|admin\|member\|inspector\|viewer) | user ↔ org (único por par) |

### Lotes e aparelhos

| Tabela | Campos principais | Relacionamentos |
| --- | --- | --- |
| `lots` | `org_id`, `partner_org_id`, `buyer_org_id`, `status`, `title`, `seal_number`, `collection_scheduled_at` | pertence a `organizations` |
| `devices` | `lot_id`, `org_id`, `imei`, `brand`, `model`, `storage_gb`, `acquired_year`, `asset_tag`, `cost_center`, `status` | pertence a `lots` e a `organizations` |
| `device_declarations` | `device_id`, `org_id`, `declared_grade`, `accessories`, `mdm_status`, `answers` | pertence a `devices` |

### Vistoria, cotação, proposta, acerto

| Tabela | Campos principais | Relacionamentos |
| --- | --- | --- |
| `inspections` | `device_id`, `org_id`, `inspector_id`, `report` (JSON, schema Aferi Spec), `inspected_grade`, `data_wiped`, `is_final`, `content_hash` | pertence a `devices` |
| `inspection_photos` | `inspection_id`, `org_id`, `storage_key`, `label` | pertence a `inspections` |
| `quotes` | `device_id`, `org_id`, `kind` (prequote\|final), `pricing_config_version`, `breakdown` (JSON) | pertence a `devices` |
| `proposals` | `lot_id`, `org_id`, `status`, `items` (JSON) | pertence a `lots` |
| `settlements` | `lot_id`, `org_id`, `estimated_total`, `final_total`, `platform_fee`, `net_total`, `payment_reference`, `paid_at` | pertence a `lots` |
| `certificates` | `device_id`, `lot_id`, `org_id`, `code` (único), `hash`, `qr_url`, `kind` | pertence a `devices` |
| `destinations` | `device_id`, `org_id`, `kind` (resale\|parts\|recycling), `buyer_org_id`, `bid_amount` | pertence a `devices` |

### Eventos, auditoria, leads, configuração

| Tabela | Campos principais | Relacionamentos |
| --- | --- | --- |
| `events` | `entity_type`, `entity_id`, `actor_id`, `actor_role`, `org_id`, `from_state`, `to_state`, `payload` (JSON), `created_at` | **append-only** |
| `audit_log` | `org_id`, `actor_id`, `action`, `target_type`, `target_id`, `payload` | — |
| `leads` | `type` (waitlist\|b2b), `name`, `email`, `whatsapp`, `device_model`, `company`, `role`, `phone`, `quantity`, `device_type`, `notes`, `consent_text`, `consent_version`, `consented_at`, `honeypot` | — |
| `pricing_configs` | `version` (única), `payload` (JSON), `is_active` | — |

## Relacionamentos (resumo)

```
organizations 1──* memberships *──1 users
organizations 1──* lots 1──* devices 1──1 device_declarations
devices 1──* inspections 1──* inspection_photos
devices 1──* quotes
lots 1──* proposals
lots 1──* settlements
devices 1──* certificates
devices 1──* destinations
organizations 1──* events (por org_id, em toda entidade)
```

## Índices

Toda tabela de negócio tem índice por `org_id` (isolamento multi-tenant) e
por chave de consulta frequente (`lot_id`, `device_id`, `status`, `email`,
`code` de certificado). Ver `migrations/0001_init.sql`.

## Regras de integridade

- `certificates.code` é único: é o código público de verificação
  (`/verificar/[codigo]`).
- `memberships` é única por par (usuário, organização).
- `pricing_configs.version` é única; só uma versão é `is_active` por vez
  (garantido pela aplicação).
- `inspections.is_final = true` torna o laudo imutável: a aplicação rejeita
  edições posteriores (o laudo finalizado gera JSON validado + PDF).
- `events` nunca recebe UPDATE/DELETE (convenção de aplicação).

## Dados de calibração (o ativo de dados)

Para cada aparelho, o fluxo guarda grade declarada, grade constatada e delta
de preço (`device_declarations.declared_grade` ×
`inspections.inspected_grade` × `quotes.breakdown`). O painel do admin agrega
divergência média, taxa de aceite da proposta final, tempo por etapa e custo
de vistoria por aparelho, com exportação CSV. Modele novas análises sobre
essas três colunas, sem criar tabelas paralelas.
