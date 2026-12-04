// Conversão e apresentação de números e datas (formato português).
export function parseNum(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let s = String(v ?? '').replace(/[\s€]/g, '').replace('−', '-');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(s)) return null;
  return Number(s);
}
export const numStr = (n) => (n === null || n === undefined ? '' : String(n).replace('.', ','));
export const eur = (n, d = 2) =>
  n === null || n === undefined ? '—'
    : new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR', minimumFractionDigits: d, maximumFractionDigits: d }).format(n);
export const num = (n, d = 0) =>
  n === null || n === undefined ? '—' : new Intl.NumberFormat('pt-PT', { maximumFractionDigits: d }).format(n);
export const data = (iso) => (iso ? iso.split('-').reverse().join('/') : '—');
export const hoje = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
