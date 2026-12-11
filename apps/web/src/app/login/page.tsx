// Login por link mágico. Em dev, o link aparece na tela.
"use client";

import { useState } from "react";
import { t } from "@/lib/i18n";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [devLink, setDevLink] = useState("");
  const [status, setStatus] = useState("");
  const [sending, setSending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    setStatus("");
    setDevLink("");
    try {
      const res = await fetch("/api/auth/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message ?? "erro");
      setStatus(t.login.sent);
      if (data.devLink) setDevLink(data.devLink);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : t.forms.error);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <h1 className="text-3xl font-bold">{t.login.title}</h1>
      <p className="mt-2 text-stone-600 dark:text-stone-300">{t.login.subtitle}</p>
      <form onSubmit={onSubmit} className="card mt-6 flex flex-col gap-4">
        <div>
          <label className="label" htmlFor="login-email">{t.login.email}</label>
          <input
            id="login-email"
            type="email"
            required
            className="input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            placeholder="voce@empresa.com.br"
          />
        </div>
        <p className="text-xs text-stone-500 dark:text-stone-400">
          Contas de demonstração: admin@desengaveta.dev · company@exemplo.com.br · parceiro@exemplo.com.br · comprador@exemplo.com.br
        </p>
        <button type="submit" disabled={sending} className="btn-primary">
          {t.login.sendLink}
        </button>
        {status && <p role="status" className="text-sm font-semibold">{status}</p>}
        {devLink && (
          <p className="rounded-2xl bg-mint-soft px-3 py-2 text-sm break-all dark:bg-mint-dark/20">
            {t.login.devLink}:{" "}
            <a href={devLink} className="font-semibold text-mint-dark underline">{devLink}</a>
          </p>
        )}
      </form>
    </div>
  );
}
