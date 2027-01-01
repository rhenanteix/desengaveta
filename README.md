<div align="center">
  <img src="apps/web/public/brand/logo.png" alt="Desengaveta — Dê vida ao que está guardado" width="640" />

# Celular parado. Potencial em movimento.

**Infraestrutura aberta para o próximo ciclo dos celulares.**

Entrada de lotes · Avaliação padronizada · Cotação transparente · Recompra rastreável

[Conheça o produto](#o-produto) · [Execute localmente](#comece-por-aqui) · [Documentação](#documentação) · [Contribua](CONTRIBUTING.md)

![Status: MVP em validação](https://img.shields.io/badge/status-MVP_em_valida%C3%A7%C3%A3o-628651?style=flat-square)
![Código: Apache 2.0](https://img.shields.io/badge/c%C3%B3digo-Apache_2.0-183e35?style=flat-square)
![Especificação: CC BY 4.0](https://img.shields.io/badge/spec-CC_BY_4.0-c98a4b?style=flat-square)
</div>

---

## O produto

O **Desengaveta** é um projeto brasileiro open source para organizar o caminho entre um celular parado e sua próxima vida. Conectamos a entrada de lotes, a avaliação técnica e a decisão de recompra em um fluxo com critérios e custos explícitos.

Nosso foco são **operações de recompra e revenda de seminovos**, empresas com frotas de celulares e parceiros de vistoria. O simulador também permite que consumidores explorem uma cotação e entrem na lista de espera.

**Aferi** é o nome de trabalho da tecnologia B2B do Desengaveta. As duas marcas são configuradas em [`data/brands.json`](data/brands.json).

| Camada           | O que faz                                                                  | Onde conhecer                            |
| :--------------- | :------------------------------------------------------------------------- | :--------------------------------------- |
| **Aferi Spec**   | Critérios abertos de grading, de G1 a G5, e estrutura dos laudos           | [Especificação](packages/spec/README.md) |
| **Aferi Engine** | Cotação com composição de custos e comparação entre declarado e constatado | [Motor](packages/engine/README.md)       |
| **Aferi Lotes**  | Jornada do lote, da importação ao acerto e certificado                     | [Workflow](packages/workflow/README.md)  |

## Uma operação, de ponta a ponta

```mermaid
flowchart LR
    A[Importação CSV] --> B[Pré-avaliação]
    B --> C[Aceite e coleta]
    C --> D[Recebimento e vistoria]
    D --> E[Proposta e decisão]
    E --> F[Acerto e certificado]
```

- **Empresa:** envia aparelhos, acompanha propostas e decide sobre o lote.
- **Parceiro técnico:** registra a vistoria, fotos e confirmação de apagamento.
- **Comprador:** consulta lotes disponíveis e registra propostas.
- **Administração:** coordena a operação, atribui parceiros e registra o acerto.

O certificado documenta o registro do apagamento informado na vistoria e permite verificação pública. Ele não executa o apagamento do aparelho.

**Procedência verificável:** cada aparelho pode ganhar um passaporte digital (`/passaporte/[código]`, via QR) com as consultas oficiais de IMEI registradas (Anatel Celular Legal + Celular Seguro/BNCR — consulta manual, sem API pública), laudo, fotos reais, bateria, reparos, timeline e hash. A página pública `/procedencia` ensina o cliente a consultar o IMEI ele mesmo (`*#06#`). A Desengaveta avalia e emite o selo; quem vende é a empresa parceira, e o selo exige dela a garantia configurada em [`data/trust-policy.json`](data/trust-policy.json). Detalhes e limites: [docs/procedencia-verificavel.md](docs/procedencia-verificavel.md).

**API v1 de parceiro:** a procedência também é disponibilizada via API (`/api/v1`, OpenAPI em `/api/v1/openapi.json`, página em `/documentacao/api`): chaves por organização com escopos e isolamento, registro manual assistido de consulta IMEI + adaptador para provedor externo contratado (sem API oficial pública — sem configuração, 501 claro), upload de fotos com remoção de EXIF no servidor, emissão de passaporte e garantia no papel (termos versionados, aceite registrado, termo PDF, prazos e acionamentos). Guia com curl: [docs/api-v1.md](docs/api-v1.md).

> **Estado atual:** MVP em validação local. O app usa um store em memória; reiniciar o servidor perde os dados. As integrações externas são simuladas, e coleta e pagamento são registrados manualmente. O pacote de banco existe, mas sua conexão ao app ainda é uma etapa de produção. Veja [status e próximos passos](docs/STATUS.md).
>
> **Preços de demonstração:** `data/prices.sample.json` contém valores fictícios. Mantenha `PRICE_DATA_VERIFIED=false` até substituir e verificar a base. A prévia da landing também é ilustrativa, sem métricas de clientes reais.

## Comece por aqui

### Pré-requisitos

- Node.js **20 ou superior** (veja [`.nvmrc`](.nvmrc)).
- pnpm **9.15.0**, definido no `packageManager` do projeto.
- Docker apenas para experimentar a infraestrutura local de banco e storage.

### Aplicação web

```bash
pnpm install
cp .env.example apps/web/.env.local
pnpm dev
```

Abra **[localhost:3000](http://localhost:3000)**. O script prepara os pacotes internos antes de iniciar o Next.js. Ajuste o segredo de desenvolvimento no arquivo de ambiente e nunca versione credenciais reais.

| Rota                                               | Experiência                                                        |
| :------------------------------------------------- | :----------------------------------------------------------------- |
| `/`                                                | Landing B2B, apresentação da plataforma e formulários de interesse |
| `/simulador`                                       | Cotação de exemplo com composição dos custos                       |
| `/empresas`                                        | Entrada para empresas com lotes e frotas                           |
| `/login`                                           | Acesso aos portais por link mágico                                 |
| `/empresa` · `/parceiro` · `/comprador` · `/admin` | Portais por papel                                                  |
| `/verificar/[codigo]`                              | Verificação pública de um certificado pelo código                  |

### Demonstração e infraestrutura opcional

```bash
# Demonstração do fluxo B2B pelo terminal
pnpm demo

# Postgres + MinIO locais (não substituem o store em memória do app)
pnpm db:up
pnpm db:migrate
pnpm db:seed
```

Consulte [o pacote de banco](packages/db/README.md) e [os provedores de integração](packages/integrations/README.md) para detalhes de configuração.

## Desenvolvimento

| Comando                                    | Finalidade                                  |
| :----------------------------------------- | :------------------------------------------ |
| `pnpm dev`                                 | Iniciar a aplicação web                     |
| `pnpm build`                               | Compilar os pacotes e a aplicação           |
| `pnpm lint`                                | Executar ESLint                             |
| `pnpm typecheck`                           | Verificar os tipos do workspace             |
| `pnpm --filter @desengaveta/web typecheck` | Verificar os tipos da aplicação web         |
| `pnpm test`                                | Executar testes unitários com Vitest        |
| `pnpm test:e2e`                            | Executar fluxos de navegador com Playwright |
| `pnpm format`                              | Formatar o repositório com Prettier         |

Para preparar o navegador dos testes: `pnpm exec playwright install chromium`. Os testes end-to-end iniciam o servidor local automaticamente e cobrem simulador, leads e fluxo B2B.

```text
apps/web/              Next.js · landing, simulador, APIs e portais
packages/spec/         Schemas versionados, tipos e validadores
packages/engine/       Motor de cotação e comparação de avaliações
packages/workflow/     Máquinas de estados de lotes e aparelhos
packages/integrations/ Contratos e provedores simulados
packages/db/           Schema Drizzle, migrações e seeds
data/                  Marcas, preços e configurações de exemplo
docs/                  Especificação, decisões e material de lançamento
tests/e2e/             Fluxos completos com Playwright
```

## Identidade e experiência

<div align="center">
  <img src="apps/web/public/brand/mascot.png" alt="Mascote Desengaveta: uma gaveta sorridente acolhendo um celular" width="240" />

**Bom demais para ficar na gaveta.**

Nosso mascote traduz o propósito: acolher a tecnologia parada e abrir espaço para um novo ciclo.
</div>

A landing combina fundo claro, verde profundo, tons naturais e uma prévia visual da plataforma. As animações de entrada e as microinterações respeitam `prefers-reduced-motion`. A navegação tem versão móvel, acesso por teclado e atalho para o conteúdo. Logo e mascote ficam em [`apps/web/public/brand`](apps/web/public/brand).

## Documentação

| Guia                                        | Conteúdo                                   |
| :------------------------------------------ | :----------------------------------------- |
| [Status do projeto](docs/STATUS.md)         | Entregas, limites e próximos passos        |
| [Decisões de arquitetura](docs/decisions)   | Contexto e escolhas técnicas               |
| [Especificação](docs/spec)                  | Critérios e documentação do padrão         |
| [Dados de preço](docs/price-data.md)        | Como contribuir com uma base verificável   |
| [Procedência verificável](docs/procedencia-verificavel.md) | Selo, passaporte, consultas oficiais e limites |
| [API v1 de parceiro](docs/api-v1.md) | Chaves/escopos, IMEI, fotos sem EXIF, passaporte e garantia via API |
| [Retenção de dados](docs/retention-lgpd.md) | Modelo de política e requisitos de revisão |
| [Material de lançamento](docs/launch)       | Materiais de apresentação                  |

## Contribua

Comece pelo [guia de contribuição](CONTRIBUTING.md) e pelo [código de conduta](CODE_OF_CONDUCT.md). Dados de preço, critérios de avaliação, melhorias de acessibilidade e integrações são caminhos para participar. Os commits seguem Conventional Commits.

Para relatar vulnerabilidades, consulte a [política de segurança](SECURITY.md).

## Licenças

- **Código:** [Apache-2.0](LICENSE).
- **Documentação da especificação:** [CC BY 4.0](packages/spec/README.md).
- Textos jurídicos, fiscais e de certificação são modelos sujeitos a revisão profissional; não constituem afirmação de conformidade.

---

<details>
<summary>About this project · English</summary>

Desengaveta is a Brazilian open-source project for used-phone trade-in and buyback operations. Aferi combines an open grading standard, a transparent pricing engine and a B2B lot workflow. The current MVP runs with in-memory operational data, sample prices and mock integrations. It is intended for local demonstration and validation, not a production-ready commercial operation.

</details>
