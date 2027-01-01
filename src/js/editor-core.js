// Editor core: the open session (`ed`), the page elements, saving and the quick notices.
// The state lives only in the `ed` object, created once in editor.js and passed to each function.

import { LEGACY_KEYS, readMigrated } from './legacy-data.js';
import { MAX_DOCUMENTS, createStorage } from './storage.js';
import { esc } from './render.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export const LIST_FULL = `Você já tem ${MAX_DOCUMENTS} currículos guardados, que é o limite. Apague um para abrir espaço.`;
const OCCUPATION_KEY = 'curriculo-pronto:occupation';

// With cookies blocked, some browsers deny even the access to window.localStorage (they throw).
// In that case the editor works the same, it just does not store: loading and saving treat null as a failure.
function browserStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

// Site configuration: comes from data-* attributes on <html>, written by the build (no inline script).
function readSettings() {
  const root = document.documentElement.dataset;
  return {
    base: /^(\/[A-Za-z0-9._~-]+)*$/.test(root.base || '') ? root.base || '' : '',
    version: /^[a-f0-9]{1,16}$/.test(root.v || '') ? root.v : '',
  };
}

// A value read from the browser is untrusted input (another site on the same origin may have written it).
function readOccupation() {
  try {
    const value = readMigrated(window.localStorage, OCCUPATION_KEY, LEGACY_KEYS.occupation) || '';
    return /^[a-z0-9-]{1,80}$/.test(value) ? value : '';
  } catch {
    return '';
  }
}

export function chooseOccupation(ed, slug) {
  ed.chosenOccupation = slug;
  try {
    window.localStorage.setItem(OCCUPATION_KEY, slug);
  } catch {
    /* no storage: carries on without remembering */
  }
}

function findElements() {
  return {
    form: $('#form'),
    sheet: $('#sheet'),
    print: $('#print-area'),
    body: $('#app-body'),
    saved: $('#save-status'),
    docTitle: $('#doc-title'),
    notices: $('#notice-list'),
    counter: $$('[data-notice-counter]'),
    noticesSummary: $('#notice-summary'),
    pages: $('#page-info'),
    notice: $('#notice'),
    templates: $('#template-choice'),
    colors: $('#color-choice'),
    photo: $('#photo-area'),
    docsDialog: $('#dlg-resumes'),
    examplesDialog: $('#dlg-examples'),
    confirmDialog: $('#dlg-confirm'),
  };
}

/** Opens the editing session: everything that changes while the person uses the page is here. */
export function createEditor() {
  const storage = createStorage(browserStorage());
  return {
    ...readSettings(),
    storage,
    state: storage.load().state,
    openSectionId: 'personal',
    estimatedPages: 1,
    suggestions: null, // loaded on demand from data/suggestions.json
    chosenOccupation: readOccupation(),
    examplesTarget: null, // { type, path }
    undo: null, // JSON of the previous state
    saveTimer: null,
    noticeTimer: null,
    pendingFrame: 0,
    el: findElements(),
  };
}

export function doc(ed) {
  return ed.state.docs[ed.state.active];
}

// ----- saving -----

export function markSaved(ed, ok) {
  ed.el.saved.dataset.state = ok ? 'ok' : 'error';
  ed.el.saved.textContent = ok ? 'Salvo neste aparelho' : 'Não foi possível salvar';
  ed.el.saved.title = ok
    ? 'Seus dados ficam guardados só neste navegador. Nada é enviado para a internet.'
    : 'O navegador bloqueou o armazenamento (modo anônimo ou espaço cheio). Exporte o arquivo .json para não perder o currículo.';
}

export function saveNow(ed) {
  clearTimeout(ed.saveTimer);
  ed.saveTimer = null;
  markSaved(ed, ed.storage.save(ed.state));
}

export function scheduleSave(ed) {
  ed.el.saved.dataset.state = 'saving';
  ed.el.saved.textContent = 'Salvando...';
  clearTimeout(ed.saveTimer);
  ed.saveTimer = setTimeout(() => saveNow(ed), 350);
}

/** Closing or hiding the page must not lose what was typed last. */
export function saveOnLeave(ed) {
  window.addEventListener('pagehide', () => {
    if (ed.saveTimer) saveNow(ed);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && ed.saveTimer) saveNow(ed);
  });
}

// ----- quick notices (with "Desfazer", the undo button) -----

export function notify(ed, message, withUndo = false) {
  clearTimeout(ed.noticeTimer);
  ed.el.notice.innerHTML = `<span>${esc(message)}</span>${withUndo ? '<button type="button" data-action="undo">Desfazer</button>' : ''}`;
  ed.el.notice.hidden = false;
  ed.noticeTimer = setTimeout(
    () => {
      ed.el.notice.hidden = true;
      if (withUndo) ed.undo = null;
    },
    withUndo ? 8000 : 3500
  );
}

export function keepForUndo(ed) {
  ed.undo = JSON.stringify(ed.state);
}

export function askConfirmation(ed, title, text, label, onConfirm) {
  $('#confirm-title').textContent = title;
  $('#confirm-text').textContent = text;
  const button = $('#confirm-yes');
  button.textContent = label;
  button.onclick = () => {
    ed.el.confirmDialog.close();
    onConfirm();
  };
  ed.el.confirmDialog.showModal();
}
