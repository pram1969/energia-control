import { useState } from 'react';
import { LuFileText, LuClipboardPaste } from 'react-icons/lu';
import { Cartao, Botao, Aviso, Campo } from './base.jsx';
import { extrair } from '../lib/extrair.js';
import Diagnostico from './Diagnostico.jsx';

export default function Leitura({ aplicar }) {
  const [texto, setTexto] = useState('');
  const [msg, setMsg] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  const usar = (t, ficheiro) => {
    const r = extrair(t);
    if (!r.linhas.length && r.faltam.length >= 4) return setMsg({ erro: true, linhas: ['Não reconheci dados de fatura neste texto. Preencha à mão.'] });
    if (!aplicar(r, ficheiro)) return;
    setTexto('');
    setMsg({ linhas: [
      `Foram lidas ${r.linhas.length} linha(s). Compare TODOS os campos com a fatura antes de guardar.`,
      ...(r.faltam.length ? [`Não encontrado: ${r.faltam.join(', ')}.`] : []),
      ...r.avisos,
    ] });
  };

  const lerPdf = async (e) => {
    const ficheiro = e.target.files[0];
    e.target.value = '';
    if (!ficheiro) return;
    setOcupado(true);
    setMsg(null);
    try {
      const { textoDoPdf } = await import('../lib/pdf.js');
      const t = await textoDoPdf(ficheiro);
      if (t.replace(/\s/g, '').length < 40) setMsg({ erro: true, linhas: ['Este PDF não tem texto (é uma imagem digitalizada). Use "colar texto" ou preencha à mão.'] });
      else usar(t, ficheiro);
    } catch (err) {
      setMsg({ erro: true, linhas: [err?.name === 'PasswordException' ? 'O PDF está protegido por palavra-passe. A aplicação não a pede nem a guarda.' : 'Não foi possível ler este PDF.'] });
    }
    setOcupado(false);
  };

  return (
    <Cartao className="space-y-3">
      <div>
        <h2 className="font-semibold">Preencher automaticamente</h2>
        <p className="text-xs text-slate-500">A leitura é feita neste dispositivo. Nada é enviado nem guardado até carregar em "Guardar fatura".</p>
      </div>
      <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-700 text-sm font-semibold text-white focus-within:ring-2 focus-within:ring-blue-300">
        <LuFileText />{ocupado ? 'A ler…' : 'Ler fatura em PDF'}
        <input type="file" accept="application/pdf" className="sr-only" onChange={lerPdf} disabled={ocupado} data-testid="ler-pdf" />
      </label>
      <details>
        <summary className="text-sm font-medium text-blue-700">Tenho uma fotografia: colar texto</summary>
        <p className="mt-2 text-xs text-slate-500">A aplicação ainda não lê fotografias. Pode copiar o texto com outra ferramenta (por exemplo o Google Lens) e colá-lo aqui. Atenção: essa ferramenta pode enviar a imagem para os servidores do respetivo fornecedor.</p>
        <Campo rotulo="Texto da fatura" className="mt-2"><textarea rows="5" className="campo" value={texto} onChange={(e) => setTexto(e.target.value)} /></Campo>
        <Botao v="secundario" className="mt-2 w-full" disabled={!texto.trim()} onClick={() => usar(texto)}><LuClipboardPaste /> Ler texto colado</Botao>
      </details>
      <Diagnostico />
      {msg && <Aviso nivel={msg.erro ? 'subida' : 'aviso'}>{msg.linhas.map((l) => <p key={l}>{l}</p>)}</Aviso>}
    </Cartao>
  );
}
