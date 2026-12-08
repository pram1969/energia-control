import { Cartao, Linha } from './base.jsx';
import { eur, data } from '../lib/format.js';
import { resumoPago, poupancaSocial } from '../lib/calc.js';

export default function ValoresReais({ faturas }) {
  const r = resumoPago(faturas);
  if (!r) return null;
  const lista = [...faturas].sort((a, b) => b.fim.localeCompare(a.fim));
  return (
    <Cartao className="space-y-1">
      <h2 className="font-semibold">Valores reais das faturas</h2>
      <Linha rotulo={`Total pago (${r.n} fatura${r.n > 1 ? 's' : ''})`} valor={eur(r.total)} forte />
      <p className="text-xs text-slate-500">De {data(r.de)} a {data(r.ate)}. Eletricidade {eur(r.ele)} · Gás {eur(r.gas)}.</p>
      {r.poupado > 0 && (
        <>
          <Linha rotulo="Poupado com a tarifa social" valor={<span className="text-green-700">{eur(r.poupado)}</span>} forte />
          <Linha rotulo="Teria pago sem tarifa social" valor={eur(r.total + r.poupado)} />
        </>
      )}
      <details className="pt-1 text-sm">
        <summary className="text-blue-700">Ver fatura a fatura</summary>
        <div className="mt-1 divide-y divide-slate-100">
          {lista.map((f) => {
            const p = poupancaSocial(f);
            return (
              <a key={f.id} href={`#/fatura/${f.id}`} className="flex justify-between gap-3 py-2">
                <span>{data(f.inicio)} a {data(f.fim)}<br /><span className="text-xs text-slate-500">{f.comercializador}</span></span>
                <span className="text-right tabular-nums">{eur(f.total)}<br />{p > 0 && <span className="text-xs text-green-700">poupou {eur(p)}</span>}</span>
              </a>
            );
          })}
        </div>
        <p className="mt-1 text-xs text-slate-500">Soma dos totais faturados, sem estimativas. Se houver faturas repetidas ou sobrepostas, o total conta-as duas vezes.</p>
      </details>
    </Cartao>
  );
}
