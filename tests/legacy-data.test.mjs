// People's data written by the first version of the site, with keys and fields in Portuguese. The fixture was
// captured from that version, running its code: do not "fix" it. If one of these tests breaks, somebody who
// already uses the site loses their résumé.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LEGACY_KEYS, convertDraft, convertState } from '../src/js/legacy-data.js';
import { MAX_DOCUMENTS, RESUMES_KEY, createStorage, exportFile, importFile } from '../src/js/storage.js';
import { fakeStorage } from './_support.mjs';
import { fullConfig, openPage, pagesFor } from './_screen.mjs';

const fixture = JSON.parse(readFileSync(new URL('./fixtures/first-version.json', import.meta.url), 'utf8'));
const oldTexts = Object.fromEntries(
  Object.entries(fixture.storage).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)])
);
const oldResumes = { [LEGACY_KEYS.resumes]: oldTexts[LEGACY_KEYS.resumes] };

const FULL_RESUME = {
  personal: {
    name: 'Ana Lima',
    jobTitle: 'Caixa',
    phone: '(11) 90000-0000',
    email: 'ana@exemplo.com',
    city: 'Santos, SP',
    linkedin: 'linkedin.com/in/ana-exemplo',
    site: 'exemplo.com',
    age: '30 anos',
  },
  objective: 'Vaga de caixa',
  summary: 'Cinco anos no comércio.',
  experiences: [
    {
      jobTitle: 'Caixa',
      company: 'Mercado',
      location: 'Santos',
      start: '01/2020',
      end: '',
      current: true,
      description: 'Atendi 80 clientes\nFechei o caixa',
    },
    {
      jobTitle: 'Repositora',
      company: 'Loja',
      location: 'Guarujá',
      start: '02/2018',
      end: '12/2019',
      current: false,
      description: 'Repus estoque',
    },
  ],
  education: [
    { course: 'Médio', institution: 'Escola', start: '2010', end: '2012', status: 'Trancado', detail: 'Noite' },
  ],
  courses: [{ name: 'Excel', institution: 'Curso', year: '2022', hours: '20h' }],
  languages: [{ language: 'Inglês', level: 'Fluente' }],
  skills: ['Caixa', 'Vendas'],
  additional: 'CNH B',
};
const FULL_DOC = {
  id: 'cantigo001',
  title: 'Vaga de caixa',
  template: 'moderno',
  color: '#1f6f54',
  photo: 'data:image/png;base64,AAAA',
  createdAt: '2026-01-02T10:00:00.000Z',
  updatedAt: '2026-01-03T10:00:00.000Z',
  resume: FULL_RESUME,
};
const plain = value => JSON.parse(JSON.stringify(value));

/** Storage with a maximum total size, like the real one. */
function limitedStorage(initial, limit) {
  const storage = fakeStorage(initial);
  const write = storage.setItem;
  storage.setItem = (k, v) => {
    const others = [...storage._data].filter(([name]) => name !== k);
    if (others.reduce((total, [, text]) => total + text.length, 0) + v.length > limit) throw new Error('quota');
    write(k, v);
  };
  return storage;
}

/** Old state with these documents: { id: [title, updatedAt] }. */
const oldState = docs => ({
  versao: 1,
  ativo: Object.keys(docs)[0],
  ordem: Object.keys(docs),
  docs: Object.fromEntries(
    Object.entries(docs).map(([id, [titulo, atualizadoEm]]) => [id, { id, titulo, atualizadoEm, curriculo: {} }])
  ),
});

test('stored résumés: every field arrives, the new key is written and the old one goes away', () => {
  const storage = fakeStorage(oldResumes);
  const { state, isNew } = createStorage(storage).load();
  assert.equal(isNew, false);
  assert.deepEqual([state.version, state.active, state.order], [2, 'cantigo001', ['cantigo002', 'cantigo001']]);
  assert.deepEqual(plain(state.docs.cantigo001), FULL_DOC);
  assert.equal(state.docs.cantigo002.resume.personal.name, 'Ana');
  assert.equal(state.docs.cantigo002.template, 'primeiro-emprego');
  assert.deepEqual([...storage._data.keys()], [RESUMES_KEY]);
  assert.deepEqual(JSON.parse(storage.getItem(RESUMES_KEY)), plain(state));
  // the second visit no longer finds anything to migrate
  assert.deepEqual(plain(createStorage(storage).load().state), plain(state));
});

test('the conversion is idempotent and does not touch the received object', () => {
  const source = fixture.storage[LEGACY_KEYS.resumes];
  const before = JSON.stringify(source);
  const once = plain(convertState(source));
  assert.deepEqual(plain(convertState(once)), once);
  assert.equal(JSON.stringify(source), before);
});

