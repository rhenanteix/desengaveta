// Formulários da landing UX Pilot (B2B, contato, newsletter) salvando
// via /api/leads, com consentimento LGPD registrado e honeypot anti-bot.
"use client";

import { useState } from "react";

const CONSENT_TEXT =
  "Concordo com o uso dos meus dados para contato sobre o Desengaveta, conforme a política de privacidade.";
const NEWSLETTER_CONSENT_TEXT =
  "Concordo em receber a newsletter do Desengaveta por e-mail e com o uso do meu e-mail para esse envio, conforme a política de privacidade. Posso pedir a exclusão a qualquer momento.";
const CONSENT_VERSION = "2026-12-11-v1";

type Kind = "b2b" | "contact" | "newsletter";

function useLeadSubmit(kind: Kind) {
  const [status, setStatus] = useState<"idle" | "sending" | "ok" | "error">("idle");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("sending");
    const formEl = e.currentTarget;
    const payload: Record<string, unknown> = { kind };
    for (const [key, value] of new FormData(formEl).entries()) payload[key] = value;
    delete payload.consentGiven;
    payload.consent = {
      text: kind === "newsletter" ? NEWSLETTER_CONSENT_TEXT : CONSENT_TEXT,
      version: CONSENT_VERSION,
      at: new Date().toISOString(),
    };
    if (payload.quantity) payload.quantity = Number(payload.quantity);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("erro");
      setStatus("ok");
      formEl.reset();
    } catch {
      setStatus("error");
    }
  }

  return { status, onSubmit };
}

function Honeypot({ kind }: { kind: Kind }) {
  return (
    <div aria-hidden="true" className="hidden">
      <label htmlFor={`${kind}-website`}>Não preencha</label>
      <input id={`${kind}-website`} name="website" tabIndex={-1} autoComplete="off" />
    </div>
  );
}

function Consent({ kind, dark = false }: { kind: Kind; dark?: boolean }) {
  return (
    <label className={`flex items-start gap-2 text-xs leading-snug ${dark ? "text-white/85" : "text-[#6b6584]"}`}>
      <input
        name="consentGiven"
        type="checkbox"
        required
        className="mt-0.5 h-4 w-4 shrink-0 accent-[#6C4CF1]"
      />
      <span>
        {kind === "newsletter"
          ? "Concordo em receber a newsletter por e-mail, conforme a política de privacidade. *"
          : "Concordo com o uso dos meus dados para contato, conforme a política de privacidade. *"}
      </span>
    </label>
  );
}

function Feedback({ status, okText }: { status: string; okText: string }) {
  if (status === "ok")
    return (
      <p role="status" className="rounded-2xl bg-uv-soft px-4 py-3 text-sm font-semibold text-uv-dark">
        {okText}
      </p>
    );
  if (status === "error")
    return (
      <p role="alert" className="text-sm font-semibold text-red-700">
        Não foi possível enviar agora. Confira os dados e tente de novo.
      </p>
    );
  return null;
}

export function B2bForm() {
  const { status, onSubmit } = useLeadSubmit("b2b");
  return (
    <form onSubmit={onSubmit} className="uxp-card p-6 sm:p-8" noValidate>
      <h3 className="text-xl font-bold">Enviar lote B2B</h3>
      <div className="mt-5 flex flex-col gap-3.5">
        <div>
          <label htmlFor="b2b-company" className="sr-only">Empresa</label>
          <input id="b2b-company" name="company" required placeholder="Empresa" autoComplete="organization" className="uxp-input" />
        </div>
        <div>
          <label htmlFor="b2b-email" className="sr-only">E-mail corporativo</label>
          <input id="b2b-email" name="email" type="email" required placeholder="E-mail corporativo" autoComplete="email" className="uxp-input" />
        </div>
        <div>
          <label htmlFor="b2b-quantity" className="sr-only">Quantidade de aparelhos</label>
          <input id="b2b-quantity" name="quantity" type="number" min={1} placeholder="Quantidade de aparelhos" className="uxp-input" />
        </div>
        <Honeypot kind="b2b" />
        <Consent kind="b2b" />
        <Feedback status={status} okText="Recebido! Vamos preparar a proposta do seu lote e responder por e-mail." />
        <button type="submit" disabled={status === "sending"} className="uxp-btn uxp-btn-primary w-full">
          {status === "sending" ? "Enviando…" : "Pedir proposta"}
        </button>
      </div>
    </form>
  );
}

export function ContactForm() {
  const { status, onSubmit } = useLeadSubmit("contact");
  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-name" className="mb-1.5 block text-sm font-semibold">Nome</label>
          <input id="contact-name" name="name" required autoComplete="name" className="uxp-input" />
        </div>
        <div>
          <label htmlFor="contact-email" className="mb-1.5 block text-sm font-semibold">E-mail</label>
          <input id="contact-email" name="email" type="email" required autoComplete="email" className="uxp-input" />
        </div>
      </div>
      <div className="mt-4">
        <label htmlFor="contact-notes" className="mb-1.5 block text-sm font-semibold">Mensagem</label>
        <textarea id="contact-notes" name="notes" rows={4} className="uxp-input resize-y" />
      </div>
      <Honeypot kind="contact" />
      <div className="mt-4">
        <Consent kind="contact" />
      </div>
      <div className="mt-4">
        <Feedback status={status} okText="Mensagem enviada! Respondemos por e-mail." />
      </div>
      <button type="submit" disabled={status === "sending"} className="uxp-btn uxp-btn-primary mt-4">
        {status === "sending" ? "Enviando…" : "Enviar mensagem"}
      </button>
    </form>
  );
}

export function NewsletterForm() {
  const { status, onSubmit } = useLeadSubmit("newsletter");
  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="flex items-center gap-2">
        <label htmlFor="newsletter-email" className="sr-only">Seu e-mail</label>
        <input
          id="newsletter-email"
          name="email"
          type="email"
          required
          placeholder="Seu e-mail"
          autoComplete="email"
          className="uxp-input !rounded-full"
        />
        <button
          type="submit"
          disabled={status === "sending"}
          aria-label="Assinar newsletter"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-uv text-white transition-colors hover:bg-uv-dark disabled:opacity-55"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </button>
      </div>
      <Honeypot kind="newsletter" />
      <div className="mt-3">
        <Consent kind="newsletter" />
      </div>
      <div className="mt-3">
        <Feedback status={status} okText="Inscrição feita! Bem-vindo(a) à newsletter." />
      </div>
    </form>
  );
}
