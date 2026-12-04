// Texto de diagnóstico da leitura, com ocultação por lista de permissões:
// só passam palavras de faturação conhecidas e números que parecem parcelas.
// Tudo o resto (nomes, moradas, identificadores) é substituído por "x".
import { agrupar } from './filas.js';
import { extrair } from './extrair.js';

const PALAVRAS = new Set(`energia ativa simples medido estimado acesso às as redes rede desc desconto tar tarifa tarifário social potência potencia pot contratada
dia dias kwh kva eur euro iva total faturado faturada subtotal período periodo faturação fatura de do da no na à a e até x quantidade unidade preço preco valor detalhes descrição
gás gas natural escalão escalao termo fixo vazio fora ponta cheia cheias imposto especial consumo taxa taxas impostos dgeg contribuição audiovisual cav inclui cus custo
eletricidade electricidade pagar data emissão vencimento diferença calculado regulado comercial horário ciclo leitura ibelectra edp galp endesa iberdrola goldenergy repsol`.split(/\s+/));
const DATA = /^\d{1,2}[-\/.]\d{1,2}[-\/.]\d{4}$|^\d{4}-\d{2}-\d{2}$/;
const UNIDADE = /kwh|kva|€|%|\bdias?\b/i;

function ocultar(token, filaComUnidade) {
  const nucleo = token.replace(/^["'.,:;]+|["'.,:;]+$/g, '');
  if (!nucleo || DATA.test(nucleo)) return token;
  if (/^[\p{L}]+$/u.test(nucleo)) return PALAVRAS.has(nucleo.toLowerCase()) ? token : 'x';
  if (/^[-+<>]?€?-?\d{1,6}([.,]\d+)?(€|%|kwh|kva)?$/i.test(nucleo)) {
    const decimal = /[.,]\d/.test(nucleo), comUnidade = /(€|%|kwh|kva)$|€/i.test(nucleo);
    const curto = nucleo.replace(/\D/g, '').length <= 5;
    return comUnidade || decimal || (filaComUnidade && curto) ? token : 'x';
  }
  return /^[-–—|/()=<>×*+€%.]+$/.test(nucleo) ? token : 'x';
}

const TOKEN = /[^\s()\[\]|]+/g;
/** Um fragmento com palavras desconhecidas (ex.: uma morada) não mostra números inteiros. */
export function ocultarTexto(texto, comUnidade = UNIDADE.test(texto)) {
  const desconhecido = (texto.match(TOKEN) || []).some((t) => /\p{L}/u.test(t) && ocultar(t, false) === 'x');
  return texto.replace(TOKEN, (t) => ocultar(t, comUnidade && !desconhecido));
}

/** @param paginas lista, por página, de fragmentos {x, y, s} */
export function diagnostico(paginas, versao = '') {
  const filas = paginas.map((itens) => agrupar(itens));
  const r = extrair(filas.flat().map((f) => f.itens.map((i) => i.s).join(' ')).join('\n'));
  const tipos = {};
  for (const l of r.linhas) tipos[l.tipo] = (tipos[l.tipo] || 0) + 1;
  const saida = [
    `DIAGNÓSTICO ${versao}`.trim(),
    `lido: comercializador=${r.comercializador || '?'} energia=${r.energia || '?'} periodo=${r.inicio || '?'}..${r.fim || '?'} potencia=${r.potencia ?? '?'} total=${r.total ?? '?'}`,
    `parcelas=${r.linhas.length} ${JSON.stringify(tipos)}`,
  ];
  filas.forEach((pagina, n) => {
    saida.push(`--- página ${n + 1}`);
    for (const f of pagina) {
      const comUnidade = UNIDADE.test(f.itens.map((i) => i.s).join(' '));
      saida.push(`${Math.round(f.y)}: ` + f.itens.map((i) => `${Math.round(i.x)},${Math.round(i.y - f.y)} ${ocultarTexto(i.s.trim(), comUnidade)}`).join(' | '));
    }
  });
  return saida.join('\n');
}
