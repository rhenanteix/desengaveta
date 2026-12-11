# Glossário — Aferi Spec

| Termo | Significado |
| --- | --- |
| **Aparelho** | Um celular usado, identificado por marca, modelo, capacidade e, quando disponível, IMEI. |
| **Lote** | Conjunto de aparelhos enviados por uma empresa para avaliação e recompra. |
| **Grade** | Classificação do estado do aparelho na escala G1 (como novo) a G5 (para peças). |
| **Grade declarada** | Grade informada pela empresa no envio do lote, antes da vistoria. |
| **Grade constatada** | Grade apurada pelo parceiro técnico na vistoria. |
| **Área** | Parte ou aspecto avaliado: tela, carcaça, bordas, câmeras, bateria, funcionalidades, acessórios, bloqueios, IMEI, peças trocadas, dano por líquido. |
| **Critério** | Regra objetiva e verificável dentro de uma área (ex.: presença de trinca na tela). |
| **Laudo** | Documento da vistoria: grades por área, testes funcionais, fotos, bloqueios e confirmação de apagamento. Depois de finalizado, é imutável. |
| **Pré-avaliação** | Faixa de preço estimada por aparelho a partir da declaração da empresa, antes da vistoria. |
| **Proposta final** | Valores finais por aparelho após a vistoria, com a regra do preço travado. |
| **Preço travado** | Regra: se o aparelho está igual ou melhor que o declarado, o preço é travado no valor pré-aceito e nunca reduz. |
| **Cascata de custos** | Decomposição explícita do valor: valor esperado de revenda menos logística, reparo esperado, garantia, impostos e margem = valor oferecido. |
| **Certificado de apagamento** | Documento com código único, hash e QR code que comprova o apagamento de dados do aparelho; verificável em `/verificar/[codigo]`. |
| **Destinação** | Destino final do aparelho: revenda, peças ou reciclagem. |
| **MDM** | Gestão corporativa do aparelho (travamento por gestão da empresa dona da frota); aparelhos travados precisam ser liberados antes da coleta. |
| **Parceiro técnico** | Organização que realiza a vistoria dos aparelhos. |
| **Cadeia de custódia** | Registro de eventos de posse do aparelho (envio, coleta, recebimento, vistoria, destinação). |
| **Aferi Engine** | Motor de cotação: função pura que devolve faixa, valor esperado, cascata e premissas. |
| **Aferi Lotes** | Área B2B: fluxo de lotes de empresas. |
