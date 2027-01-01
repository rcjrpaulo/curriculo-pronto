import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COLORS,
  TEMPLATE_IDS,
  isValidColor,
  isResumeEmpty,
  emptyResume,
  isValidPhoto,
  isValidId,
  parseDate,
  lines,
  normalizeResume,
  newDocument,
  period,
} from '../src/js/model.js';

test('there are 6 templates with unique ids and 7 valid colors', () => {
  assert.equal(TEMPLATE_IDS.length, 6);
  assert.equal(new Set(TEMPLATE_IDS).size, 6);
  assert.equal(COLORS.length, 7);
  for (const c of COLORS) assert.ok(isValidColor(c.hex), c.hex);
});

test('normalizeResume accepts garbage and returns the complete format', () => {
  for (const garbage of [
    null,
    undefined,
    42,
    'texto',
    [],
    { personal: 'x', experiences: 'y', skills: [1, null, {}] },
  ]) {
    const c = normalizeResume(garbage);
    assert.deepEqual(Object.keys(c), Object.keys(emptyResume()));
    assert.equal(typeof c.personal.name, 'string');
    assert.ok(Array.isArray(c.experiences));
    assert.deepEqual(c.skills, []);
  }
});

test('normalizeResume cuts texts and lists at the limits', () => {
  const c = normalizeResume({
    personal: { name: 'a'.repeat(5000) },
    summary: 'b'.repeat(50000),
    experiences: Array.from({ length: 500 }, () => ({ jobTitle: 'c'.repeat(999), description: 'd'.repeat(99999) })),
    skills: Array.from({ length: 500 }, (_, i) => `h${i}`),
  });
  assert.equal(c.personal.name.length, 120);
  assert.equal(c.summary.length, 3000);
  assert.equal(c.experiences.length, 30);
  assert.equal(c.experiences[0].jobTitle.length, 120);
  assert.equal(c.experiences[0].description.length, 3000);
  assert.equal(c.skills.length, 40);
});

test('normalizeResume discards unknown fields, wrong types and control characters', () => {
  const c = normalizeResume({
    personal: { name: 'Ana\u0000\u0007 Lima', email: { toString: () => 'x' }, cpf: '000' },
    objective: ['lista'],
    languages: [{ language: 'Inglês', level: 'Inventado' }],
    education: [{ course: 'X', status: '<b>' }],
    experiences: [{ current: 'sim' }],
    extra: 'does not go in',
  });
  assert.equal(c.personal.name, 'Ana Lima');
  assert.equal(c.personal.email, '');
  assert.equal('cpf' in c.personal, false);
  assert.equal('extra' in c, false);
  assert.equal(c.objective, '');
  assert.equal(c.languages[0].level, 'Básico');
  assert.equal(c.education[0].status, 'Concluído');
  assert.equal(c.experiences[0].current, false);
});

test('isResumeEmpty', () => {
  assert.equal(isResumeEmpty(emptyResume()), true);
  assert.equal(isResumeEmpty({ personal: { name: ' ' } }), true);
  assert.equal(isResumeEmpty({ skills: ['Excel'] }), false);
});

test('parseDate and period', () => {
  assert.deepEqual(parseDate('03/2021'), { month: 3, year: 2021 });
  assert.deepEqual(parseDate('2019'), { month: null, year: 2019 });
  assert.equal(parseDate('13/2021'), null);
  assert.equal(parseDate('03/21'), null);
  assert.equal(parseDate('abc'), null);
  assert.equal(period({ start: '03/2021', end: '', current: true }), '03/2021 – atual');
  assert.equal(period({ start: '2019', end: '2022' }), '2019 – 2022');
  assert.equal(period({ start: '', end: '2020' }), '2020');
});

test('lines removes typed bullets', () => {
  assert.deepEqual(lines('- um\n• dois\n\n* três\n  quatro  '), ['um', 'dois', 'três', 'quatro']);
});

test('newDocument only accepts valid template, color, photo and id', () => {
  const d = newDocument({
    template: '<x>',
    color: 'red;background:url(//x)',
    photo: 'https://exemplo.invalid/a.png',
    id: '__proto__',
    createdAt: 'ontem',
    title: 5,
  });
  assert.equal(d.template, 'classico');
  assert.ok(isValidColor(d.color));
  assert.equal(d.photo, '');
  assert.ok(isValidId(d.id));
  assert.equal(d.title, 'Meu currículo');
  assert.ok(!Number.isNaN(new Date(d.createdAt).getTime()));
  assert.doesNotThrow(() => newDocument(null));
  assert.doesNotThrow(() => newDocument('texto'));
});

test('isValidPhoto only accepts a base64 JPEG, PNG or WebP data URL, up to the limit', () => {
  assert.ok(isValidPhoto('data:image/jpeg;base64,/9j/4AAQ'));
  assert.ok(isValidPhoto('data:image/png;base64,iVBORw0KGgo='));
  for (const bad of [
    'data:image/svg+xml;base64,PHN2Zz4=',
    'data:image/svg+xml,<svg onload=alert(1)>',
    'data:text/html;base64,PGI+',
    'data:image/jpeg;base64,abc" onerror="alert(1)',
    'javascript:alert(1)',
    'https://exemplo.invalid/foto.jpg',
    '',
    null,
    42,
    `data:image/jpeg;base64,${'A'.repeat(700_000)}`,
  ]) {
    assert.equal(isValidPhoto(bad), false, String(bad).slice(0, 40));
  }
});

test('isValidId refuses special names and strange formats', () => {
  for (const bad of ['__proto__', 'constructor', 'prototype', '', 'c', 'c12"><b>', 'C123456789', 123, null])
    assert.equal(isValidId(bad), false, String(bad));
  assert.ok(isValidId('cmabc123xyz9'));
});
