import Link from "next/link";
import Image from "next/image";
import LeadForm from "@/components/LeadForm";
import LandingMotion from "@/components/LandingMotion";
import { instagramUrl } from "@/lib/brands";

const INSTAGRAM_LABEL = "@desengaveta";

const sellSteps = [
  {
    title: "Simule em 2 minutos",
    text: "Marca, modelo e estado do aparelho. Você vê uma faixa de preço com a conta completa — sem surpresa depois.",
  },
  {
    title: "Envie ou traga até nós",
    text: "Confirmada a proposta, o aparelho segue para vistoria técnica. Conferimos cada item no padrão G1–G5.",
  },
  {
    title: "Receba e desengavete",
    text: "Aparelho como descrito? O preço é travado. Você recebe pelo valor combinado e libera a gaveta.",
  },
];

const buySteps = [
  {
    title: "Escolha seu próximo aparelho",
    text: "Seminovos recondicionados, classificados por grade e com histórico de testes. Preço de seminovo, cara de novo.",
  },
  {
    title: "Compre com segurança",
    text: "Nota fiscal em toda venda, garantia Desengaveta e dados apagados com certificado verificável.",
  },
  {
    title: "Use seu usado como parte do pagamento",
    text: "Trade-in: o valor do seu aparelho atual abate na compra do próximo. Menos gasto, menos lixo eletrônico.",
  },
];

const showcase = [
  {
    name: "iPhone 13",
    spec: "128 GB · Grade G2",
    price: "R$ 2.849",
    old: "R$ 3.899 novo",
    tag: "Mais procurado",
    tone: "tone-mint",
  },
  {
    name: "Galaxy S22",
    spec: "128 GB · Grade G2",
    price: "R$ 1.999",
    old: "R$ 2.799 novo",
    tag: "Câmeras tops",
    tone: "tone-sky",
  },
  {
    name: "iPhone 12",
    spec: "64 GB · Grade G3",
    price: "R$ 1.749",
    old: "—",
    tag: "Custo-benefício",
    tone: "tone-peach",
  },
  {
    name: "Moto G82",
    spec: "128 GB · Grade G1",
    price: "R$ 1.149",
    old: "R$ 1.699 novo",
    tag: "Quase novo",
    tone: "tone-lilac",
  },
];

const trustItems = [
  {
    icon: "▤",
    title: "Nota fiscal em tudo",
    text: "Compra e venda com documento. Seminovo bom é seminovo com procedência — e você recebe a NF na hora da compra.",
  },
  {
    icon: "shield",
    title: "Garantia Desengaveta",
    text: "Aparelho recondicionado, testado e com garantia inclusa. Deu problema? A gente resolve — sem letra miúda.",
  },
  {
    icon: "◎",
    title: "Testado item por item",
    text: "Tela, bateria, câmeras, conectividade e carcaça passam por vistoria técnica e ganham uma grade G1–G5 aberta.",
  },
  {
    icon: "↺",
    title: "Preço transparente",
    text: "Na venda, você vê a composição da cotação. Na compra, o grade explica o preço. Sem caixa-preta, sem pegadinha.",
  },
];

const loopSteps = [
  {
    title: "Você vende ou troca",
    text: "Seu aparelho parado ganha cotação justa e sai da gaveta.",
  },
  {
    title: "Vistoria e recondicionamento",
    text: "Testes, reparos com peças adequadas e apagamento certificado dos dados.",
  },
  {
    title: "Novo dono, nova vida",
    text: "O aparelho volta ao mercado com NF, garantia e preço de seminovo.",
  },
];

