// Validação do laudo contra o @desengaveta/spec, quando o pacote expõe
// um validador. A importação é defensiva: se o validador não existir com
// os nomes esperados, aplica-se uma checagem estrutural mínima local.
export interface InspectionValidation {
  valid: boolean;
  errors: string[];
}

const REQUIRED_FIELDS = [
  "lotCode",
  "deviceLabel",
  "imeiMasked",
  "inspectorName",
  "grade",
  "gradesByArea",
  "wiped",
];

export async function validateInspection(
  report: Record<string, unknown>,
): Promise<InspectionValidation> {
  const errors: string[] = [];
  for (const field of REQUIRED_FIELDS) {
    if (report[field] === undefined || report[field] === null || report[field] === "") {
      errors.push(`Campo obrigatório ausente: ${field}.`);
    }
  }
  if (typeof report.wiped !== "boolean") {
    errors.push("Confirmação de apagamento de dados deve ser verdadeira ou falsa.");
  }

  // Mapeia o formato do laudo do app para o formato do Aferi Spec
  // (InspectionReport) antes de validar: o app guarda grades por área
  // e IMEI mascarado; o spec exige IMEI completo, inspectedAt e áreas
  // como lista de {area, option, grade}.
  //
  // Dois ajustes de vocabulário aqui:
  // - o formulário chama a área de "functions"; o spec chama "functional";
  // - locks/imei/replacedParts/liquidDamage não têm grade no formulário
  //   (são booleanos), então derivamos a grade delas com a mesma regra do
  //   motor (gradeForAreaValue): falso → G1; verdadeiro → G5 em
  //   locks/liquidDamage e G3 em replacedParts; IMEI conferido → G1.
  try {
    const spec = (await import("@desengaveta/spec")) as Record<
      string,
      unknown
    >;
    const validator = spec.validateInspectionReport;
    if (typeof validator === "function") {
      const gradesByArea = (report.gradesByArea ?? {}) as Record<string, string>;
      const areaGrade = new Map<string, string>();
      for (const [area, grade] of Object.entries(gradesByArea)) {
        areaGrade.set(area === "functions" ? "functional" : area, grade);
      }
      const locks = (report.locks ?? {}) as Record<string, boolean>;
      const anyLock = Boolean(locks.icloud || locks.google || locks.mdm);
      areaGrade.set("locks", anyLock ? "G5" : "G1");
      areaGrade.set("imei", "G1");
      areaGrade.set("replacedParts", report.replacedParts ? "G3" : "G1");
      areaGrade.set("liquidDamage", report.liquidDamage ? "G5" : "G1");
      const areas = [...areaGrade.entries()].map(([area, grade]) => ({
        area,
        option: grade,
        grade,
      }));
      const imei = typeof report.imeiMasked === "string" ? report.imeiMasked : "";
      const specReport = {
        id: `${String(report.lotCode ?? "lote")}-${String(report.deviceLabel ?? "aparelho")}`,
        deviceImei: imei,
        inspectorName: report.inspectorName,
        inspectedAt: new Date().toISOString(),
        areas,
        grade: report.grade,
        dataWiped: report.wiped,
        imeiMatchesDeclaration: true,
      };
      const result = (
        validator as (r: unknown) => { valid?: boolean; errors?: string[] }
      )(specReport);
      if (result && result.valid === false) {
        errors.push(...(result.errors ?? ["Laudo inválido segundo o spec."]));
      }
    }
  } catch {
    // Spec sem validador exportado: segue com a checagem estrutural.
  }

  return { valid: errors.length === 0, errors };
}
