import { useState } from 'react';
import { LuPlus, LuTrash2 } from 'react-icons/lu';
import { Titulo, Cartao, Ligacao, Botao, Aviso, Entrada, Decimal, Escolha, Campo, Linha, NOMES, OPCOES, PERIODOS } from './base.jsx';
import { parseNum, numStr, num, data, hoje } from '../lib/format.js';
import { contratoAtual, vespera } from '../lib/calc.js';
import * as db from '../lib/db.js';

export function ListaContratos({ contratos }) {
  const agora = hoje();
  const ordenados = [...contratos].sort((a, b) => b.inicio.localeCompare(a.inicio));
  return (
    <>
      <Titulo acao={<Ligacao href="#/contrato/novo"><LuPlus /> Novo</Ligacao>}>Contratos</Titulo>
      <p className="mb-3 text-sm text-slate-600">Quando mudar de preço ou de fornecedor, registe um contrato novo: o anterior fica no histórico.</p>
      {!contratos.length && <Cartao><p className="text-sm text-slate-600">Sem contratos registados.</p></Cartao>}
      <ul className="space-y-3">
        {ordenados.map((c) => (
          <li key={c.id}>
            <a href={`#/contrato/${c.id}`}>
              <Cartao>
                <p className="text-xs font-semibold text-blue-700">
                  {NOMES[c.energia]} · {contratoAtual(contratos, c.energia, agora)?.id === c.id ? 'Em vigor' : c.inicio > agora ? 'Futuro' : 'Histórico'}
                </p>
                <p className="font-semibold">{c.comercializador}{c.oferta ? ` — ${c.oferta}` : ''}</p>
                <p className="mb-1 text-xs text-slate-500">{data(c.inicio)}{c.fim ? ` a ${data(c.fim)}` : ' em diante'}</p>
                {PERIODOS[c.opcao].map(([p, nome]) => c.precos[p] != null && <Linha key={p} rotulo={`${nome} (sem IVA)`} valor={`${num(c.precos[p], 6)} €/kWh`} />)}
                {c.precoDia != null && <Linha rotulo="Termo fixo (sem IVA)" valor={`${num(c.precoDia, 6)} €/dia`} />}
                {c.descontoFim && <Linha rotulo="Fim do desconto" valor={data(c.descontoFim)} />}
                {c.fidelizacaoFim && <Linha rotulo="Fim da fidelização" valor={data(c.fidelizacaoFim)} />}
              </Cartao>
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}

const vazio = { energia: 'ele', comercializador: '', oferta: '', inicio: '', fim: '', opcao: 'simples', potencia: '', escalao: '1', precos: {}, precoDia: '', condicoes: '', descontoFim: '', fidelizacaoFim: '', debitoDireto: false, faturaEletronica: false, servicos: '' };

export function FormContrato({ contrato, contratos, recarregar }) {
  const [c, setC] = useState(() => contrato
    ? { ...contrato, potencia: numStr(contrato.potencia), precoDia: numStr(contrato.precoDia), precos: Object.fromEntries(Object.entries(contrato.precos).map(([k, v]) => [k, numStr(v)])) }
    : vazio);
  const [erros, setErros] = useState([]);
  const muda = (k) => (e) => setC((s) => ({ ...s, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const anterior = !contrato && c.inicio
    ? contratos.find((x) => x.energia === c.energia && x.inicio < c.inicio && (!x.fim || x.fim >= c.inicio)) : null;

  const guardar = async (e) => {
    e.preventDefault();
    const falhas = [];
    if (!c.comercializador.trim()) falhas.push('Indique o comercializador.');
    if (!c.inicio) falhas.push('Indique a data de início.');
    if (c.fim && c.fim < c.inicio) falhas.push('O fim é anterior ao início.');
    const precos = {};
    for (const [p, nome] of PERIODOS[c.opcao]) {
      const v = c.precos[p] ?? '';
      if (v === '') continue;
      precos[p] = parseNum(v);
      if (!(precos[p] >= 0)) falhas.push(`Preço inválido: ${nome}.`);
    }
    for (const [k, nome] of [['precoDia', 'Termo fixo diário'], ['potencia', 'Potência']])
      if (c[k] !== '' && !(parseNum(c[k]) >= 0)) falhas.push(`${nome} inválido.`);
    setErros(falhas);
    if (falhas.length) return;
    const registo = { ...c, id: contrato?.id || crypto.randomUUID(), comercializador: c.comercializador.trim(), precos,
      opcao: c.energia === 'ele' ? c.opcao : 'simples', potencia: parseNum(c.potencia), precoDia: parseNum(c.precoDia) };
    try {
      await db.guardarContratos(anterior ? [{ ...anterior, fim: vespera(c.inicio) }, registo] : [registo]);
      await recarregar();
      location.hash = '#/contratos';
    } catch (err) { setErros([`Não foi possível guardar: ${err.message}`]); }
  };
  const apagar = async () => {
    if (!confirm('Eliminar este contrato do histórico?')) return;
    await db.apagarContrato(contrato.id);
    await recarregar();
    location.hash = '#/contratos';
  };
  const marca = (k, texto) => (
    <label className="col-span-2 flex items-center gap-3 py-1 text-sm"><input type="checkbox" className="size-5 accent-blue-700" checked={c[k]} onChange={muda(k)} />{texto}</label>
  );

  return (
    <form onSubmit={guardar} noValidate>
      <Titulo voltar="#/contratos">{contrato ? 'Editar contrato' : 'Novo contrato'}</Titulo>
      <div className="space-y-3">
        <Cartao className="grid grid-cols-2 gap-3">
          <Escolha rotulo="Energia" value={c.energia} onChange={(e) => setC((s) => ({ ...s, energia: e.target.value, opcao: 'simples', precos: {} }))} opcoes={Object.entries(NOMES)} className="col-span-2" />
          <Entrada rotulo="Comercializador" value={c.comercializador} onChange={muda('comercializador')} className="col-span-2" />
          <Entrada rotulo="Nome da oferta" value={c.oferta} onChange={muda('oferta')} className="col-span-2" />
          <Entrada rotulo="Início" type="date" value={c.inicio} onChange={muda('inicio')} />
          <Entrada rotulo="Fim (se terminou)" type="date" value={c.fim} onChange={muda('fim')} />
          {c.energia === 'ele' ? (
            <>
              <Escolha rotulo="Opção horária" value={c.opcao} onChange={(e) => setC((s) => ({ ...s, opcao: e.target.value, precos: {} }))} opcoes={Object.entries(OPCOES)} />
              <Decimal rotulo="Potência (kVA)" value={c.potencia} onChange={muda('potencia')} />
            </>
          ) : <Escolha rotulo="Escalão de gás" value={c.escalao} onChange={muda('escalao')} opcoes={['1', '2', '3', '4'].map((x) => [x, `Escalão ${x}`])} className="col-span-2" />}
          {PERIODOS[c.opcao].map(([p, nome]) => (
            <Decimal key={p} rotulo={`${nome} €/kWh (sem IVA)`} value={c.precos[p] ?? ''} onChange={(e) => setC((s) => ({ ...s, precos: { ...s.precos, [p]: e.target.value } }))} className="col-span-2" />
          ))}
          <Decimal rotulo={`${c.energia === 'ele' ? 'Potência' : 'Termo fixo'} €/dia (sem IVA)`} value={c.precoDia} onChange={muda('precoDia')} className="col-span-2" />
        </Cartao>
        <Cartao className="grid grid-cols-2 gap-3">
          <Campo rotulo="Descontos e condições" className="col-span-2"><textarea rows="3" className="campo" value={c.condicoes} onChange={muda('condicoes')} /></Campo>
          <Entrada rotulo="Fim do desconto" type="date" value={c.descontoFim} onChange={muda('descontoFim')} />
          <Entrada rotulo="Fim da fidelização" type="date" value={c.fidelizacaoFim} onChange={muda('fidelizacaoFim')} />
          {marca('debitoDireto', 'Débito direto obrigatório')}
          {marca('faturaEletronica', 'Fatura eletrónica obrigatória')}
          <Entrada rotulo="Serviços adicionais obrigatórios" value={c.servicos} onChange={muda('servicos')} className="col-span-2" />
        </Cartao>
        {anterior && <Aviso>Ao guardar, o contrato com {anterior.comercializador} passa a terminar em {data(vespera(c.inicio))}.</Aviso>}
        {erros.length > 0 && <Aviso nivel="subida">{erros.map((m) => <p key={m}>{m}</p>)}</Aviso>}
        <button type="submit" className="min-h-12 w-full rounded-xl bg-blue-700 font-semibold text-white">Guardar contrato</button>
        {contrato && <Botao v="perigo" className="w-full" onClick={apagar}><LuTrash2 /> Eliminar contrato</Botao>}
      </div>
    </form>
  );
}
