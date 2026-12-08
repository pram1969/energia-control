import { useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { LuHouse, LuFileText, LuFilePen, LuScale, LuDatabase } from 'react-icons/lu';
import * as db from './lib/db.js';
import { Aviso, Botao } from './ui/base.jsx';
import Painel from './ui/Painel.jsx';
import { ListaFaturas, DetalheFatura } from './ui/Faturas.jsx';
import FormFatura from './ui/FormFatura.jsx';
import { ListaContratos, FormContrato } from './ui/Contratos.jsx';
import Mercado from './ui/Mercado.jsx';
import Dados from './ui/Dados.jsx';

const NAV = [['', 'Início', LuHouse], ['faturas', 'Faturas', LuFileText], ['contratos', 'Contratos', LuFilePen], ['mercado', 'Mercado', LuScale], ['dados', 'Dados', LuDatabase]];
const rota = () => location.hash.replace(/^#\/?/, '').split('/');

function App() {
  const [[pagina, id, sub], setRota] = useState(rota);
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState('');
  const [instalacao, setInstalacao] = useState(null);
  const [novaVersao, setNovaVersao] = useState(null);

  const recarregar = useCallback(async () => {
    const [faturas, contratos, documentos, definicoes] = await Promise.all(['faturas', 'contratos', 'documentos', 'definicoes'].map(db.listar));
    setDados({ faturas, contratos, documentos, definicoes });
  }, []);

  useEffect(() => {
    recarregar().catch((e) => setErro(`Não foi possível abrir o armazenamento local: ${e?.message || e}`));
    navigator.storage?.persist?.();
    const muda = () => { setRota(rota()); scrollTo(0, 0); };
    const antes = (e) => { e.preventDefault(); setInstalacao(e); };
    addEventListener('hashchange', muda);
    addEventListener('beforeinstallprompt', antes);
    navigator.serviceWorker?.register('./sw.js').then((reg) => {
      const ver = () => reg.waiting && navigator.serviceWorker.controller && setNovaVersao(reg.waiting);
      ver();
      reg.addEventListener('updatefound', () => reg.installing.addEventListener('statechange', ver));
    }).catch(() => {});
    return () => { removeEventListener('hashchange', muda); removeEventListener('beforeinstallprompt', antes); };
  }, [recarregar]);

  const atualizar = () => {
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
    novaVersao.postMessage('ativar');
  };

  if (erro) return <div className="p-4"><Aviso nivel="subida">{erro}</Aviso></div>;
  if (!dados) return <p className="p-6 text-slate-500">A carregar…</p>;

  const p = { ...dados, recarregar };
  const fatura = dados.faturas.find((f) => f.id === id);
  const contrato = dados.contratos.find((c) => c.id === id);
  let ecra;
  if (pagina === 'faturas') ecra = <ListaFaturas {...p} />;
  else if (pagina === 'fatura' && id === 'nova') ecra = <FormFatura key="nova" {...p} />;
  else if (pagina === 'fatura' && fatura) ecra = sub === 'editar' ? <FormFatura key={id} fatura={fatura} {...p} /> : <DetalheFatura fatura={fatura} {...p} />;
  else if (pagina === 'contratos') ecra = <ListaContratos {...p} />;
  else if (pagina === 'contrato' && (id === 'novo' || contrato)) ecra = <FormContrato key={id} contrato={contrato} {...p} />;
  else if (pagina === 'mercado') ecra = <Mercado {...p} />;
  else if (pagina === 'dados') ecra = <Dados {...p} instalar={instalacao && (async () => { await instalacao.prompt(); setInstalacao(null); })} />;
  else ecra = <Painel {...p} />;

  const ativa = pagina === 'fatura' ? 'faturas' : pagina === 'contrato' ? 'contratos' : pagina || '';
  return (
    <>
      <main className="mx-auto max-w-xl px-4 pt-4 pb-28">
        {novaVersao && <Botao className="mb-3 w-full" onClick={atualizar}>Nova versão disponível — atualizar</Botao>}
        {ecra}
      </main>
      <nav className="fixed inset-x-0 bottom-0 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto grid max-w-xl grid-cols-5">
          {NAV.map(([r, texto, Icone]) => (
            <a key={r} href={`#/${r}`} aria-current={ativa === r ? 'page' : undefined}
              className={`flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium ${ativa === r ? 'text-blue-700' : 'text-slate-500'}`}>
              <span className={`rounded-full px-4 py-1 ${ativa === r ? 'bg-blue-100' : ''}`}><Icone className="size-5" /></span>{texto}
            </a>
          ))}
        </div>
      </nav>
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
