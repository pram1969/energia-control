// Todos os dados pessoais deste teste são inventados.
import test from 'node:test';
import assert from 'node:assert/strict';
import { diagnostico, ocultarTexto } from '../src/lib/diagnostico.js';

const PESSOAIS = [
  'Cliente C999999', 'maria.exemplo@correio.pt', 'MARIA JOANA EXEMPLO SILVA', 'NIF 999999990',
  'AVENIDA DAS FLORES 231, 07EQ', '9999-123 VILA EXEMPLO', 'CPE PT0009999999999999ZZ', 'IBAN PT5099990000000******99*9',
  'ENTIDADE 999999', 'AUTORIZAÇÃO 99999999999', 'Contrato Nº CEL00099999', '(+351) 999 888 777', 'ATCUD: ZZ9ZZ99ZZ-999999',
  'Estimado Cliente MARIA SILVA', 'Nº Contador 000009999999999', 'Rua do Exemplo, Nº 7, 2615 Lisboa',
];

test('dados pessoais ficam ocultos, mesmo na mesma linha de valores', () => {
  const itens = PESSOAIS.map((s, i) => ({ x: 10, y: 800 - i * 20, s }));
  itens.push({ x: 300, y: 800 - 2 * 20, s: 'Total 12,00€' }, { x: 300, y: 800 - 4 * 20, s: '25 Dia 1,25€' });
  const d = diagnostico([itens]);
  for (const segredo of ['MARIA', 'JOANA', 'SILVA', 'maria', 'correio', '999999990', 'FLORES', '231', '07EQ', '9999-123', 'VILA', 'PT000', 'PT50', '999999', 'C999', 'CEL', '888', '777', 'ZZ9', '2615', 'Lisboa'])
    assert.ok(!d.includes(segredo), `${segredo} visível:\n${d}`);
});
test('mantém o que é preciso para corrigir a leitura', () => {
  const linha = 'Energia Ativa Simples medido [0 - 100] 03-04-2026 27-04-2026 100 kWh 0,15000€ 15,00€ 6 %';
  assert.equal(ocultarTexto(linha), linha);
  const d = diagnostico([[{ x: 50, y: 500, s: 'Total Faturado' }, { x: 300, y: 504, s: '39,60€' }]]);
  assert.match(d, /total=39.6/);
  assert.match(d, /504: 50,-4 Total Faturado \| 300,0 39,60€/);
});
