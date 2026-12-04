import { useState } from 'react';
import { Botao, Campo } from './base.jsx';
import { diagnostico } from '../lib/diagnostico.js';

export default function Diagnostico() {
  const [texto, setTexto] = useState('');
  const [estado, setEstado] = useState('');

  const gerar = async (e) => {
    const ficheiro = e.target.files[0];
    e.target.value = '';
    if (!ficheiro) return;
    setTexto('');
    setEstado('A ler…');
    try {
      const { paginasDoPdf } = await import('../lib/pdf.js');
      setTexto(diagnostico(await paginasDoPdf(ficheiro), '0.3.0'));
      setEstado('');
    } catch {
      setEstado('Não foi possível ler este PDF.');
    }
  };

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      setEstado('Copiado. Cole-o onde pediu ajuda.');
    } catch {
      setEstado('Não foi possível copiar. Selecione o texto e copie à mão.');
    }
  };

  return (
    <details>
      <summary className="text-sm font-medium text-blue-700">A leitura está errada? Diagnóstico</summary>
      <p className="mt-2 text-xs text-slate-500">Mostra o texto do PDF com os dados pessoais substituídos por "x". É feito neste dispositivo e nada é enviado. A ocultação automática pode falhar: leia tudo e apague o que não quiser partilhar.</p>
      <label className="mt-2 flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-blue-700 text-sm font-semibold text-blue-700 focus-within:ring-2 focus-within:ring-blue-300">
        Escolher o PDF
        <input type="file" accept="application/pdf" className="sr-only" onChange={gerar} data-testid="diagnostico-pdf" />
      </label>
      {estado && <p role="status" className="mt-2 text-xs">{estado}</p>}
      {texto && (
        <>
          <Campo rotulo="Texto a rever antes de partilhar" className="mt-2"><textarea rows="10" className="campo font-mono text-xs" value={texto} onChange={(e) => setTexto(e.target.value)} /></Campo>
          <Botao v="secundario" className="mt-2 w-full" onClick={copiar}>Copiar texto</Botao>
        </>
      )}
    </details>
  );
}