const testimonials = [
  {
    text: "Vendi meu Galaxy em dois dias e usei o valor para pegar um iPhone. O processo foi todo acompanhado.",
    name: "Mariana · vendeu e trocou",
  },
  {
    text: "Comprei um seminovo com nota e garantia por metade do preço do novo. Veio impecável, bateria ótima.",
    name: "Rafael · comprou um seminovo",
  },
  {
    text: "Tinha três celulares parados na gaveta. Viraram crédito na compra do aparelho da minha mãe.",
    name: "Juliana · trade-in",
  },
  {
    text: "A cotação mostrou tudo: reparo, garantia, impostos. O valor final foi exatamente o combinado.",
    name: "Bruno · vendeu um lote",
  },
  {
    text: "Grade G2 explicadinha no anúncio: sabia exatamente o que estava comprando. Zero surpresa.",
    name: "Camila · comprou um seminovo",
  },
];

const instaTiles = [
  { emoji: "Bastidores", title: "Recondicionando um lote novo", tone: "insta-1" },
  { emoji: "Antes → Depois", title: "De esquecido na gaveta a pronto pra venda", tone: "insta-2" },
  { emoji: "Chegou!", title: "iPhones seminovos acabaram de entrar", tone: "insta-3" },
  { emoji: "Dica Desengaveta", title: "Como fazer a bateria durar mais", tone: "insta-4" },
  { emoji: "Trade-in", title: "Seu usado vale crédito no próximo", tone: "insta-5" },
  { emoji: "Novo dono!", title: "Mais um aparelho ganhando uma 2ª vida", tone: "insta-6" },
];

const questions: [string, string][] = [
  [
    "O que é a Desengaveta?",
    "Somos uma plataforma brasileira de recommerce (economia circular): compramos, recondicionamos e vendemos eletrônicos seminovos e usados — celulares, principalmente — sempre com nota fiscal e garantia. É o Aferi, nossa tecnologia B2B, que padroniza a avaliação (grades G1 a G5) e torna a cotação transparente.",
  ],
  [
    "O que é Aferi?",
    "É o nome da tecnologia B2B do Desengaveta: um padrão aberto de classificação de aparelhos, um motor de cotação com custos explícitos e um fluxo de gestão de lotes.",
  ],
  [
    "Como funciona o trade-in (troca pelo usado)?",
    "Você simula quanto vale seu aparelho atual, ele passa por vistoria técnica e o valor combinado vira crédito na compra do seu próximo seminovo recondicionado — com nota fiscal e garantia nos dois lados da operação.",
  ],
  [
    "Os seminovos têm garantia e nota fiscal?",
    "Sim. Toda venda sai com nota fiscal e garantia Desengaveta, e cada aparelho é vendido com sua grade (G1 a G5) e o resultado dos testes. Os dados do aparelho anterior são apagados, com certificado de apagamento verificável.",
  ],
  [
    "Quanto vale o meu aparelho?",
    "Depende de modelo, capacidade e estado (tela, bateria, câmeras, carcaça...). No simulador você vê uma faixa estimada com a composição dos custos — a confirmação vem da vistoria, e se o aparelho chegar como descrito, o preço é travado.",
  ],
  [
    "Minha empresa tem vários aparelhos parados. Vocês compram lotes?",
    "Sim. Para empresas com frotas ou estoque, trabalhamos com lotes: importação por planilha, pré-avaliação por aparelho, vistoria com laudo e certificado de apagamento. Fale com a gente no formulário B2B abaixo.",
  ],
];

