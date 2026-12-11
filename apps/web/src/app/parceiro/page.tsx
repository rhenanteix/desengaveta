// Portal do parceiro técnico: fila de vistoria e laudo por aparelho.
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import InspectionForm, { type InspectionDevice } from "@/components/InspectionForm";
import { t } from "@/lib/i18n";

export default function PartnerPage() {
  const router = useRouter();
  const [queue, setQueue] = useState<InspectionDevice[]>([]);
  const [selected, setSelected] = useState<InspectionDevice | null>(null);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("");

  const loadQueue = useCallback(async () => {
    const res = await fetch("/api/partner/queue");
    if (res.status === 401) { router.push("/login"); return; }
    const data = await res.json();
    setQueue(data.devices ?? []);
    setLoading(false);
  }, [router]);

  useEffect(() => { loadQueue(); }, [loadQueue]);

  if (loading) return <p className="mx-auto max-w-6xl px-4 py-10">{t.portals.loading}</p>;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10">
      <div>
        <h1 className="text-3xl font-bold">{t.portals.partnerTitle}</h1>
        <p className="mt-2 text-sm text-stone-600 dark:text-stone-300">
          Vistorie cada aparelho com o checklist do padrão aberto. O laudo
          finalizado é imutável e gera PDF com assinatura do avaliador.
        </p>
      </div>

      <div className="card">
        <h2 className="text-lg font-bold">{t.portals.inspectionQueue}</h2>
        {queue.length === 0 ? (
          <p className="mt-3 text-sm text-stone-600 dark:text-stone-300">{t.portals.noData}</p>
        ) : (
          <ul className="mt-4 flex flex-col gap-3">
            {queue.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 px-4 py-3 dark:border-stone-700">
                <div>
                  <p className="font-semibold">{d.brand} {d.model} · {d.storageGb} GB</p>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    IMEI <span className="font-mono">{d.imei}</span> · Grade declarada: {d.declaredGrade ?? "—"} · {d.state}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button type="button" className="btn-primary px-4 py-2 text-sm" onClick={() => setSelected(d)}>
                    {t.portals.startInspection}
                  </button>
                  <a className="btn-outline px-4 py-2 text-sm" href={`/api/lots/${d.lotId}/devices/${d.id}/inspect`} target="_blank" rel="noreferrer">
                    {t.portals.downloadReport}
                  </a>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {selected && (
        <InspectionForm
          device={selected}
          onSaved={() => {
            setStatus("Vistoria salva.");
            void loadQueue();
          }}
        />
      )}
      {status && <p role="status" className="text-sm font-semibold">{status}</p>}
    </div>
  );
}
