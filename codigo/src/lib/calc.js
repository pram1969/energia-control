// Motor de cálculo. Funções puras, sem dependências, cobertas por test/calc.test.js.
// Não contém preços nem taxas: todos os valores vêm das faturas introduzidas.

export const DIAS_MES = 365.25 / 12;
const MS_DIA = 86400000;
const dia = (iso) => Math.round(Date.parse(iso + 'T00:00:00Z') / MS_DIA);
const isoDe = (n) => new Date(n * MS_DIA).toISOString().slice(0, 10);

/** Arredondamento ao cêntimo (meio para longe de zero). */
export const r2 = (x) => (Math.sign(x) * Math.round(Math.abs(x) * 100 + 1e-7)) / 100 || 0;

/** Número de dias de um período, incluindo o primeiro e o último. */
export const dias = (inicio, fim) => dia(fim) - dia(inicio) + 1;

export const valorLinha = (l) => r2(l.qtd * l.preco);

/** Reconstrói o total: soma das linhas + IVA calculado sobre a base de cada taxa. */
export function totais(linhas) {
  const bases = {};
  for (const l of linhas) bases[l.iva] = r2((bases[l.iva] || 0) + valorLinha(l));
  const porTaxa = Object.entries(bases)
    .map(([taxa, base]) => ({ taxa: Number(taxa), base, iva: r2((base * Number(taxa)) / 100) }))
    .sort((a, b) => a.taxa - b.taxa);
  const semIva = r2(porTaxa.reduce((s, x) => s + x.base, 0));
  const iva = r2(porTaxa.reduce((s, x) => s + x.iva, 0));
  return { porTaxa, semIva, iva, total: r2(semIva + iva) };
}

const soma = (linhas, tipo) => linhas.filter((l) => l.tipo === tipo).reduce((s, l) => s + valorLinha(l), 0);

/** Indicadores de uma fatura. Preços efetivos sem IVA e antes de descontos em linha própria. */
export function analisar(f) {
  const n = dias(f.inicio, f.fim);
  const energia = f.linhas.filter((l) => l.tipo === 'energia');
  const kwh = energia.reduce((s, l) => s + l.qtd, 0);
  const temFixo = f.linhas.some((l) => l.tipo === 'fixo');
  const t = totais(f.linhas);
  return {
    dias: n,
    kwh,
    precoKwh: kwh > 0 ? soma(f.linhas, 'energia') / kwh : null,
    precoDia: temFixo ? soma(f.linhas, 'fixo') / n : null,
    descontos: r2(soma(f.linhas, 'desconto')),
    calculado: t,
    diferenca: r2(f.total - t.total),
  };
}

const ehSocial = (l) => l.tipo === 'desconto' && /social/i.test(l.descricao || '');

/** Quanto a tarifa social reduziu esta fatura, com IVA: total sem essas linhas menos o total faturado. */
export const poupancaSocial = (f) => r2(totais(f.linhas.filter((l) => !ehSocial(l))).total - totais(f.linhas).total);

/** Resumo do que se poupou com a tarifa social nas faturas guardadas (linhas de desconto com "social" na descrição). */
export function resumoSocial(faturas) {
  const com = faturas.map((f) => ({ f, p: poupancaSocial(f) })).filter((x) => x.p > 0);
  if (!com.length) return null;
  const total = r2(com.reduce((s, x) => s + x.p, 0));
  const diasTotal = com.reduce((s, x) => s + dias(x.f.inicio, x.f.fim), 0);
  return {
    faturas: com.length,
    total,
    de: com.map((x) => x.f.inicio).sort()[0],
    ate: com.map((x) => x.f.fim).sort().at(-1),
    porMes: r2((total / diasTotal) * DIAS_MES),
  };
}

/** Totais realmente faturados nas faturas guardadas (soma dos totais, sem estimativas). */
export function resumoPago(faturas) {
  if (!faturas.length) return null;
  const por = (e) => r2(faturas.filter((f) => f.energia === e).reduce((s, f) => s + f.total, 0));
  const social = faturas.reduce((s, f) => s + poupancaSocial(f), 0);
  return {
    n: faturas.length,
    total: r2(faturas.reduce((s, f) => s + f.total, 0)),
    ele: por('ele'),
    gas: por('gas'),
    de: faturas.map((f) => f.inicio).sort()[0],
    ate: faturas.map((f) => f.fim).sort().at(-1),
    poupado: r2(social),
  };
}

/** A tarifa social terminou se a data de fim guardada já passou. */
export const socialTerminou = (definicoes, hojeIso) => {
  const d = (definicoes || []).find((x) => x.id === 'tarifaSocial');
  return Boolean(d?.fim && d.fim < hojeIso);
};

/** Faturas do mesmo tipo de energia com dias em comum (possíveis duplicados). */
export function sobreposicoes(faturas) {
  const res = [];
  for (let i = 0; i < faturas.length; i++)
    for (let j = i + 1; j < faturas.length; j++) {
      const a = faturas[i], b = faturas[j];
      if (a.energia === b.energia && a.inicio <= b.fim && b.inicio <= a.fim) res.push([a, b]);
    }
  return res;
}

/**
 * Distribui cada fatura pelos seus dias. Se dois períodos se sobrepõem,
 * cada dia conta uma só vez (prevalece a fatura com fim mais recente).
 */
function porDia(faturas, semSocial = false) {
  const mapa = new Map();
  for (const f of [...faturas].sort((a, b) => a.fim.localeCompare(b.fim))) {
    const a = analisar(f);
    const eur = (f.total + (semSocial ? poupancaSocial(f) : 0)) / a.dias;
    for (let d = dia(f.inicio); d <= dia(f.fim); d++) mapa.set(d, { eur, kwh: a.kwh / a.dias });
  }
  return mapa;
}

