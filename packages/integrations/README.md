# @desengaveta/integrations

Interfaces de integração do Desengaveta/Aferi com implementações
mock/manuais. **Nada externo é obrigatório para rodar.**

| Interface | Mock / manual | Real (futuro) |
| --- | --- | --- |
| `ImeiChecker` | `MockImeiChecker` (Luhn + bloqueado se termina em 0) | provedor de consulta de IMEI |
| `PaymentProvider` | `ManualPaymentProvider` (registra referência e data) | gateway de pagamento |
| `LogisticsProvider` | `ManualLogisticsProvider` (coleta + lacre) | transportadora |
| `Notifier` | `ConsoleNotifier` / `ResendNotifier` (usa `RESEND_API_KEY` se presente, senão console) | Resend |
| `FileStorage` | `MemoryStorage` / `S3Storage` (S3-compatível via HTTP; exige `S3_ENDPOINT` + `S3_BUCKET`) | S3 / MinIO |

## Como escrever um novo plugin

1. Implemente a interface (ex.: `ImeiChecker`).
2. Exporte a classe a partir deste pacote.
3. Registre-a no ponto de composição da aplicação (onde os providers são
   instanciados), sem tocar no domínio — motor e workflow não conhecem
   providers.

## Utilitários de IMEI

```ts
import { validateImeiLuhn, formatImei } from "@desengaveta/integrations";

validateImeiLuhn("490154203237518"); // true
formatImei("490154203237518");       // "4901 5420 3237 518"
```

## Testes

```bash
pnpm --filter @desengaveta/integrations test
```
