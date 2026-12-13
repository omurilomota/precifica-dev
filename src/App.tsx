import { useEffect, useMemo, useState } from "react";
import { calcularPreco, estimarProjeto, formatarMoeda, type PricingInputs } from "@/lib/pricing";

const STORAGE_KEY = "precifica-dev:v1";

const PADROES: PricingInputs = {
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

function carregar(): PricingInputs {
  try {
    const bruto = localStorage.getItem(STORAGE_KEY);
    if (bruto) return { ...PADROES, ...(JSON.parse(bruto) as Partial<PricingInputs>) };
  } catch {
    /* armazenamento indisponível: usa padrões */
  }
  return PADROES;
}

export default function App() {
  const [valores, setValores] = useState<PricingInputs>(carregar);
  const [regime, setRegime] = useState("Simples Nacional");
  const [horasProjeto, setHorasProjeto] = useState(60);
  const [urgencia, setUrgencia] = useState(0);
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(valores));
    } catch {
      /* ignora */
    }
  }, [valores]);

  const resultado = useMemo(() => {
    try {
      return calcularPreco(valores);
    } catch {
      return null;
    }
  }, [valores]);

  const estimativa = useMemo(() => {
    if (!resultado) return null;
    try {
      return estimarProjeto(resultado.recomendadoHora, horasProjeto, urgencia);
    } catch {
      return null;
    }
  }, [resultado, horasProjeto, urgencia]);

  function atualizar<K extends keyof PricingInputs>(campo: K, valor: number) {
    setValores((atual) => ({ ...atual, [campo]: valor }));
    setCopiado(false);
  }

  const proposta = resultado && estimativa
    ? [
        `Proposta — desenvolvimento de software (${regime})`,
        ``,
        `Valor/hora de referência: ${formatarMoeda(resultado.recomendadoHora)}`,
        `Estimativa para ${horasProjeto}h de trabalho${urgencia > 0 ? ` (urgência de ${urgencia}%)` : ""}:`,
        `· Conservador: ${formatarMoeda(estimativa.conservador)}`,
        `· Ideal: ${formatarMoeda(estimativa.ideal)}`,
        `· Premium (escopo estendido): ${formatarMoeda(estimativa.premium)}`,
        ``,
        `O valor final é fechado após o levantamento do escopo. Manutenção mensal pode ser incluída como valor recorrente.`,
      ].join("\n")
    : "";

  async function copiarProposta() {
    try {
      await navigator.clipboard.writeText(proposta);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
  }

  const campo = (
    rotulo: string,
    chave: keyof PricingInputs,
    opcoes: { passo?: string; min?: number; max?: number; dica?: string } = {},
  ) => (
    <div className="field" key={chave}>
      <label htmlFor={chave}>{rotulo}</label>
      <input
        id={chave}
        type="number"
        inputMode="decimal"
        min={opcoes.min ?? 0}
        max={opcoes.max}
        step={opcoes.passo ?? "any"}
        value={Number.isFinite(valores[chave]) ? valores[chave] : ""}
        onChange={(e) => atualizar(chave, Number(e.target.value))}
      />
      {opcoes.dica ? <span className="hint">{opcoes.dica}</span> : null}
    </div>
  );

  return (
    <div className="wrap">
      <header>
        <h1>PrecificaDev</h1>
        <p>
          Descubra o valor/hora mínimo que sustenta o seu negócio de freelancer — custo de vida,
          impostos, ferramentas e margem — e monte a faixa de preço do projeto com os números na mesa.
        </p>
      </header>

      <main className="grid">
        <section className="panel" aria-labelledby="seus-numeros">
          <h2 id="seus-numeros">Seus números</h2>
          {campo("Renda mensal desejada (R$)", "rendaMensalDesejada")}
          {campo("Custos fixos mensais (R$)", "custosFixosMensais")}
          {campo("Ferramentas mensais (R$)", "ferramentasMensais")}
          {campo("Dias úteis por mês", "diasUteisMes", { passo: "1", min: 1 })}
          {campo("Horas por dia", "horasPorDia", { min: 1 })}
          {campo("Utilização (% do tempo faturável)", "utilizacao", {
            min: 0.05,
            max: 1,
            passo: "0.05",
            dica: "0,7 = 70% — o resto é reunião, suporte e prospecção.",
          })}
          {campo("Imposto sobre a receita (%)", "impostoPercentual", {
            dica: "MEI, Simples Anexo III/V ou autônomo: use a sua alíquota efetiva.",
          })}
          {campo("Provisão férias/13º/reserva (%)", "provisaoPercentual")}
          {campo("Margem de lucro (%)", "margemLucroPercentual")}
          <div className="field">
            <label htmlFor="fatorSenioridade">Senioridade</label>
            <select
              id="fatorSenioridade"
              value={valores.fatorSenioridade}
              onChange={(e) => atualizar("fatorSenioridade", Number(e.target.value))}
            >
              <option value={1}>Em início — mercado (×1,0)</option>
              <option value={1.25}>Pleno (×1,25)</option>
              <option value={1.5}>Sênior / especialista (×1,5)</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="regime">Regime (aparece na proposta)</label>
            <select id="regime" value={regime} onChange={(e) => setRegime(e.target.value)}>
              <option>MEI</option>
              <option>Simples Nacional</option>
              <option>Autônomo</option>
              <option>Outro</option>
            </select>
          </div>
        </section>

        <section className="panel" aria-labelledby="resultado">
          <h2 id="resultado">Seu valor/hora</h2>
          {resultado ? (
            <>
              <p className="big">{formatarMoeda(resultado.recomendadoHora)}<span style={{ fontSize: "1rem", color: "var(--muted)" }}> /hora recomendado</span></p>
              <dl className="breakdown">
                <div><dt>Piso mínimo (sem lucro)</dt><dd>{formatarMoeda(resultado.pisoHora)}/h</dd></div>
                <div><dt>Horas vendáveis/mês</dt><dd>{resultado.horasVendaveisMes.toFixed(1)}h</dd></div>
                <div><dt>Base mensal necessária</dt><dd>{formatarMoeda(resultado.baseMensal)}</dd></div>
                <div><dt>Com provisão ({valores.provisaoPercentual}%)</dt><dd>{formatarMoeda(resultado.baseComProvisao)}</dd></div>
              </dl>
              {resultado.avisos.map((aviso) => (
                <p className="warning" key={aviso}>{aviso}</p>
              ))}

              <h2 style={{ marginTop: 24 }}>E o projeto?</h2>
              <div className="field">
                <label htmlFor="horasProjeto">Horas estimadas do projeto</label>
                <input
                  id="horasProjeto" type="number" min={1} value={horasProjeto}
                  onChange={(e) => setHorasProjeto(Number(e.target.value))}
                />
              </div>
              <div className="field">
                <label htmlFor="urgencia">Urgência (%)</label>
                <input
                  id="urgencia" type="number" min={0} max={100} value={urgencia}
                  onChange={(e) => setUrgencia(Number(e.target.value))}
                />
              </div>
              {estimativa ? (
                <div className="faixa" role="group" aria-label="Faixa de preço do projeto">
                  <div><span>Conservador</span><strong>{formatarMoeda(estimativa.conservador)}</strong></div>
                  <div><span>Ideal</span><strong>{formatarMoeda(estimativa.ideal)}</strong></div>
                  <div><span>Premium</span><strong>{formatarMoeda(estimativa.premium)}</strong></div>
                </div>
              ) : null}
              <button type="button" onClick={copiarProposta}>
                {copiado ? "Proposta copiada ✓" : "Copiar proposta pronta"}
              </button>
              {proposta ? <pre className="proposal">{proposta}</pre> : null}
            </>
          ) : (
            <p className="warning">Confira os números: utilização precisa estar entre 0,05 e 1 e os percentuais abaixo de 100.</p>
          )}
        </section>
      </main>

      <footer>
        MVP estático: seus números ficam só no seu navegador (localStorage), sem conta e sem servidor.
        O cálculo é uma referência de piso — impostos reais variam por regime e faixa; confirme a sua alíquota efetiva.
      </footer>
    </div>
  );
}
