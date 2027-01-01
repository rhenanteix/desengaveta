// Tela de vistoria por aparelho (parceiro técnico): checklist por área,
// testes funcionais, fotos por URL (sem EXIF — avisar o avaliador),
// IMEI informado x lido, bloqueios, peças trocadas, dano por líquido e
// confirmação de apagamento. Rascunho + laudo final imutável.
"use client";

import { useState } from "react";
import { t } from "@/lib/i18n";

export interface InspectionDevice {
  id: string;
  lotId: string;
  imei: string;
  brand: string;
  model: string;
  storageGb: number;
  declaredGrade?: string;
  state: string;
}

const AREAS = [
  { key: "screen", label: "Tela" },
  { key: "body", label: "Traseira / carcaça" },
  { key: "edges", label: "Bordas" },
  { key: "cameras", label: "Câmeras" },
  { key: "battery", label: "Bateria" },
  { key: "functions", label: "Funcionalidades" },
  { key: "accessories", label: "Acessórios" },
];

const TESTS = [
  { key: "touch", label: "Toque da tela" },
  { key: "wifi", label: "Wi-Fi" },
  { key: "bluetooth", label: "Bluetooth" },
  { key: "speaker", label: "Alto-falante" },
  { key: "mic", label: "Microfone" },
  { key: "charging", label: "Carregamento" },
  { key: "buttons", label: "Botões" },
  { key: "fingerprint", label: "Biometria" },
];

const GRADES = ["G1", "G2", "G3", "G4", "G5"];

