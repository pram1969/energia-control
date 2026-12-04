/**
 * Junta os fragmentos de uma página em linhas de texto. Em tabelas, algumas colunas
 * ficam uns pontos acima das outras; a tolerância cobre isso sem juntar linhas vizinhas.
 */
export function emFilas(itens, tolerancia = 6) {
  const filas = [];
  for (const it of [...itens].sort((a, b) => b.y - a.y)) {
    const fila = filas.at(-1);
    if (fila && fila.y - it.y <= tolerancia) fila.itens.push(it);
    else filas.push({ y: it.y, itens: [it] });
  }
  return filas.map((f) => f.itens.sort((a, b) => a.x - b.x).map((i) => i.s).join(' '));
}
