import { useState } from 'react';
import { LuPlus, LuTrash2, LuCamera, LuImage, LuFileText } from 'react-icons/lu';
import { Titulo, Cartao, Botao, Aviso, Entrada, Decimal, Escolha, Campo, Linha, NOMES, OPCOES, PERIODOS } from './base.jsx';
import { parseNum, numStr, eur } from '../lib/format.js';
import { dias, totais, valorLinha, r2 } from '../lib/calc.js';
import * as db from '../lib/db.js';
import Leitura from './Leitura.jsx';

const TIPOS = [['energia', 'Energia (conta para o consumo)'], ['fixo', 'Potência / termo fixo'], ['redes', 'Acesso às redes (à parte)'], ['desconto', 'Desconto'], ['imposto', 'Imposto (ex.: IEC)'], ['taxa', 'Taxa (ex.: DGEG, CAV, TOS)'], ['servico', 'Serviço adicional'], ['outro', 'Outro / acerto']];
const TAXAS = [0, 4, 5, 6, 9, 13, 16, 22, 23].map((t) => [t, `${t}%`]);
const MAX_MB = 10;

let seq = 0;
const nova = (tipo, descricao, extra = {}) => ({ k: ++seq, tipo, descricao, qtd: '', preco: '', iva: 23, ...extra });
const linhasEnergia = (opcao) => PERIODOS[opcao].map(([p, nome]) => nova('energia', opcao === 'simples' ? 'Energia' : `Energia – ${nome}`, { periodo: p }));
const nDias = (a, b) => (a && b && b >= a ? String(dias(a, b)) : '');

function inicial(f) {
  if (f) return { ...f, potencia: numStr(f.potencia), total: numStr(f.total), linhas: f.linhas.map((l) => ({ ...l, k: ++seq, qtd: numStr(l.qtd), preco: numStr(l.preco) })) };
  return { energia: 'ele', comercializador: '', inicio: '', fim: '', opcao: 'simples', potencia: '', escalao: '1', total: '', condicoes: '',
    linhas: [...linhasEnergia('simples'), nova('fixo', 'Potência contratada')] };
}

