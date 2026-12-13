# PrecificaDev

Calculadora de precificação para devs e freelancers brasileiros, em três abas:

1. **Precificar o site** (principal): escopo (páginas + funcionalidades) × **stack proposta** (estática → React → full-stack Next → Java Spring Boot + React) × **mercado do cliente** (cidade simples, interior SP competitivo, metrópole, remoto premium) e concorrência → piso, preço pela sua hora, **faixa de mercado** e recomendação de stack com motivo.
2. **Mensalidade recorrente**: quanto cobrar por mês por site no ar (hospedagem/manutenção/suporte) para atingir a renda-alvo — inclui o simulador “a R$ 50/mês, quantos clientes?” e LTV por churn.
3. **Por hora**: o motor original (custo de vida + impostos + ferramentas + provisão + margem + senioridade → valor/hora de piso/recomendado e faixa de projeto avulso), que ancora as outras abas.

Multiplicadores de stack e de praça são **premissas editáveis no código** (`src/lib/pricing.ts`) para calibrar com o mercado real — não são estatísticas oficiais.

Repo avulso (fora do portfólio). MVP estático, sem conta, sem banco: os números ficam no navegador do usuário.

## Por que existe (concorrência verificada em 12/12/2026)

- 99Freelas tem calculadora simples de valor/hora e total, sem impostos BR/margem/proposta na página aberta.
- calculadora.com.br cobre MEI/Simples/Fator R, mas não valor/hora nem proposta.
- FreelaCalc (app) chega perto no cálculo, mas exporta imagem e não menciona regimes brasileiros.
- SaaS de proposta (Better Proposals, Proposify, Nusii, Qwilr, Bidsketch) são globais, em dólar, focados no documento — não calculam o piso do freelancer brasileiro.

O buraco: o fluxo completo em PT-BR num lugar só. **Não afirmar "não existe" sem essa ressalva.**

## Fórmula

```
horasVendaveis = diasUteis × horasPorDia × utilizacao
base           = rendaDesejada + custosFixos + ferramentas
baseComProvisao= base × (1 + provisao%)
pisoHora       = baseComProvisao / (1 − imposto%) / horasVendaveis   (gross-up)
recomendado    = pisoHora × (1 + margem%) × fatorSenioridade
projeto        = horas × recomendado × (1 + urgencia%)   (faixa 0,85× / 1× / 1,25×)
```

Implementação pura e testada em `src/lib/pricing.ts` (`src/lib/pricing.test.ts`).

## Comandos

```bash
npm ci
npm run dev        # http://localhost:5173
npm run typecheck
npm test
npm run build
```

Decisões (12/12/2026): o preço do **site vendido** é o centro; mensalidade é a segunda aba; hora vira âncora interna/terceira aba. Contexto importa dos dois lados — onde o freelancer mora (custo/concorrência) e onde o cliente está (poder de compra) — e a stack recomendada muda com isso (estática enxuta em mercado simples; full-stack robusto em mercado arisco).

## Roadmap

1. Validação: entrevistas com 10 freelancers dev BR; landing com lista de espera.
2. Conta + salvar simulações; comparação CLT × PJ.
3. Exportar proposta em PDF; assinatura.
4. "Ilhas" por profissão sobre o mesmo motor: fotógrafo (diária/evento), cozinheiro/marmita (CMV + embalagem), manufatura caseira (insumo + tempo por peça).

## Stack

React 19 · Vite 7 · TypeScript estrito · Vitest. Sem dependência nova sem justificar.
