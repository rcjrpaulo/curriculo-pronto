import test from 'node:test';
import assert from 'node:assert/strict';
import { IDS_MODELOS, novoDocumento } from '../src/js/modelo.js';
import { nomeDeArquivo, renderCurriculo } from '../src/js/render.js';
import { TIPO_DOCX, documentoXml, gerarDocx } from '../src/js/docx.js';
import { crc32, criarZip, lerZip, utf8 } from '../src/js/zip.js';
import { docVendedor } from './_apoio.mjs';

const texto = html =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ');

test('os 6 modelos mostram todo o conteúdo do currículo como texto', () => {
  const base = docVendedor();
  const c = base.curriculo;
  for (const modelo of IDS_MODELOS) {
    const html = renderCurriculo({ ...base, modelo }, { h: 1 });
    const t = texto(html);
    assert.match(html, new RegExp(`^<article class="cv cv--${modelo}" data-cor="#[0-9a-f]{6}" lang="pt-BR">`));
    for (const trecho of [
      c.pessoal.nome,
      c.pessoal.telefone,
      c.pessoal.email,
      c.experiencias[0].cargo,
      c.experiencias[0].empresa,
      c.formacao[0].curso,
      c.habilidades[0],
      c.cursos[0].nome,
    ]) {
      assert.ok(t.includes(trecho), `${modelo}: falta "${trecho}"`);
    }
    assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, `${modelo}: um único h1`);
    assert.equal(html.includes('<table'), false, `${modelo}: sem tabela`);
    assert.equal(/\sstyle=/.test(html), false, `${modelo}: sem estilo em linha`);
  }
});

test('o nome vem antes de qualquer outro texto em todos os modelos (ordem de leitura do PDF)', () => {
  const base = docVendedor();
  for (const modelo of IDS_MODELOS) {
    const t = texto(renderCurriculo({ ...base, modelo }));
    const posNome = t.indexOf(base.curriculo.pessoal.nome);
    assert.ok(posNome >= 0 && posNome < 40, `${modelo}: nome na posição ${posNome}`);
    assert.ok(
      t.indexOf(base.curriculo.experiencias[0].cargo, posNome + 1) < t.indexOf(base.curriculo.experiencias[1].cargo),
      `${modelo}: experiências em ordem`
    );
  }
});

test('nível do título configurável e seções vazias ficam de fora', () => {
  const doc = novoDocumento({ curriculo: { pessoal: { nome: 'Ana Lima' }, habilidades: ['Excel'] } });
  const h3 = renderCurriculo(doc, { h: 3 });
  assert.match(h3, /<h3 class="cv-nome">Ana Lima<\/h3>/);
  assert.equal(/<h[12][\s>]/.test(h3), false);
  assert.equal(h3.includes('Experiência'), false);
  assert.equal(h3.includes('Formação'), false);
  assert.ok(h3.includes('Habilidades'));
});

test('foto só aparece nos modelos que têm foto', () => {
  const foto = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
  for (const [modelo, mostra] of [
    ['classico', false],
    ['compacto', false],
    ['executivo', false],
    ['moderno', true],
    ['primeiro-emprego', true],
    ['criativo', true],
  ]) {
    const html = renderCurriculo({ ...docVendedor(), modelo, foto });
    assert.equal(html.includes('<img'), mostra, modelo);
  }
});

test('currículo em branco no editor mostra a dica de rascunho, e no PDF não', () => {
  const vazio = novoDocumento();
  assert.ok(texto(renderCurriculo(vazio, { rascunho: true })).length > 20);
  assert.equal(texto(renderCurriculo(vazio)).trim(), '');
});

test('nomeDeArquivo', () => {
  assert.equal(
    nomeDeArquivo({ curriculo: { pessoal: { nome: 'José da Conceição Júnior' } } }),
    'Curriculo-Jose-da-Conceicao-Junior'
  );
  assert.equal(nomeDeArquivo({ curriculo: { pessoal: { nome: '  ../../<x>  ' } } }), 'Curriculo-x');
  assert.equal(nomeDeArquivo({}), 'Curriculo');
  assert.equal(nomeDeArquivo({ curriculo: { pessoal: { nome: 'Ana' } } }, 'Carta'), 'Carta-Ana');
});

test('crc32 e utf8 (valores conhecidos)', () => {
  assert.equal(crc32(utf8('123456789')), 0xcbf43926);
  assert.equal(crc32(new Uint8Array(0)), 0);
  assert.deepEqual([...utf8('é')], [0xc3, 0xa9]);
});

test('criarZip grava arquivos que o leitor recupera com CRC certo', () => {
  const zip = criarZip(
    [
      { nome: 'a.txt', dados: utf8('olá') },
      { nome: 'pasta/b.xml', dados: utf8('<x/>') },
    ],
    new Date('2026-12-30T10:00:00')
  );
  assert.deepEqual([...zip.subarray(0, 4)], [0x50, 0x4b, 0x03, 0x04]);
  const lidos = lerZip(zip);
  assert.deepEqual(
    lidos.map(a => a.nome),
    ['a.txt', 'pasta/b.xml']
  );
  assert.ok(lidos.every(a => a.crcConfere));
  assert.equal(new TextDecoder().decode(lidos[0].dados), 'olá');
});

test('gerarDocx: pacote com as partes obrigatórias e o texto do currículo', () => {
  const doc = docVendedor();
  const bytes = gerarDocx(doc, new Date('2026-12-30T10:00:00'));
  const partes = lerZip(bytes);
  const nomes = partes.map(p => p.nome);
  assert.equal(nomes[0], '[Content_Types].xml');
  for (const n of [
    '_rels/.rels',
    'word/document.xml',
    'word/styles.xml',
    'word/numbering.xml',
    'word/_rels/document.xml.rels',
    'docProps/core.xml',
  ])
    assert.ok(nomes.includes(n), n);
  assert.ok(partes.every(p => p.crcConfere));
  const xml = new TextDecoder().decode(partes.find(p => p.nome === 'word/document.xml').dados);
  assert.equal(xml, documentoXml(doc));
  const c = doc.curriculo;
  const t = xml.replace(/<[^>]+>/g, ' ');
  for (const trecho of [
    c.pessoal.nome,
    c.pessoal.email,
    c.experiencias[0].empresa,
    c.formacao[0].curso,
    c.habilidades[0],
  ])
    assert.ok(t.includes(trecho), trecho);
  assert.ok(t.indexOf(c.pessoal.nome) < t.indexOf(c.experiencias[0].empresa));
  assert.match(TIPO_DOCX, /wordprocessingml/);
});

test('gerarDocx não quebra com currículo vazio', () => {
  assert.ok(gerarDocx(novoDocumento()).length > 500);
});
