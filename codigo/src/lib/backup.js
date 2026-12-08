// Validação de cópias de segurança antes de substituir os dados.
export const FORMATO = 'energia-control';
export const VERSAO = 1;

const isData = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
const OPCOES = ['simples', 'bi', 'tri'];
const isNum = (n) => typeof n === 'number' && Number.isFinite(n);

export function validar(obj) {
  const falha = (m) => { throw new Error(m); };
  if (!obj || obj.formato !== FORMATO) falha('O ficheiro não é uma cópia do Energia Control.');
  if (obj.versao !== VERSAO) falha('Versão de cópia não suportada.');
  for (const k of ['faturas', 'contratos', 'documentos']) if (!Array.isArray(obj[k])) falha(`Cópia incompleta: falta "${k}".`);
  for (const f of obj.faturas) {
    if (!f?.id || !['ele', 'gas'].includes(f.energia) || typeof f.comercializador !== 'string' || !OPCOES.includes(f.opcao) || !isData(f.inicio) || !isData(f.fim) || f.fim < f.inicio ||
        !isNum(f.total) || !Array.isArray(f.linhas) ||
        !f.linhas.every((l) => l && isNum(l.qtd) && isNum(l.preco) && isNum(l.iva))) falha('A cópia contém uma fatura inválida.');
  }
  for (const c of obj.contratos)
    if (!c?.id || !['ele', 'gas'].includes(c.energia) || !isData(c.inicio) || typeof c.comercializador !== 'string' ||
        !OPCOES.includes(c.opcao) || !c.precos || !Object.values(c.precos).every(isNum)) falha('A cópia contém um contrato inválido.');
  if (obj.definicoes !== undefined && (!Array.isArray(obj.definicoes) || !obj.definicoes.every((d) => d && typeof d.id === 'string' && (d.fim == null || isData(d.fim)))))
    falha('A cópia contém uma definição inválida.');
  for (const d of obj.documentos)
    if (!d?.id || !d.faturaId || typeof d.base64 !== 'string') falha('A cópia contém um documento inválido.');
  return obj;
}
