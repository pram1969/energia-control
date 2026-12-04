import { LuTriangleAlert } from 'react-icons/lu';

export const NOMES = { ele: 'Eletricidade', gas: 'Gás natural' };
export const OPCOES = { simples: 'Simples', bi: 'Bi-horário', tri: 'Tri-horário' };
export const PERIODOS = { simples: [['simples', 'Energia']], bi: [['vazio', 'Vazio'], ['fora', 'Fora de vazio']], tri: [['vazio', 'Vazio'], ['cheias', 'Cheias'], ['ponta', 'Ponta']] };

export const Titulo = ({ children, voltar, acao }) => (
  <header className="mb-4 flex items-center gap-2">
    {voltar && <a href={voltar} className="-ml-2 rounded-full px-2 py-1 text-2xl leading-none text-blue-700" aria-label="Voltar">‹</a>}
    <h1 className="flex-1 text-xl font-bold">{children}</h1>
    {acao}
  </header>
);
export const Cartao = ({ children, className = '', destaque = false }) => (
  <section className={`rounded-2xl border p-4 shadow-sm ${destaque ? 'border-blue-700 bg-blue-700 text-white' : 'border-slate-200 bg-white'} ${className}`}>{children}</section>
);
const ESTILOS = {
  primario: 'bg-blue-700 text-white active:bg-blue-800',
  secundario: 'border border-blue-200 bg-blue-50 text-blue-800 active:bg-blue-100',
  perigo: 'border border-red-200 bg-white text-red-700 active:bg-red-50',
};
const cls = (v, extra) => `inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold ${ESTILOS[v]} ${extra}`;
export const Botao = ({ v = 'primario', className = '', ...p }) => <button type="button" {...p} className={cls(v, className)} />;
export const Ligacao = ({ v = 'primario', className = '', ...p }) => <a {...p} className={cls(v, className)} />;
export const Campo = ({ rotulo, children, className = '' }) => (
  <label className={`block text-sm font-medium text-slate-700 ${className}`}>{rotulo}{children}</label>
);
export const Entrada = ({ rotulo, className, ...p }) => (
  <Campo rotulo={rotulo} className={className}><input {...p} className="campo" /></Campo>
);
export const Decimal = (p) => <Entrada inputMode="decimal" autoComplete="off" {...p} />;
export const Escolha = ({ rotulo, opcoes, className, ...p }) => (
  <Campo rotulo={rotulo} className={className}>
    <select {...p} className="campo">{opcoes.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
  </Campo>
);
export const Aviso = ({ children, nivel = 'aviso' }) => (
  <div role="status" className={`flex gap-2 rounded-xl border p-3 text-sm ${nivel === 'subida' ? 'border-red-200 bg-red-50 text-red-800' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
    <LuTriangleAlert className="mt-0.5 size-4 shrink-0" /><div>{children}</div>
  </div>
);
export const Linha = ({ rotulo, valor, forte }) => (
  <div className={`flex justify-between gap-3 py-1 text-sm ${forte ? 'font-bold' : ''}`}>
    <span className="text-slate-600">{rotulo}</span><span className="text-right tabular-nums">{valor}</span>
  </div>
);
