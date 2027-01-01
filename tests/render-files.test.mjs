import test from 'node:test';
import assert from 'node:assert/strict';
import { TEMPLATE_IDS, newDocument } from '../src/js/model.js';
import { fileName, renderResume } from '../src/js/render.js';
import { DOCX_TYPE, documentXml, buildDocx } from '../src/js/docx.js';
import { crc32, createZip, readZip, utf8 } from '../src/js/zip.js';
import { salesDoc } from './_support.mjs';

const text = html =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ');

test('the 6 templates show all the résumé content as text', () => {
  const base = salesDoc();
  const c = base.resume;
  for (const template of TEMPLATE_IDS) {
    const html = renderResume({ ...base, template }, { h: 1 });
    const t = text(html);
    assert.match(html, new RegExp(`^<article class="cv cv--${template}" data-color="#[0-9a-f]{6}" lang="pt-BR">`));
    for (const fragment of [
      c.personal.name,
      c.personal.phone,
      c.personal.email,
      c.experiences[0].jobTitle,
      c.experiences[0].company,
      c.education[0].course,
      c.skills[0],
      c.courses[0].name,
    ]) {
      assert.ok(t.includes(fragment), `${template}: missing "${fragment}"`);
    }
    assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, `${template}: a single h1`);
    assert.equal(html.includes('<table'), false, `${template}: no table`);
    assert.equal(/\sstyle=/.test(html), false, `${template}: no inline style`);
  }
});

test('the name comes before any other text in every template (PDF reading order)', () => {
  const base = salesDoc();
  for (const template of TEMPLATE_IDS) {
    const t = text(renderResume({ ...base, template }));
    const positionOf = t.indexOf(base.resume.personal.name);
    assert.ok(positionOf >= 0 && positionOf < 40, `${template}: name at position ${positionOf}`);
    assert.ok(
      t.indexOf(base.resume.experiences[0].jobTitle, positionOf + 1) < t.indexOf(base.resume.experiences[1].jobTitle),
      `${template}: experiences in order`
    );
  }
});

test('configurable heading level, and empty sections are left out', () => {
  const doc = newDocument({ resume: { personal: { name: 'Ana Lima' }, skills: ['Excel'] } });
  const h3 = renderResume(doc, { h: 3 });
  assert.match(h3, /<h3 class="cv-name">Ana Lima<\/h3>/);
  assert.equal(/<h[12][\s>]/.test(h3), false);
  assert.equal(h3.includes('Experiência'), false);
  assert.equal(h3.includes('Formação'), false);
  assert.ok(h3.includes('Habilidades'));
});

test('the photo only appears in the templates that have a photo', () => {
  const photo = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
  for (const [template, shows] of [
    ['classico', false],
    ['compacto', false],
    ['executivo', false],
    ['moderno', true],
    ['primeiro-emprego', true],
    ['criativo', true],
  ]) {
    const html = renderResume({ ...salesDoc(), template, photo });
    assert.equal(html.includes('<img'), shows, template);
  }
});

test('a blank résumé in the editor shows the draft hint, and in the PDF it does not', () => {
  const empty = newDocument();
  assert.ok(text(renderResume(empty, { draft: true })).length > 20);
  assert.equal(text(renderResume(empty)).trim(), '');
});

test('fileName', () => {
  assert.equal(
    fileName({ resume: { personal: { name: 'José da Conceição Júnior' } } }),
    'Curriculo-Jose-da-Conceicao-Junior'
  );
  assert.equal(fileName({ resume: { personal: { name: '  ../../<x>  ' } } }), 'Curriculo-x');
  assert.equal(fileName({}), 'Curriculo');
  assert.equal(fileName({ resume: { personal: { name: 'Ana' } } }, 'Carta'), 'Carta-Ana');
});

test('crc32 and utf8 (known values)', () => {
  assert.equal(crc32(utf8('123456789')), 0xcbf43926);
  assert.equal(crc32(new Uint8Array(0)), 0);
  assert.deepEqual([...utf8('é')], [0xc3, 0xa9]);
});

test('createZip writes files that the reader recovers with the right CRC', () => {
  const zip = createZip(
    [
      { name: 'a.txt', data: utf8('olá') },
      { name: 'pasta/b.xml', data: utf8('<x/>') },
    ],
    new Date('2026-12-30T10:00:00')
  );
  assert.deepEqual([...zip.subarray(0, 4)], [0x50, 0x4b, 0x03, 0x04]);
  const fields = readZip(zip);
  assert.deepEqual(
    fields.map(a => a.name),
    ['a.txt', 'pasta/b.xml']
  );
  assert.ok(fields.every(a => a.crcMatches));
  assert.equal(new TextDecoder().decode(fields[0].data), 'olá');
});

test('buildDocx: package with the required parts and the résumé text', () => {
  const doc = salesDoc();
  const bytes = buildDocx(doc, new Date('2026-12-30T10:00:00'));
  const parts = readZip(bytes);
  const names = parts.map(p => p.name);
  assert.equal(names[0], '[Content_Types].xml');
  for (const n of [
    '_rels/.rels',
    'word/document.xml',
    'word/styles.xml',
    'word/numbering.xml',
    'word/_rels/document.xml.rels',
    'docProps/core.xml',
  ])
    assert.ok(names.includes(n), n);
  assert.ok(parts.every(p => p.crcMatches));
  const xml = new TextDecoder().decode(parts.find(p => p.name === 'word/document.xml').data);
  assert.equal(xml, documentXml(doc));
  const c = doc.resume;
  const t = xml.replace(/<[^>]+>/g, ' ');
  for (const fragment of [
    c.personal.name,
    c.personal.email,
    c.experiences[0].company,
    c.education[0].course,
    c.skills[0],
  ])
    assert.ok(t.includes(fragment), fragment);
  assert.ok(t.indexOf(c.personal.name) < t.indexOf(c.experiences[0].company));
  assert.match(DOCX_TYPE, /wordprocessingml/);
});

test('buildDocx does not break with an empty résumé', () => {
  assert.ok(buildDocx(newDocument()).length > 500);
});