test('no space for two copies: nothing is lost and the edits go over the old key', () => {
  const size = oldTexts[LEGACY_KEYS.resumes].length;
  const storage = limitedStorage(oldResumes, size + 200);
  const a = createStorage(storage);
  const { state } = a.load();
  assert.deepEqual(plain(state.docs.cantigo001), FULL_DOC);
  assert.deepEqual([...storage._data.keys()], [LEGACY_KEYS.resumes]);
  state.docs.cantigo001.resume.objective = 'Mudou';
  assert.equal(a.save(state), true);
  // another visit, still without space
  const again = createStorage(storage).load().state;
  assert.equal(again.docs.cantigo001.resume.objective, 'Mudou');
  assert.deepEqual(again.docs.cantigo001.photo, FULL_DOC.photo);
  // when there is space, the data moves to the current key
  const roomy = fakeStorage(Object.fromEntries(storage._data));
  assert.equal(createStorage(roomy).load().state.docs.cantigo001.resume.objective, 'Mudou');
  assert.deepEqual([...roomy._data.keys()], [RESUMES_KEY]);
});

test('storage that refuses everything: the résumé opens and saving says that it failed', () => {
  const storage = limitedStorage(oldResumes, 0);
  const a = createStorage(storage);
  const { state } = a.load();
  assert.deepEqual(plain(state.docs.cantigo001), FULL_DOC);
  assert.equal(a.save(state), false);
  assert.equal(storage.getItem(LEGACY_KEYS.resumes), oldTexts[LEGACY_KEYS.resumes]);
});

test('an old tab wrote after the migration: its changes come in and no résumé is lost', () => {
  const storage = fakeStorage(oldResumes);
  const a = createStorage(storage);
  const { state } = a.load();
  const older = oldState({
    cantigo001: ['Mais nova', '2026-05-01T00:00:00.000Z'],
    cantigo002: ['Mais velha', '2026-01-01T00:00:00.000Z'],
    cantigo003: ['So na antiga', '2026-01-01T00:00:00.000Z'],
  });
  storage.setItem(LEGACY_KEYS.resumes, JSON.stringify(older));
  // this tab has not read that text: saving must not remove it
  assert.equal(a.save(state), true);
  assert.ok(storage.getItem(LEGACY_KEYS.resumes));
  const merged = createStorage(storage).load().state;
  assert.deepEqual(
    merged.order.map(id => merged.docs[id].title),
    ['Outro', 'Mais nova', 'So na antiga']
  );
  assert.equal(merged.active, 'cantigo001');
  assert.equal(storage.getItem(LEGACY_KEYS.resumes), null);
});

test('more résumés than fit, adding both keys: the old key is kept', () => {
  const docs = (prefix, n) =>
    Object.fromEntries(Array.from({ length: n }, (_, i) => [`c${prefix}${String(i).padStart(8, '0')}`, ['x', '']]));
  const storage = fakeStorage({
    [RESUMES_KEY]: JSON.stringify(convertState(oldState(docs('a', MAX_DOCUMENTS)))),
    [LEGACY_KEYS.resumes]: JSON.stringify(oldState(docs('b', 1))),
  });
  const a = createStorage(storage);
  const { state } = a.load();
  assert.equal(state.order.length, MAX_DOCUMENTS);
  assert.equal(a.save(state), true);
  assert.ok(storage.getItem(LEGACY_KEYS.resumes).includes('cb00000000'));
});

test('without space, what this tab has not read in the old key is never overwritten', () => {
  const storage = limitedStorage({}, 1200);
  const a = createStorage(storage);
  const { state } = a.load();
  storage._data.set(LEGACY_KEYS.resumes, oldTexts[LEGACY_KEYS.resumes]);
  assert.equal(a.save(state), false);
  assert.equal(storage.getItem(LEGACY_KEYS.resumes), oldTexts[LEGACY_KEYS.resumes]);
});

test('garbage in the old key is ignored and stays where it is', () => {
  const list = ['{', '7', 'null', '[]', '{}', '{"docs":[]}', '{"docs":{}}', '{"docs":{"__proto__":{"curriculo":{}}}}'];
  for (const text of [...list, '{"docs":{"constructor":{"curriculo":{}}}}']) {
    const storage = fakeStorage({ [LEGACY_KEYS.resumes]: text });
    const a = createStorage(storage);
    const { state, isNew } = a.load();
    assert.equal(isNew, true, text);
    a.save(state);
    assert.equal(storage.getItem(LEGACY_KEYS.resumes), text);
  }
  const broken = {
    docs: { cantigo001: { curriculo: { pessoal: 'x', experiencias: [null, 1, { cargo: 'A' }], cursos: 5 } } },
  };
  const { state } = createStorage(fakeStorage({ [LEGACY_KEYS.resumes]: JSON.stringify(broken) })).load();
  assert.equal(state.docs.cantigo001.resume.personal.name, '');
  assert.ok(state.docs.cantigo001.resume.experiences.some(x => x.jobTitle === 'A'));
  const noDoc = createStorage(fakeStorage({ [LEGACY_KEYS.resumes]: '{"docs":{"cantigo001":3}}' })).load();
  assert.equal(noDoc.state.order.length, 1);
});

