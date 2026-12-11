# ADR 0005 — PDFs com pdf-lib e QR codes com qrcode

- **Status:** aceito
- **Data:** 2026-12-11
- **Contexto:** o projeto precisa gerar dois PDFs no servidor: o laudo de
  vistoria (identificação, resultados, fotos e assinatura do avaliador) e o
  certificado de apagamento e destinação (código único, hash e QR code para
  `/verificar/[codigo]`). A geração precisa rodar no mesmo ambiente do app
  (serverless/containers simples), sem serviço externo obrigatório.
- **Decisão:** usar `pdf-lib` para gerar os PDFs e `qrcode` para gerar o QR
  code do certificado. Ambos rodam em Node puro, sem binários nativos e sem
  chamadas externas. O QR code aponta para a URL pública de verificação; o
  hash do conteúdo do laudo/certificado é registrado no banco
  (`inspections.content_hash`, `certificates.hash`) para conferência.
- **Consequências:**
  - PDFs gerados no servidor, armazenados no storage S3-compatível e
    servidos por URL assinada quando necessário.
  - Layout dos PDFs é construído em código (posicionamento manual) — mais
    verboso que um renderizador HTML, mas sem dependência de navegador.
  - Alternativa considerada: `@react-pdf/renderer` (descartada por ora —
    reavaliar se o layout dos PDFs ficar complexo demais para `pdf-lib`).
  - Fotos entram no laudo como imagens embutidas, com EXIF removido no
    upload e limites de tipo/tamanho aplicados antes da geração.