export default function InspectionForm({
  device,
  onSaved,
}: {
  device: InspectionDevice;
  onSaved: () => void;
}) {
  const [grades, setGrades] = useState<Record<string, string>>({
    screen: "G2", body: "G2", edges: "G2", cameras: "G2", battery: "G2", functions: "G2", accessories: "G2",
  });
  const [tests, setTests] = useState<Record<string, boolean>>(
    Object.fromEntries(TESTS.map((x) => [x.key, true])),
  );
  const [photos, setPhotos] = useState<string[]>(["", "", "", ""]);
  const [imeiRead, setImeiRead] = useState("");
  const [locks, setLocks] = useState({ icloud: false, google: false, mdm: false });
  const [replacedParts, setReplacedParts] = useState(false);
  const [replacedPartsDetail, setReplacedPartsDetail] = useState("");
  const [liquidDamage, setLiquidDamage] = useState(false);
  const [wiped, setWiped] = useState(false);
  const [batteryHealthPct, setBatteryHealthPct] = useState("");
  const [batteryCycles, setBatteryCycles] = useState("");
  const [imeiPhotoUrl, setImeiPhotoUrl] = useState("");
  const [originalParts, setOriginalParts] = useState(true);
  const [wipeMethod, setWipeMethod] = useState("nist-800-88-purge");
  const [notes, setNotes] = useState("");
  const [inspectorName, setInspectorName] = useState("");
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);

  const imeiMismatch = imeiRead.trim() !== "" && imeiRead.trim() !== device.imei;

  async function save(finalize: boolean) {
    setSaving(true);
    setStatus("");
    const payload = {
      gradesByArea: grades,
      tests,
      photos: photos.map((p) => p.trim()).filter(Boolean),
      imeiRead: imeiRead.trim(),
      locks,
      replacedParts,
      replacedPartsDetail,
      liquidDamage,
      wiped,
      batteryHealthPct: batteryHealthPct ? Number(batteryHealthPct) : undefined,
      batteryCycles: batteryCycles ? Number(batteryCycles) : undefined,
      imeiPhotoUrl: imeiPhotoUrl.trim() || undefined,
      originalParts,
      wipeMethod,
      notes,
      inspectorName,
      finalize,
    };
    try {
      const res = await fetch(
        `/api/lots/${device.lotId}/devices/${device.id}/inspect`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message ?? "erro");
      setStatus(
        finalize
          ? "Laudo finalizado. O laudo é imutável e o PDF pode ser baixado."
          : "Rascunho salvo.",
      );
      onSaved();
    } catch (e) {
      setStatus(e instanceof Error ? e.message : t.forms.error);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      className="card flex flex-col gap-5"
      onSubmit={(e) => e.preventDefault()}
      aria-label={`Vistoria de ${device.brand} ${device.model}`}
    >
      <div>
        <h3 className="text-lg font-bold">
          {device.brand} {device.model} · {device.storageGb} GB
        </h3>
        <p className="text-sm text-stone-600 dark:text-stone-300">
          IMEI informado: <span className="font-mono">{device.imei}</span>
          {device.declaredGrade ? ` · Grade declarada: ${device.declaredGrade}` : ""}
        </p>
      </div>

      <fieldset>
        <legend className="label">Grade por área (G1 melhor — G5 pior)</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {AREAS.map((area) => (
            <div key={area.key}>
              <label className="label" htmlFor={`grade-${area.key}`}>{area.label}</label>
              <select
                id={`grade-${area.key}`}
                className="input"
                value={grades[area.key]}
                onChange={(e) => setGrades((g) => ({ ...g, [area.key]: e.target.value }))}
              >
                {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            </div>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="label">Testes funcionais</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {TESTS.map((test) => (
            <label key={test.key} className="flex items-center gap-2 rounded-2xl border border-stone-200 px-3 py-2 text-sm dark:border-stone-700">
              <input
                type="checkbox"
                checked={tests[test.key]}
                onChange={(e) => setTests((x) => ({ ...x, [test.key]: e.target.checked }))}
                className="h-4 w-4 accent-[#2F7D63]"
              />
              {test.label}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="label">Fotos (URLs)</legend>
        <p className="mb-2 text-xs text-stone-500 dark:text-stone-400">
          Envie links de fotos já sem metadados EXIF (remova localização e dados do aparelho antes de subir). Tipos aceitos: JPG, PNG ou WebP.
        </p>
        {photos.map((photo, i) => (
          <input
            key={i}
            className="input mb-2"
            type="url"
            placeholder={`URL da foto ${i + 1} (obrigatória para finalizar: frente, verso, bordas, tela ligada)`}
            value={photo}
            onChange={(e) =>
              setPhotos((p) => p.map((v, j) => (j === i ? e.target.value : v)))
            }
          />
        ))}
      </fieldset>

      <div>
        <label className="label" htmlFor="imei-read">IMEI lido no aparelho *</label>
        <input
          id="imei-read"
          className="input font-mono"
          inputMode="numeric"
          value={imeiRead}
          onChange={(e) => setImeiRead(e.target.value)}
          placeholder="15 dígitos"
        />
        {imeiMismatch && (
          <p role="alert" className="mt-1 text-sm font-semibold text-red-700">
            {t.portals.imeiMismatch}
          </p>
        )}
      </div>

      <fieldset>
        <legend className="label">Bloqueios</legend>
        <div className="flex flex-wrap gap-4 text-sm">
          {(["icloud", "google", "mdm"] as const).map((key) => (
            <label key={key} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={locks[key]}
                onChange={(e) => setLocks((l) => ({ ...l, [key]: e.target.checked }))}
                className="h-4 w-4 accent-[#2F7D63]"
              />
              {key === "icloud" ? "iCloud" : key === "google" ? "Google" : "Gestão corporativa (MDM)"}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className="label" htmlFor="insp-battery-pct">Saúde da bateria (%)</label>
          <input
            id="insp-battery-pct"
            className="input"
            type="number"
            min={0}
            max={100}
            inputMode="numeric"
            value={batteryHealthPct}
            onChange={(e) => setBatteryHealthPct(e.target.value)}
            placeholder="Ex.: 87 (sobrepõe o grade de bateria)"
          />
        </div>
        <div>
          <label className="label" htmlFor="insp-original-parts">Peças originais?</label>
          <select
            id="insp-original-parts"
            className="input"
            value={originalParts ? "sim" : "nao"}
            onChange={(e) => setOriginalParts(e.target.value === "sim")}
          >
            <option value="sim">Sim, todas originais</option>
            <option value="nao">Não — há peça de terceiro</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="insp-wipe-method">Método de sanitização</label>
          <select
            id="insp-wipe-method"
            className="input"
            value={wipeMethod}
            onChange={(e) => setWipeMethod(e.target.value)}
          >
            <option value="nist-800-88-purge">NIST 800-88 — Purge</option>
            <option value="nist-800-88-clear">NIST 800-88 — Clear</option>
            <option value="factory-reset">Reset de fábrica verificado</option>
            <option value="other">Outro (detalhar nas observações)</option>
          </select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="insp-battery-cycles">Ciclos da bateria</label>
          <input
            id="insp-battery-cycles"
            className="input"
            type="number"
            min={0}
            inputMode="numeric"
            value={batteryCycles}
            onChange={(e) => setBatteryCycles(e.target.value)}
            placeholder="Ex.: 412 (quando o aparelho informa)"
          />
        </div>
        <div>
          <label className="label" htmlFor="insp-imei-photo">Foto do IMEI na tela (*#06#)</label>
          <input
            id="insp-imei-photo"
            className="input"
            type="url"
            value={imeiPhotoUrl}
            onChange={(e) => setImeiPhotoUrl(e.target.value)}
            placeholder="URL da foto (JPG, PNG ou WebP, sem EXIF)"
          />
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
            Exigida pelo selo de procedência: tela com o IMEI ao lado do aparelho.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-2 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={replacedParts} onChange={(e) => setReplacedParts(e.target.checked)} className="h-4 w-4 accent-[#2F7D63]" />
          Peças trocadas
        </label>
        {replacedParts && (
          <input className="input" placeholder="Quais peças?" value={replacedPartsDetail} onChange={(e) => setReplacedPartsDetail(e.target.value)} />
        )}
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={liquidDamage} onChange={(e) => setLiquidDamage(e.target.checked)} className="h-4 w-4 accent-[#2F7D63]" />
          Dano por líquido
        </label>
        <label className="flex items-center gap-2 font-semibold">
          <input type="checkbox" checked={wiped} onChange={(e) => setWiped(e.target.checked)} className="h-4 w-4 accent-[#2F7D63]" />
          Apagamento de dados confirmado
        </label>
      </div>

      <div>
        <label className="label" htmlFor="insp-notes">Observações</label>
        <textarea id="insp-notes" rows={3} className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      <div>
        <label className="label" htmlFor="insp-name">Nome do avaliador *</label>
        <input id="insp-name" className="input" value={inspectorName} onChange={(e) => setInspectorName(e.target.value)} required />
      </div>

      {status && <p role="status" className="text-sm font-semibold">{status}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => save(false)} disabled={saving} className="btn-outline">
          {t.portals.saveDraft}
        </button>
        <button
          type="button"
          onClick={() => save(true)}
          disabled={saving || !imeiRead.trim() || !inspectorName.trim() || !wiped}
          className="btn-primary"
          title={!wiped ? "Confirme o apagamento de dados para finalizar." : undefined}
        >
          {t.portals.finalizeReport}
        </button>
      </div>
    </form>
  );
}
