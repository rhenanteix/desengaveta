// Tabela de lotes (empresa, parceiro e admin compartilham a apresentação).
export interface LotRow {
  id: string;
  code: string;
  name: string;
  state: string;
  deviceCount: number;
  createdAt: string;
  orgName?: string;
}

const STATE_LABELS: Record<string, string> = {
  DRAFT: "Rascunho",
  SUBMITTED: "Enviado",
  PREQUOTED: "Pré-avaliado",
  PREQUOTE_ACCEPTED: "Pré-avaliação aceita",
  COLLECTION_SCHEDULED: "Coleta agendada",
  RECEIVED: "Recebido",
  IN_INSPECTION: "Em vistoria",
  FINAL_PROPOSAL: "Proposta final",
  ACCEPTED: "Aceito",
  PARTIALLY_ACCEPTED: "Aceito em parte",
  REJECTED: "Recusado",
  SETTLED: "Acerto feito",
  CLOSED: "Encerrado",
};

export function lotStateLabel(state: string): string {
  return STATE_LABELS[state] ?? state;
}

export default function LotTable({
  lots,
  onSelect,
}: {
  lots: LotRow[];
  onSelect?: (lot: LotRow) => void;
}) {
  if (lots.length === 0) {
    return <p className="text-sm text-stone-600 dark:text-stone-300">Nenhum lote ainda.</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] text-left text-sm">
        <thead>
          <tr className="border-b border-stone-200 dark:border-stone-700">
            <th scope="col" className="py-2 pr-3">Código</th>
            <th scope="col" className="py-2 pr-3">Nome</th>
            <th scope="col" className="py-2 pr-3">Estado</th>
            <th scope="col" className="py-2 pr-3">Aparelhos</th>
            <th scope="col" className="py-2 pr-3">Criado em</th>
            <th scope="col" className="py-2"><span className="sr-only">Ações</span></th>
          </tr>
        </thead>
        <tbody>
          {lots.map((lot) => (
            <tr key={lot.id} className="border-b border-stone-100 dark:border-stone-800">
              <td className="py-3 pr-3 font-mono font-semibold">{lot.code}</td>
              <td className="py-3 pr-3">{lot.name}</td>
              <td className="py-3 pr-3"><span className="badge">{lotStateLabel(lot.state)}</span></td>
              <td className="py-3 pr-3">{lot.deviceCount}</td>
              <td className="py-3 pr-3">{new Date(lot.createdAt).toLocaleDateString("pt-BR")}</td>
              <td className="py-3">
                {onSelect && (
                  <button type="button" onClick={() => onSelect(lot)} className="font-semibold text-mint-dark underline">
                    Ver
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
