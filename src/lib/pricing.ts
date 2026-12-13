export type PricingInputs = {
  /** Quanto você quer receber por mês, líquido. */
  rendaMensalDesejada: number;
  /** Custos fixos mensais (aluguel, contas, plano de saúde...). */
  custosFixosMensais: number;
  /** Ferramentas mensais (hospedagem, software, domínio...). */
  ferramentasMensais: number;
  diasUteisMes: number;
  horasPorDia: number;
  /** Fração das horas que realmente vira trabalho faturável (0 < x <= 1). */
  utilizacao: number;
  /** Imposto sobre a receita, em percentual (ex.: 6 = 6%). */
  impostoPercentual: number;
  /** Provisão para férias, 13º e reserva, em percentual sobre a base. */
  provisaoPercentual: number;
  /** Margem de lucro sobre o piso, em percentual. */
  margemLucroPercentual: number;
  /** Multiplicador de senioridade (1 = mercado, 1.25 = sênior, 1.5 = especialista). */
  fatorSenioridade: number;
};

export type PricingResult = {
  horasVendaveisMes: number;
  baseMensal: number;
  baseComProvisao: number;
  /** Valor/hora mínimo para sustentar a base (sem lucro). */
  pisoHora: number;
  /** Valor/hora recomendado (piso + margem + senioridade). */
  recomendadoHora: number;
  avisos: string[];
};

export type ProjectEstimate = {
  conservador: number;
  ideal: number;
  premium: number;
};

function assertValido(inputs: PricingInputs): void {
  if (inputs.diasUteisMes <= 0 || inputs.horasPorDia <= 0) {
    throw new RangeError("Dias úteis por mês e horas por dia precisam ser maiores que zero.");
  }
  if (inputs.utilizacao <= 0 || inputs.utilizacao > 1) {
    throw new RangeError("Utilização precisa estar entre 0 e 1 (ex.: 0,7 = 70% do tempo faturável).");
  }
  if (inputs.impostoPercentual < 0 || inputs.impostoPercentual >= 100) {
    throw new RangeError("Imposto percentual precisa estar entre 0 e 99,9.");
  }
  if (inputs.rendaMensalDesejada < 0 || inputs.custosFixosMensais < 0 || inputs.ferramentasMensais < 0) {
    throw new RangeError("Valores mensais não podem ser negativos.");
  }
}

export function calcularPreco(inputs: PricingInputs): PricingResult {
  assertValido(inputs);

  const horasVendaveisMes =
    inputs.diasUteisMes * inputs.horasPorDia * inputs.utilizacao;
  const baseMensal =
    inputs.rendaMensalDesejada + inputs.custosFixosMensais + inputs.ferramentasMensais;
  const baseComProvisao = baseMensal * (1 + inputs.provisaoPercentual / 100);

  // Gross-up: o imposto incide sobre a receita, então o preço precisa ser
  // maior que a base dividida pelas horas vendáveis.
  const pisoHora =
    baseComProvisao / (1 - inputs.impostoPercentual / 100) / horasVendaveisMes;
  const recomendadoHora =
    pisoHora * (1 + inputs.margemLucroPercentual / 100) * inputs.fatorSenioridade;

  const avisos: string[] = [];
  if (inputs.utilizacao > 0.85) {
    avisos.push(
      "Utilização acima de 85% é otimista: reuniões, suporte e prospecção também comem horas.",
    );
  }
  if (inputs.provisaoPercentual < 10) {
    avisos.push("Provisão abaixo de 10% deixa férias e 13º descobertos. Revise.");
  }
  if (inputs.margemLucroPercentual <= 0) {
    avisos.push("Margem zero: você só paga as contas. Qualquer imprevisto vira prejuízo.");
  }

  return { horasVendaveisMes, baseMensal, baseComProvisao, pisoHora, recomendadoHora, avisos };
}

export function estimarProjeto(
  recomendadoHora: number,
  horasEstimadas: number,
  urgenciaPercentual = 0,
): ProjectEstimate {
  if (horasEstimadas <= 0) {
    throw new RangeError("Horas estimadas do projeto precisam ser maiores que zero.");
  }
  const urgencia = 1 + Math.max(0, urgenciaPercentual) / 100;
  return {
    conservador: horasEstimadas * 0.85 * recomendadoHora * urgencia,
    ideal: horasEstimadas * recomendadoHora * urgencia,
    premium: horasEstimadas * 1.25 * recomendadoHora * urgencia,
  };
}

export function formatarMoeda(valor: number): string {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
