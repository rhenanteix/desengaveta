# Processo de RFC — como propor mudanças no Aferi Spec

O Aferi Spec é um padrão aberto e versionado. Mudanças passam por RFC
(Request for Comments) para que qualquer pessoa possa revisar antes de a
mudança entrar.

## Quando abrir uma RFC

- Novo critério de grading ou mudança em critério existente.
- Nova grade, novo campo no laudo ou mudança de schema.
- Mudança na regra de grade final (ex.: como combinar as grades por área).
- Mapeamento para padrões externos.

Correções de texto sem mudança de significado podem ir direto em PR, com
revisão de um mantenedor.

## Como abrir

1. Abra uma issue com o título `[rfc] <resumo>` e o template de ideia.
2. Descreva: motivação, proposta (com exemplos), impacto em schemas
   existentes, compatibilidade (a mudança quebra versões anteriores?) e
   alternativas consideradas.
3. Anexe exemplos válidos e inválidos quando a mudança afetar um schema.

## Discussão e decisão

- Discussão aberta por no mínimo 7 dias, na issue.
- Mantenedores resumem os pontos e decidem: aceitar, aceitar com ajustes ou
  recusar (com motivo registrado na issue).
- Mudanças aceitas entram em PR com: schema atualizado, tipos gerados,
  validador, exemplos e testes, e bump de versão conforme abaixo.

## Versionamento

- **Major:** mudança que quebra compatibilidade (campo removido ou com
  novo significado, grade removida).
- **Minor:** novo campo opcional, novo critério, novo valor enumerado.
- **Patch:** correção de texto ou de exemplo sem mudança de significado.

A versão vigente é `v0.1`. Toda mudança registra o histórico em
`packages/spec/CHANGELOG.md` (a criar na primeira mudança aceita).
