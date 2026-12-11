# Aferi Spec v0.1 — Visão geral

> Documentação da especificação sob **CC BY 4.0**. O código do projeto é
> Apache-2.0.

O Aferi Spec é o padrão aberto de grading e laudo de celulares usados do
projeto Desengaveta. Ele define como descrever um aparelho, como classificá-lo
em uma escala de grades e como registrar o resultado de uma vistoria em um
laudo verificável.

## O que o padrão cobre

- **Aparelho (`device`):** identificação mínima do aparelho (marca, modelo,
  capacidade, IMEI quando disponível).
- **Critérios de grading (`grading-criteria`):** critérios objetivos e
  verificáveis por foto ou teste, por área do aparelho.
- **Laudo (`inspection-report`):** resultado da vistoria: grade por área,
  testes funcionais, fotos, bloqueios, peças trocadas, dano por líquido e
  confirmação de apagamento de dados.
- **Cotação (`quote`):** faixa de preço e cascata de custos, produzidas pelo
  motor a partir dos dados do padrão.
- **Lote (`lot`):** conjunto de aparelhos enviados por uma empresa, com
  estados e eventos.

Os schemas JSON versionados vivem em `packages/spec/src/schemas/`; os tipos
TypeScript são gerados a partir deles e o validador é exportado pelo pacote
`@desengaveta/spec`.

## Escala de grades (G1 a G5)

| Grade | Rótulo | Descrição |
| --- | --- | --- |
| G1 | Como novo | Sem marcas visíveis de uso; bateria e funções plenas. |
| G2 | Muito bom | Marcas leves de uso, sem dano funcional; bateria boa. |
| G3 | Bom | Marcas visíveis de uso; funções plenas; bateria aceitável. |
| G4 | Regular | Marcas evidentes ou defeito leve; funções principais operantes. |
| G5 | Para peças | Dano relevante ou funções comprometidas; aproveitamento parcial. |

Os rótulos em pt-BR são configuráveis; a grade final de um aparelho é a pior
grade entre as áreas avaliadas, salvo regra explícita no schema de critérios.
Os critérios detalhados por área estão em `packages/spec` e no glossário.

## Áreas avaliadas

Tela, carcaça, bordas, câmeras, bateria, funcionalidades, acessórios,
bloqueios, IMEI, peças trocadas e dano por líquido. Cada área tem critérios
objetivos — por exemplo, a tela é avaliada por riscos, trincas, manchas e
resposta ao toque, cada um com níveis descritos no schema.

## Princípios

- Critérios descritos **com palavras próprias**, verificáveis por foto ou
  teste, sem copiar texto de padrões de terceiros.
- Versionamento: mudanças no padrão passam por RFC
  (ver `rfc-process.md`) e geram nova versão minor/major.
- O laudo finalizado é imutável e carrega hash do conteúdo; o certificado de
  apagamento referencia o laudo.

## Como propor mudanças

Ver [`rfc-process.md`](rfc-process.md). Mudanças de mapeamento para padrões
externos estão em [`mapping.md`](mapping.md) e precisam de revisão humana
de licença e termos de reuso antes de qualquer reuso.
