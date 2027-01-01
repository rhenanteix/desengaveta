// Landing Desengaveta — UX/UI seguindo o design UX Pilot (violeta/lavanda):
// hero com simulador real, stats, como funciona, grading interativo,
// a conta aberta, empresas/lotes, código aberto, depoimentos, contato,
// FAQ e CTA final. Posicionamento: não compramos nem vendemos — avaliamos
// com padrão aberto e mostramos ofertas de empresas compradoras.
import Link from "next/link";
import Reveal from "@/components/Reveal";
import HeroSimulator from "@/components/landing/HeroSimulator";
import GradingSection from "@/components/landing/GradingSection";
import { B2bForm, ContactForm } from "@/components/landing/LandingForms";
import { loadTrustPolicy } from "@/lib/trust-policy";

const GITHUB_URL = "https://github.com/rhenanteix/desengaveta";

function Icon({ d, size = 26 }: { d: string[]; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {d.map((path, i) => (
        <path key={i} d={path} />
      ))}
    </svg>
  );
}

const ICONS = {
  clipboard: ["M9 4h6v3H9z", "M9 5.5H7a2 2 0 0 0-2 2V19a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7.5a2 2 0 0 0-2-2h-2", "M9 12h6", "M9 16h4"],
  search: ["M11 5a6 6 0 1 0 0 12 6 6 0 0 0 0-12z", "M20 20l-3.8-3.8"],
  scale: ["M12 4v16", "M6 20h12", "M12 6H5m7 0h7", "M5 6l-2.5 6a3.5 3.5 0 0 0 5 0L5 6z", "M19 6l-2.5 6a3.5 3.5 0 0 0 5 0L19 6z"],
  money: ["M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z", "M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z", "M6 8.5h.01", "M18 15.5h.01"],
  gears: ["M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", "M19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z"],
  coins: ["M12 3c4.4 0 8 1.3 8 3s-3.6 3-8 3-8-1.3-8-3 3.6-3 8-3z", "M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6", "M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"],
  shield: ["M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6z", "M9 12l2 2 4-4"],
  check: ["M20 6 9 17l-5-5"],
};

function SectionTitle({ children, sub }: { children: React.ReactNode; sub?: string }) {
  return (
    <>
      <h2 className="text-3xl font-bold text-uv sm:text-4xl">{children}</h2>
      {sub && <p className="mt-2.5 text-[#4a4560]">{sub}</p>}
    </>
  );
}

const STEPS = [
  { icon: ICONS.clipboard, title: "1. Avalie", text: "Informe modelo e estado. Veja o preço de referência." },
  { icon: ICONS.search, title: "2. Vistoria", text: "Técnica no aparelho e apagamento dos dados." },
  { icon: ICONS.scale, title: "3. Oferta", text: "Compradores disputam e a conta fica aberta." },
  { icon: ICONS.money, title: "4. Receba", text: "Pagamento e certificado de apagamento." },
];

const STATS: Array<[string, string]> = [
  ["48", "aparelhos avaliados no exemplo"],
  ["R$ 31–35 mil", "faixa de ofertas por lote"],
  ["NIST 800-88", "apagamento certificado"],
  ["100%", "código aberto (Aferi)"],
];

// Exemplo real do motor: iPhone 13 G3, base R$ 1.920.
const BREAKDOWN: Array<[string, number]> = [
  ["Logística", 35],
  ["Garantia", 58],
  ["Impostos", 115],
  ["Margem", 230],
];

const TESTIMONIALS = [
  { quote: "Vi a conta inteira antes de aceitar. Vendi meu iPhone antigo por um preço justo.", name: "Camila Duarte", role: "Designer", initials: "CD" },
  { quote: "Escoamos 120 aparelhos da frota com certificado de apagamento. O jurídico adorou.", name: "Rafael Nunes", role: "Gerente de TI", initials: "RN" },
  { quote: "Processo simples e transparente. O dinheiro caiu em dois dias.", name: "Kenji Sato", role: "Aposentado", initials: "KS" },
];

