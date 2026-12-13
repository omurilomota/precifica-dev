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

/* ------------------------------------------------------------------ */
/* Precificar o SITE vendido: escopo + stack + contexto de mercado.    */
/* Multiplicadores são premissas ajustáveis no produto — não estatística. */
/* ------------------------------------------------------------------ */

export type StackId = "estatica" | "react" | "fullstack" | "java";

export type StackProfile = {
  label: string;
  baseHours: number;
  extraPageHours: number;
  /** Quanto esse perfil reposiciona o preço percebido pelo cliente. */
  valueMultiplier: number;
};

export const STACKS: Record<StackId, StackProfile> = {
  estatica: { label: "Página estática (HTML/CSS/JS)", baseHours: 8, extraPageHours: 2, valueMultiplier: 0.85 },
  react: { label: "Site React + Vite (front)", baseHours: 14, extraPageHours: 3, valueMultiplier: 1.0 },
  fullstack: { label: "Full-stack Next.js + PostgreSQL", baseHours: 26, extraPageHours: 5, valueMultiplier: 1.35 },
  java: { label: "Full-stack Java Spring Boot + React/TypeScript", baseHours: 34, extraPageHours: 7, valueMultiplier: 1.55 },
};

export type SiteFeature = { id: string; label: string; hours: number };

export const SITE_FEATURES: SiteFeature[] = [
  { id: "catalogo", label: "Catálogo de produtos/serviços", hours: 8 },
  { id: "pedidos", label: "Pedidos, sacola ou agendamento", hours: 8 },
  { id: "login", label: "Login/contas de cliente", hours: 6 },
  { id: "painel", label: "Painel do dono (admin)", hours: 8 },
  { id: "pagamento", label: "Pagamento online (Pix/cartão)", hours: 6 },
  { id: "integracoes", label: "Integrações (WhatsApp, mapas, e-mail...)", hours: 6 },
  { id: "seo", label: "SEO básico + performance", hours: 3 },
];

export type MarketContextId = "simples" | "interior-competitivo" | "metropole" | "remoto-premium";

export type MarketContext = {
  label: string;
  /** Poder de compra típico do cliente naquela praça (1 = referência). */
  marketMultiplier: number;
  competition: "baixa" | "media" | "alta";
};

export const MARKET_CONTEXTS: Record<MarketContextId, MarketContext> = {
  simples: { label: "Cidade simples / baixa renda", marketMultiplier: 0.75, competition: "baixa" },
  "interior-competitivo": { label: "Interior SP/Sul competitivo", marketMultiplier: 1.0, competition: "alta" },
  metropole: { label: "Metrópole / mercado aquecido", marketMultiplier: 1.45, competition: "alta" },
  "remoto-premium": { label: "Remoto para cliente fora da base", marketMultiplier: 1.3, competition: "media" },
};

export type SiteInputs = {
  stack: StackId;
  paginas: number;
  features: string[];
  urgenciaPercentual: number;
  contextoCliente: MarketContextId;
  concorrencia: "baixa" | "media" | "alta";
};

export type SiteResult = {
  horasEstimadas: number;
  pisoSite: number;
  recomendadoSite: number;
  faixaMercado: { baixo: number; ideal: number; alto: number };
  stackRecomendada: StackId;
  motivoStack: string;
};

const FEATURES_COM_BANCO = new Set(["catalogo", "pedidos", "login", "painel", "pagamento"]);

export function estimarHorasSite(inputs: SiteInputs): number {
  if (inputs.paginas < 1) throw new RangeError("O site precisa de pelo menos 1 página.");
  const perfil = STACKS[inputs.stack];
  const extras = SITE_FEATURES.filter((f) => inputs.features.includes(f.id)).reduce(
    (soma, f) => soma + f.hours,
    0,
  );
  return perfil.baseHours + Math.max(0, inputs.paginas - 1) * perfil.extraPageHours + extras;
}

export function recomendarStack(
  inputs: SiteInputs,
): { stackId: StackId; motivo: string } {
  const precisaBanco = inputs.features.some((f) => FEATURES_COM_BANCO.has(f));
  const mercado = MARKET_CONTEXTS[inputs.contextoCliente].marketMultiplier;

  if (!precisaBanco && inputs.contextoCliente === "simples") {
    return {
      stackId: "estatica",
      motivo: "Mercado simples e escopo sem banco/login: página estática rápida, barata de manter e suficiente para vender.",
    };
  }
  if (precisaBanco && inputs.concorrencia === "alta" && (inputs.features.includes("pagamento") || inputs.features.includes("integracoes"))) {
    return {
      stackId: "java",
      motivo: "Concorrência arisca e escopo robusto: Java + Spring Boot com React/TypeScript diferencia e justifica o preço maior.",
    };
  }
  if (precisaBanco) {
    return {
      stackId: "fullstack",
      motivo: "O escopo exige banco de dados, login ou painel: full-stack Next.js + PostgreSQL entrega sem inflar a stack.",
    };
  }
  if (mercado >= 1.3) {
    return {
      stackId: "react",
      motivo: "Cliente de mercado aquecido valoriza visual e experiência: React/Vite com acabamento premium.",
    };
  }
  return {
    stackId: "react",
    motivo: "Escopo institucional sem banco: React/Vite equilibra custo, velocidade e aparência profissional.",
  };
}

