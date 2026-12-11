# ADR 0011 — Posicionamento: sem vitrine (não compramos nem vendemos)

- **Status:** aceito
- **Data:** 2026-12-11 (prompt completo, Marco A)

## Contexto

A landing anterior (sessão de 2026-12-11, commit `cce4726`) foi desenhada
como vitrine/recommerce próprio ("Compre, venda e troque seminovos"),
enquanto a PR #4 trazia a landing aprovada de avaliação/intermediação.
O usuário decidiu explicitamente: **o Desengaveta não é vitrine nem loja**;
quem comercializa são as empresas parceiras.

## Decisão

- **Frase-guia:** "Não compramos nem vendemos. Avaliamos com padrão aberto,
  mostramos o preço justo e as ofertas das empresas, e ajudamos você a
  escolher."
- A landing reconciliada é a da PR #4 (avaliação, comparador de ofertas das
  empresas, laudo/certificado), com o reforço explícito do posicionamento
  no hero, no rodapé, no metadata e na página Para empresas.
- A landing **não promove login nem cadastro**: header/footer sem "Entrar";
  CTAs apontam para contato/newsletter. Os portais internos continuam a
  existir para participantes convidados, sem destaque na landing.
- Termos de vitrine/loja própria ("comprar agora", "nossa loja", "vitrine")
  foram removidos da superfície do produto; onde o tema é de empresas
  parceiras (compradores, estoque da frota do cliente, fonte de coleta),
  o texto deixa claro que é delas.
- Teste e2e garante o posicionamento (sem login/cadastro, sem linguagem de
  vitrine, frase-guia presente).

## Consequências

- Todo texto novo (Marcos B–E: piloto, pagamento, diagnóstico, índice)
  deve seguir a mesma regra: nós avaliamos/precificamos/registramos;
  empresas compram, vendem e vistoria por meio de parceiros.
- A seção de ofertas mostra empresas parceiras e sua confiabilidade —
  ordenação por valor para o usuário, nunca por quem paga à plataforma.
