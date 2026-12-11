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
