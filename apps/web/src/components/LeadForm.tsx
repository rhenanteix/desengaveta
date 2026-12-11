// Formulários de leads (lista de espera e interesse B2B) com consentimento
// LGPD obrigatório registrado, honeypot anti-bot e validação no servidor.
"use client";

import { useState } from "react";
import { t } from "@/lib/i18n";

const CONSENT_TEXT =
  "Concordo com o uso dos meus dados para contato sobre o Desengaveta, conforme a política de privacidade.";
const CONSENT_VERSION = "2026-12-11-v1";

export default function LeadForm({ kind }: { kind: "waitlist" | "b2b" }) {
  const [status, setStatus] = useState<"idle" | "sending" | "ok" | "error">("idle");
  const [message, setMessage] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("sending");
    setMessage("");
    const form = new FormData(e.currentTarget);
    const payload: Record<string, unknown> = { kind };
    for (const [key, value] of form.entries()) payload[key] = value;
    payload.consent = {
      text: CONSENT_TEXT,
      version: CONSENT_VERSION,
      at: new Date().toISOString(),
    };
    if (payload.quantity) payload.quantity = Number(payload.quantity);
    else delete payload.quantity;
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message ?? "erro");
      setStatus("ok");
      (e.target as HTMLFormElement).reset();
    } catch {
      setStatus("error");
      setMessage(t.forms.error);
    }
  }

  if (status === "ok") {
    return (
      <div className="card" role="status">
        <p className="font-semibold text-mint-dark">{t.forms.success}</p>
        <p className="mt-2 text-sm text-stone-600 dark:text-stone-300">
          Seus dados ficam guardados apenas para este contato e podem ser excluídos a seu pedido.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="card flex flex-col gap-4">
      <h3 className="text-lg font-bold">
        {kind === "waitlist" ? t.forms.waitlistTitle : t.forms.b2bTitle}
      </h3>
      <p className="text-sm text-stone-600 dark:text-stone-300">
        {kind === "waitlist" ? t.forms.waitlistText : t.forms.b2bText}
      </p>

      {kind === "b2b" ? (
        <>
          <div>
            <label className="label" htmlFor={`${kind}-company`}>
              {t.forms.company} *
            </label>
            <input
              id={`${kind}-company`}
              name="company"
              required
              className="input"
              autoComplete="organization"
            />
          </div>
          <div>
            <label className="label" htmlFor={`${kind}-role`}>
              {t.forms.role}
            </label>
            <input
              id={`${kind}-role`}
              name="role"
              className="input"
              autoComplete="organization-title"
            />
          </div>
        </>
      ) : (
        <div>
          <label className="label" htmlFor={`${kind}-name`}>
            {t.forms.name} *
          </label>
          <input id={`${kind}-name`} name="name" required className="input" autoComplete="name" />
        </div>
      )}

      <div>
        <label className="label" htmlFor={`${kind}-email`}>
          {t.forms.email} *
        </label>
        <input
          id={`${kind}-email`}
          name="email"
          type="email"
          required
          className="input"
          autoComplete="email"
        />
      </div>

      {kind === "waitlist" ? (
        <>
          <div>
            <label className="label" htmlFor={`${kind}-whatsapp`}>
              {t.forms.whatsapp}
            </label>
            <input
              id={`${kind}-whatsapp`}
              name="whatsapp"
              type="tel"
              className="input"
              autoComplete="tel"
            />
          </div>
          <div>
            <label className="label" htmlFor={`${kind}-model`}>
              {t.forms.model}
            </label>
            <input id={`${kind}-model`} name="model" className="input" autoComplete="off" />
          </div>
        </>
      ) : (
        <>
          <div>
            <label className="label" htmlFor={`${kind}-phone`}>
              {t.forms.phone} *
            </label>
            <input
              id={`${kind}-phone`}
              name="phone"
              type="tel"
              required
              className="input"
              autoComplete="tel"
            />
          </div>
          <div>
            <label className="label" htmlFor={`${kind}-quantity`}>
              {t.forms.quantity}
            </label>
            <input
              id={`${kind}-quantity`}
              name="quantity"
              type="number"
              min={1}
              className="input"
            />
          </div>
          <div>
            <label className="label" htmlFor={`${kind}-deviceType`}>
              {t.forms.deviceType}
            </label>
            <input
              id={`${kind}-deviceType`}
              name="deviceType"
              className="input"
              placeholder="Ex.: celulares corporativos, frota de vendas"
            />
          </div>
          <div>
            <label className="label" htmlFor={`${kind}-notes`}>
              {t.forms.notes}
            </label>
            <textarea id={`${kind}-notes`} name="notes" rows={3} className="input" />
          </div>
        </>
      )}

      {/* Honeypot anti-bot: invisível para pessoas. */}
      <div aria-hidden="true" className="hidden">
        <label htmlFor={`${kind}-website`}>{t.forms.honeypot}</label>
        <input id={`${kind}-website`} name="website" tabIndex={-1} autoComplete="off" />
      </div>

      <label className="flex items-start gap-2 text-sm">
        <input
          name="consentGiven"
          type="checkbox"
          required
          className="mt-1 h-4 w-4 accent-[#2F7D63]"
        />
        <span>
          {t.forms.consent} *{" "}
          <a href="/privacidade" className="underline underline-offset-2">
            Leia a política de privacidade.
          </a>
        </span>
      </label>

      {status === "error" && (
        <p role="alert" className="text-sm font-semibold text-red-700">
          {message}
        </p>
      )}
      <button type="submit" disabled={status === "sending"} className="btn-primary">
        {status === "sending" ? t.forms.sending : t.forms.submit}
      </button>
    </form>
  );
}
