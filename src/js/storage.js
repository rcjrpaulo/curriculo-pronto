// Stores the résumés in the browser's localStorage. Nothing is sent to any server.
// The "storage" is injected so that the tests can run in Node with a fake object.

import { LEGACY_KEYS, convertFile, mergeStates, readLegacyResumes } from './legacy-data.js';
import { DATA_VERSION, generateId, isValidId, newDocument } from './model.js';

export const RESUMES_KEY = 'curriculo-pronto:resumes:v2';
export const FILE_FORMAT = 'curriculo-pronto';
export const MAX_DOCUMENTS = 30;
// Maximum size of the imported .json file (30 résumés with photos fit with room to spare).
export const MAX_FILE_SIZE = 8_000_000;
// Single prefix for everything the site stores. On username.github.io/<repo>, several sites share the same
// origin (and the same localStorage): the prefix avoids collisions, and "delete" only removes these keys.
const PREFIX = 'curriculo-pronto:';

function initialState() {
  const doc = newDocument();
  const docs = Object.create(null);
  docs[doc.id] = doc;
  return { version: DATA_VERSION, active: doc.id, order: [doc.id], docs };
}

const isObject = v => Boolean(v) && typeof v === 'object';

// Accepts whatever comes from localStorage (garbage included) and returns a valid state.
export function normalizeState(raw) {
  if (!isObject(raw) || !isObject(raw.docs)) return initialState();
  // Objects without a prototype: a key like "__proto__" coming from outside becomes just an ignored key.
  const docs = Object.create(null);
  const order = [];
  const orderedIds = Array.isArray(raw.order) ? raw.order.filter(id => typeof id === 'string').slice(0, 200) : [];
  const all = [...orderedIds, ...Object.keys(raw.docs).slice(0, 200)];
  for (const id of all) {
    if (order.length >= MAX_DOCUMENTS) break;
    if (!isValidId(id) || !Object.hasOwn(raw.docs, id) || Object.hasOwn(docs, id)) continue;
    const original = raw.docs[id];
    if (!isObject(original)) continue;
    const doc = newDocument({ ...original, id });
    docs[doc.id] = doc;
    order.push(doc.id);
  }
  if (order.length === 0) return initialState();
  const active = typeof raw.active === 'string' && Object.hasOwn(docs, raw.active) ? raw.active : order[0];
  return { version: DATA_VERSION, active, order, docs };
}

export function createStorage(storage) {
  // Text of the old key whose résumés are already in the loaded state: only then may that key be replaced or
  // removed. null when there is nothing to migrate.
  let absorbed = null;
  const legacyIsAbsorbed = () => absorbed !== null && storage.getItem(LEGACY_KEYS.resumes) === absorbed;

  function readCurrent() {
    const text = storage.getItem(RESUMES_KEY);
    if (!text || typeof text !== 'string') return { state: initialState(), isNew: true };
    return { state: normalizeState(JSON.parse(text)), isNew: false };
  }

  /** Brings the résumés of the old key (see legacy-data.js) into the current one. */
  function migrate(current, legacy) {
    if (!Object.keys(legacy.state.docs).some(isValidId)) return current; // garbage: left where it is
    const merged = current.isNew ? legacy.state : mergeStates(current.state, legacy.state);
    const state = normalizeState(merged);
    // With more résumés than fit, the old key stays: no résumé is thrown away.
    if (Object.keys(merged.docs).filter(isValidId).length <= MAX_DOCUMENTS) absorbed = legacy.text;
    api.save(state);
    return { state, isNew: false };
  }

  const api = {
    load() {
      let current;
      try {
        current = readCurrent();
      } catch {
        current = { state: initialState(), isNew: true };
      }
      try {
        absorbed = null;
        const legacy = readLegacyResumes(storage);
        return legacy ? migrate(current, legacy) : current;
      } catch {
        return current;
      }
    },
    // Returns true when it was written. Fails (false) when the browser blocks it or the space is over.
    save(state) {
      const text = JSON.stringify(state);
      try {
        storage.setItem(RESUMES_KEY, text);
        if (legacyIsAbsorbed()) storage.removeItem(LEGACY_KEYS.resumes);
        return true;
      } catch {
        return saveOverLegacy(text);
      }
    },
    // Deletes everything this site stored in the browser (résumés, photos, letter and message drafts,
    // preferences). Only touches the site's own keys.
    deleteAll() {
      try {
        const keys = [];
        for (let i = 0; i < storage.length; i++) {
          const k = storage.key(i);
          if (k && k.startsWith(PREFIX)) keys.push(k);
        }
        for (const k of keys) storage.removeItem(k);
        return true;
      } catch {
        return false;
      }
    },
  };

  /**
   * There may be no space for the old and the new copies at the same time (photos). Then the old one is
   * overwritten in the current format, in a single step, and the next save tries the current key again.
   */
  function saveOverLegacy(text) {
    try {
      if (!legacyIsAbsorbed()) return false;
      storage.setItem(LEGACY_KEYS.resumes, text);
      absorbed = text;
      return true;
    } catch {
      return false;
    }
  }

  return api;
}

