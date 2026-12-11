// Notificações via @desengaveta/integrations (ConsoleNotifier em dev,
// Resend quando configurado). O acesso é defensivo: se o provider não
// expuser o método esperado, o aviso vai para o console e a operação
// principal não falha.
import { ConsoleNotifier } from "@desengaveta/integrations";

type NotifierLike = {
  notify?: (message: unknown) => unknown;
  send?: (message: unknown) => unknown;
};

function getNotifier(): NotifierLike | null {
  try {
    return new ConsoleNotifier() as unknown as NotifierLike;
  } catch {
    return null;
  }
}

export async function notifyLeadCreated(lead: {
  kind: string;
  email: string;
}): Promise<void> {
  const message = {
    channel: "lead",
    kind: lead.kind,
    email: lead.email,
    text: `Novo lead (${lead.kind}): ${lead.email}`,
  };
  const notifier = getNotifier();
  try {
    if (notifier?.notify) await notifier.notify(message);
    else if (notifier?.send) await notifier.send(message);
    else console.info("[notifier]", message.text);
  } catch (e) {
    console.info("[notifier] falha ao notificar (não bloqueante):", e);
  }
}

export async function notifyLotEvent(
  lotCode: string,
  text: string,
): Promise<void> {
  const notifier = getNotifier();
  try {
    if (notifier?.notify) await notifier.notify({ channel: "lot", lotCode, text });
    else if (notifier?.send) await notifier.send({ channel: "lot", lotCode, text });
    else console.info("[notifier]", lotCode, text);
  } catch {
    /* não bloqueante */
  }
}

/**
 * E-mail transacional via Resend (REST, sem dependência nova).
 * Sem RESEND_API_KEY/EMAIL_FROM, não envia e retorna false — em produção
 * isso significa que o link mágico não chega; configure as variáveis
 * (ver docs/deploy.md). Nunca loga o link/token.
 */
export async function sendEmail(input: {
  to: string;
  subject: string;
  text: string;
}): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) return false;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to: [input.to], subject: input.subject, text: input.text }),
    });
    if (!response.ok) {
      console.error("[email] Resend recusou o envio:", response.status);
      return false;
    }
    return true;
  } catch (error) {
    console.error("[email] falha ao enviar:", error);
    return false;
  }
}

export async function sendMagicLinkEmail(
  email: string,
  link: string,
): Promise<boolean> {
  return sendEmail({
    to: email,
    subject: "Seu link de acesso — Desengaveta / Aferi",
    text:
      `Olá!\n\nUse este link para entrar (vale por 15 minutos):\n${link}\n\n` +
      "Se você não pediu este acesso, ignore este e-mail.",
  });
}
