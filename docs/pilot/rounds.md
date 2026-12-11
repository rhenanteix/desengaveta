# Rodadas do piloto — changelog (Fase 3.3)

Cada rodada **copia a configuração vigente na criação** (spec/questionário,
configuração de precificação e versão da tabela de preços) e os lotes guardam
essas versões, **congeladas no envio**. Rodadas diferentes são comparáveis
porque cada lote declara exatamente o que foi usado — nunca edite uma rodada
depois de criada; crie a próxima.

Criação: painel admin → aba "Piloto (Fase 3)" (ou `POST /api/admin/pilot-rounds`).
A descrição da mudança é obrigatória. Ao fim do Marco A existe apenas a
rodada sintética de demonstração; as rodadas reais são criadas pelo operador
humano a partir dos dados do piloto (Marco C entrega duas rodadas sintéticas
comparáveis para demonstração/testes).

## Rodada 0 — Demonstração (sintética)

- **Criada em:** seed de demonstração (`is_synthetic = true`).
- **Objetivo:** demonstrar o fluxo completo com dados fictícios.
- **Mudança:** baseline sintético — questionário, pricing-config e tabela de
  amostra vigentes no seed. Excluída das métricas reais por padrão.
- **Versões no snapshot:** ver o painel admin (aba Piloto) — o snapshot é
  copiado da configuração vigente no momento do seed.

## Modelo para registrar novas rodadas

Copie o bloco abaixo no topo desta lista (mais recente primeiro) ao criar
cada rodada real:

```markdown
## Rodada N — <nome curto>

- **Período:** <início> a <fim>
- **Responsável:** <nome/e-mail operacional>
- **Objetivo:** <pergunta que esta rodada responde>
- **Hipótese testada:** <H1…H6 ou outra, com o limiar esperado>
- **Mudança (o quê e por quê):** <descrição — a mesma enviada na criação>
- **Baseada em:** <rodada anterior ou "configuração vigente">
- **Versões congeladas:** spec <x> · pricing-config <y> · tabela de preços <z> (verificada? sim/não)
- **Resultado esperado:** <o que observar no relatório>
```

Critérios de sucesso são definidos pelo usuário em `data/pilot-criteria.json`
— nunca ajuste o limiar olhando para o resultado da rodada.
