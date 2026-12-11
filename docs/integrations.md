# Integrações — como escrever um novo plugin

Todas as integrações vivem atrás de interfaces em `packages/integrations`.
Nada externo é obrigatório para rodar: cada interface tem uma implementação
mock/manual por padrão.

## Interfaces existentes

| Interface | Implementação padrão | Para que serve |
| --- | --- | --- |
| `ImeiChecker` | Mock (valida Luhn e simula estados) | Validar formato do IMEI e consultar situação. |
| `PaymentProvider` | Manual | O admin registra o pagamento com referência e data; não há cobrança automática. |
| `LogisticsProvider` | Manual | Coleta agendada e lacre registrados pelo admin; sem rastreio automático. |
| `Notifier` | Console (dev) / Resend | E-mails transacionais (confirmação de lead, convites, atualizações de lote). |
| `FileStorage` | S3-compatível (MinIO local) | Fotos de vistoria e PDFs (laudo, certificado). |

## Como escrever um novo plugin

1. **Implemente a interface** em `packages/integrations/src/<nome>.ts`,
   sem tocar em `packages/engine`, `packages/workflow` ou `packages/db`.
   O plugin recebe apenas o que precisa (configuração por variáveis de
   ambiente, nunca segredos em código).
2. **Escreva testes** com o mock existente como referência: o comportamento
   do domínio não pode mudar quando o provedor troca.
3. **Registre o provedor** no ponto de composição da aplicação (fábrica de
   providers em `apps/web`), escolhido por variável de ambiente — o padrão
   continua sendo o mock/manual.
4. **Documente** no README do pacote: variáveis necessárias, limites do
   provedor e como testar sem credenciais reais.

Exemplo de esqueleto (TypeScript):

```ts
import type { ImeiChecker, ImeiStatus } from "./types.js";

// Novo provedor de consulta de IMEI: implementa a mesma interface do mock.
export class RealImeiChecker implements ImeiChecker {
  constructor(private readonly apiKey: string) {}
  async check(imei: string): Promise<ImeiStatus> {
    // Chamada ao provedor real; erros de rede viram status "unknown",
    // nunca exceção que quebre o fluxo de vistoria.
    throw new Error("not implemented");
  }
}
```

## Regras

- O plugin nunca decide regra de negócio: ele devolve dados; o motor e a
  máquina de estados decidem.
- Falhas de provedor externo degradam com elegância (status `unknown`,
  fila de reenvio, registro em log) — nunca quebram o fluxo principal.
- Nenhum segredo em código ou em logs; credenciais só por variáveis de
  ambiente.
- Novos plugins passam por revisão em PR, como qualquer mudança de código.
