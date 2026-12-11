import { describe, expect, it } from "vitest";
import {
  GRADES,
  GRADE_VALUES,
  GRADING_AREAS,
  GRADING_CRITERIA,
  SPEC_VERSION,
  deviceJsonSchema,
  gradeForOption,
  gradeFromOrder,
  gradingCriteriaDocument,
  gradingCriteriaJsonSchema,
  inspectionReportJsonSchema,
  lotJsonSchema,
  quoteJsonSchema,
  validateDevice,
  validateGradingCriteria,
  validateInspectionReport,
  validateLot,
  validateQuote,
} from "./index";
import {
  invalidDevice,
  invalidGradingCriteria,
  invalidInspectionReport,
  invalidLot,
  invalidQuote,
  validDevice,
  validGradingCriteria,
  validInspectionReport,
  validLot,
  validQuote,
} from "./examples";

describe("grades", () => {
  it("tem exatamente 5 grades, G1 (melhor) a G5 (pior)", () => {
    expect(GRADE_VALUES).toEqual(["G1", "G2", "G3", "G4", "G5"]);
    expect(Object.keys(GRADES)).toHaveLength(5);
    for (const grade of GRADE_VALUES) {
      expect(GRADES[grade].label.length).toBeGreaterThan(0);
    }
  });

  it("gradeFromOrder mapeia 1..5 e limita fora da faixa", () => {
    expect(gradeFromOrder(1)).toBe("G1");
    expect(gradeFromOrder(3)).toBe("G3");
    expect(gradeFromOrder(5)).toBe("G5");
    expect(gradeFromOrder(0)).toBe("G1");
    expect(gradeFromOrder(99)).toBe("G5");
  });
});

describe("critérios de grading", () => {
  it("cobre todas as áreas exigidas", () => {
    expect(GRADING_AREAS).toContain("screen");
    expect(GRADING_AREAS).toContain("liquidDamage");
    expect(GRADING_AREAS).toContain("replacedParts");
    expect(GRADING_AREAS).toContain("imei");
    expect(GRADING_AREAS).toHaveLength(11);
  });

  it("toda opção tem grade válida e gradeForOption a resolve", () => {
    for (const area of GRADING_AREAS) {
      const criteria = GRADING_CRITERIA[area];
      expect(criteria.options.length).toBeGreaterThanOrEqual(2);
      for (const option of criteria.options) {
        expect(GRADE_VALUES).toContain(option.grade);
        expect(gradeForOption(area, option.value)).toBe(option.grade);
      }
    }
    expect(gradeForOption("screen", "nao-existe")).toBeUndefined();
  });

  it("documento de critérios gerado é válido", () => {
    const doc = gradingCriteriaDocument();
    expect(doc.version).toBe(SPEC_VERSION);
    expect(validateGradingCriteria(doc).ok).toBe(true);
  });
});

describe("validadores", () => {
  it("aceita os exemplos válidos", () => {
    expect(validateDevice(validDevice)).toEqual({ ok: true, valid: true, errors: [] });
    expect(validateGradingCriteria(validGradingCriteria)).toMatchObject({ ok: true, valid: true });
    expect(validateInspectionReport(validInspectionReport)).toMatchObject({ ok: true, valid: true });
    expect(validateQuote(validQuote)).toMatchObject({ ok: true, valid: true });
    expect(validateLot(validLot)).toMatchObject({ ok: true, valid: true });
  });

  it("rejeita os exemplos inválidos com mensagens de erro", () => {
    for (const result of [
      validateDevice(invalidDevice),
      validateGradingCriteria(invalidGradingCriteria),
      validateInspectionReport(invalidInspectionReport),
      validateQuote(invalidQuote),
      validateLot(invalidLot),
    ]) {
      expect(result.ok).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    }
  });

  it("dispositivo mínimo (sem IMEI) é válido; IMEI curto não é", () => {
    expect(validateDevice({ brand: "Samsung", model: "Galaxy A54", storageGb: 128 }).ok).toBe(true);
    expect(validateDevice({ brand: "Samsung", model: "Galaxy A54", storageGb: 128, imei: "123" }).ok).toBe(false);
  });

  it("laudo sem dataWiped é inválido", () => {
    const withoutWipe = { ...validInspectionReport, dataWiped: undefined };
    expect(validateInspectionReport(withoutWipe).ok).toBe(false);
  });
});

describe("JSON Schemas", () => {
  it("todos carregam e declaram draft 2020-12", () => {
    for (const schema of [
      deviceJsonSchema,
      gradingCriteriaJsonSchema,
      inspectionReportJsonSchema,
      quoteJsonSchema,
      lotJsonSchema,
    ]) {
      expect(schema.$schema).toContain("2020-12");
      expect(typeof schema.title).toBe("string");
    }
    expect(deviceJsonSchema.properties.storageGb).toBeDefined();
    expect(quoteJsonSchema.properties.currency).toBeDefined();
  });
});
