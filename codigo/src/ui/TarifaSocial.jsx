import { useState } from 'react';
import { Cartao, Botao, Aviso, Entrada, Linha } from './base.jsx';
import { eur, data } from '../lib/format.js';
import { resumoSocial, socialTerminou } from '../lib/calc.js';
import * as db from '../lib/db.js';

export default function TarifaSocial({ faturas, definicoes, recarregar, agora }) {
  const s = resumoSocial(faturas);
  const fim = (definicoes || []).find((d) => d.id === 'tarifaSocial')?.fim || '';
  const [valor, setValor] = useState(fim);
  const [erro, setErro] = useState('');
  if (!s && !fim) return null;
  const terminou = socialTerminou(definicoes, agora);
  const guardar = async () => {
    try { setErro(''); await db.guardarDefinicao({ id: 'tarifaSocial', fim: valor || null }); await recarregar(); }
    catch (e) { setErro(`Não foi possível guardar: ${e.message}`); }
  };
  return (
    <Cartao className="space-y-2">
      <h2 className="font-semibold">Tarifa social</h2>
      {s ? (
        <>
          <Linha rotulo="Poupou até agora" valor={<span className="text-green-700">{eur(s.total)}</span>} forte />
          <p className="text-xs text-slate-500">Em {s.faturas} fatura(s), de {data(s.de)} a {data(s.ate)}. Inclui o IVA dos descontos. Conta as linhas de desconto com "social" na descrição.</p>
          <Linha rotulo="Desconto médio por mês" valor={eur(s.porMes)} />
        </>
      ) : <p className="text-sm text-slate-600">Ainda não há faturas com desconto de tarifa social.</p>}
      {terminou && <Aviso nivel="subida">A tarifa social terminou em {data(fim)}.{s ? ` Sem ela, conte com cerca de ${eur(s.porMes)} a mais por mês, mais o efeito do IVA se os escalões a 6% deixarem de se aplicar.` : ''} O valor anual do painel já não inclui o desconto.</Aviso>}
      <Entrada rotulo="Último dia com tarifa social (deixe vazio se ainda a tem)" type="date" value={valor} onChange={(e) => setValor(e.target.value)} />
      <Botao v="secundario" className="w-full" onClick={guardar} disabled={valor === fim}>Guardar</Botao>
      {erro && <Aviso nivel="subida">{erro}</Aviso>}
    </Cartao>
  );
}
