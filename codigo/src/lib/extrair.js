// Interpreta o texto de uma fatura. Função pura: não grava nem envia nada.
// São regras aproximadas: o resultado é sempre revisto pela pessoa antes de guardar.
import { parseNum } from './format.js';
import { r2 } from './calc.js';

const COMERCIALIZADORES = [
  ['SU Eletricidade', /\bsu\s+ele[c]?tricidade/], ['EDP Gás Serviço Universal', /edp g[áa]s servi[çc]o universal/], ['EDP Comercial', /\bedp\b/],
  ['Galp', /\bgalp\b/], ['Endesa', /\bendesa\b/], ['Iberdrola', /\biberdrola\b/], ['Goldenergy', /\bgold\s?energy\b/],
  ['Repsol', /\brepsol\b/], ['MEO Energia', /\bmeo energia\b/], ['Plenitude', /\bplenitude\b/], ['Coopérnico', /\bcoop[ée]rnico\b/],
  ['Luzboa', /\bluzboa\b/], ['G9', /\bg9\b/], ['Muon', /\bmuon\b/], ['Ibelectra', /\bibelectra\b/], ['Yes Energy', /\byes energy\b/],
];
const MESES = { jan: 1, fev: 2, mar: 3, abr: 4, mai: 5, jun: 6, jul: 7, ago: 8, set: 9, out: 10, nov: 11, dez: 12 };
const DATA = String.raw`(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{4}|\d{4}-\d{2}-\d{2}|\d{1,2}(?:\s+de)?\s+(?:jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-zç]*\.?(?:\s+de)?\s+\d{4})`;

