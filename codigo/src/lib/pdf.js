// Lê o texto de um PDF no próprio dispositivo (pdf.js). Carregado apenas quando é preciso.
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { emFilas } from './filas.js';

pdfjs.GlobalWorkerOptions.workerSrc = './pdf.worker.min.mjs';

/** Fragmentos de texto, com a posição, de cada uma das primeiras 10 páginas. */
export async function paginasDoPdf(ficheiro) {
  const tarefa = pdfjs.getDocument({ data: new Uint8Array(await ficheiro.arrayBuffer()) });
  try {
    const doc = await tarefa.promise;
    const saida = [];
    for (let n = 1; n <= Math.min(doc.numPages, 10); n++) {
      const { items } = await (await doc.getPage(n)).getTextContent();
      // Texto rodado (notas na margem) é ignorado para não se misturar com as tabelas.
      const uteis = items.filter((it) => it.str?.trim() && Math.abs(it.transform[1]) < 0.01);
      saida.push(uteis.map((it) => ({ x: it.transform[4], y: it.transform[5], s: it.str })));
    }
    return saida;
  } finally {
    await tarefa.destroy();
  }
}

export const textoDoPdf = async (ficheiro) => (await paginasDoPdf(ficheiro)).flatMap((p) => emFilas(p)).join('\n');
