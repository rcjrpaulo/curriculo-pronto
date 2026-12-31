import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CORES,
  IDS_MODELOS,
  LIMITE_FOTO,
  corValida,
  curriculoEstaVazio,
  curriculoVazio,
  fotoValida,
  idValido,
  lerData,
  linhas,
  normalizarCurriculo,
  novoDocumento,
  periodo,
} from '../src/js/modelo.js';

test('há 6 modelos com ids únicos e 7 cores válidas', () => {
  assert.equal(IDS_MODELOS.length, 6);
  assert.equal(new Set(IDS_MODELOS).size, 6);
  assert.equal(CORES.length, 7);
  for (const c of CORES) assert.ok(corValida(c.hex), c.hex);
});

test('normalizarCurriculo aceita lixo e devolve o formato completo', () => {
  for (const lixo of [
    null,
    undefined,
    42,
    'texto',
    [],
    { pessoal: 'x', experiencias: 'y', habilidades: [1, null, {}] },
  ]) {
    const c = normalizarCurriculo(lixo);
    assert.deepEqual(Object.keys(c), Object.keys(curriculoVazio()));
    assert.equal(typeof c.pessoal.nome, 'string');
    assert.ok(Array.isArray(c.experiencias));
    assert.deepEqual(c.habilidades, []);
  }
});

test('normalizarCurriculo corta textos e listas nos limites', () => {
  const c = normalizarCurriculo({
    pessoal: { nome: 'a'.repeat(5000) },
    resumo: 'b'.repeat(50000),
    experiencias: Array.from({ length: 500 }, () => ({ cargo: 'c'.repeat(999), descricao: 'd'.repeat(99999) })),
    habilidades: Array.from({ length: 500 }, (_, i) => `h${i}`),
  });
  assert.equal(c.pessoal.nome.length, 120);
  assert.equal(c.resumo.length, 3000);
  assert.equal(c.experiencias.length, 30);
  assert.equal(c.experiencias[0].cargo.length, 120);
  assert.equal(c.experiencias[0].descricao.length, 3000);
  assert.equal(c.habilidades.length, 40);
});

test('normalizarCurriculo descarta campos desconhecidos, tipos errados e caracteres de controle', () => {
  const c = normalizarCurriculo({
    pessoal: { nome: 'Ana\u0000\u0007 Lima', email: { toString: () => 'x' }, cpf: '000' },
    objetivo: ['lista'],
    idiomas: [{ idioma: 'Inglês', nivel: 'Inventado' }],
    formacao: [{ curso: 'X', situacao: '<b>' }],
    experiencias: [{ atual: 'sim' }],
    extra: 'não entra',
  });
  assert.equal(c.pessoal.nome, 'Ana Lima');
  assert.equal(c.pessoal.email, '');
  assert.equal('cpf' in c.pessoal, false);
  assert.equal('extra' in c, false);
  assert.equal(c.objetivo, '');
  assert.equal(c.idiomas[0].nivel, 'Básico');
  assert.equal(c.formacao[0].situacao, 'Concluído');
  assert.equal(c.experiencias[0].atual, false);
});

test('curriculoEstaVazio', () => {
  assert.equal(curriculoEstaVazio(curriculoVazio()), true);
  assert.equal(curriculoEstaVazio({ pessoal: { nome: ' ' } }), true);
  assert.equal(curriculoEstaVazio({ habilidades: ['Excel'] }), false);
});

test('lerData e periodo', () => {
  assert.deepEqual(lerData('03/2021'), { mes: 3, ano: 2021 });
  assert.deepEqual(lerData('2019'), { mes: null, ano: 2019 });
  assert.equal(lerData('13/2021'), null);
  assert.equal(lerData('03/21'), null);
  assert.equal(lerData('abc'), null);
  assert.equal(periodo({ inicio: '03/2021', fim: '', atual: true }), '03/2021 – atual');
  assert.equal(periodo({ inicio: '2019', fim: '2022' }), '2019 – 2022');
  assert.equal(periodo({ inicio: '', fim: '2020' }), '2020');
});

test('linhas tira marcadores digitados', () => {
  assert.deepEqual(linhas('- um\n• dois\n\n* três\n  quatro  '), ['um', 'dois', 'três', 'quatro']);
});

test('novoDocumento só aceita modelo, cor, foto e id válidos', () => {
  const d = novoDocumento({
    modelo: '<x>',
    cor: 'red;background:url(//x)',
    foto: 'https://exemplo.invalid/a.png',
    id: '__proto__',
    criadoEm: 'ontem',
    titulo: 5,
  });
  assert.equal(d.modelo, 'classico');
  assert.ok(corValida(d.cor));
  assert.equal(d.foto, '');
  assert.ok(idValido(d.id));
  assert.equal(d.titulo, 'Meu currículo');
  assert.ok(!Number.isNaN(new Date(d.criadoEm).getTime()));
  assert.doesNotThrow(() => novoDocumento(null));
  assert.doesNotThrow(() => novoDocumento('texto'));
});

test('fotoValida só aceita data URL de JPEG, PNG ou WebP em base64, até o limite', () => {
  assert.ok(fotoValida('data:image/jpeg;base64,/9j/4AAQ'));
  assert.ok(fotoValida('data:image/png;base64,iVBORw0KGgo='));
  for (const ruim of [
    'data:image/svg+xml;base64,PHN2Zz4=',
    'data:image/svg+xml,<svg onload=alert(1)>',
    'data:text/html;base64,PGI+',
    'data:image/jpeg;base64,abc" onerror="alert(1)',
    'javascript:alert(1)',
    'https://exemplo.invalid/foto.jpg',
    '',
    null,
    42,
    `data:image/jpeg;base64,${'A'.repeat(LIMITE_FOTO)}`,
  ]) {
    assert.equal(fotoValida(ruim), false, String(ruim).slice(0, 40));
  }
});

test('idValido recusa nomes especiais e formatos estranhos', () => {
  for (const ruim of ['__proto__', 'constructor', 'prototype', '', 'c', 'c12"><b>', 'C123456789', 123, null])
    assert.equal(idValido(ruim), false, String(ruim));
  assert.ok(idValido('cmabc123xyz9'));
});
