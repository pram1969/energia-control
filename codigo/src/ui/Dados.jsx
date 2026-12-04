import { useState } from 'react';
import { LuDownload, LuUpload, LuTrash2 } from 'react-icons/lu';
import { Titulo, Cartao, Botao, Aviso } from './base.jsx';
import { hoje } from '../lib/format.js';
import * as db from '../lib/db.js';

export default function Dados({ faturas, contratos, documentos, recarregar, instalar }) {
  const [comDocs, setComDocs] = useState(true);
  const [msg, setMsg] = useState(null);
  const tentar = async (fn) => {
    try { setMsg(null); const texto = await fn(); if (texto) setMsg({ texto }); }
    catch (e) { setMsg({ erro: true, texto: e instanceof SyntaxError ? 'O ficheiro não é JSON válido.' : e.message }); }
  };
  const exportar = () => tentar(async () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(await db.exportar(comDocs))], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: `energia-control-${hoje()}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return 'Cópia criada. Confirme que está na pasta de transferências.';
  });
  const importar = (e) => {
    const ficheiro = e.target.files[0];
    e.target.value = '';
    if (!ficheiro) return;
    tentar(async () => {
      const obj = JSON.parse(await ficheiro.text());
      if (!confirm('A cópia vai SUBSTITUIR todos os dados atuais. Continuar?')) return null;
      await db.importar(obj);
      await recarregar();
      return `Importadas ${obj.faturas.length} faturas e ${obj.contratos.length} contratos.`;
    });
  };
  const eliminar = (texto, fn, ok) => tentar(async () => {
    if (!confirm(texto)) return null;
    await fn(); await recarregar(); return ok;
  });
  return (
    <>
      <Titulo>Dados e privacidade</Titulo>
      <div className="space-y-3">
        {msg && <Aviso nivel={msg.erro ? 'subida' : 'aviso'}>{msg.texto}</Aviso>}
        <Cartao>
          <p className="text-sm">{faturas.length} faturas · {contratos.length} contratos · {documentos.length} documentos</p>
          <p className="mt-1 text-xs text-slate-500">Tudo fica neste dispositivo. Limpar os dados do navegador apaga-os, por isso faça cópias regulares.</p>
        </Cartao>
        <Cartao className="space-y-3">
          <h2 className="font-semibold">Cópia de segurança</h2>
          <label className="flex items-center gap-3 text-sm"><input type="checkbox" className="size-5 accent-blue-700" checked={comDocs} onChange={(e) => setComDocs(e.target.checked)} />Incluir documentos anexos</label>
          <Botao className="w-full" onClick={exportar}><LuDownload /> Exportar cópia</Botao>
          <p className="text-xs text-slate-500">O ficheiro não é cifrado e contém informação pessoal. Guarde-o em local seguro. Uma cópia sem documentos, ao ser importada, deixa a aplicação sem anexos.</p>
          <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 text-sm font-semibold text-blue-800 focus-within:ring-2 focus-within:ring-blue-600">
            <LuUpload /> Importar cópia<input type="file" accept=".json,application/json" className="sr-only" onChange={importar} />
          </label>
        </Cartao>
        {instalar && (
          <Cartao><h2 className="mb-2 font-semibold">Instalar no telemóvel</h2><Botao className="w-full" onClick={instalar}>Instalar aplicação</Botao></Cartao>
        )}
        <Cartao className="space-y-3">
          <h2 className="font-semibold">Eliminar</h2>
          {documentos.length > 0 && <Botao v="perigo" className="w-full" onClick={() => eliminar('Eliminar todos os documentos anexos?', db.apagarDocumentos, 'Documentos eliminados.')}><LuTrash2 /> Eliminar só os documentos</Botao>}
          <Botao v="perigo" className="w-full" onClick={() => eliminar('Eliminar TODOS os dados? Não há forma de recuperar sem uma cópia.', db.apagarTudo, 'Todos os dados foram eliminados.')}><LuTrash2 /> Eliminar tudo</Botao>
        </Cartao>
        <p className="text-center text-xs text-slate-400">Energia Control {__VERSAO__}</p>
      </div>
    </>
  );
}
