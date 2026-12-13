import { useEffect, useMemo, useState } from "react";
import {
  calcularMensalidade,
  calcularPreco,
  calcularSite,
  clientesNecessarios,
  estimarProjeto,
  formatarMoeda,
  MARKET_CONTEXTS,
  SITE_FEATURES,
  STACKS,
  type MarketContextId,
  type MensalidadeInputs,
  type PricingInputs,
  type SiteInputs,
  type StackId,
} from "@/lib/pricing";

const STORAGE_KEY = "precifica-dev:v2";
type Aba = "site" | "mensalidade" | "hora";

const PADROES_HORA: PricingInputs = {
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

const PADROES_MENSALIDADE: MensalidadeInputs = {
  rendaMensalDesejada: 6000,
  custosNegocioMensais: 800,
  custoPorClienteMensal: 15,
  clientesAlvo: 30,
  impostoPercentual: 6,
  provisaoPercentual: 15,
  margemPercentual: 20,
};

function carregarHora(): PricingInputs {
  try {
    const bruto = localStorage.getItem(STORAGE_KEY);
    if (bruto) return { ...PADROES_HORA, ...(JSON.parse(bruto) as Partial<PricingInputs>) };
  } catch {
    /* usa padrões */
  }
  return PADROES_HORA;
}

function CampoNumero({
  id,
  label,
  value,
  onChange,
  dica,
  min = 0,
  max,
  step = "any",
}: {
  id: string;
  label: string;
  value: number;
  onChange: (v: number) => void;
  dica?: string;
  min?: number;
  max?: number;
  step?: string;
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        min={min}
        max={max}
        step={step}
        value={Number.isFinite(value) ? value : ""}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      {dica ? <span className="hint">{dica}</span> : null}
    </div>
  );
}

export default function App() {
  const [aba, setAba] = useState<Aba>("mensalidade");
  const [hora, setHora] = useState<PricingInputs>(carregarHora);
  const [regime, setRegime] = useState("Simples Nacional");
  const [copiado, setCopiado] = useState<string | null>(null);

  // Aba Site
  const [site, setSite] = useState<SiteInputs>({
    stack: "fullstack",
    paginas: 5,
    features: ["catalogo", "pedidos", "painel"],
    urgenciaPercentual: 0,
    contextoCliente: "interior-competitivo",
    concorrencia: "alta",
  });
  const [mensalidadeSugerida, setMensalidadeSugerida] = useState(50);

  // Aba Mensalidade
  const [mensal, setMensal] = useState<MensalidadeInputs>(PADROES_MENSALIDADE);
  const [precoSimulado, setPrecoSimulado] = useState(50);
  const [churnPercentual, setChurnPercentual] = useState(5);

  // Aba Hora (projeto avulso)
  const [horasProjeto, setHorasProjeto] = useState(60);
  const [urgenciaHora, setUrgenciaHora] = useState(0);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(hora));
    } catch {
      /* ignora */
    }
  }, [hora]);

  const precoHora = useMemo(() => {
    try {
      return calcularPreco(hora);
    } catch {
      return null;
    }
  }, [hora]);

  const resultadoSite = useMemo(() => {
    try {
      return calcularSite(hora, site);
    } catch {
      return null;
    }
  }, [hora, site]);

  const resultadoMensal = useMemo(() => {
    try {
      return calcularMensalidade(mensal);
    } catch {
      return null;
    }
  }, [mensal]);

  const clientesParaPreco = useMemo(() => clientesNecessarios(precoSimulado, mensal), [precoSimulado, mensal]);

  const estimativaHora = useMemo(() => {
    if (!precoHora) return null;
    try {
      return estimarProjeto(precoHora.recomendadoHora, horasProjeto, urgenciaHora);
    } catch {
      return null;
    }
  }, [precoHora, horasProjeto, urgenciaHora]);

  async function copiar(chave: string, texto: string) {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(chave);
    } catch {
      setCopiado(null);
    }
  }

  function alternarFeature(id: string, marcada: boolean) {
    setSite((atual) => ({
      ...atual,
      features: marcada ? [...atual.features, id] : atual.features.filter((f) => f !== id),
    }));
  }

  const propostaSite =
    resultadoSite
      ? [
          `Proposta — site sob medida (${regime})`,
          `Escopo estimado: ${resultadoSite.horasEstimadas.toFixed(0)}h · ${STACKS[site.stack].label}`,
          ``,
          `Investimento (setup único): ${formatarMoeda(resultadoSite.faixaMercado.ideal)}`,
          `Faixa conforme o mercado do cliente: ${formatarMoeda(resultadoSite.faixaMercado.baixo)} – ${formatarMoeda(resultadoSite.faixaMercado.alto)}`,
          `Mensalidade sugerida (hospedagem, manutenção e suporte): ${formatarMoeda(mensalidadeSugerida)}/mês`,
          ``,
          `O valor final é fechado após o levantamento do escopo.`,
        ].join("\n")
      : "";

  const propostaMensal =
    resultadoMensal
      ? [
          `Plano mensal do seu site (${regime})`,
          `Mensalidade de referência calculada: ${formatarMoeda(resultadoMensal.mensalidadeMinima)}/mês por cliente ativo`,
          `Inclui: hospedagem, manutenção, backups, atualizações e suporte dentro do escopo contratado.`,
          `Setup inicial do site é cobrado à parte, conforme o escopo.`,
        ].join("\n")
      : "";

  const propostaHora =
    precoHora && estimativaHora
      ? [
          `Proposta — projeto (${regime})`,
          `Valor/hora de referência: ${formatarMoeda(precoHora.recomendadoHora)}`,
          `Estimativa para ${horasProjeto}h${urgenciaHora > 0 ? ` (urgência de ${urgenciaHora}%)` : ""}: ${formatarMoeda(estimativaHora.conservador)} (conservador) · ${formatarMoeda(estimativaHora.ideal)} (ideal) · ${formatarMoeda(estimativaHora.premium)} (premium)`,
        ].join("\n")
      : "";

  const atualizaHora = <K extends keyof PricingInputs>(campo: K, valor: number) =>
    setHora((atual) => ({ ...atual, [campo]: valor }));
  const atualizaMensal = <K extends keyof MensalidadeInputs>(campo: K, valor: number) =>
    setMensal((atual) => ({ ...atual, [campo]: valor }));

  return (
    <div className="wrap">
      <header>
        <h1>Quanto cobrar por mês pelo site que você vende?</h1>
        <p>
          Comece pela sua meta: quanto você quer ganhar por mês transformando site em mensalidade.
          A calculadora mostra o preço mínimo por cliente — e, na aba do site, quanto vale o setup
          na conversa com o cliente.
        </p>
      </header>

      <nav className="tabs" role="tablist" aria-label="Modos de precificação">
        {(
          [
            ["mensalidade", "Mensalidade — sua renda"],
            ["site", "Site para o cliente"],
            ["hora", "Por hora (avulso)"],
          ] as [Aba, string][]
        ).map(([id, rotulo]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={aba === id}
            className={`tab${aba === id ? " is-active" : ""}`}
            onClick={() => setAba(id)}
          >
            {rotulo}
          </button>
        ))}
      </nav>

      {aba === "site" ? (
        <main className="grid" aria-label="Precificar o site">
          <section className="panel" aria-labelledby="escopo">
            <h2 id="escopo">O site que você vai vender</h2>
            <div className="field">
              <label htmlFor="stack">Stack proposta</label>
              <select
                id="stack"
                value={site.stack}
                onChange={(e) => setSite({ ...site, stack: e.target.value as StackId })}
              >
                {(Object.keys(STACKS) as StackId[]).map((id) => (
                  <option key={id} value={id}>
                    {STACKS[id].label}
                  </option>
                ))}
              </select>
              <span className="hint">A stack muda horas, custo de manutenção e quanto o mercado paga.</span>
            </div>
            <CampoNumero
              id="paginas"
              label="Páginas (incluindo a inicial)"
              value={site.paginas}
              min={1}
              step="1"
              onChange={(v) => setSite({ ...site, paginas: Math.max(1, Math.floor(v) || 1) })}
            />
            <fieldset className="checks">
              <legend>O que o site precisa ter</legend>
              {SITE_FEATURES.map((feature) => (
                <label key={feature.id} className="check-item">
                  <input
                    type="checkbox"
                    checked={site.features.includes(feature.id)}
                    onChange={(e) => alternarFeature(feature.id, e.target.checked)}
                  />
                  <span>{feature.label}</span>
                  <small>~{feature.hours}h</small>
                </label>
              ))}
            </fieldset>
            <CampoNumero
              id="urgenciaSite"
              label="Urgência / prazo apertado (%)"
              value={site.urgenciaPercentual}
              onChange={(v) => setSite({ ...site, urgenciaPercentual: v })}
            />
            <div className="field">
              <label htmlFor="contextoCliente">Onde o cliente está (mercado dele)</label>
              <select
                id="contextoCliente"
                value={site.contextoCliente}
                onChange={(e) => setSite({ ...site, contextoCliente: e.target.value as MarketContextId })}
              >
                {(Object.keys(MARKET_CONTEXTS) as MarketContextId[]).map((id) => (
                  <option key={id} value={id}>
                    {MARKET_CONTEXTS[id].label} — concorrência {MARKET_CONTEXTS[id].competition}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="concorrencia">Concorrência na sua praça</label>
              <select
                id="concorrencia"
                value={site.concorrencia}
                onChange={(e) => setSite({ ...site, concorrencia: e.target.value as SiteInputs["concorrencia"] })}
              >
                <option value="baixa">Baixa — poucos fazendo site bem feito</option>
                <option value="media">Média</option>
                <option value="alta">Alta — mercado arisco, precisa diferenciar</option>
              </select>
            </div>
            <CampoNumero
              id="mensalidadeSugerida"
              label="Mensalidade que você pretende cobrar (R$/mês)"
              value={mensalidadeSugerida}
              onChange={setMensalidadeSugerida}
              dica="Ex.: R$ 50/mês por site no ar. Detalhe o cálculo na aba Mensalidade."
            />
            <div className="field">
              <label htmlFor="regimeSite">Seu regime (aparece na proposta)</label>
              <select id="regimeSite" value={regime} onChange={(e) => setRegime(e.target.value)}>
                <option>MEI</option>
                <option>Simples Nacional</option>
                <option>Autônomo</option>
                <option>Outro</option>
              </select>
            </div>
          </section>

          <section className="panel" aria-labelledby="preco-site">
            <h2 id="preco-site">Quanto vale esse site</h2>
            {resultadoSite ? (
              <>
                <p className="big">
                  {formatarMoeda(resultadoSite.faixaMercado.ideal)}
                  <span style={{ fontSize: "1rem", color: "var(--muted)" }}> setup ideal neste mercado</span>
                </p>
                <dl className="breakdown">
                  <div><dt>Horas estimadas do escopo</dt><dd>{resultadoSite.horasEstimadas.toFixed(0)}h</dd></div>
                  <div><dt>Piso (só suas contas)</dt><dd>{formatarMoeda(resultadoSite.pisoSite)}</dd></div>
                  <div><dt>Seu preço pela sua hora</dt><dd>{formatarMoeda(resultadoSite.recomendadoSite)}</dd></div>
                  <div><dt>Faixa de mercado do cliente</dt><dd>{formatarMoeda(resultadoSite.faixaMercado.baixo)} – {formatarMoeda(resultadoSite.faixaMercado.alto)}</dd></div>
                </dl>
                <div className="stack-tip" role="note">
                  <strong>Stack recomendada: {STACKS[resultadoSite.stackRecomendada].label}.</strong>
                  <p>{resultadoSite.motivoStack}</p>
                </div>
                <p className="hint">
                  Os multiplicadores de stack e de praça são premissas editáveis no código para você
                  calibrar com o seu mercado — não são estatísticas oficiais.
                </p>
                <button type="button" onClick={() => copiar("site", propostaSite)}>
                  {copiado === "site" ? "Proposta copiada ✓" : "Copiar proposta do site"}
                </button>
                {propostaSite ? <pre className="proposal">{propostaSite}</pre> : null}
              </>
            ) : (
              <p className="warning">Confira o escopo: pelo menos 1 página e a sua hora calculada na aba “Por hora”.</p>
            )}
          </section>
        </main>
      ) : null}

      {aba === "mensalidade" ? (
        <>
        <p className="guia">
          Passo a passo: <strong>1)</strong> sua meta de renda → <strong>2)</strong> custos e clientes →
          <strong> 3)</strong> preço por mês. Sem meta clara, qualquer preço parece errado na hora de negociar.
        </p>
        <main className="grid" aria-label="Mensalidade recorrente">
          <section className="panel" aria-labelledby="numeros-mensalidade">
            <h2 id="numeros-mensalidade">Sua operação mensal</h2>
            <CampoNumero id="mRenda" label="Renda mensal desejada (R$)" value={mensal.rendaMensalDesejada} onChange={(v) => atualizaMensal("rendaMensalDesejada", v)} />
            <CampoNumero id="mCustosNegocio" label="Custos fixos do negócio/mês (R$)" value={mensal.custosNegocioMensais} onChange={(v) => atualizaMensal("custosNegocioMensais", v)} />
            <CampoNumero id="mCustoCliente" label="Custo por cliente/mês (R$)" value={mensal.custoPorClienteMensal} onChange={(v) => atualizaMensal("custoPorClienteMensal", v)} dica="Hospedagem rateada, domínio/12, backup, suporte estimado e taxa do meio de pagamento." />
            <CampoNumero id="mClientes" label="Clientes ativos que você pretende ter" value={mensal.clientesAlvo} min={1} step="1" onChange={(v) => atualizaMensal("clientesAlvo", Math.max(1, Math.floor(v) || 1))} />
            <CampoNumero id="mImposto" label="Imposto sobre a mensalidade (%)" value={mensal.impostoPercentual} onChange={(v) => atualizaMensal("impostoPercentual", v)} />
            <CampoNumero id="mProvisao" label="Provisão férias/13º/reserva (%)" value={mensal.provisaoPercentual} onChange={(v) => atualizaMensal("provisaoPercentual", v)} />
            <CampoNumero id="mMargem" label="Margem (%)" value={mensal.margemPercentual} onChange={(v) => atualizaMensal("margemPercentual", v)} />
          </section>

          <section className="panel" aria-labelledby="resultado-mensalidade">
            <h2 id="resultado-mensalidade">Quanto cobrar por mês</h2>
            {resultadoMensal ? (
              <>
                <p className="big">
                  {formatarMoeda(resultadoMensal.mensalidadeMinima)}
                  <span style={{ fontSize: "1rem", color: "var(--muted)" }}> /mês por cliente</span>
                </p>
                <h2 style={{ marginTop: 24 }}>E se cobrar outro preço?</h2>
                <CampoNumero id="precoSimulado" label="Preço simulado por mês (R$)" value={precoSimulado} onChange={setPrecoSimulado} dica="Ex.: os famosos R$ 50/mês por site." />
                <CampoNumero id="churn" label="Clientes que cancelam por mês (%)" value={churnPercentual} onChange={setChurnPercentual} />
                <dl className="breakdown">
                  <div>
                    <dt>Clientes ativos necessários a {formatarMoeda(precoSimulado)}</dt>
                    <dd>{Number.isFinite(clientesParaPreco) ? `${clientesParaPreco} clientes` : "nunca (não cobre o custo)"}</dd>
                  </div>
                  <div><dt>Tempo médio de cada cliente</dt><dd>{resultadoMensal.mesesMediosPorCliente(churnPercentual / 100).toFixed(0)} meses</dd></div>
                  <div><dt>Valor de um cliente (LTV líquido)</dt><dd>{formatarMoeda(resultadoMensal.ltvLiquido(precoSimulado, churnPercentual / 100))}</dd></div>
                </dl>
                <button type="button" onClick={() => copiar("mensalidade", propostaMensal)}>
                  {copiado === "mensalidade" ? "Proposta copiada ✓" : "Copiar descrição do plano"}
                </button>
                {propostaMensal ? <pre className="proposal">{propostaMensal}</pre> : null}
              </>
            ) : (
              <p className="warning">Confira os números: clientes-alvo maior que zero e percentuais abaixo de 100.</p>
            )}
          </section>
        </main>
        </>
      ) : null}

      {aba === "hora" ? (
        <main className="grid" aria-label="Precificação por hora">
          <section className="panel" aria-labelledby="seus-numeros">
            <h2 id="seus-numeros">Sua hora (a âncora das outras abas)</h2>
            <CampoNumero id="hRenda" label="Renda mensal desejada (R$)" value={hora.rendaMensalDesejada} onChange={(v) => atualizaHora("rendaMensalDesejada", v)} />
            <CampoNumero id="hCustos" label="Custos fixos mensais (R$)" value={hora.custosFixosMensais} onChange={(v) => atualizaHora("custosFixosMensais", v)} />
            <CampoNumero id="hFerramentas" label="Ferramentas mensais (R$)" value={hora.ferramentasMensais} onChange={(v) => atualizaHora("ferramentasMensais", v)} />
            <CampoNumero id="hDias" label="Dias úteis por mês" value={hora.diasUteisMes} min={1} step="1" onChange={(v) => atualizaHora("diasUteisMes", v)} />
            <CampoNumero id="hHorasDia" label="Horas por dia" value={hora.horasPorDia} min={1} onChange={(v) => atualizaHora("horasPorDia", v)} />
            <CampoNumero id="hUtilizacao" label="Utilização (fração faturável, 0–1)" value={hora.utilizacao} min={0.05} max={1} step="0.05" onChange={(v) => atualizaHora("utilizacao", v)} dica="0,7 = 70% do tempo faturável; o resto é reunião, suporte e prospecção." />
            <CampoNumero id="hImposto" label="Imposto sobre a receita (%)" value={hora.impostoPercentual} onChange={(v) => atualizaHora("impostoPercentual", v)} />
            <CampoNumero id="hProvisao" label="Provisão férias/13º/reserva (%)" value={hora.provisaoPercentual} onChange={(v) => atualizaHora("provisaoPercentual", v)} />
            <CampoNumero id="hMargem" label="Margem de lucro (%)" value={hora.margemLucroPercentual} onChange={(v) => atualizaHora("margemLucroPercentual", v)} />
            <div className="field">
              <label htmlFor="hSenioridade">Senioridade</label>
              <select id="hSenioridade" value={hora.fatorSenioridade} onChange={(e) => atualizaHora("fatorSenioridade", Number(e.target.value))}>
                <option value={1}>Em início — mercado (×1,0)</option>
                <option value={1.25}>Pleno (×1,25)</option>
                <option value={1.5}>Sênior / especialista (×1,5)</option>
              </select>
            </div>
          </section>

          <section className="panel" aria-labelledby="valor-hora">
            <h2 id="valor-hora">Seu valor/hora</h2>
            {precoHora ? (
              <>
                <p className="big">
                  {formatarMoeda(precoHora.recomendadoHora)}
                  <span style={{ fontSize: "1rem", color: "var(--muted)" }}> /hora recomendado</span>
                </p>
                <dl className="breakdown">
                  <div><dt>Piso mínimo (sem lucro)</dt><dd>{formatarMoeda(precoHora.pisoHora)}/h</dd></div>
                  <div><dt>Horas vendáveis/mês</dt><dd>{precoHora.horasVendaveisMes.toFixed(1)}h</dd></div>
                  <div><dt>Base mensal necessária</dt><dd>{formatarMoeda(precoHora.baseMensal)}</dd></div>
                  <div><dt>Com provisão ({hora.provisaoPercentual}%)</dt><dd>{formatarMoeda(precoHora.baseComProvisao)}</dd></div>
                </dl>
                {precoHora.avisos.map((aviso) => (
                  <p className="warning" key={aviso}>{aviso}</p>
                ))}
                <h2 style={{ marginTop: 24 }}>Projeto avulso pela hora</h2>
                <CampoNumero id="horasProjeto" label="Horas estimadas do projeto" value={horasProjeto} min={1} onChange={setHorasProjeto} />
                <CampoNumero id="urgenciaHora" label="Urgência (%)" value={urgenciaHora} onChange={setUrgenciaHora} />
                {estimativaHora ? (
                  <div className="faixa" role="group" aria-label="Faixa de preço do projeto avulso">
                    <div><span>Conservador</span><strong>{formatarMoeda(estimativaHora.conservador)}</strong></div>
                    <div><span>Ideal</span><strong>{formatarMoeda(estimativaHora.ideal)}</strong></div>
                    <div><span>Premium</span><strong>{formatarMoeda(estimativaHora.premium)}</strong></div>
                  </div>
                ) : null}
                <button type="button" onClick={() => copiar("hora", propostaHora)}>
                  {copiado === "hora" ? "Proposta copiada ✓" : "Copiar proposta por hora"}
                </button>
                {propostaHora ? <pre className="proposal">{propostaHora}</pre> : null}
              </>
            ) : (
              <p className="warning">Confira os números: utilização entre 0,05 e 1 e percentuais abaixo de 100.</p>
            )}
          </section>
        </main>
      ) : null}

      <footer>
        MVP estático: seus números ficam só no seu navegador. Multiplicadores de stack e de praça são
        premissas para calibrar com você — não estatísticas oficiais de mercado.
      </footer>
    </div>
  );
}
