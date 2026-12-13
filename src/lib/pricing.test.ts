import { describe, expect, it } from "vitest";
import {
  calcularMensalidade,
  calcularPreco,
  calcularSite,
  clientesNecessarios,
  estimarHorasSite,
  recomendarStack,
  estimarProjeto,
  type PricingInputs,
  type SiteInputs,
} from "./pricing";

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

describe("precificar o site (escopo + stack + mercado)", () => {
  const siteBase: SiteInputs = {
    stack: "fullstack",
    paginas: 5,
    features: ["catalogo", "pedidos", "painel"],
    urgenciaPercentual: 0,
    contextoCliente: "interior-competitivo",
    concorrencia: "alta",
  };

  it("estima horas por stack, páginas extras e features", () => {
    // fullstack: 26 base + 4×5 páginas + 8+8+8 features = 70
    expect(estimarHorasSite(siteBase)).toBe(70);
    expect(() => estimarHorasSite({ ...siteBase, paginas: 0 })).toThrow(RangeError);
  });

  it("mercado aquecido paga mais pelo mesmo escopo que cidade simples", () => {
    const simples = calcularSite(base, { ...siteBase, contextoCliente: "simples", concorrencia: "baixa" });
    const metropole = calcularSite(base, { ...siteBase, contextoCliente: "metropole" });
    expect(metropole.faixaMercado.ideal).toBeGreaterThan(simples.faixaMercado.ideal);
    expect(simples.faixaMercado.baixo).toBeLessThan(simples.faixaMercado.ideal);
    expect(simples.faixaMercado.ideal).toBeLessThan(simples.faixaMercado.alto);
  });

  it("concorrência alta derruba estática, mas sustenta prêmio em full-stack", () => {
    const estaticaAlta = calcularSite(base, { ...siteBase, stack: "estatica", features: [] });
    const estaticaBaixa = calcularSite(base, { ...siteBase, stack: "estatica", features: [], concorrencia: "baixa" });
    expect(estaticaAlta.faixaMercado.ideal / estaticaAlta.recomendadoSite).toBeLessThan(
      estaticaBaixa.faixaMercado.ideal / estaticaBaixa.recomendadoSite,
    );
    const javaAlta = calcularSite(base, { ...siteBase, stack: "java" });
    expect(javaAlta.faixaMercado.ideal).toBeGreaterThan(javaAlta.recomendadoSite);
  });

  it("recomenda estática para cidade simples sem banco e Java para concorrência arisca com pagamento", () => {
    expect(
      recomendarStack({ ...siteBase, stack: "estatica", features: [], contextoCliente: "simples", concorrencia: "baixa" }).stackId,
    ).toBe("estatica");
    expect(
      recomendarStack({ ...siteBase, features: ["pagamento", "login", "painel"] }).stackId,
    ).toBe("java");
  });
});

describe("mensalidade recorrente", () => {
  const mensal = {
    rendaMensalDesejada: 6000,
    custosNegocioMensais: 800,
    custoPorClienteMensal: 15,
    clientesAlvo: 30,
    impostoPercentual: 6,
    provisaoPercentual: 15,
    margemPercentual: 20,
  };

  it("calcula mensalidade mínima com gross-up e margem", () => {
    const r = calcularMensalidade(mensal);
    const esperado = ((6800 * 1.15 + 30 * 15) * 1.2) / 0.94 / 30;
    expect(r.mensalidadeMinima).toBeCloseTo(esperado);
    expect(() => calcularMensalidade({ ...mensal, clientesAlvo: 0 })).toThrow(RangeError);
  });

  it("a R$ 50/mês são necessários bem mais de 100 clientes para R$ 6 mil", () => {
    const n = clientesNecessarios(50, mensal);
    expect(n).toBeGreaterThan(100);
    expect(Number.isFinite(n)).toBe(true);
  });

  it("preço que não cobre o custo por cliente nunca atinge a renda", () => {
    expect(clientesNecessarios(10, mensal)).toBe(Number.POSITIVE_INFINITY);
  });

  it("LTV usa meses médios = 1/churn", () => {
    const r = calcularMensalidade(mensal);
    expect(r.mesesMediosPorCliente(0.05)).toBeCloseTo(20);
    expect(r.ltvLiquido(50, 0.05)).toBeCloseTo((50 * 0.94 - 15) * 20);
  });
});
