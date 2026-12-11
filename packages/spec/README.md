# @desengaveta/spec — Aferi Spec v0.1.0

Padrão aberto de grading de celulares usados: JSON Schemas versionados
(draft 2020-12), tipos TypeScript, critérios objetivos por área e validadores.

- Escala de 5 grades: **G1 (como novo) a G5 (para peças)**. A grade do aparelho
  é a pior grade entre as áreas avaliadas.
- Áreas: tela, traseira/bordas, câmeras, bateria, funcionalidades, acessórios,
  bloqueios, IMEI, peças trocadas e dano por líquido.
- Critérios definidos com palavras próprias do projeto. O mapeamento para
  padrões externos vive em `docs/spec/` e precisa de revisão humana antes de
  qualquer reuso (TODO registrado lá).

## Licença da documentação

A documentação da especificação (schemas e `docs/spec/`) é licenciada sob
**CC BY 4.0**. O código deste pacote segue a licença do repositório (Apache-2.0).

## Uso

```ts
import { validateDevice, validateInspectionReport, GRADING_CRITERIA } from "@desengaveta/spec";

validateDevice({ brand: "Apple", model: "iPhone 13", storageGb: 128 });
// { ok: true, errors: [] }
```

## Testes

```bash
pnpm --filter @desengaveta/spec test
```
