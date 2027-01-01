import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RESUMES_KEY,
  addDocument,
  activateDocument,
  createStorage,
  duplicateDocument,
  exportFile,
  importFile,
  removeDocument,
} from '../src/js/storage.js';
import { fakeStorage, salesDoc } from './_support.mjs';

test('first visit: one blank résumé; saving and loading returns the same state', () => {
  const storage = fakeStorage();
  const a = createStorage(storage);
  const { state, isNew } = a.load();
  assert.equal(isNew, true);
  assert.equal(state.order.length, 1);
  state.docs[state.active].resume.personal.name = 'Ana Lima';
  assert.equal(a.save(state), true);
  const after = a.load();
  assert.equal(after.isNew, false);
  assert.equal(after.state.docs[after.state.active].resume.personal.name, 'Ana Lima');
  assert.deepEqual(after.state.order, state.order);
  assert.ok(storage.getItem(RESUMES_KEY).includes('Ana Lima'));
});

test('save returns false when the browser blocks the storage', () => {
  const a = createStorage({
    getItem: () => null,
    setItem: () => {
      throw new Error('QuotaExceededError');
    },
  });
  assert.equal(a.save(a.load().state), false);
});

test('add, duplicate, activate and remove', () => {
  let { state } = createStorage(fakeStorage()).load();
  const first = state.active;
  state = addDocument(state, salesDoc());
  assert.equal(state.order.length, 2);
  assert.notEqual(state.active, first);
  const second = state.active;
  state = duplicateDocument(state, second);
  assert.equal(state.order.length, 3);
  assert.match(state.docs[state.active].title, /\(cópia\)$/);
  assert.deepEqual(state.docs[state.active].resume, state.docs[second].resume);
  assert.notEqual(state.docs[state.active].resume, state.docs[second].resume, 'the copy is independent');
  state = activateDocument(state, first);
  assert.equal(state.active, first);
  assert.equal(activateDocument(state, 'doesnotexist').active, first);
  state = removeDocument(state, first);
  assert.equal(state.order.includes(first), false);
  assert.ok(state.docs[state.active]);
  state = removeDocument(removeDocument(state, state.order[0]), state.order[1]);
  assert.equal(state.order.length, 1, 'when the last one is deleted, a blank résumé is created');
});

test('limit of 30 résumés: with the list full, no stored one is deleted', () => {
  let { state } = createStorage(fakeStorage()).load();
  const first = state.active;
  for (let i = 0; i < 40; i++) state = addDocument(state, {});
  assert.equal(state.order.length, 30);
  assert.equal(Object.keys(state.docs).length, 30);
  assert.ok(state.docs[first], 'the oldest one is still there');
  assert.equal(duplicateDocument(state, first), state);
});

test('exporting several résumés and importing them back', () => {
  const a = salesDoc({ title: 'Um' });
  const b = salesDoc({ title: 'Dois', template: 'executivo' });
  const file = exportFile([a, b]);
  const data = JSON.parse(file);
  assert.equal(data.format, 'curriculo-pronto');
  assert.equal(data.version, 2);
  const docs = importFile(file);
  assert.deepEqual(
    docs.map(d => d.title),
    ['Um', 'Dois']
  );
  assert.equal(docs[1].template, 'executivo');
});

test('also imports an example file of the site ({ template, color, resume })', () => {
  const [d] = importFile(
    JSON.stringify({ template: 'moderno', color: '#1f6f54', resume: { personal: { name: 'Ana' } } })
  );
  assert.equal(d.template, 'moderno');
  assert.equal(d.resume.personal.name, 'Ana');
});

test('a résumé stored by a previous visit opens in full, under the same key and in the same format', () => {
  // Written by hand on purpose: if the key or a field changes in the code, whoever already uses the site loses
  // their résumé.
  const saved = {
    version: 2,
    active: 'coldoldid1',
    order: ['coldoldid1'],
    docs: {
      coldoldid1: {
        id: 'coldoldid1',
        title: 'Vaga de caixa',
        template: 'moderno',
        color: '#1f6f54',
        photo: 'data:image/png;base64,AAAA',
        createdAt: '2026-01-02T10:00:00.000Z',
        updatedAt: '2026-01-03T10:00:00.000Z',
        resume: {
          personal: {
            name: 'Ana Lima',
            jobTitle: 'Caixa',
            phone: '(11) 90000-0000',
            email: 'ana@exemplo.com',
            city: 'Santos/SP',
            linkedin: 'linkedin.com/in/ana-exemplo',
            site: 'exemplo.com',
            age: '30 anos',
          },
          objective: 'Caixa',
          summary: 'Resumo',
          experiences: [
            {
              jobTitle: 'Caixa',
              company: 'Mercado',
              location: 'Santos',
              start: '01/2020',
              end: '',
              current: true,
              description: 'Atendi',
            },
          ],
          education: [
            {
              course: 'Médio',
              institution: 'Escola',
              start: '2010',
              end: '2012',
              status: 'Trancado',
              detail: 'Noite',
            },
          ],
          courses: [{ name: 'Excel', institution: 'Curso', year: '2022', hours: '20h' }],
          languages: [{ language: 'Inglês', level: 'Fluente' }],
          skills: ['Caixa'],
          additional: 'CNH B',
        },
      },
    },
  };
  const storage = fakeStorage({ 'curriculo-pronto:resumes:v2': JSON.stringify(saved) });
  const a = createStorage(storage);
  const { state, isNew } = a.load();
  assert.equal(isNew, false);
  assert.equal(a.save(state), true);
  assert.deepEqual([...storage._data.keys()], ['curriculo-pronto:resumes:v2']);
  assert.deepEqual(JSON.parse(storage.getItem('curriculo-pronto:resumes:v2')), saved);
});
