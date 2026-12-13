# PrecificaDev

Calculadora de precificação para devs e freelancers brasileiros: custo de vida + impostos (MEI/Simples/autônomo) + ferramentas + provisão + margem + senioridade → **valor/hora de piso**, **valor/hora recomendado**, **faixa de preço do projeto** (conservador/ideal/premium) e **proposta pronta para copiar**.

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

## Roadmap

1. Validação: entrevistas com 10 freelancers dev BR; landing com lista de espera.
2. Conta + salvar simulações; comparação CLT × PJ.
3. Exportar proposta em PDF; assinatura.
4. "Ilhas" por profissão sobre o mesmo motor: fotógrafo (diária/evento), cozinheiro/marmita (CMV + embalagem), manufatura caseira (insumo + tempo por peça).

## Stack

React 19 · Vite 7 · TypeScript estrito · Vitest. Sem dependência nova sem justificar.
