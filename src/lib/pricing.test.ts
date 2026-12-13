import { describe, expect, it } from "vitest";
import { calcularPreco, estimarProjeto, type PricingInputs } from "./pricing";

const base: PricingInputs = {
  rendaMensalDesejada: 6000,
  custosFixosMensais: 1500,
  ferramentasMensais: 300,
  diasUteisMes: 21,
  horasPorDia: 8,
  utilizacao: 0.7,
  impostoPercentual: 6,
  provisaoPercentual: 15,
  margemLucroPercentual: 20,
  fatorSenioridade: 1.25,
};

describe("calcularPreco", () => {
  it("calcula horas vendáveis, base, piso e recomendado com gross-up de imposto", () => {
    const r = calcularPreco(base);
    expect(r.horasVendaveisMes).toBeCloseTo(21 * 8 * 0.7);
    expect(r.baseMensal).toBe(7800);
    expect(r.baseComProvisao).toBeCloseTo(7800 * 1.15);
    const pisoEsperado = (7800 * 1.15) / 0.94 / (21 * 8 * 0.7);
    expect(r.pisoHora).toBeCloseTo(pisoEsperado);
    expect(r.recomendadoHora).toBeCloseTo(pisoEsperado * 1.2 * 1.25);
  });

  it("rejeita utilização inválida e imposto >= 100%", () => {
    expect(() => calcularPreco({ ...base, utilizacao: 0 })).toThrow(RangeError);
    expect(() => calcularPreco({ ...base, utilizacao: 1.4 })).toThrow(RangeError);
    expect(() => calcularPreco({ ...base, impostoPercentual: 100 })).toThrow(RangeError);
    expect(() => calcularPreco({ ...base, diasUteisMes: 0 })).toThrow(RangeError);
  });

  it("avisa quando utilização é otimista demais", () => {
    const r = calcularPreco({ ...base, utilizacao: 0.95 });
    expect(r.avisos.some((a) => a.includes("85%"))).toBe(true);
  });
});

describe("estimarProjeto", () => {
  it("mantém conservador < ideal < premium e aplica urgência", () => {
    const e = estimarProjeto(100, 40, 20);
    expect(e.conservador).toBeLessThan(e.ideal);
    expect(e.ideal).toBeLessThan(e.premium);
    expect(e.ideal).toBeCloseTo(40 * 100 * 1.2);
  });

  it("rejeita horas zero", () => {
    expect(() => estimarProjeto(100, 0)).toThrow(RangeError);
  });
});
