// Valores de teste inventados apenas para verificar a aritmética. Não são preços de mercado.
import test from 'node:test';
import assert from 'node:assert/strict';
import { r2, dias, totais, analisar, resumoAnual, poupancaSocial, resumoSocial, resumoPago, socialTerminou, DIAS_MES, porMes, alertas, sobreposicoes, contratoAtual, vespera } from '../src/lib/calc.js';
import { parseNum } from '../src/lib/format.js';
import { validar } from '../src/lib/backup.js';

const fat = (id, inicio, fim, kwh, preco, total, energia = 'ele') => ({
  id, energia, inicio, fim, total,
  linhas: [{ tipo: 'energia', qtd: kwh, preco, iva: 23 }],
});

test('números em formato português', () => {
  assert.equal(parseNum('1.234,56'), 1234.56);
  assert.equal(parseNum('0,1658'), 0.1658);
  assert.equal(parseNum('0.1658'), 0.1658);
  assert.equal(parseNum('-3,5 €'), -3.5);
  assert.equal(parseNum('abc'), null);
  assert.equal(parseNum(''), null);
});
test('arredondamento e dias', () => {
  assert.equal(r2(1.005), 1.01);
  assert.equal(r2(-1.005), -1.01);
  assert.equal(dias('2026-01-01', '2026-01-31'), 31);
  assert.equal(dias('2026-03-28', '2026-03-30'), 3);
  assert.equal(vespera('2026-03-01'), '2026-02-28');
});
test('IVA por taxa e preços efetivos', () => {
  const linhas = [
    { tipo: 'energia', qtd: 100, preco: 0.1, iva: 6 },
    { tipo: 'energia', qtd: 50, preco: 0.1, iva: 23 },
    { tipo: 'fixo', qtd: 30, preco: 0.2, iva: 23 },
    { tipo: 'desconto', qtd: 1, preco: -1, iva: 23 },
  ];
  const t = totais(linhas);
  assert.deepEqual(t.porTaxa, [{ taxa: 6, base: 10, iva: 0.6 }, { taxa: 23, base: 10, iva: 2.3 }]);
  assert.equal(t.total, 22.9);
  const a = analisar({ inicio: '2026-04-01', fim: '2026-04-30', total: 23, linhas });
  assert.equal(a.kwh, 150);
  assert.ok(Math.abs(a.precoKwh - 0.1) < 1e-9);
  assert.ok(Math.abs(a.precoDia - 0.2) < 1e-9);
  assert.equal(a.diferenca, 0.1);
});
test('projeção anual e cobertura', () => {
  const r = resumoAnual([fat('a', '2026-01-01', '2026-01-31', 310, 0.1, 62)], 'ele');
  assert.equal(r.completo, false);
  assert.equal(r.anual, 730);
  assert.equal(r.kwhAcumulado.toFixed(2), '310.00');
  assert.equal(resumoAnual([], 'gas'), null);
});
test('ano completo usa só os últimos 365 dias', () => {
  const r = resumoAnual([fat('v', '2024-01-01', '2024-12-31', 1, 1, 9999), fat('n', '2025-01-01', '2025-12-31', 1000, 0.1, 365)], 'ele');
  assert.equal(r.completo, true);
  assert.equal(r.anual, 365);
});
test('sobreposições não contam duas vezes', () => {
  const f = [fat('a', '2026-01-01', '2026-01-10', 10, 1, 10), fat('b', '2026-01-01', '2026-01-10', 10, 1, 10)];
  assert.equal(sobreposicoes(f).length, 1);
  assert.equal(resumoAnual(f, 'ele').diasCobertos, 10);
  assert.equal(porMes(f)[0].ele.toFixed(2), '10.00');
});
test('rateio mensal', () => {
  const m = porMes([fat('a', '2026-01-22', '2026-02-10', 1, 1, 20)]);
  assert.deepEqual(m.map((x) => [x.mes, x.ele]), [['2026-01', 10], ['2026-02', 10]]);
});
test('alertas de preço, desconto e contrato atual', () => {
  const f = [fat('a', '2026-09-01', '2026-09-30', 100, 0.1, 12), fat('b', '2026-10-01', '2026-10-31', 100, 0.12, 15)];
  const c = [{ id: 'c', energia: 'ele', comercializador: 'X', inicio: '2026-01-01', descontoFim: '2026-12-20' }];
  const t = alertas(f, c, '2026-11-15').map((x) => x.texto).join('|');
  assert.match(t, /subiu \+20,0%/);
  assert.match(t, /termina dentro de 35 dias/);
  assert.equal(contratoAtual(c, 'ele', '2026-11-15').id, 'c');
  assert.equal(contratoAtual(c, 'gas', '2026-11-15'), null);
});
test('cópia de segurança inválida é rejeitada', () => {
  const ok = { formato: 'energia-control', versao: 1, faturas: [], contratos: [], documentos: [] };
  assert.equal(validar(ok), ok);
  assert.throws(() => validar({}), /não é uma cópia/);
  assert.throws(() => validar({ ...ok, faturas: [{ id: 1 }] }), /fatura inválida/);
});
test('cópia com registos incompletos é rejeitada antes de gravar', () => {
  const base = { formato: 'energia-control', versao: 1, faturas: [], contratos: [], documentos: [] };
  const contrato = { id: 'c', energia: 'ele', inicio: '2026-01-01', comercializador: 'X', opcao: 'simples', precos: {} };
  assert.ok(validar({ ...base, contratos: [contrato] }));
  assert.throws(() => validar({ ...base, contratos: [{ ...contrato, precos: undefined }] }), /contrato inválido/);
  assert.throws(() => validar({ ...base, contratos: [{ ...contrato, opcao: 'x' }] }), /contrato inválido/);
  assert.throws(() => validar({ ...base, faturas: [null] }), /fatura inválida/);
});

