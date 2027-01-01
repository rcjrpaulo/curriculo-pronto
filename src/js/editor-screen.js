// Redraws the whole editor page, after switching résumés or undoing.

import { normalizeState } from './storage.js';
import { renderAppearance } from './editor-appearance.js';
import { renderForm } from './editor-form.js';
import { doc, saveNow } from './editor-core.js';
import { updatePreview } from './editor-preview.js';

export function renderAll(ed) {
  ed.el.docTitle.textContent = doc(ed).title;
  renderForm(ed);
  renderAppearance(ed);
  updatePreview(ed);
}

/** Saves the résumé list right away and takes the form back to the first section. */
export function showActiveDocument(ed) {
  saveNow(ed);
  ed.openSectionId = 'personal';
  renderAll(ed);
}

export function undo(ed) {
  if (!ed.undo) return;
  ed.state = normalizeState(JSON.parse(ed.undo));
  ed.undo = null;
  ed.el.notice.hidden = true;
  saveNow(ed);
  renderAll(ed);
}