/**
 * Resumo dos últimos 365 dias terminados na fatura mais recente de uma energia.
 * Com menos de 360 dias cobertos o valor anual é uma projeção linear.
 */
export function resumoAnual(faturas, energia, { semSocial = false } = {}) {
  const lista = faturas.filter((f) => f.energia === energia);
  if (!lista.length) return null;
  const ultimoDia = Math.max(...lista.map((f) => dia(f.fim)));
  let cobertos = 0, total = 0, kwh = 0;
  for (const [d, v] of porDia(lista, semSocial)) {
    if (d > ultimoDia - 365) { cobertos++; total += v.eur; kwh += v.kwh; }
  }
  const completo = cobertos >= 360;
  const fator = 365 / cobertos;
  return {
    ate: isoDe(ultimoDia),
    diasCobertos: cobertos,
    completo,
    mensal: r2((total / cobertos) * DIAS_MES),
    anual: r2(total * fator),
    kwhAcumulado: kwh,
    kwhAnual: kwh * fator,
  };
}

/** Despesa por mês civil (rateio diário) para o gráfico. */
export function porMes(faturas, meses = 12) {
  const acc = {};
  for (const energia of ['ele', 'gas'])
    for (const [d, v] of porDia(faturas.filter((f) => f.energia === energia))) {
      const m = isoDe(d).slice(0, 7);
      acc[m] ||= { mes: m, ele: 0, gas: 0, diasEle: 0, diasGas: 0 };
      acc[m][energia] += v.eur;
      acc[m][energia === 'ele' ? 'diasEle' : 'diasGas']++;
    }
  const chaves = Object.keys(acc).sort();
  if (!chaves.length) return [];
  const [ano, mes] = chaves.at(-1).split('-').map(Number);
  const res = [];
  for (let i = meses - 1; i >= 0; i--) {
    const m = new Date(Date.UTC(ano, mes - 1 - i, 1)).toISOString().slice(0, 7);
    if (m >= chaves[0]) res.push(acc[m] || { mes: m, ele: 0, gas: 0, diasEle: 0, diasGas: 0 });
  }
  return res;
}

const variacao = (novo, antigo) => (antigo > 0 && novo !== null ? (novo - antigo) / antigo : null);

/** Compara uma fatura com a anterior da mesma energia. */
export function compararComAnterior(f, faturas) {
  const ant = faturas
    .filter((x) => x.energia === f.energia && x.id !== f.id && x.fim < f.inicio)
    .sort((a, b) => b.fim.localeCompare(a.fim))[0];
  if (!ant) return null;
  const a = analisar(f), b = analisar(ant);
  return {
    anterior: ant,
    precoKwh: variacao(a.precoKwh, b.precoKwh),
    precoDia: variacao(a.precoDia, b.precoDia),
    consumoDia: variacao(a.kwh / a.dias, b.kwh / b.dias),
  };
}

const pct = (v) => `${v > 0 ? '+' : ''}${(v * 100).toFixed(1).replace('.', ',')}%`;

/** Alertas derivados apenas dos dados guardados. Limiares: preço 1%, consumo 20%, prazos 60 dias. */
export function alertas(faturas, contratos, hojeIso) {
  const res = [];
  for (const energia of ['ele', 'gas']) {
    const nome = energia === 'ele' ? 'Eletricidade' : 'Gás';
    const ultima = faturas.filter((f) => f.energia === energia).sort((a, b) => b.fim.localeCompare(a.fim))[0];
    if (!ultima) continue;
    const c = compararComAnterior(ultima, faturas);
    if (c) {
      if (c.precoKwh > 0.01) res.push({ nivel: 'subida', texto: `${nome}: o preço do kWh subiu ${pct(c.precoKwh)} face à fatura anterior.` });
      if (c.precoDia > 0.01) res.push({ nivel: 'subida', texto: `${nome}: o termo fixo diário subiu ${pct(c.precoDia)}.` });
      if (Math.abs(c.consumoDia) > 0.2) res.push({ nivel: 'aviso', texto: `${nome}: o consumo diário variou ${pct(c.consumoDia)}.` });
    }
    if (dia(hojeIso) - dia(ultima.fim) > 75) res.push({ nivel: 'aviso', texto: `${nome}: a última fatura registada já tem mais de 75 dias.` });
  }
  for (const k of contratos.filter((c) => !c.fim || c.fim >= hojeIso)) {
    for (const [campo, rotulo] of [['descontoFim', 'o desconto'], ['fidelizacaoFim', 'a fidelização']]) {
      if (!k[campo]) continue;
      const falta = dia(k[campo]) - dia(hojeIso);
      if (falta < 0 && campo === 'descontoFim') res.push({ nivel: 'subida', texto: `${k.comercializador}: ${rotulo} terminou. Confirme o preço na próxima fatura.` });
      else if (falta >= 0 && falta <= 60) res.push({ nivel: 'aviso', texto: `${k.comercializador}: ${rotulo} termina dentro de ${falta} dias.` });
    }
  }
  for (const [a] of sobreposicoes(faturas))
    res.push({ nivel: 'aviso', texto: `Há faturas de ${a.energia === 'ele' ? 'eletricidade' : 'gás'} com períodos sobrepostos. Verifique se há duplicados.` });
  return res;
}

/** Contrato em vigor numa data. */
export const contratoAtual = (contratos, energia, hojeIso) =>
  contratos
    .filter((c) => c.energia === energia && c.inicio <= hojeIso && (!c.fim || c.fim >= hojeIso))
    .sort((a, b) => b.inicio.localeCompare(a.inicio))[0] || null;

export const vespera = (iso) => isoDe(dia(iso) - 1);
