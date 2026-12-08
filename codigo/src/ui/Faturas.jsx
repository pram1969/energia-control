import { useState } from 'react';
import { LuPlus, LuPaperclip, LuPencil, LuTrash2, LuZap, LuFlame } from 'react-icons/lu';
import { Titulo, Cartao, Ligacao, Botao, Aviso, Linha, NOMES, OPCOES } from './base.jsx';
import { eur, num, data } from '../lib/format.js';
import { analisar, compararComAnterior, valorLinha, poupancaSocial } from '../lib/calc.js';
import * as db from '../lib/db.js';

export function ListaFaturas({ faturas }) {
  const [filtro, setFiltro] = useState('todas');
  const lista = faturas.filter((f) => filtro === 'todas' || f.energia === filtro).sort((a, b) => b.fim.localeCompare(a.fim));
  return (
    <>
      <Titulo>Faturas</Titulo>
      <div className="mb-3 flex gap-2">
        {[['todas', 'Todas'], ['ele', 'Eletricidade'], ['gas', 'Gás']].map(([v, t]) => (
          <Botao key={v} v={filtro === v ? 'primario' : 'secundario'} aria-pressed={filtro === v} onClick={() => setFiltro(v)}>{t}</Botao>
        ))}
      </div>
      {!lista.length && <Cartao><p className="text-sm text-slate-600">Ainda não há faturas neste filtro.</p></Cartao>}
      <ul className="space-y-2 pb-16">
        {lista.map((f) => {
          const a = analisar(f);
          const Icone = f.energia === 'ele' ? LuZap : LuFlame;
          return (
            <li key={f.id}>
              <a href={`#/fatura/${f.id}`}>
                <Cartao className="flex items-center gap-3">
                  <Icone className={`size-5 shrink-0 ${f.energia === 'ele' ? 'text-blue-600' : 'text-orange-500'}`} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{f.comercializador}</p>
                    <p className="text-xs text-slate-500">{data(f.inicio)} a {data(f.fim)} · {num(a.kwh)} kWh</p>
                  </div>
                  <p className="font-bold tabular-nums">{eur(f.total)}</p>
                </Cartao>
              </a>
            </li>
          );
        })}
      </ul>
      <a href="#/fatura/nova" className="fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-10 inline-flex min-h-14 items-center gap-2 rounded-full bg-blue-700 px-5 text-sm font-semibold text-white shadow-lg active:bg-blue-800">
        <LuPlus className="size-5" /> Nova fatura
      </a>
    </>
  );
}

const Variacao = ({ rotulo, v }) =>
  v === null ? null : (
    <Linha rotulo={rotulo} valor={
      <span className={Math.abs(v) < 0.0005 ? '' : v > 0 ? 'text-red-700' : 'text-green-700'}>
        {v > 0.0005 ? '▲ +' : v < -0.0005 ? '▼ ' : ''}{num(v * 100, 1)}%
      </span>} />
  );

export function DetalheFatura({ fatura: f, faturas, documentos, recarregar }) {
  const a = analisar(f);
  const c = compararComAnterior(f, faturas);
  const docs = documentos.filter((d) => d.faturaId === f.id);
  const abrir = (d) => {
    const url = URL.createObjectURL(d.blob);
    const el = Object.assign(document.createElement('a'), { href: url, download: d.nome });
    el.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };
  const apagar = async () => {
    if (!confirm('Eliminar esta fatura e os documentos anexos?')) return;
    await db.apagarFatura(f.id, docs.map((d) => d.id));
    await recarregar();
    location.hash = '#/faturas';
  };
  return (
    <>
      <Titulo voltar="#/faturas">{f.comercializador}</Titulo>
      <div className="space-y-3">
        <Cartao>
          <Linha rotulo="Energia" valor={NOMES[f.energia]} />
          <Linha rotulo="Período" valor={`${data(f.inicio)} a ${data(f.fim)} (${a.dias} dias)`} />
          {f.energia === 'ele' ? (
            <>
              <Linha rotulo="Opção horária" valor={OPCOES[f.opcao]} />
              <Linha rotulo="Potência contratada" valor={f.potencia ? `${num(f.potencia, 2)} kVA` : '—'} />
            </>
          ) : <Linha rotulo="Escalão" valor={f.escalao || '—'} />}
          <Linha rotulo="Consumo" valor={`${num(a.kwh, 2)} kWh`} />
          <Linha rotulo="Preço médio da energia (sem IVA)" valor={a.precoKwh === null ? '—' : `${num(a.precoKwh, 6)} €/kWh`} />
          <Linha rotulo={f.energia === 'ele' ? 'Potência por dia (sem IVA)' : 'Termo fixo por dia (sem IVA)'} valor={a.precoDia === null ? '—' : `${num(a.precoDia, 6)} €/dia`} />
          <Linha rotulo="Total faturado" valor={eur(f.total)} forte />
          {f.condicoes && <p className="mt-2 text-sm text-slate-600"><b>Descontos e condições:</b> {f.condicoes}</p>}
        </Cartao>
        <Cartao>
          <h2 className="mb-1 font-semibold">Verificação do cálculo</h2>
          {f.linhas.map((l, i) => (
            <Linha key={i} rotulo={`${l.descricao} · ${num(l.qtd, 3)} × ${num(l.preco, 6)} (IVA ${l.iva}%)`} valor={eur(valorLinha(l))} />
          ))}
          {poupancaSocial(f) > 0 && <p className="mt-2 text-sm font-medium text-green-700">Poupança com a tarifa social nesta fatura: {eur(poupancaSocial(f))} (IVA incluído).</p>}
          <hr className="my-2 border-slate-200" />
          <Linha rotulo="Soma sem IVA" valor={eur(a.calculado.semIva)} />
          {a.calculado.porTaxa.map((t) => <Linha key={t.taxa} rotulo={`IVA ${t.taxa}% sobre ${eur(t.base)}`} valor={eur(t.iva)} />)}
          <Linha rotulo="Total calculado" valor={eur(a.calculado.total)} forte />
          {Math.abs(a.diferenca) <= 0.02
            ? <p className="mt-2 text-sm font-medium text-green-700">✓ Confere com o total faturado (diferença {eur(a.diferenca)}).</p>
            : <div className="mt-2"><Aviso>Diferença de {eur(a.diferenca)} face ao total faturado. Confirme as linhas e as taxas de IVA.</Aviso></div>}
        </Cartao>
        {c && (
          <Cartao>
            <h2 className="mb-1 font-semibold">Face à fatura anterior</h2>
            <p className="mb-1 text-xs text-slate-500">{data(c.anterior.inicio)} a {data(c.anterior.fim)}</p>
            <Variacao rotulo="Preço do kWh" v={c.precoKwh} />
            <Variacao rotulo="Termo fixo diário" v={c.precoDia} />
            <Variacao rotulo="Consumo por dia" v={c.consumoDia} />
          </Cartao>
        )}
        {docs.length > 0 && (
          <Cartao>
            <h2 className="mb-2 font-semibold">Documentos guardados neste dispositivo</h2>
            {docs.map((d) => (
              <Botao key={d.id} v="secundario" className="mb-2 w-full" onClick={() => abrir(d)}>
                <LuPaperclip className="shrink-0" /><span className="truncate">Descarregar {d.nome}</span>
              </Botao>
            ))}
          </Cartao>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Ligacao v="secundario" href={`#/fatura/${f.id}/editar`}><LuPencil /> Corrigir</Ligacao>
          <Botao v="perigo" onClick={apagar}><LuTrash2 /> Eliminar</Botao>
        </div>
      </div>
    </>
  );
}