const FAQ: Array<[string, string]> = [
  [
    "O valor do simulador é garantido?",
    "É uma estimativa pela nossa conta aberta: base de referência do modelo × fator do grau − deduções. O valor final depende da vistoria e das ofertas das empresas compradoras — você só aceita se gostar do preço.",
  ],
  [
    "O que acontece se o aparelho for diferente do descrito?",
    "A vistoria reavalia o grau pelo mesmo padrão aberto (G1–G5) e a conta é refeita na sua frente. Se a nova oferta não agradar, você não vende e o aparelho volta.",
  ],
  [
    "Meus dados são apagados?",
    "Sim. O apagamento segue o padrão NIST 800-88 e você recebe o certificado de apagamento. Nenhum aparelho segue para um comprador com dados do dono anterior.",
  ],
  [
    "O que é o padrão aberto de grading?",
    "É a Aferi Spec: a régua pública G1–G5 que classifica o estado do aparelho, com o código do motor de cotação aberto para qualquer pessoa auditar.",
  ],
  [
    "Vocês compram meu lote?",
    "Não. Nós não compramos nem vendemos aparelhos: avaliamos com o padrão aberto, mostramos a conta completa e as ofertas reais de empresas compradoras parceiras. Quem compra são elas — você escolhe a melhor oferta.",
  ],
  [
    "Quais modelos entram?",
    "Os modelos da tabela de preços vigente — hoje os principais iPhones, Galaxy, Moto e Redmi. Se o seu não estiver na lista, fale com a gente pelo formulário de contato.",
  ],
];

