import { LuZap, LuFlame, LuPlus } from 'react-icons/lu';
import { Titulo, Cartao, Ligacao, Aviso, Linha, NOMES } from './base.jsx';
import { eur, num, data, hoje } from '../lib/format.js';
import { resumoAnual, porMes, alertas, contratoAtual, socialTerminou } from '../lib/calc.js';
import TarifaSocial from './TarifaSocial.jsx';
import ValoresReais from './ValoresReais.jsx';

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

function Grafico({ dados }) {
  const max = Math.max(...dados.map((m) => m.ele + m.gas), 1);
  const nomeMes = (m) => MESES[Number(m.slice(5)) - 1];
  return (
    <Cartao>
      <h2 className="font-semibold">Despesa por mês</h2>
      <div className="mt-3 flex h-36 items-end gap-1" aria-hidden="true">
        {dados.map((m) => (
          <div key={m.mes} className="flex h-full flex-1 flex-col items-center justify-end">
            <div className="w-full max-w-8 bg-orange-400" style={{ height: `${(Math.max(m.gas, 0) / max) * 85}%` }} />
            <div className="w-full max-w-8 bg-blue-600" style={{ height: `${(Math.max(m.ele, 0) / max) * 85}%` }} />
            <span className="mt-1 text-[10px] text-slate-500">{nomeMes(m.mes)}</span>
          </div>
        ))}
      </div>
      <p className="mt-2 flex gap-4 text-xs text-slate-600">
        <span><i className="mr-1 inline-block size-2 bg-blue-600" />Eletricidade</span>
        <span><i className="mr-1 inline-block size-2 bg-orange-400" />Gás</span>
      </p>
      <details className="mt-2 text-sm">
        <summary className="text-blue-700">Ver valores</summary>
        {dados.map((m) => (
          <Linha key={m.mes} rotulo={`${nomeMes(m.mes)} ${m.mes.slice(0, 4)} · dias: ${m.diasEle} elet., ${m.diasGas} gás`} valor={eur(m.ele + m.gas)} />
        ))}
        <p className="text-xs text-slate-500">Cada fatura é repartida em partes iguais pelos seus dias. Um mês pode estar incompleto.</p>
      </details>
    </Cartao>
  );
}

export default function Painel({ faturas, contratos, definicoes, recarregar }) {
  const agora = hoje();
  const opcoes = { semSocial: socialTerminou(definicoes, agora) };
  const r = { ele: resumoAnual(faturas, 'ele', opcoes), gas: resumoAnual(faturas, 'gas', opcoes) };
  const presentes = ['ele', 'gas'].filter((e) => r[e]);
  const lista = alertas(faturas, contratos, agora);
  const fornecedor = (e) => {
    const c = contratoAtual(contratos, e, agora);
    if (c) return c.comercializador;
    const f = faturas.filter((x) => x.energia === e).sort((a, b) => b.fim.localeCompare(a.fim))[0];
    return f ? `${f.comercializador} (última fatura)` : 'Por registar';
  };
  return (
    <>
      <Titulo>Energia Control</Titulo>
      <div className="space-y-3">
        <Cartao destaque>
          <p className="text-sm text-blue-100">Despesa anual {opcoes.semSocial ? '(estimativa, sem tarifa social)' : presentes.some((e) => !r[e].completo) ? '(estimativa)' : ''}</p>
          <p className="text-4xl font-bold tabular-nums">{presentes.length ? eur(presentes.reduce((s, e) => s + r[e].anual, 0)) : '—'}</p>
          <p className="mt-1 text-sm text-blue-100">
            {presentes.length ? presentes.map((e) => NOMES[e]).join(' + ') : 'Registe a primeira fatura para ver os seus valores.'}
          </p>
        </Cartao>
        <ValoresReais faturas={faturas} />
        <TarifaSocial faturas={faturas} definicoes={definicoes} recarregar={recarregar} agora={agora} />
        {!faturas.length && <Ligacao href="#/fatura/nova" className="w-full"><LuPlus /> Registar fatura</Ligacao>}
        <div className="grid grid-cols-2 gap-3">
          {['ele', 'gas'].map((e) => {
            const Icone = e === 'ele' ? LuZap : LuFlame;
            return (
              <Cartao key={e}>
                <p className="flex items-center gap-1 text-sm font-semibold"><Icone className={e === 'ele' ? 'text-blue-600' : 'text-orange-500'} /> {NOMES[e]}</p>
                <p className="mt-2 text-xl font-bold tabular-nums">{eur(r[e]?.mensal)}</p>
                <p className="text-xs text-slate-500">média por mês</p>
                <p className="mt-2 text-sm tabular-nums">{r[e] ? `${num(r[e].kwhAcumulado)} kWh` : '— kWh'}</p>
                <p className="text-xs text-slate-500">{r[e] ? `${r[e].diasCobertos} dias, até ${data(r[e].ate)}` : 'sem faturas'}</p>
                <p className="mt-2 text-xs text-slate-500">Fornecedor atual</p>
                <p className="text-sm font-medium break-words">{fornecedor(e)}</p>
              </Cartao>
            );
          })}
        </div>
        {presentes.some((e) => !r[e].completo) && (
          <Aviso>Há menos de um ano de faturas. O valor anual é uma projeção linear e não reflete a variação entre estações.</Aviso>
        )}
        {lista.map((a, i) => <Aviso key={i} nivel={a.nivel}>{a.texto}</Aviso>)}
        <Cartao>
          <h2 className="mb-1 font-semibold">Mercado</h2>
          <Linha rotulo="Melhor oferta encontrada" valor="Sem dados" />
          <Linha rotulo="Poupança potencial" valor="Sem dados" />
          <Linha rotulo="Última análise de mercado" valor="Nunca" />
          <p className="mt-1 text-xs text-slate-500">A comparação automática ainda não está disponível nesta versão. <a className="text-blue-700 underline" href="#/mercado">Consultar o simulador da ERSE</a></p>
        </Cartao>
        {faturas.length > 0 && <Grafico dados={porMes(faturas)} />}
      </div>
    </>
  );
}