test('tarifa social: poupança com IVA, resumo e projeção sem desconto', () => {
  const social = (id, inicio, fim) => ({ id, energia: 'ele', inicio, fim, total: 18.45, linhas: [
    { tipo: 'energia', qtd: 100, preco: 0.2, iva: 23 },
    { tipo: 'desconto', descricao: 'Desc. Tar. Social Energia', qtd: 100, preco: -0.05, iva: 23 }] });
  const f = social('a', '2026-01-01', '2026-01-31');
  assert.equal(poupancaSocial(f), 6.15); // (20,00 - 15,00) x 1,23
  assert.equal(poupancaSocial(fat('x', '2026-01-01', '2026-01-31', 100, 0.2, 24.6)), 0);
  assert.equal(poupancaSocial({ ...f, linhas: f.linhas.map((l) => ({ ...l, descricao: 'Desconto comercial' })) }), 0);
  const r = resumoSocial([f, social('b', '2026-02-01', '2026-02-28'), fat('c', '2026-03-01', '2026-03-31', 1, 1, 1.23)]);
  assert.deepEqual([r.faturas, r.total, r.de, r.ate], [2, 12.3, '2026-01-01', '2026-02-28']);
  assert.equal(resumoSocial([fat('c', '2026-03-01', '2026-03-31', 1, 1, 1.23)]), null);
  const com = resumoAnual([f], 'ele'), sem = resumoAnual([f], 'ele', { semSocial: true });
  assert.equal(com.mensal, r2(18.45 / 31 * DIAS_MES));
  assert.equal(sem.mensal, r2(24.6 / 31 * DIAS_MES));
  assert.ok(sem.anual > com.anual);
  assert.equal(socialTerminou([{ id: 'tarifaSocial', fim: '2026-11-30' }], '2026-12-01'), true);
  assert.equal(socialTerminou([{ id: 'tarifaSocial', fim: '2026-11-30' }], '2026-11-30'), false);
  assert.equal(socialTerminou([{ id: 'tarifaSocial', fim: null }], '2026-12-01'), false);
  assert.equal(socialTerminou(undefined, '2026-12-01'), false);
});
test('cópia com definições: aceita as válidas e rejeita as inválidas', () => {
  const base = { formato: 'energia-control', versao: 1, faturas: [], contratos: [], documentos: [] };
  assert.ok(validar(base));
  assert.ok(validar({ ...base, definicoes: [{ id: 'tarifaSocial', fim: '2026-11-30' }, { id: 'x', fim: null }] }));
  assert.throws(() => validar({ ...base, definicoes: [{ id: 'tarifaSocial', fim: 'ontem' }] }), /definição inválida/);
  assert.throws(() => validar({ ...base, definicoes: {} }), /definição inválida/);
});

test('valores reais: soma dos totais e poupança, sem estimativas', () => {
  const social = { id: 's', energia: 'ele', inicio: '2026-01-01', fim: '2026-01-31', total: 18.45, linhas: [
    { tipo: 'energia', qtd: 100, preco: 0.2, iva: 23 }, { tipo: 'desconto', descricao: 'Desc. Tar. Social', qtd: 100, preco: -0.05, iva: 23 }] };
  const r = resumoPago([social, fat('g', '2026-02-01', '2026-02-28', 10, 1, 12.3, 'gas')]);
  assert.deepEqual([r.n, r.total, r.ele, r.gas, r.poupado, r.de, r.ate], [2, 30.75, 18.45, 12.3, 6.15, '2026-01-01', '2026-02-28']);
  assert.equal(resumoPago([]), null);
});
