// Texto de teste inventado: não representa o modelo de nenhum comercializador real.
import test from 'node:test';
import assert from 'node:assert/strict';
import { extrair, paraIso } from '../src/lib/extrair.js';
import { emFilas } from '../src/lib/filas.js';

const TEXTO = `EDP Comercial - TESTE
CPE PT000
Período de faturação: 01/10/2026 a 30/10/2026
Potência contratada 6,9 kVA
Energia Simples 200 kWh 0,1500 € 30,00 € 23%
Potência contratada 6,9 kVA 30 dias 0,3000 € 9,00 € 23%
Total a pagar 47,97 €`;

test('lê cabeçalho, linhas e total', () => {
  const r = extrair(TEXTO);
  assert.deepEqual([r.comercializador, r.energia, r.inicio, r.fim, r.potencia, r.total, r.opcao],
    ['EDP Comercial', 'ele', '2026-10-01', '2026-10-30', 6.9, 47.97, 'simples']);
  assert.deepEqual(r.linhas.map((l) => [l.tipo, l.qtd, l.preco, l.iva]), [['energia', 200, 0.15, 23], ['fixo', 30, 0.3, 23]]);
  assert.deepEqual(r.faltam, []);
});
test('bi-horário, taxas só com valor, descontos e IVA em falta', () => {
  const r = extrair(`Consumo Vazio 100 0,1000 10,00
Consumo Fora de Vazio 1.000 0.200 200,00 23%
Contribuição Audiovisual 2,85 6%
Desconto comercial -1,50`);
  assert.equal(r.opcao, 'bi');
  assert.deepEqual(r.linhas.map((l) => [l.tipo, l.periodo, l.qtd, l.preco]),
    [['energia', 'vazio', 100, 0.1], ['energia', 'fora', 1000, 0.2], ['taxa', undefined, 1, 2.85], ['desconto', undefined, 1, -1.5]]);
  assert.equal(r.avisos.length, 2);
});
test('não inventa: contas que não batem e documentos sem dados', () => {
  assert.equal(extrair('Energia 200 0,15 99,00').linhas.length, 0);
  const r = extrair('Bom dia');
  assert.equal(r.total, undefined);
  assert.equal(r.faltam.length, 5);
});
test('gás, datas por extenso e fatura conjunta', () => {
  const g = extrair('Gás natural Escalão 2\nPeríodo: 1 de setembro de 2026 a 30 de setembro de 2026\nTermo fixo 30 0,1000 3,00');
  assert.deepEqual([g.energia, g.escalao, g.inicio, g.fim], ['gas', '2', '2026-09-01', '2026-09-30']);
  const d = extrair('CPE x\nCUI y\nTotal a pagar 100,00');
  assert.equal(d.total, undefined);
  assert.match(d.avisos[0], /eletricidade e gás/);
  assert.equal(paraIso('31/02/2026'), null);
});

test('total em vários formatos', () => {
  const casos = [
    'Total a pagar até 20/12/2026 47,97 €',
    'Valor a pagar\nData limite 20-12-2026\n47,97 €',
    'Total a pagar até 20 de dezembro de 2026: € 47,97',
    'Valor desta fatura (IVA 23%) 47,97',
    'Vamos debitar na sua conta em 20/12 o valor de 47,97 €',
    'Energia 200 0,1500 30,00 23%\nPotência 30 0,3000 9,00 23%\nTotal 47,97 €',
  ];
  for (const t of casos) assert.equal(extrair(t).total, 47.97, t);
  assert.equal(extrair('Total a pagar até 20/12/2026').total, undefined);
  assert.equal(extrair('Energia 200 0,1500 30,00 23%\nTotal 99,00 €').total, undefined);
  assert.equal(extrair('Total a pagar 1.047,97 €').total, 1047.97);
});

// Estrutura de tabela com bandas de IVA, redes e descontos. Valores inventados.
const TABELA = `ENDESA - TESTE
CPE PT000
Pot. Contratada 6,9 kVa
Período de Faturação
FT1 09-05-2026 24-05-2026 03-04-2026 a 27-04-2026
Ponta 20000 20000 20050 20050 50 0
Cus. Regulado Energia Simples medido [0 - 100] 03-04-2026 27-04-2026 100 kWh 0,0020000€ 0,20€ 6 %
Energia Ativa Simples medido [0 - 100] 03-04-2026 27-04-2026 100 kWh 0,15000€ 15,00€ 6 %
Energia Ativa Simples medido [>100] 03-04-2026 27-04-2026 50 kWh 0,15000€ 7,50€ 23 %
Energia Ativa Simples (Acesso às Redes) medido [0 - 100] 03-04-2026 27-04-2026 100 kWh 0,0600€ 6,00€ 6 %
Desc. Comercial Energia Simples medido [>100] 03-04-2026 27-04-2026 50 kWh -0,0400€ -2,00€ 23 %
Potência Contratada - Dia 6,9 kVA 03-04-2026 27-04-2026 25 Dia 0,05€ 1,25€ 23 %
Potência Contratada (Dia - Acesso às redes) 6,9 kVA 03-04-2026 27-04-2026 25 Dia 0,3000€ 7,50€ 23 %
Inclui desconto de Acesso às Redes no valor de 9,99€
O valor da fatura calculado em "Condições de Preço Regulado" resultaria numa diferença de +11,11€,
Total Faturado 39,60€
10,00% Gás natural`;

test('tabela com bandas de IVA, redes e descontos; gráfico de fontes não conta como gás', () => {
  const r = extrair(TABELA);
  assert.deepEqual([r.comercializador, r.energia, r.inicio, r.fim, r.potencia, r.total, r.opcao],
    ['Endesa', 'ele', '2026-04-03', '2026-04-27', 6.9, 39.6, 'simples']);
  assert.deepEqual(r.linhas.map((l) => l.tipo), ['taxa', 'energia', 'energia', 'redes', 'desconto', 'fixo', 'fixo']);
  assert.deepEqual(r.linhas.map((l) => l.valor), [0.2, 15, 7.5, 6, -2, 1.25, 7.5]);
  assert.equal(r.linhas.filter((l) => l.tipo === 'energia').reduce((s, l) => s + l.qtd, 0), 150);
  assert.deepEqual(r.avisos, []);
});
test('coluna ligeiramente acima fica na mesma linha; linhas vizinhas não se juntam', () => {
  const itens = [{ x: 0, y: 100, s: 'A' }, { x: 50, y: 104, s: '1,00' }, { x: 0, y: 83, s: 'B' }, { x: 50, y: 87, s: '2,00' }];
  assert.deepEqual(emFilas(itens), ['A 1,00', 'B 2,00']);
});

test('período: o título manda e taxas ao mês civil não decidem o fim', () => {
  const linhas = `Energia Simples 100 kWh 0,1500 € 15,00 € 23% 04-11-2026 02-12-2026
Potência contratada 29 Dia 0,3000 € 8,70 € 23% 04-11-2026 02-12-2026
Taxa DGEG 01-12-2026 31-12-2026 0,07€ 23%
Contribuição Audiovisual 01-12-2026 31-12-2026 2,85€ 6%`;
  const sem = extrair(linhas);
  assert.deepEqual([sem.inicio, sem.fim], ['2026-11-04', '2026-12-02']);
  const com = extrair(`Período de Faturação\nFT1 10-12-2026 20-12-2026 04-11-2026 a 02-12-2026\n${linhas}\nConta Corrente de 07-11-2026 a 29-11-2026`);
  assert.deepEqual([com.inicio, com.fim], ['2026-11-04', '2026-12-02']);
});