function MarqueeRow({ ariaHidden = false }: { ariaHidden?: boolean }) {
  const items = [
    "Venda seu aparelho",
    "Compre seminovo",
    "Troque com trade-in",
    "Nota fiscal",
    "Garantia inclusa",
    "Economia circular",
    "Recondicionado e testado",
  ];
  return (
    <div className="marquee-track" aria-hidden={ariaHidden || undefined}>
      {items.map((item) => (
        <span key={item} className="marquee-item">
          {item} <span aria-hidden="true">✳</span>
        </span>
      ))}
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="landing landing-v2">
      <LandingMotion />

      {/* ---------- HERO ---------- */}
      <section className="hero-section section-shell hero-v2" aria-labelledby="hero-title">
        <div className="hero-copy">
          <span className="eyebrow hero-badge">
            <span className="status-dot" /> Recommerce brasileiro · Economia circular ↺
          </span>
          <h1 id="hero-title" className="hero-title">
            Celular parado, <span>potencial em movimento.</span>
          </h1>
          <p>
            Compramos, recondicionamos e vendemos eletrônicos seminovos e usados{" "}
            <strong>com nota fiscal e garantia</strong>. Traga o aparelho da gaveta, saia com um
            seminovo impecável — e dê uma segunda vida à tecnologia.
          </p>
          <div className="hero-actions">
            <Link href="/simulador" className="action-primary">
              Quanto vale meu aparelho? <span aria-hidden="true">↗</span>
            </Link>
            <a href="#comprar" className="action-secondary">
              Ver seminovos <span aria-hidden="true">↓</span>
            </a>
          </div>
          <div className="hero-trust" aria-label="Selos de confiança">
            <span className="trust-chip">▤ Nota fiscal em toda venda</span>
            <span className="trust-chip">✓ Garantia inclusa</span>
            <span className="trust-chip">◎ Testado e recondicionado</span>
            <span className="trust-chip">↺ Trade-in em minutos</span>
          </div>
          <p className="hero-footnote">
            <span className="mini-stack" aria-hidden="true">
              ↺
            </span>
            <span>
              Bom demais para ficar na gaveta.
              <br />
              <strong>Compre · Venda · Troque seu próximo aparelho</strong>
            </span>
          </p>
        </div>

        <div
          className="hero-visual"
          aria-label="Aparelhos seminovos recondicionados pela Desengaveta"
        >
          <div className="hero-blob blob-a" aria-hidden="true" />
          <div className="hero-blob blob-b" aria-hidden="true" />
          <div className="orbit orbit-one" aria-hidden="true" />
          <div className="orbit orbit-two orbit-spin" aria-hidden="true" />

          <div className="phone-stage" data-tilt-group>
            <div className="phone-mock phone-back" aria-hidden="true">
              <span className="phone-notch" />
              <span className="phone-screen-label">Galaxy S22</span>
              <span className="grade-pill">G2 · Seminovo</span>
            </div>
            <div className="product-window phone-front" data-tilt>
              <div className="window-bar">
                <span className="window-dots" aria-hidden="true">
                  ● ● ●
                </span>
                <span>desengaveta / vitrine</span>
                <span aria-hidden="true">↗</span>
              </div>
              <div className="product-content">
                <div className="product-heading">
                  <div>
                    <span className="micro-label">PRONTO PRA UMA NOVA VIDA</span>
                    <h2>iPhone 13 · 128 GB</h2>
                  </div>
                  <span className="demo-tag">GRADE G2</span>
                </div>
                <div className="product-metrics">
                  <div>
                    <span>Seminovo Desengaveta</span>
                    <strong>R$ 2.849</strong>
                  </div>
                  <div>
                    <span>Novo na loja</span>
                    <strong className="old-price">R$ 3.899</strong>
                  </div>
                </div>
                <div className="device-row">
                  <span className="phone-icon" aria-hidden="true" />
                  <div>
                    <strong>Testado e recondicionado</strong>
                    <span>Bateria, câmeras e tela verificadas</span>
                  </div>
                  <span className="grade-pill">✓ OK</span>
                </div>
                <div className="device-row">
                  <span className="phone-icon lavender" aria-hidden="true" />
                  <div>
                    <strong>Nota fiscal + garantia</strong>
                    <span>Dados apagados com certificado</span>
                  </div>
                  <span className="grade-pill">✓ Incluso</span>
                </div>
                <p className="preview-note">
                  Vitrine ilustrativa · estoque e preços reais no atendimento
                </p>
              </div>
            </div>
          </div>

          <div className="sticker sticker-price" aria-hidden="true">
            <span>Trade-in</span>
            <strong>seu usado vale crédito!</strong>
          </div>
          <div className="sticker sticker-nf" aria-hidden="true">
            <span>▤ Nota fiscal</span>
            <strong>+ garantia ✓</strong>
          </div>
          <div className="floating-label">
            <span className="status-dot" /> Aparelho testado item por item
          </div>
          <div className="mascot-note">
            <Image
              src="/brand/mascot.png"
              alt="Mascote Desengaveta: uma gaveta sorridente com um celular"
              width={110}
              height={110}
              priority
            />
            <div>
              <strong>
                Bom demais para
                <br />
                ficar na gaveta.
              </strong>
              <span>Vamos desengavetar?</span>
            </div>
            <a className="note-arrow" href="#vender" aria-label="Ir para vender meu aparelho">
              ↗
            </a>
          </div>
          <span className="visual-caption">
            COMPRE · VENDA · TROQUE — A ECONOMIA CIRCULAR EM MOVIMENTO
          </span>
        </div>
      </section>

      {/* ---------- MARQUEE ---------- */}
      <div
        className="marquee"
        role="marquee"
        aria-label="Compre, venda e troque com nota fiscal e garantia"
      >
        <MarqueeRow />
        <MarqueeRow ariaHidden />
      </div>

      {/* ---------- DOIS CAMINHOS ---------- */}
      <section
        id="vender"
        className="section-shell section-space paths-section"
        aria-labelledby="paths-title"
      >
        <div className="section-intro reveal">
          <span className="eyebrow">Dois jeitos de desengavetar</span>
          <h2 id="paths-title">
            Tem um aparelho parado?
            <br />
            <span>Ou quer um novo sem pagar preço de novo?</span>
          </h2>
        </div>

        <div className="paths-grid">
          <article className="path-card path-sell reveal">
            <span className="path-kicker">QUERO VENDER / TROCAR</span>
            <h3>Seu usado vale dinheiro — e crédito.</h3>
            <ol className="path-steps">
              {sellSteps.map((step, i) => (
                <li key={step.title}>
                  <span className="path-step-num">{i + 1}</span>
                  <div>
                    <strong>{step.title}</strong>
                    <p>{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
            <Link href="/simulador" className="action-primary path-cta">
              Simular meu aparelho <span aria-hidden="true">↗</span>
            </Link>
          </article>

          <article className="path-card path-buy reveal" id="comprar">
            <span className="path-kicker">QUERO COMPRAR UM SEMINOVO</span>
            <h3>Preço de seminovo. Segurança de novo.</h3>
            <ol className="path-steps">
              {buySteps.map((step, i) => (
                <li key={step.title}>
                  <span className="path-step-num">{i + 1}</span>
                  <div>
                    <strong>{step.title}</strong>
                    <p>{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
            <a href="#vitrine" className="action-secondary path-cta">
              Ver aparelhos em destaque <span aria-hidden="true">↓</span>
            </a>
          </article>
        </div>
      </section>

      {/* ---------- VITRINE ---------- */}
      <section id="vitrine" className="showcase-section" aria-labelledby="showcase-title">
        <div className="section-shell section-space-tight">
          <div className="showcase-head reveal">
            <div>
              <span className="eyebrow">Vitrine Desengaveta</span>
              <h2 id="showcase-title">
                Seminovos em destaque,
                <br />
                <span>prontos pra próxima vida.</span>
              </h2>
            </div>
            <p>
              Recondicionados, classificados por grade e com garantia + nota fiscal. Grade explica o
              preço: quanto melhor o estado, melhor o aparelho — e você sabe exatamente o que leva.
            </p>
          </div>
          <div className="showcase-grid">
            {showcase.map((item) => (
              <article className={`show-card reveal ${item.tone}`} key={item.name}>
                <span className="show-tag">{item.tag}</span>
                <div className="show-phone" aria-hidden="true">
                  <span className="phone-notch" />
                  <span className="show-phone-name">{item.name}</span>
                </div>
                <h3>{item.name}</h3>
                <p className="show-spec">{item.spec}</p>
                <p className="show-price">
                  <strong>{item.price}</strong>
                  {item.old !== "—" && <span> {item.old}</span>}
                </p>
                <p className="show-badges">
                  <span>▤ NF</span>
                  <span>✓ Garantia</span>
                  <span>↺ Trade-in</span>
                </p>
                <a href="#lista-de-espera" className="show-cta">
                  Quero esse <span aria-hidden="true">↗</span>
                </a>
              </article>
            ))}
          </div>
          <p className="showcase-note reveal">
            Vitrine ilustrativa de demonstração · O estoque real e os preços do dia são confirmados
            no atendimento. Grade G1 (excelente) a G5 (para peças) — critério aberto e auditável.
          </p>
        </div>
      </section>

      {/* ---------- CONFIANÇA ---------- */}
      <section className="section-shell section-space" aria-labelledby="trust-title">
        <div className="section-intro reveal">
          <span className="eyebrow">Por que Desengaveta</span>
          <h2 id="trust-title">
            Seminovo bom é seminovo
            <br />
            <span>com procedência.</span>
          </h2>
          <p>
            Comprar usado não precisa ser aposta. A gente assume o meio do caminho: avaliamos com
            critério aberto, recondicionamos com padrão técnico e só vendemos com documento e
            garantia.
          </p>
        </div>
        <div className="trust-grid">
          {trustItems.map((item) => (
            <article className="trust-card reveal" key={item.title}>
              <span className="trust-icon" aria-hidden="true">
                {item.icon === "shield" ? (
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M12 2l8 3v6c0 5-3.5 9.3-8 11-4.5-1.7-8-6-8-11V5l8-3z"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M8.5 12l2.5 2.5 4.5-4.5"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : (
                  item.icon
                )}
              </span>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* ---------- ECONOMIA CIRCULAR ---------- */}
      <section className="process-section impact-section" aria-labelledby="impact-title">
        <div className="section-shell section-space">
          <div className="impact-grid">
            <div className="impact-copy reveal">
              <span className="eyebrow">Economia circular, na prática</span>
              <h2 id="impact-title">
                Cada aparelho que volta
                <br />
                <span>é um que não vira lixo.</span>
              </h2>
              <p>
                O Brasil descarta milhões de celulares por ano — muitos funcionais, só esquecidos na
                gaveta. Comprar, recondicionar e revender seminovos mantém o aparelho girando, poupa
                recursos e barateia o acesso à tecnologia.
              </p>
              <div className="loop-list">
                {loopSteps.map((step, i) => (
                  <div className="loop-item" key={step.title}>
                    <span className="loop-num">{i + 1}</span>
                    <div>
                      <h3>{step.title}</h3>
                      <p>{step.text}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div
              className="impact-visual reveal"
              aria-label="Ciclo circular do aparelho Desengaveta"
            >
              <div className="loop-ring" aria-hidden="true">
                <svg viewBox="0 0 200 200" className="loop-svg">
                  <circle
                    cx="100"
                    cy="100"
                    r="84"
                    fill="none"
                    stroke="#ffffff22"
                    strokeWidth="2"
                    strokeDasharray="6 8"
                  />
                  <circle
                    cx="100"
                    cy="100"
                    r="84"
                    fill="none"
                    stroke="#b7e26b"
                    strokeWidth="2.5"
                    strokeDasharray="120 408"
                    strokeLinecap="round"
                    className="loop-arc"
                  />
                </svg>
                <span className="loop-center">
                  <span className="loop-spin" aria-hidden="true">
                    ↺
                  </span>
                  <strong>2ª vida</strong>
                  <small>do aparelho</small>
                </span>
                <span className="loop-dot dot-1" aria-hidden="true" />
                <span className="loop-dot dot-2" aria-hidden="true" />
                <span className="loop-dot dot-3" aria-hidden="true" />
              </div>
              <div className="impact-stats">
                <div className="impact-stat">
                  <strong>
                    <span data-count="87">87</span>
                  </strong>
                  <span>itens testados na vistoria</span>
                </div>
                <div className="impact-stat">
                  <strong>
                    G<span data-count="1">1</span>–G<span data-count="5">5</span>
                  </strong>
                  <span>grades abertas por aparelho</span>
                </div>
                <div className="impact-stat">
                  <strong>
                    <span data-count="100">100</span>%
                  </strong>
                  <span>das vendas com NF + garantia</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- DEPOIMENTOS (marquee) ---------- */}
      <section className="reviews-section" aria-labelledby="reviews-title">
        <div className="section-shell">
          <div className="section-intro reveal">
            <span className="eyebrow">Quem desengavetou</span>
            <h2 id="reviews-title">
              Histórias de quem <span>já girou o ciclo.</span>
            </h2>
          </div>
        </div>
        <div className="reviews-marquee">
          <div className="reviews-track">
            {testimonials.map((t) => (
              <figure className="review-card" key={t.name}>
                <span className="review-stars" aria-label="Avaliação 5 de 5">
                  ★★★★★
                </span>
                <blockquote>“{t.text}”</blockquote>
                <figcaption>{t.name}</figcaption>
              </figure>
            ))}
            {testimonials.map((t) => (
              <figure className="review-card" aria-hidden="true" key={`${t.name}-bis`}>
                <span className="review-stars">★★★★★</span>
                <blockquote>“{t.text}”</blockquote>
                <figcaption>{t.name}</figcaption>
              </figure>
            ))}
          </div>
        </div>
        <p className="section-shell reviews-note">
          Histórias ilustrativas de demonstração · Em breve, avaliações verificadas de clientes.
        </p>
      </section>

      {/* ---------- INSTAGRAM ---------- */}
      <section
        id="instagram"
        className="section-shell section-space insta-section"
        aria-labelledby="insta-title"
      >
        <div className="insta-head reveal">
          <div>
            <span className="eyebrow">No Instagram também</span>
            <h2 id="insta-title">
              {INSTAGRAM_LABEL} <span>no seu feed.</span>
            </h2>
            <p>
              Bastidores do recondicionamento, aparelhos que chegam e saem, dicas para dar vida
              longa ao seu celular e as melhores ofertas de seminovos — tudo no nosso Instagram.
            </p>
          </div>
          <a href={instagramUrl} target="_blank" rel="noreferrer" className="insta-follow">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect
                x="2.5"
                y="2.5"
                width="19"
                height="19"
                rx="5.5"
                stroke="currentColor"
                strokeWidth="2"
              />
              <circle cx="12" cy="12" r="4.2" stroke="currentColor" strokeWidth="2" />
              <circle cx="17.4" cy="6.6" r="1.3" fill="currentColor" />
            </svg>
            Seguir {INSTAGRAM_LABEL} <span aria-hidden="true">↗</span>
          </a>
        </div>
        <div className="insta-grid">
          {instaTiles.map((tile) => (
            <a
              key={tile.title}
              href={instagramUrl}
              target="_blank"
              rel="noreferrer"
              className={`insta-tile ${tile.tone} reveal`}
              aria-label={`${tile.title} — ver no Instagram ${INSTAGRAM_LABEL}`}
            >
              <span className="insta-tile-emoji" aria-hidden="true">
                {tile.emoji}
              </span>
              <strong>{tile.title}</strong>
              <span className="insta-tile-handle">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <rect
                    x="2.5"
                    y="2.5"
                    width="19"
                    height="19"
                    rx="5.5"
                    stroke="currentColor"
                    strokeWidth="2.2"
                  />
                  <circle cx="12" cy="12" r="4.2" stroke="currentColor" strokeWidth="2.2" />
                </svg>
                {INSTAGRAM_LABEL}
              </span>
            </a>
          ))}
        </div>
      </section>

      {/* ---------- EMPRESAS / B2B ---------- */}
      <section id="empresas" className="section-shell">
        <div className="open-banner b2b-banner reveal">
          <div>
            <span className="eyebrow">Para empresas · Lotes e frotas</span>
            <h2>Sua empresa tem celulares parados?</h2>
            <p>
              Troca de frota, aparelhos de ex-funcionários ou estoque: envie um lote, receba
              pré-avaliação transparente por aparelho e certificado de apagamento de dados.
            </p>
          </div>
          <div className="b2b-banner-actions">
            <Link href="/empresas" className="action-primary">
              Para empresas <span aria-hidden="true">↗</span>
            </Link>
            <a href="#interesse-b2b" className="action-secondary">
              Falar com a Desengaveta <span aria-hidden="true">↓</span>
            </a>
          </div>
        </div>
      </section>

      {/* ---------- CONTATO B2B ---------- */}
      <section id="interesse-b2b" className="section-shell section-space contact-section">
        <div className="contact-copy">
          <span className="eyebrow">
            <span className="status-dot" /> Vamos construir o próximo ciclo
          </span>
          <h2>
            Sua operação.
            <br />
            Nossa próxima
            <br />
            <span>boa conversa.</span>
          </h2>
          <p>
            Trabalha com recompra, revenda ou gestão de frotas? Conte como sua empresa opera e vamos
            explorar um piloto juntos.
          </p>
          <div className="contact-detail">
            <span aria-hidden="true">↗</span>
            <p>
              Um primeiro contato para entender o seu cenário.
              <br />
              <strong>Sem compromisso de contratação.</strong>
            </p>
          </div>
          <a href={instagramUrl} target="_blank" rel="noreferrer" className="contact-insta">
            Prefere Instagram? <strong>{INSTAGRAM_LABEL} ↗</strong>
          </a>
        </div>
        <LeadForm kind="b2b" />
      </section>

      {/* ---------- FAQ ---------- */}
      <section id="faq" className="section-shell faq-section">
        <div>
          <span className="eyebrow">Tudo às claras</span>
          <h2>Vale perguntar.</h2>
        </div>
        <div>
          {questions.map(([q, a]) => (
            <details key={q}>
              <summary>
                {q}
                <span aria-hidden="true">+</span>
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* ---------- LISTA DE ESPERA / CONSUMIDOR ---------- */}
      <section className="section-shell consumer-section" aria-labelledby="consumer-title">
        <div>
          <span className="eyebrow">Tem um celular na gaveta?</span>
          <h2 id="consumer-title">O próximo ciclo também é seu.</h2>
          <p>
            Simule quanto vale seu aparelho agora ou entre na lista para ser avisado da vitrine de
            seminovos com garantia e nota fiscal.
          </p>
        </div>
        <div className="consumer-actions">
          <Link href="/simulador" className="action-secondary">
            Simular minha cotação ↗
          </Link>
          <a href={instagramUrl} target="_blank" rel="noreferrer" className="text-link">
            Acompanhar no Instagram {INSTAGRAM_LABEL} <span aria-hidden="true">↗</span>
          </a>
        </div>
        <div id="lista-de-espera">
          <LeadForm kind="waitlist" />
        </div>
      </section>

      {/* ---------- STICKY CTA MOBILE ---------- */}
      <nav className="sticky-cta" aria-label="Ações rápidas">
        <Link href="/simulador" className="sticky-cta-main">
          Quanto vale meu aparelho? <span aria-hidden="true">↗</span>
        </Link>
        <a
          href={instagramUrl}
          target="_blank"
          rel="noreferrer"
          className="sticky-cta-icon"
          aria-label={`Instagram ${INSTAGRAM_LABEL}`}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect
              x="2.5"
              y="2.5"
              width="19"
              height="19"
              rx="5.5"
              stroke="currentColor"
              strokeWidth="2"
            />
            <circle cx="12" cy="12" r="4.2" stroke="currentColor" strokeWidth="2" />
            <circle cx="17.4" cy="6.6" r="1.3" fill="currentColor" />
          </svg>
        </a>
        <a href="#vender" className="sticky-cta-icon" aria-label="Vender ou trocar meu aparelho">
          ↺
        </a>
      </nav>
    </div>
  );
}
