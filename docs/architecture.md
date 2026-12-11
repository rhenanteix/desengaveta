# Arquitetura — Desengaveta / Aferi

## Visão

O Desengaveta é um monorepo TypeScript (Node 20+, pnpm workspaces) com uma
aplicação Next.js (App Router) e pacotes de domínio puros. A tese de produto
é neutralidade + dado: o padrão aberto de grading (Aferi Spec), o motor de
cotação transparente (Aferi Engine) e a captação B2B de lotes (Aferi Lotes)
não dependem de nenhuma empresa específica.

```
apps/web ──> packages/spec        (schemas + tipos + validadores)
         ──> packages/engine     (cotação, puro)
         ──> packages/workflow   (máquinas de estados, puro)
         ──> packages/integrations (interfaces + mocks)
         ──> packages/db         (Drizzle + Postgres)
```

## Fronteiras limpas

| Camada | Depende de | Não depende de |
| --- | --- | --- |
| `packages/spec` | Zod / JSON Schema | framework, banco, HTTP |
| `packages/engine` | `packages/spec`, dados de preço | framework, banco, HTTP |
| `packages/workflow` | nada (tipos próprios) | framework, banco, HTTP |
| `packages/integrations` | interfaces próprias | provedores reais (só mocks por padrão) |
| `packages/db` | Drizzle, `pg` | regras de negócio |
| `apps/web` | todos os pacotes acima | provedores externos obrigatórios |

Regra: **domínio puro e testável**. Motor de preço e máquina de estados são
pacotes independentes, sem dependência de framework, banco ou HTTP. Isso
permite testar regras de negócio com Vitest sem subir nada.

## Preço é configuração, nunca código

Nenhum valor de preço ou percentual é hardcoded no motor. Tudo vem de
arquivos/tabelas versionados:

- `data/prices.sample.json` — tabela de preços de exemplo (`"source": "sample"`).
- `data/pricing-config.sample.json` — curva de depreciação, fatores por grade,
  custos, alíquotas, margem, piso de oferta, largura da faixa.
- `pricing_configs` (banco) — versões da configuração, com `is_active`.

Mudar um preço é editar um arquivo versionado e abrir PR — nunca um deploy
de código às pressas. Ver `docs/price-data.md` e o ADR
`docs/decisions/0002-preco-e-configuracao.md`.

## Multi-tenant desde o início

Toda entidade de negócio pertence a uma organização (`org_id`):

- Tipos: `company` (empresa vendedora), `partner` (parceiro técnico),
  `buyer` (recondicionador), `platform` (operador/admin).
- Papéis por membership: `owner`, `admin`, `member`, `inspector`, `viewer`.
- O isolamento é aplicado **na camada de acesso a dados**: toda consulta de
  negócio é filtrada por `org_id`, e testes de integração provam que uma
  organização nunca lê dados de outra.
- Rotas: `/empresa`, `/parceiro`, `/comprador`, `/admin` e a pública
  `/verificar/[codigo]` (que não expõe dados pessoais).

## Máquinas de estados e eventos append-only

Lote e aparelho têm máquinas de estados explícitas com guardas e ações por
papel (ver `docs/state-machines.md` e `packages/workflow`).

Todo evento guarda quem, quando, estado anterior, novo estado e payload, na
tabela `events` — **append-only**: a aplicação nunca faz UPDATE nem DELETE
nela. O histórico de eventos é a fonte de auditoria do fluxo (cadeia de
custódia, aceite da pré-avaliação, vistoria, proposta, acerto). A tabela
`audit_log` registra ações administrativas fora das máquinas de estados.

## Integrações atrás de interfaces

Nada externo é obrigatório para rodar. Cada integração é uma interface com
implementação mock/manual por padrão (ver `docs/integrations.md`):

- `ImeiChecker` — mock que valida Luhn e simula estados.
- `PaymentProvider` — manual (admin registra pagamento com referência e data).
- `LogisticsProvider` — manual (coleta agendada e lacre registrados pelo admin).
- `Notifier` — console em dev, Resend quando configurado.
- `FileStorage` — S3-compatível (MinIO local via docker-compose).

Um provedor real é um novo plugin que implementa a interface — sem tocar no
domínio.

## LGPD por desenho

- Consentimento explícito nos formulários, com texto, versão e data/hora
  registrados (`leads.consent_text`, `consent_version`, `consented_at`).
- IMEI e fotos de aparelhos são tratados como dados pessoais.
- Prazos de retenção configuráveis (`RETENTION_DAYS`, padrão 365) com job de
  limpeza.
- Exportação e exclusão de dados do titular (endpoint de exclusão de lead;
  exclusão de dados de lote por processo documentado).
- Minimização de dados: formulários pedem só o necessário.
- **Requer revisão jurídica** — nada aqui afirma conformidade legal. Ver
  `docs/retention-lgpd.md`.

## Escalabilidade

Escalável por fronteiras limpas, não por infraestrutura pesada: Postgres
gerenciado, app serverless/containers simples, sem Kubernetes. O domínio puro
permite extrair serviços depois sem reescrever regras; o storage S3 e o
banco Postgres são os únicos componentes com estado.

## Decisões registradas

ADRs em `docs/decisions/` (um por decisão, formato curto: contexto, decisão,
consequências).