test('a broken current key does not hide the résumés of the old one', () => {
  const { state } = createStorage(fakeStorage({ ...oldResumes, [RESUMES_KEY]: '{' })).load();
  assert.deepEqual(plain(state.docs.cantigo001), FULL_DOC);
});

test('deleting everything also removes the old keys', () => {
  const storage = fakeStorage({ ...oldTexts, 'curriculo-pronto:consentimento': '{}', 'other-site:x': '1' });
  assert.equal(createStorage(storage).deleteAll(), true);
  assert.deepEqual([...storage._data.keys()], ['other-site:x']);
});

test('a file exported by the first version is imported in full, and so is a single résumé', () => {
  const [other, full] = importFile(JSON.stringify(fixture.file));
  assert.equal(other.title, 'Outro');
  assert.deepEqual(
    plain({ ...full, id: FULL_DOC.id, updatedAt: FULL_DOC.updatedAt, createdAt: FULL_DOC.createdAt }),
    FULL_DOC
  );
  const { modelo, cor, curriculo } = fixture.file.curriculos[1];
  const [single] = importFile(JSON.stringify({ modelo, cor, curriculo }));
  assert.deepEqual([single.template, single.color, plain(single.resume)], ['moderno', '#1f6f54', FULL_RESUME]);
  // exporting now and importing again gives the same résumé
  assert.deepEqual(plain(importFile(exportFile(full))[0].resume), FULL_RESUME);
});

test('a file from a version newer than each format is refused', () => {
  const item = { curriculo: {} };
  for (const file of [
    { formato: 'curriculo-pronto', versao: 99, curriculos: [item] },
    { format: 'curriculo-pronto', version: 3, resumes: [item] },
  ])
    assert.throws(() => importFile(JSON.stringify(file)), /vers/, JSON.stringify(file));
});

test('editor: opens the old résumé, remembers the occupation and migrates both keys', async t => {
  const { html } = pagesFor().editor();
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: new Date('2026-12-30T12:00:00Z') });
  const p = await openPage(t, { html, scripts: ['editor'], saved: oldTexts });
  p.frame();
  assert.equal(p.$('#c-personal-name').value, 'Ana Lima');
  assert.match(p.text('#sheet'), /Repus estoque/);
  assert.ok(p.$('#sheet .cv--moderno img'));
  p.click('[data-action="open-ready-example"]');
  await p.settle();
  assert.equal(p.$('#examples-occupation').value, 'vendedor');
  assert.equal(p.win.localStorage.getItem(LEGACY_KEYS.resumes), null);
  assert.equal(p.win.localStorage.getItem(LEGACY_KEYS.occupation), null);
  assert.equal(p.win.localStorage.getItem('curriculo-pronto:occupation'), 'vendedor');
  // an old tab, still open, writes its own key
  const changed = structuredClone(fixture.storage[LEGACY_KEYS.resumes]);
  Object.assign(changed.docs.cantigo001, { atualizadoEm: '2027-01-01T00:00:00.000Z' });
  changed.docs.cantigo001.curriculo.pessoal.nome = 'Ana da aba antiga';
  p.win.localStorage.setItem(LEGACY_KEYS.resumes, JSON.stringify(changed));
  p.fire(p.win, 'storage', { key: LEGACY_KEYS.resumes, newValue: 'x' });
  assert.equal(p.$('#c-personal-name').value, 'Ana da aba antiga');
});

test('letter and message: the old draft comes back in full and the text is the same', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: new Date(2026, 11, 31, 12) });
  for (const [page, type, text] of [
    ['letter', 'letter', fixture.letterText],
    ['email', 'message', fixture.messageText],
  ]) {
    const saved = { [LEGACY_KEYS[type]]: oldTexts[LEGACY_KEYS[type]] };
    const p = await openPage(t, { html: pagesFor()[page]().html, scripts: ['tools'], saved });
    assert.equal(p.$('#output-body').value, text);
    assert.equal(p.win.localStorage.getItem(LEGACY_KEYS[type]), null);
    const draft = p.saved(`curriculo-pronto:${type}:v2`);
    assert.deepEqual(Object.values(draft).length, Object.values(fixture.storage[LEGACY_KEYS[type]]).length);
    for (const [field, value] of Object.entries(draft)) assert.equal(p.$(`#f-${field}`).value, value, field);
  }
});

