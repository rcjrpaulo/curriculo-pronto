// Résumé editor. Everything happens in the browser: the data stays in localStorage and is never sent.
// This file only opens the session and connects the parts; each subject lives in an editor-*.js.

import { LEGACY_KEYS } from './legacy-data.js';
import { TEMPLATES } from './model.js';
import { RESUMES_KEY } from './storage.js';
import { setupActions } from './editor-actions.js';
import { chooseCustomColor, setupPhoto, renderAppearance } from './editor-appearance.js';
import { setupPrinting } from './editor-download.js';
import { setupImport, renameDocument } from './editor-documents.js';
import { loadExample, renderExamples, isValidSlug } from './editor-examples.js';
import { setupForm } from './editor-form.js';
import { createEditor, doc, chooseOccupation, markSaved, saveOnLeave } from './editor-core.js';
import { goToTab, setupTabs, setupPreview, touch } from './editor-preview.js';
import { renderAll } from './editor-screen.js';

/** Loose fields on the page, outside the résumé form. */
function setupLooseFields(ed) {
  document.addEventListener('input', ev => {
    if (ev.target.id === 'custom-color') chooseCustomColor(ed, ev.target);
    if (ev.target.id === 'doc-rename') renameDocument(ed, ev.target.value);
    if (ev.target.id === 'examples-occupation') {
      chooseOccupation(ed, ev.target.value);
      renderExamples(ed);
    }
  });
}

/** Another tab of the same site changed the data: reloads it so as not to overwrite. */
function followOtherTabs(ed) {
  window.addEventListener('storage', ev => {
    const isResumes = ev.key === RESUMES_KEY || (ev.key === LEGACY_KEYS.resumes && ev.newValue);
    if (isResumes && !ed.saveTimer) {
      ed.state = ed.storage.load().state;
      renderAll(ed);
    }
  });
}

async function start(ed) {
  const params = new URLSearchParams(window.location.search);
  const template = params.get('modelo');
  const example = params.get('exemplo');
  const templateExists = TEMPLATES.some(m => m.id === template);
  if (templateExists) {
    doc(ed).template = template;
    ed.storage.save(ed.state);
  }
  renderAll(ed);
  markSaved(ed, ed.storage.save(ed.state));
  if (isValidSlug(example)) {
    const ok = await loadExample(ed, example);
    if (ok && templateExists) {
      doc(ed).template = template;
      renderAppearance(ed);
      touch(ed);
    }
    if (ok && window.matchMedia('(max-width: 999px)').matches) goToTab(ed, 'preview');
  }
  if (template || example) window.history.replaceState(null, '', window.location.pathname);
  document.documentElement.dataset.editorReady = '1';
}

const ed = createEditor();
saveOnLeave(ed);
setupForm(ed);
setupActions(ed);
setupLooseFields(ed);
setupPhoto(ed);
setupPreview(ed);
setupTabs(ed);
setupPrinting(ed);
setupImport(ed);
followOtherTabs(ed);
start(ed);