export default function FormFatura({ fatura, documentos, recarregar }) {
  const [f, setF] = useState(() => inicial(fatura));
  const [anexos, setAnexos] = useState([]);
  const [removidos, setRemovidos] = useState([]);
  const [erros, setErros] = useState([]);
  const [ocupado, setOcupado] = useState(false);
  const existentes = documentos.filter((d) => fatura && d.faturaId === fatura.id && !removidos.includes(d.id));
  const muda = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));
  const mudaLinha = (key, campo, valor) => setF((s) => ({ ...s, linhas: s.linhas.map((l) => (l.k === key ? { ...l, [campo]: valor } : l)) }));

  const mudaData = (campo) => (e) => setF((s) => {
    const n = { ...s, [campo]: e.target.value };
    const antes = nDias(s.inicio, s.fim), depois = nDias(n.inicio, n.fim);
    n.linhas = s.linhas.map((l) => (l.tipo === 'fixo' && (l.qtd === '' || l.qtd === antes) ? { ...l, qtd: depois } : l));
    return n;
  });
  const mudaEnergia = (e) => setF((s) => {
    const energia = e.target.value;
    const outras = s.linhas.filter((l) => l.tipo !== 'energia').map((l) =>
      l.tipo === 'fixo' ? { ...l, descricao: energia === 'ele' ? 'Potência contratada' : 'Termo fixo' } : l);
    return { ...s, energia, opcao: 'simples', linhas: [...linhasEnergia('simples'), ...outras] };
  });
  const mudaOpcao = (e) => setF((s) => ({ ...s, opcao: e.target.value, linhas: [...linhasEnergia(e.target.value), ...s.linhas.filter((l) => l.tipo !== 'energia')] }));

  const completas = f.linhas.map((l) => ({ ...l, qtd: parseNum(l.qtd), preco: parseNum(l.preco), iva: Number(l.iva) }));
  const total = parseNum(f.total);

  // Passa os dados lidos para o formulário. Nada é gravado aqui.
  const aplicarLeitura = (r, ficheiro) => {
    const preenchido = f.comercializador || f.total || f.linhas.some((l) => l.preco !== '');
    if (preenchido && !confirm('Substituir o que está no formulário pelos dados lidos?')) return false;
    const energia = r.energia || f.energia;
    const lidas = r.linhas.map((l) => nova(l.tipo, l.descricao, { periodo: l.periodo, qtd: numStr(l.qtd), preco: numStr(l.preco), iva: l.iva ?? 23 }));
    const base = inicial();
    setF({
      ...base, energia, opcao: energia === 'ele' ? r.opcao : 'simples',
      comercializador: r.comercializador || '', inicio: r.inicio || '', fim: r.fim || '',
      potencia: numStr(r.potencia), escalao: r.escalao || '1', total: numStr(r.total),
      condicoes: f.condicoes,
      linhas: lidas.length ? lidas : [...linhasEnergia(energia === 'ele' ? r.opcao : 'simples'), nova('fixo', energia === 'ele' ? 'Potência contratada' : 'Termo fixo', { qtd: nDias(r.inicio, r.fim) })],
    });
    if (ficheiro && ficheiro.size <= MAX_MB * 1048576) setAnexos((a) => (a.some((x) => x.name === ficheiro.name && x.size === ficheiro.size) ? a : [...a, ficheiro]));
    setErros([]);
    return true;
  };

  const anexar = (e) => {
    const ficheiros = [...e.target.files];
    e.target.value = '';
    const grandes = ficheiros.filter((x) => x.size > MAX_MB * 1048576);
    setErros(grandes.map((x) => `${x.name} tem mais de ${MAX_MB} MB e não foi anexado.`));
    setAnexos((a) => [...a, ...ficheiros.filter((x) => x.size <= MAX_MB * 1048576)]);
  };

  const guardar = async (e) => {
    e.preventDefault();
    const falhas = [];
    if (!f.comercializador.trim()) falhas.push('Indique o comercializador.');
    if (!f.inicio || !f.fim) falhas.push('Indique o início e o fim do período.');
    else if (f.fim < f.inicio) falhas.push('O fim do período é anterior ao início.');
    else if (dias(f.inicio, f.fim) > 400) falhas.push('O período tem mais de 400 dias. Confirme as datas.');
    if (total === null) falhas.push('Indique o total faturado.');
    if (f.energia === 'ele' && f.potencia && !(parseNum(f.potencia) > 0)) falhas.push('Potência contratada inválida.');
    const usadas = completas.filter((l, i) => f.linhas[i].qtd !== '' || f.linhas[i].preco !== '');
    if (!usadas.length) falhas.push('Preencha pelo menos uma linha da fatura.');
    if (usadas.some((l) => l.qtd === null || l.preco === null)) falhas.push('Há linhas com quantidade ou preço em falta ou inválidos.');
    if (usadas.some((l) => l.qtd !== null && l.qtd < 0)) falhas.push('A quantidade não pode ser negativa. Use um preço negativo.');
    setErros(falhas);
    if (falhas.length) return;
    setOcupado(true);
    try {
      const id = fatura?.id || crypto.randomUUID();
      const registo = {
        id, energia: f.energia, comercializador: f.comercializador.trim(), inicio: f.inicio, fim: f.fim,
        opcao: f.energia === 'ele' ? f.opcao : 'simples',
        potencia: f.energia === 'ele' ? parseNum(f.potencia) : null,
        escalao: f.energia === 'gas' ? f.escalao : null,
        total: r2(total), condicoes: f.condicoes.trim(),
        linhas: usadas.map(({ k, ...l }) => ({ ...l, descricao: l.descricao.trim() || TIPOS.find((t) => t[0] === l.tipo)[1], preco: l.tipo === 'desconto' ? -Math.abs(l.preco) : l.preco })),
      };
      const docs = anexos.map((x) => ({ id: crypto.randomUUID(), faturaId: id, nome: x.name, tipo: x.type || 'application/octet-stream', blob: x }));
      await db.guardarFatura(registo, docs, removidos);
      await recarregar();
      location.hash = `#/fatura/${id}`;
    } catch (err) {
      setErros([`Não foi possível guardar: ${err.message}`]);
      setOcupado(false);
    }
  };

  const anexo = (Icone, texto, props) => (
    <label className="flex cursor-pointer flex-col items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 p-3 text-center text-xs font-semibold text-blue-800 focus-within:ring-2 focus-within:ring-blue-600">
      <Icone className="size-5" />{texto}
      <input type="file" className="sr-only" onChange={anexar} {...props} />
    </label>
  );

  return (
    <form onSubmit={guardar} noValidate>
      <Titulo voltar={fatura ? `#/fatura/${fatura.id}` : '#/faturas'}>{fatura ? 'Corrigir fatura' : 'Nova fatura'}</Titulo>
      <div className="space-y-3">
        {!fatura && <Leitura aplicar={aplicarLeitura} />}
        <Cartao>
          <h2 className="font-semibold">Documento (opcional)</h2>
          <p className="mb-2 text-xs text-slate-500">Fica guardado só neste dispositivo. Se a fatura mostrar dados bancários, tape-os antes de fotografar.</p>
          <div className="grid grid-cols-3 gap-2">
            {anexo(LuCamera, 'Fotografar', { accept: 'image/*', capture: 'environment' })}
            {anexo(LuImage, 'Galeria', { accept: 'image/*', multiple: true })}
            {anexo(LuFileText, 'PDF', { accept: 'application/pdf', multiple: true })}
          </div>
          {[...existentes.map((d) => [d.nome, () => setRemovidos((r) => [...r, d.id]), d.id]),
            ...anexos.map((x, i) => [x.name, () => setAnexos((a) => a.filter((_, j) => j !== i)), i])].map(([nome, tirar, key]) => (
            <div key={key} className="mt-2 flex items-center gap-2 text-sm">
              <span className="min-w-0 flex-1 truncate">{nome}</span>
              <button type="button" onClick={tirar} className="p-2 text-red-700" aria-label={`Remover ${nome}`}><LuTrash2 /></button>
            </div>
          ))}
        </Cartao>
        <Cartao className="grid grid-cols-2 gap-3">
          <Escolha rotulo="Energia" value={f.energia} onChange={mudaEnergia} opcoes={Object.entries(NOMES)} className="col-span-2" />
          <Entrada rotulo="Comercializador" value={f.comercializador} onChange={muda('comercializador')} className="col-span-2" />
          <Entrada rotulo="Início do período" type="date" value={f.inicio} onChange={mudaData('inicio')} />
          <Entrada rotulo="Fim do período" type="date" value={f.fim} onChange={mudaData('fim')} />
          {f.energia === 'ele' ? (
            <>
              <Escolha rotulo="Opção horária" value={f.opcao} onChange={mudaOpcao} opcoes={Object.entries(OPCOES)} />
              <Decimal rotulo="Potência (kVA)" value={f.potencia} onChange={muda('potencia')} />
            </>
          ) : <Escolha rotulo="Escalão de gás" value={f.escalao} onChange={muda('escalao')} opcoes={['1', '2', '3', '4'].map((x) => [x, `Escalão ${x}`])} className="col-span-2" />}
        </Cartao>
        <Cartao>
          <h2 className="font-semibold">Linhas da fatura</h2>
          <p className="mb-2 text-xs text-slate-500">Copie cada linha tal como aparece, com preços <b>sem IVA</b>. Se o mesmo item tiver duas taxas de IVA, use duas linhas. Linhas vazias são ignoradas.</p>
          {f.linhas.map((l) => (
            <fieldset key={l.k} className="mb-3 grid grid-cols-3 gap-2 rounded-xl border border-slate-200 p-3">
              <legend className="px-1 text-xs font-semibold text-slate-500">{l.descricao || 'Linha'}</legend>
              <Escolha rotulo="Tipo" value={l.tipo} onChange={(e) => mudaLinha(l.k, 'tipo', e.target.value)} opcoes={TIPOS} className="col-span-3" />
              <Entrada rotulo="Descrição" value={l.descricao} onChange={(e) => mudaLinha(l.k, 'descricao', e.target.value)} className="col-span-3" />
              <Decimal rotulo={l.tipo === 'energia' ? 'kWh' : l.tipo === 'fixo' ? 'Dias' : 'Qtd.'} value={l.qtd} onChange={(e) => mudaLinha(l.k, 'qtd', e.target.value)} />
              <Decimal rotulo="Preço €" value={l.preco} onChange={(e) => mudaLinha(l.k, 'preco', e.target.value)} />
              <Escolha rotulo="IVA" value={l.iva} onChange={(e) => mudaLinha(l.k, 'iva', e.target.value)} opcoes={TAXAS} />
              <p className="col-span-2 self-center text-sm tabular-nums text-slate-600">
                {parseNum(l.qtd) !== null && parseNum(l.preco) !== null ? `= ${eur(valorLinha({ qtd: parseNum(l.qtd), preco: l.tipo === 'desconto' ? -Math.abs(parseNum(l.preco)) : parseNum(l.preco) }))}` : ''}
              </p>
              <button type="button" className="justify-self-end p-2 text-red-700" aria-label={`Remover linha ${l.descricao}`}
                onClick={() => setF((s) => ({ ...s, linhas: s.linhas.filter((x) => x.k !== l.k) }))}><LuTrash2 /></button>
            </fieldset>
          ))}
          <Botao v="secundario" className="w-full" onClick={() => setF((s) => ({ ...s, linhas: [...s.linhas, nova('taxa', '', { qtd: '1' })] }))}><LuPlus /> Adicionar linha</Botao>
        </Cartao>
        <Cartao>
          <Decimal rotulo="Total faturado, com IVA (€)" value={f.total} onChange={muda('total')} />
          <div className="mt-2">
            <Linha rotulo="Total calculado pelas linhas" valor={eur(totais(completas.filter((l) => l.qtd !== null && l.preco !== null).map((l) => (l.tipo === 'desconto' ? { ...l, preco: -Math.abs(l.preco) } : l))).total)} />
          </div>
          <Campo rotulo="Descontos e respetivas condições" className="mt-2">
            <textarea className="campo" rows="3" value={f.condicoes} onChange={muda('condicoes')} />
          </Campo>
        </Cartao>
        {erros.length > 0 && <Aviso nivel="subida">{erros.map((m) => <p key={m}>{m}</p>)}</Aviso>}
        <button type="submit" disabled={ocupado} className="min-h-12 w-full rounded-xl bg-blue-700 font-semibold text-white disabled:opacity-50">{ocupado ? 'A guardar…' : 'Guardar fatura'}</button>
      </div>
    </form>
  );
}