export default function LandingPage() {
  const trustPolicy = loadTrustPolicy();
  return (
    <div className="uxp">
      {/* Hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-14 sm:px-6 lg:grid-cols-2 lg:pt-20">
        <Reveal>
          <h1 className="text-[2.6rem] font-bold leading-[1.1] text-uv sm:text-6xl lg:text-[3.4rem]">
            Seu celular parado vale dinheiro. Descubra quanto em{" "}
            <span className="text-uv-light">30 segundos.</span>
          </h1>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-[#4a4560]">
            Avaliamos com padrão aberto, mostramos a conta completa e você só vende se
            gostar do preço.
          </p>
          <div className="mt-8 flex flex-wrap gap-3.5">
            <Link href="/simulador" className="uxp-btn uxp-btn-primary">
              Simular meu aparelho
            </Link>
            <a href="#empresas" className="uxp-btn uxp-btn-outline">
              Enviar lote B2B
            </a>
          </div>
          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium">
            {["Sem taxa escondida", "Dados apagados", "Código aberto"].map((item) => (
              <li key={item} className="flex items-center gap-1.5">
                <span aria-hidden="true" className="flex h-[18px] w-[18px] items-center justify-center rounded-full bg-uv p-0.5 text-white">
                  <Icon d={ICONS.check} size={11} />
                </span>
                {item}
              </li>
            ))}
          </ul>
        </Reveal>
        <Reveal delay={120}>
          <HeroSimulator />
        </Reveal>
      </section>

      {/* Faixa de stats */}
      <section aria-label="Números do exemplo" className="bg-uv text-white">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-8 px-4 py-10 text-center sm:px-6 lg:grid-cols-4">
          {STATS.map(([value, label]) => (
            <div key={label}>
              <p className="text-3xl font-bold">{value}</p>
              <p className="mt-1 text-sm text-white/85">{label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Como funciona */}
      <section id="como-funciona" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-20 sm:px-6">
        <Reveal>
          <SectionTitle sub="Quatro passos, do envio ao dinheiro na conta.">
            Como funciona
          </SectionTitle>
        </Reveal>
        <div className="relative mt-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div
            aria-hidden="true"
            className="absolute left-[12%] right-[12%] top-8 hidden border-t-2 border-dashed border-uv-light lg:block"
          />
          {STEPS.map((step, i) => (
            <Reveal key={step.title} delay={i * 100} className="relative text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-uv text-white shadow-lg shadow-uv/30">
                <Icon d={step.icon} size={28} />
              </div>
              <h3 className="mt-5 text-lg font-bold">{step.title}</h3>
              <p className="mx-auto mt-1.5 max-w-[240px] text-sm leading-relaxed text-[#4a4560]">
                {step.text}
              </p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Grading */}
      <section id="grading" className="scroll-mt-24 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <Reveal>
            <SectionTitle sub="A mesma régua para pessoa física, frota e comprador.">
              Grading
            </SectionTitle>
          </Reveal>
          <Reveal delay={100} className="mt-8">
            <GradingSection />
          </Reveal>
        </div>
      </section>

      {/* A conta */}
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2">
        <Reveal>
          <SectionTitle>A conta, sem mistério</SectionTitle>
          <p className="mt-3 max-w-md leading-relaxed text-[#4a4560]">
            Preço = base × fator do grau − deduções. Cada centavo aparece antes de você
            aceitar.
          </p>
          <p className="mt-6 max-w-lg rounded-3xl bg-uv-soft/70 px-5 py-4 text-sm">
            <strong>Exemplo:</strong> aparelho G3 com base de R$ 1.920 recebe oferta de{" "}
            <strong className="text-uv">R$ 1.482</strong>.
          </p>
        </Reveal>
        <Reveal delay={120}>
          <div className="uxp-card p-6 sm:p-8">
            <div className="flex items-baseline justify-between text-sm">
              <span className="font-medium">Base de referência</span>
              <span className="font-bold">R$ 1.920</span>
            </div>
            <div className="mt-2 h-2.5 rounded-full bg-uv" />
            {BREAKDOWN.map(([label, value], i) => (
              <div key={label} className="mt-5">
                <div className="flex items-baseline justify-between text-sm">
                  <span className="font-medium">{label}</span>
                  <span className="font-bold text-red-600">− R$ {value}</span>
                </div>
                <div className="relative mt-2 h-2.5 rounded-full bg-uv-bg">
                  <div
                    className="uxp-bar absolute right-0 top-0 h-full rounded-full bg-[#f3a6a6]"
                    style={{ width: `${Math.max((value / 1920) * 100, 2.5)}%`, animationDelay: `${i * 120}ms` }}
                  />
                </div>
              </div>
            ))}
            <div className="mt-7 flex items-baseline justify-between border-t border-uv-soft pt-5">
              <span className="text-sm font-bold">Valor oferecido</span>
              <span className="text-3xl font-bold text-uv">R$ 1.482</span>
            </div>
          </div>
        </Reveal>
      </section>

      {/* Procedência verificável */}
      <section id="procedencia" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-20 sm:px-6">
        <Reveal>
          <SectionTitle sub="Consulta oficial registrada, passaporte digital por aparelho e garantia exigida de quem vende.">
            Aqui você não compra no escuro
          </SectionTitle>
        </Reveal>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {[
            {
              title: "Consulte o IMEI você mesmo",
              text: "Disque *#06#, veja o IMEI na tela e confira de graça na Anatel (Celular Legal) e no Celular Seguro/BNCR.",
            },
            {
              title: "Passaporte digital",
              text: "Consultas com data/hora, fotos reais, bateria medida, testes, reparos e hash — um QR no anúncio abre tudo.",
            },
            {
              title: "Garantia do selo",
              text: `Quem vende com o selo oferece ${trustPolicy.warrantyMonths} meses de garantia técnica + ${trustPolicy.regretDays} dias de arrependimento. Nós avaliamos; a parceira vende.`,
            },
          ].map((card, i) => (
            <Reveal key={card.title} delay={i * 100}>
              <div className="uxp-card uxp-lift h-full p-6">
                <h3 className="text-lg font-bold text-uv">{card.title}</h3>
                <p className="mt-2 leading-relaxed text-[#4a4560]">{card.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
        <Reveal delay={150}>
          <div className="mt-8 flex flex-wrap justify-center gap-3.5">
            <Link href="/procedencia" className="uxp-btn uxp-btn-primary">
              Como conferir a procedência
            </Link>
            <Link href="/passaporte/EXEMPLO-DEMO" className="uxp-btn uxp-btn-outline">
              Passaporte de exemplo (demonstração)
            </Link>
          </div>
        </Reveal>
      </section>

      {/* Empresas */}
      <section id="empresas" className="scroll-mt-24 bg-uv text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2">
          <Reveal>
            <p className="text-sm font-bold uppercase tracking-widest text-white/80">
              Para empresas e lotes
            </p>
            <h2 className="mt-3 text-4xl font-bold leading-tight sm:text-5xl">
              Frota parada vira processo, não problema.
            </h2>
            <div className="mt-10 grid gap-4 sm:grid-cols-3">
              {[
                { icon: ICONS.gears, title: "Operações", text: "Coleta e vistoria sem dor de cabeça." },
                { icon: ICONS.coins, title: "Financeiro", text: "Baixa patrimonial com lastro." },
                { icon: ICONS.shield, title: "Compliance", text: "Certificado NIST 800-88 por aparelho." },
              ].map((card) => (
                <div key={card.title} className="rounded-3xl bg-white/15 p-5">
                  <Icon d={card.icon} size={24} />
                  <h3 className="mt-3 font-bold">{card.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-white/85">{card.text}</p>
                </div>
              ))}
            </div>
          </Reveal>
          <Reveal delay={120} className="text-uv-ink">
            <B2bForm />
          </Reveal>
        </div>
      </section>

      {/* Código aberto */}
      <section id="codigo-aberto" className="mx-auto max-w-6xl scroll-mt-24 px-4 pt-16 sm:px-6">
        <Reveal>
          <div className="uxp-card flex flex-col items-start gap-6 p-6 sm:p-8 md:flex-row md:items-center">
            <div className="flex items-center gap-5">
              <span aria-hidden="true" className="flex h-16 w-16 shrink-0 items-center justify-center rounded-3xl bg-uv-bg text-uv">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.55v-2.15c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.19 1.76 1.19 1.03 1.76 2.69 1.25 3.35.96.1-.75.4-1.25.72-1.54-2.55-.29-5.23-1.28-5.23-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.8 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.38-5.25 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.55A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z" />
                </svg>
              </span>
              <div>
                <h2 className="text-2xl font-bold text-uv">Código aberto, padrão aberto</h2>
                <p className="mt-1 text-[#4a4560]">Audite o motor de cotação e a spec G1–G5.</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3 md:ml-auto">
              <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="uxp-btn uxp-btn-primary">
                Ver repositório
              </a>
              <a
                href={`${GITHUB_URL}/tree/main/packages/spec`}
                target="_blank"
                rel="noreferrer"
                className="uxp-btn uxp-btn-outline"
              >
                Ler a Spec
              </a>
            </div>
          </div>
        </Reveal>
      </section>

      {/* Depoimentos */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <Reveal>
          <SectionTitle>Quem já desengavetou</SectionTitle>
        </Reveal>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {TESTIMONIALS.map((t, i) => (
            <Reveal key={t.name} delay={i * 100}>
              <figure className="uxp-card uxp-lift h-full p-6">
                <div aria-label="Avaliação 5 de 5" className="flex gap-0.5 text-uv-light">
                  {Array.from({ length: 5 }).map((_, s) => (
                    <svg key={s} width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" />
                    </svg>
                  ))}
                </div>
                <blockquote className="mt-4 leading-relaxed">“{t.quote}”</blockquote>
                <figcaption className="mt-5 flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="flex h-11 w-11 items-center justify-center rounded-full bg-uv-soft text-sm font-bold text-uv-dark"
                  >
                    {t.initials}
                  </span>
                  <span>
                    <span className="block text-sm font-bold">{t.name}</span>
                    <span className="block text-sm text-[#6b6584]">{t.role}</span>
                  </span>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Contato */}
      <section id="contato" className="scroll-mt-24 bg-white">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2">
          <Reveal>
            <SectionTitle>Vamos conversar?</SectionTitle>
            <p className="mt-3 max-w-md leading-relaxed text-[#4a4560]">
              Conte o que você tem parado aí. Respondemos com pessoas, sem robô de vendas.
            </p>
          </Reveal>
          <Reveal delay={120}>
            <ContactForm />
          </Reveal>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-3xl scroll-mt-24 px-4 py-20 sm:px-6">
        <Reveal>
          <h2 className="text-center text-3xl font-bold text-uv sm:text-4xl">
            Perguntas frequentes
          </h2>
        </Reveal>
        <div className="mt-10 flex flex-col gap-3.5">
          {FAQ.map(([question, answer], i) => (
            <Reveal key={question} delay={i * 60}>
              <details className="rounded-3xl bg-white px-6 py-5 shadow-sm shadow-uv/10">
                <summary className="flex items-center justify-between gap-4 font-bold">
                  {question}
                  <span aria-hidden="true" className="uxp-plus shrink-0 text-2xl font-medium leading-none text-uv">
                    +
                  </span>
                </summary>
                <p className="mt-3 leading-relaxed text-[#4a4560]">{answer}</p>
              </details>
            </Reveal>
          ))}
        </div>
      </section>

      {/* CTA final */}
      <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
        <Reveal>
          <div className="rounded-[2.5rem] bg-uv px-6 py-16 text-center text-white sm:px-12">
            <h2 className="text-4xl font-bold sm:text-5xl">Abra a gaveta. Veja o preço.</h2>
            <p className="mt-4 text-white/85">
              Leva 30 segundos e não compromete você a nada.
            </p>
            <Link href="/simulador" className="uxp-btn uxp-btn-lavender mt-8">
              Simular meu aparelho
            </Link>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