export function paraIso(t) {
  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t), a, mes, d;
  if (m) [, a, mes, d] = m;
  else if ((m = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/.exec(t))) [, d, mes, a] = m;
  else if ((m = /^(\d{1,2})(?:\s+de)?\s+([a-z]{3})[a-zç]*\.?(?:\s+de)?\s+(\d{4})$/i.exec(t))) { [, d, mes, a] = m; mes = MESES[mes.toLowerCase()]; }
  else return null;
  const iso = `${a}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const x = new Date(iso + 'T00:00:00Z');
  return !Number.isNaN(+x) && x.toISOString().startsWith(iso) ? iso : null;
}

// "1.234,56" é milhar; "0.150" (começa por zero) é decimal.
const NUM = /(?<![\w.,])-?\s?(?:[1-9]\d{0,2}(?:\.\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?)(?![\d]|[.,]\d)/g;
const valorDe = (s) => {
  s = s.replace(/\s/g, '');
  if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(s)) return Number(s.replace(/\./g, ''));
  return parseNum(s);
};
const casas = (s) => (/[.,](\d+)$/.exec(s)?.[1].length || 0);

function classificar(t) {
  if (/^\s*inclui\b|diferen[çc]a/.test(t)) return null; // notas informativas, não são parcelas
  if (/desconto|\bdesc\./.test(t)) return ['desconto'];
  if (/^\s*cus\.|(custo|financiamento).{0,12}tarifa social/.test(t)) return ['taxa'];
  if (/imposto especial|\biec\b|\bisp\b/.test(t)) return ['imposto'];
  if (/dgeg|audiovisual|\bcav\b|ocupa[çc][ãa]o (do )?(sub)?solo|\btos\b|taxa de explora/.test(t)) return ['taxa'];
  // A parte das redes da energia não pode contar o consumo duas vezes; a da potência soma ao termo fixo.
  if (/acesso (às|as|à|a) redes?/.test(t) && !/pot[êe]ncia|termo/.test(t)) return ['redes'];
  if (/seguro|assist[êe]ncia|servi[çc]o(?! universal)/.test(t)) return ['servico'];
  if (/pot[êe]ncia|termo fixo|termo tarif[áa]rio fixo/.test(t)) return ['fixo'];
  if (/energia|consumo|vazio|ponta|cheias|\bkwh\b/.test(t)) {
    const p = /fora (de |do )?vazio/.test(t) ? 'fora' : /vazio/.test(t) ? 'vazio' : /ponta/.test(t) ? 'ponta' : /cheias/.test(t) ? 'cheias' : 'simples';
    return ['energia', p];
  }
  return null;
}

/** Procura "quantidade × preço = valor" numa linha. Só aceita contas que batem certo. */
function lerLinha(linha) {
  const baixa = linha.toLowerCase();
  if (/^\s*(sub)?total|^\s*iva\b|base de incid|valor a pagar/.test(baixa)) return null;
  const classe = classificar(baixa);
  if (!classe) return null;
  const taxa = /\b(\d{1,2})\s?%/.exec(linha);
  const iva = taxa && [0, 4, 5, 6, 9, 13, 16, 22, 23].includes(Number(taxa[1])) ? Number(taxa[1]) : null;
  // Tabela com colunas "quantidade, unidade, preço, valor".
  const tab = /(?<![\w.,])(\d+(?:[.,]\d+)?)\s*(?:kwh|dias?|m[êe]s(?:es)?)\s+(-?\s?\d+(?:[.,]\d+)?)\s*€?\s+(-?\s?\d+[.,]\d{2})(?!\d)/i.exec(linha);
  if (tab) {
    const [q, p, v] = tab.slice(1).map(valorDe);
    if (Math.abs(Math.abs(q * p) - Math.abs(v)) <= 0.0101)
      return { tipo: classe[0], periodo: classe[1], descricao: nome(linha), qtd: q, preco: p, iva, valor: v };
  }
  const limpa = linha.replace(/\[[^\]]*\]/g, ' ').replace(new RegExp(DATA, 'gi'), ' ').replace(/\d+(?:[.,]\d+)?\s?%/g, ' ').replace(/\d+(?:[.,]\d+)?\s?kva\b/gi, ' ');
  const n = (limpa.match(NUM) || []).map((s) => ({ v: valorDe(s), c: casas(s.replace(/\s/g, '')) })).filter((x) => x.v !== null);
  for (let k = n.length - 1; k >= 2; k--) {
    if (!n[k].v || n[k].c > 2) continue;
    for (let j = k - 1; j >= 1; j--)
      for (let i = j - 1; i >= 0; i--) {
        if (Math.abs(Math.abs(n[i].v * n[j].v) - Math.abs(n[k].v)) > 0.0101) continue;
        let [q, p] = [n[i], n[j]];
        if (q.c > p.c) [q, p] = [p, q]; // o preço unitário é o que tem mais casas decimais
        if (classe[0] === 'energia' && p.c < 2) continue; // evita confundir leituras do contador com preços
        const sinal = n[k].v < 0 || q.v < 0 || p.v < 0 ? -1 : 1;
        return { tipo: classe[0], periodo: classe[1], descricao: nome(linha), qtd: Math.abs(q.v), preco: sinal * Math.abs(p.v), iva, valor: r2(n[k].v) };
      }
  }
  // Taxas e descontos aparecem muitas vezes só com o valor.
  const ultimo = n.at(-1);
  if (['taxa', 'imposto', 'desconto', 'servico'].includes(classe[0]) && ultimo && ultimo.c === 2 && ultimo.v)
    return { tipo: classe[0], descricao: nome(linha), qtd: 1, preco: ultimo.v, iva, valor: r2(ultimo.v), soValor: true };
  return null;
}
const nome = (linha) => linha.replace(/\[[^\]]*\]/g, '').replace(new RegExp(DATA, 'gi'), '').split(/\s-?\d+(?:[.,]\d+)?(?=\s|€|%|$)|€/)[0].trim().slice(0, 60) || 'Linha';

const ROTULOS = [/total faturado(?!.*kwh)/, /total a pagar|valor a pagar|montante a pagar/, /(total|valor|montante) (da|desta) (sua )?fatura|total fatura/, /(valor|montante) a debitar|vamos debitar|valor total|a pagar|a debitar/];

/** Quantias com cêntimos numa linha, ignorando datas e percentagens. */
function quantias(linha) {
  const limpa = linha.replace(new RegExp(DATA, 'gi'), ' ').replace(/\d{1,2}[\/]\d{1,2}(?![\d,.])/g, ' ').replace(/\d+(?:[.,]\d+)?\s?%/g, ' ');
  return [...limpa.matchAll(/(?<![\w.,\/-])(?:\d{1,3}(?:[. ]\d{3})+,\d{2}|\d+[.,]\d{2})(?![\d\/]|[.,]\d)/g)].map((m) => valorDe(m[0]));
}

function lerTotal(textos, linhas) {
  const baixas = textos.map((l) => l.toLowerCase());
  for (const rotulo of ROTULOS)
    for (let i = 0; i < textos.length; i++) {
      const m = rotulo.exec(baixas[i]);
      if (!m || /sem iva|poupan|poupou|diferen[çc]a|calculado em/.test(baixas[i])) continue;
      const aqui = quantias(textos[i].slice(m.index + m[0].length));
      if (aqui.length) return aqui[0];
      // O valor pode estar nas linhas seguintes; aí só se aceita se tiver o símbolo do euro.
      for (const seguinte of textos.slice(i + 1, i + 4)) {
        const q = /€|\beur\b/i.test(seguinte) ? quantias(seguinte) : [];
        if (q.length) return q[0];
      }
    }
  // Sem rótulo reconhecido: só se a soma das linhas com IVA estiver escrita no documento.
  if (!linhas.length || linhas.some((l) => l.iva === null)) return undefined;
  const bases = {};
  for (const l of linhas) bases[l.iva] = r2((bases[l.iva] || 0) + (l.tipo === 'desconto' ? -Math.abs(l.valor) : l.valor));
  const soma = r2(Object.entries(bases).reduce((t, [taxa, base]) => t + base + r2((base * taxa) / 100), 0));
  return textos.some((l) => quantias(l).some((v) => Math.abs(v - soma) < 0.005)) ? soma : undefined;
}

export function extrair(texto) {
  const linhasTexto = String(texto).replace(/ /g, ' ').split(/\r?\n/).map((l) => l.replace(/[ \t]+/g, ' ').trim()).filter(Boolean);
  const tudo = linhasTexto.join('\n');
  const baixo = tudo.toLowerCase();
  const r = { linhas: [], avisos: [] };

  // Ganha o nome que aparece primeiro no documento.
  const nomes = COMERCIALIZADORES.map(([n, re]) => [n, baixo.search(re)]).filter((x) => x[1] >= 0).sort((a, b) => a[1] - b[1]);
  if (nomes.length) r.comercializador = nomes[0][0];

  const ele = /\bkva\b|\bcpe\b|pot[êe]ncia contratada/.test(baixo);
  // "Gás natural" sozinho não chega: aparece no gráfico das fontes de energia das faturas de eletricidade.
  const gas = /\bcui\b|escal[ãa]o\s*(de consumo)?\s*:?\s*[1-4](?!\d)|\bm3\b|m³/.test(baixo) || (!ele && /g[áa]s natural/.test(baixo));
  if (ele || gas) r.energia = ele ? 'ele' : 'gas';
  if (ele && gas) r.avisos.push('O documento parece conter eletricidade e gás. Registe cada energia à parte: retire as linhas da outra e indique o subtotal.');

  const periodo = new RegExp(`${DATA}\\s*(?:a|até|[-–—])\\s*${DATA}`, 'gi');
  const candidatos = [...tudo.matchAll(periodo)]
    .map((m) => {
      const antes = tudo.slice(Math.max(0, m.index - 120), m.index);
      const rotulado = /per[íi]odo (de )?fatura|per[íi]odo faturado/i.test(antes) && !/conta corrente/i.test(antes.slice(-50));
      return { inicio: paraIso(m[1]), fim: paraIso(m[2]), rotulado };
    })
    .filter((p) => p.inicio && p.fim && p.fim >= p.inicio);

  const kva = /(\d{1,2}(?:[.,]\d{1,2})?)\s?kva\b/i.exec(tudo);
  if (kva) r.potencia = parseNum(kva[1]);
  const esc = /escal[ãa]o\s*(?:de consumo)?\s*:?\s*([1-4])(?!\d)/i.exec(tudo);
  if (esc) r.escalao = esc[1];

  const datasLinhas = [];
  const par = new RegExp(`${DATA}\\s+${DATA}`, 'i');
  for (const l of linhasTexto) {
    const x = lerLinha(l);
    if (!x) continue;
    r.linhas.push(x);
    const d = par.exec(l);
    if (d && paraIso(d[1]) && paraIso(d[2])) datasLinhas.push([paraIso(d[1]), paraIso(d[2])]);
  }
  // Ordem de confiança: período com o título "Período de Faturação"; depois o período mais
  // repetido nas parcelas (taxas mensais acabam no fim do mês civil e não podem decidir o fim).
  const rotulado = candidatos.find((x) => x.rotulado);
  const contagem = new Map();
  for (const [i, f] of datasLinhas) contagem.set(`${i}|${f}`, (contagem.get(`${i}|${f}`) || 0) + 1);
  const maisComum = [...contagem.entries()].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))[0];
  const p = rotulado || (maisComum && { inicio: maisComum[0].split('|')[0], fim: maisComum[0].split('|')[1] }) || candidatos[0];
  if (p) { r.inicio = p.inicio; r.fim = p.fim; }
  const periodos = new Set(r.linhas.filter((l) => l.tipo === 'energia').map((l) => l.periodo));
  r.opcao = periodos.has('ponta') || periodos.has('cheias') ? 'tri' : periodos.has('vazio') ? 'bi' : 'simples';

  if (!(ele && gas)) {
    const total = lerTotal(linhasTexto, r.linhas);
    if (total !== undefined) r.total = total;
  }

  const semIva = r.linhas.filter((l) => l.iva === null).length;
  if (semIva) r.avisos.push(`${semIva} linha(s) sem taxa de IVA legível: ficaram com 23%. Confirme na fatura.`);
  if (r.linhas.some((l) => l.soValor)) r.avisos.push('Há linhas lidas só com o valor (quantidade 1). Confirme-as.');
  r.faltam = [['comercializador', 'comercializador'], ['energia', 'tipo de energia'], ['inicio', 'período'], ['total', 'total']]
    .filter(([k]) => r[k] === undefined).map(([, t]) => t);
  if (!r.linhas.length) r.faltam.push('linhas da fatura');
  return r;
}