// ----- Operations on the state (pure: they return a new state) -----
// How many résumés still fit in the list.
export function freeSlots(state) {
  return MAX_DOCUMENTS - state.order.length;
}

// With the list full it returns the same state: it never deletes a stored résumé to make room.
export function addDocument(state, partial = {}) {
  if (freeSlots(state) <= 0) return state;
  const doc = newDocument({ ...partial, id: generateId() });
  const order = [doc.id, ...state.order];
  const docs = Object.create(null);
  docs[doc.id] = doc;
  for (const id of order) if (state.docs[id]) docs[id] = state.docs[id];
  return { ...state, active: doc.id, order, docs };
}

export function duplicateDocument(state, id) {
  const original = state.docs[id];
  if (!original) return state;
  const copy = JSON.parse(JSON.stringify(original));
  return addDocument(state, {
    ...copy,
    title: `${original.title} (cópia)`.slice(0, 80),
    createdAt: undefined,
    updatedAt: undefined,
  });
}

export function removeDocument(state, id) {
  if (!state.docs[id]) return state;
  const order = state.order.filter(x => x !== id);
  if (order.length === 0) return initialState();
  const docs = Object.create(null);
  for (const x of order) docs[x] = state.docs[x];
  return { ...state, active: state.active === id ? order[0] : state.active, order, docs };
}

export function activateDocument(state, id) {
  return state.docs[id] ? { ...state, active: id } : state;
}

// ----- .json file (export and import) -----

export function exportFile(documents) {
  const list = Array.isArray(documents) ? documents : [documents];
  return JSON.stringify(
    {
      format: FILE_FORMAT,
      version: DATA_VERSION,
      exportedAt: new Date().toISOString(),
      resumes: list,
    },
    null,
    2
  );
}

// Reads the text of an exported file and returns the list of documents (with new ids).
// Throws an Error with a message in Portuguese, shown to the person, when the file is no good.
export function importFile(text) {
  if (typeof text !== 'string') throw new Error('Este arquivo está vazio.');
  if (text.length > MAX_FILE_SIZE)
    throw new Error('Este arquivo é grande demais para ser um currículo exportado pelo site.');
  if (!text.trim()) throw new Error('Este arquivo está vazio.');
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('Este arquivo não é um .json válido.');
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw))
    throw new Error('Este arquivo não tem um currículo dentro.');
  raw = convertFile(raw); // files exported by the first version have the fields in Portuguese
  let list;
  if (raw.format === FILE_FORMAT && Array.isArray(raw.resumes)) list = raw.resumes;
  else if (raw.resume && typeof raw.resume === 'object') list = [raw];
  else throw new Error('Este arquivo não foi exportado pelo Currículo Pronto.');
  if (typeof raw.version === 'number' && raw.version > DATA_VERSION) {
    throw new Error('Este arquivo foi criado por uma versão mais nova do site. Atualize a página e tente de novo.');
  }
  const docs = list
    .filter(d => d && typeof d === 'object' && d.resume && typeof d.resume === 'object')
    .slice(0, MAX_DOCUMENTS)
    .map(d =>
      newDocument({
        title: d.title,
        template: d.template,
        color: d.color,
        photo: d.photo,
        resume: d.resume,
        id: generateId(),
      })
    );
  if (docs.length === 0) throw new Error('Não encontrei nenhum currículo neste arquivo.');
  return docs;
}