export function calcularSite(hourInputs: PricingInputs, site: SiteInputs): SiteResult {
  const preco = calcularPreco(hourInputs);
  const perfil = STACKS[site.stack];
  const contexto = MARKET_CONTEXTS[site.contextoCliente];
  const horasEstimadas = estimarHorasSite(site);
  const urgencia = 1 + Math.max(0, site.urgenciaPercentual) / 100;

  const pisoSite = horasEstimadas * preco.pisoHora * urgencia;
  const recomendadoSite = horasEstimadas * preco.recomendadoHora * urgencia;

  // Concorrência alta pressiona para baixo — exceto quando a stack cheia
  // diferencia de verdade, aí ela sustenta prêmio.
  let fatorConcorrencia = 1;
  if (site.concorrencia === "alta") {
    fatorConcorrencia = site.stack === "fullstack" || site.stack === "java" ? 1.06 : 0.92;
  } else if (site.concorrencia === "media") {
    fatorConcorrencia = 0.98;
  }

  const idealMercado = recomendadoSite * perfil.valueMultiplier * contexto.marketMultiplier * fatorConcorrencia;
  const { stackId, motivo } = recomendarStack(site);

  return {
    horasEstimadas,
    pisoSite,
    recomendadoSite,
    faixaMercado: { baixo: idealMercado * 0.82, ideal: idealMercado, alto: idealMercado * 1.18 },
    stackRecomendada: stackId,
    motivoStack: motivo,
  };
}

/* ------------------------------------------------------------------ */
/* Mensalidade recorrente do site vendido.                             */
/* ------------------------------------------------------------------ */

export type MensalidadeInputs = {
  rendaMensalDesejada: number;
  custosNegocioMensais: number;
  /** Hospedagem/domínio/suporte/taxa por cliente, por mês. */
  custoPorClienteMensal: number;
  clientesAlvo: number;
  impostoPercentual: number;
  provisaoPercentual: number;
  margemPercentual: number;
};

export function calcularMensalidade(inputs: MensalidadeInputs): {
  mensalidadeMinima: number;
  mesesMediosPorCliente: (churnMensal: number) => number;
  ltvLiquido: (mensalidade: number, churnMensal: number) => number;
} {
  if (inputs.clientesAlvo <= 0) throw new RangeError("Clientes-alvo precisa ser maior que zero.");
  if (inputs.impostoPercentual < 0 || inputs.impostoPercentual >= 100) {
    throw new RangeError("Imposto percentual precisa estar entre 0 e 99,9.");
  }
  const base = (inputs.rendaMensalDesejada + inputs.custosNegocioMensais) * (1 + inputs.provisaoPercentual / 100);
  const totalNecessario = (base + inputs.clientesAlvo * inputs.custoPorClienteMensal) * (1 + inputs.margemPercentual / 100);
  const mensalidadeMinima = totalNecessario / (1 - inputs.impostoPercentual / 100) / inputs.clientesAlvo;

  const mesesMediosPorCliente = (churnMensal: number) => (churnMensal > 0 ? 1 / churnMensal : 0);
  const ltvLiquido = (mensalidade: number, churnMensal: number) =>
    (mensalidade * (1 - inputs.impostoPercentual / 100) - inputs.custoPorClienteMensal) *
    mesesMediosPorCliente(churnMensal);

  return { mensalidadeMinima, mesesMediosPorCliente, ltvLiquido };
}

/** Quantos clientes ativos sustentam a renda a um preço dado (Infinity se o preço não cobre nem o custo por cliente). */
export function clientesNecessarios(
  mensalidade: number,
  base: Pick<MensalidadeInputs, "rendaMensalDesejada" | "custosNegocioMensais" | "custoPorClienteMensal" | "impostoPercentual" | "provisaoPercentual">,
): number {
  const liquidoPorCliente =
    mensalidade * (1 - base.impostoPercentual / 100) - base.custoPorClienteMensal;
  if (liquidoPorCliente <= 0) return Number.POSITIVE_INFINITY;
  const necessario =
    (base.rendaMensalDesejada + base.custosNegocioMensais) * (1 + base.provisaoPercentual / 100);
  return Math.ceil(necessario / liquidoPorCliente);
}

export function formatarMoeda(valor: number): string {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