test('each option of the old selects arrives at the same option of the current ones', () => {
  const pairs = {
    situacao: ['experiente', 'primeiro-emprego', 'estagio', 'mudanca-de-area', 'retorno'],
    tipo: ['resposta', 'espontanea', 'indicacao', 'retorno'],
    tom: ['formal', 'direto'],
    canal: ['email', 'whatsapp'],
  };
  const convert = field =>
    pairs[field].map(v => Object.values(JSON.parse(convertDraft(JSON.stringify({ [field]: v }))))[0]);
  assert.deepEqual(convert('situacao'), ['experienced', 'first-job', 'internship', 'career-change', 'returning']);
  assert.deepEqual(convert('tipo'), ['reply', 'unsolicited', 'referral', 'follow-up']);
  assert.deepEqual(convert('tom'), ['formal', 'direct']);
  assert.deepEqual(convert('canal'), ['email', 'whatsapp']);
});

test('letter: reuses the contact of a résumé that is still in the old key, without touching it', async t => {
  const p = await openPage(t, { html: pagesFor().letter().html, scripts: ['tools'], saved: oldResumes });
  assert.deepEqual([p.$('#f-name').value, p.$('#f-city').value], ['Ana Lima', 'Santos']);
  assert.equal(p.win.localStorage.getItem(LEGACY_KEYS.resumes), oldTexts[LEGACY_KEYS.resumes]);
});

test('draft: garbage is ignored, and without space the value still holds', async () => {
  const { readMigrated } = await import('../src/js/legacy-data.js');
  for (const text of ['{', '[]', '7', 'null']) assert.equal(convertDraft(text), null, text);
  const garbage = fakeStorage({ old: '{' });
  assert.equal(readMigrated(garbage, 'new', 'old', convertDraft), null);
  assert.equal(garbage.getItem('old'), '{');
  const noSpace = limitedStorage({ old: 'vendedor' }, 0);
  assert.equal(readMigrated(noSpace, 'new', 'old'), 'vendedor');
  assert.equal(noSpace.getItem('old'), 'vendedor');
  const both = fakeStorage({ old: 'a', new: 'b' });
  assert.equal(readMigrated(both, 'new', 'old'), 'b');
  assert.deepEqual([...both._data.keys()], ['new']);
  // a field that already has the current name wins
  assert.deepEqual(JSON.parse(convertDraft('{"nome":"A","name":"B","tom":"formal"}')), { name: 'B', tone: 'formal' });
});

test('privacy choice of the first version: still holds, moves to the new key and can be withdrawn', async t => {
  const { html } = pagesFor(fullConfig).letter();
  const OLD = 'curriculo-pronto:consentimento';
  const at = '2026-10-10T10:00:00.000Z';
  const open = (anuncios, estatisticas, extra) =>
    openPage(t, {
      html,
      scripts: ['head', 'site', 'privacy'],
      saved: { [OLD]: JSON.stringify({ v: 1, anuncios, estatisticas, em: at }), ...extra },
    });
  const accepted = await open(true, false);
  assert.equal(accepted.$('.consent'), null, 'does not ask again');
  assert.deepEqual(accepted.thirdParties(), [
    'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-0000000000000000',
  ]);
  assert.equal(accepted.document.documentElement.dataset.adSpace, '1');
  assert.deepEqual(accepted.saved('curriculo-pronto:consent'), { v: 1, ads: true, analytics: false, at });
  assert.equal(accepted.win.localStorage.getItem(OLD), null);

  const refused = await open(false, false);
  assert.equal(refused.$('.consent'), null, 'a refusal is respected');
  assert.deepEqual(refused.thirdParties(), []);

  const current = JSON.stringify({ v: 1, ads: false, analytics: false });
  const both = await open(true, true, { 'curriculo-pronto:consent': current });
  assert.deepEqual(both.thirdParties(), [], 'the current choice wins over the old one');

  // no space to write the new key: the choice holds and the old key stays for the next page
  const old = JSON.stringify({ v: 1, anuncios: true, estatisticas: false, em: at });
  const full = limitedStorage({ [OLD]: old }, 0);
  const noSpace = await openPage(t, { html, scripts: ['head', 'site', 'privacy'], storage: full });
  assert.equal(noSpace.thirdParties().length, 1);
  assert.equal(full.getItem(OLD), old);
  // withdrawing it there still turns everything off, even if the refusal cannot be written
  noSpace.click('[data-open-preferences]');
  noSpace.click(noSpace.$$('.pref button').find(b => b.textContent === 'Recusar tudo'));
  assert.equal(full.length, 0);

  for (const garbage of ['{', '7', '{"v":0,"anuncios":true}']) {
    const p = await openPage(t, { html, scripts: ['head', 'privacy'], saved: { [OLD]: garbage } });
    assert.ok(p.$('.consent'), garbage);
    assert.deepEqual(p.thirdParties(), []);
  }
});
