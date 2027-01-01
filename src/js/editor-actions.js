// What each editor button does: `data-action` in the HTML -> function here. A new button starts in this table.

import { chooseColor, chooseTemplate, removePhoto } from './editor-appearance.js';
import { downloadDocx, downloadPdf, exportCurrent, exportAll } from './editor-download.js';
import {
  openResumes,
  openDocument,
  deleteDocument,
  deleteAll,
  copyDocument,
  createDocument,
} from './editor-documents.js';
import { openExamples, loadExample, useExample } from './editor-examples.js';
import {
  openSection,
  addSkills,
  addItem,
  moveSkillEarlier,
  insertLine,
  goToField,
  moveItem,
  removeSkill,
  removeItem,
} from './editor-form.js';
import { $ } from './editor-core.js';
import { goToTab } from './editor-preview.js';
import { undo } from './editor-screen.js';

const position = button => Number(button.dataset.i);

const ACTIONS = {
  // form
  'open-section': (ed, b) => openSection(ed, b.dataset.section, b.dataset.scroll === '1'),
  'go-to-tab': (ed, b) => goToTab(ed, b.dataset.tab),
  'go-to-field': (ed, b) => goToField(ed, b.dataset.section, b.dataset.index),
  add: (ed, b) => addItem(ed, b.dataset.list),
  remove: (ed, b) => removeItem(ed, b.dataset.list, position(b)),
  'move-up': (ed, b) => moveItem(ed, 'move-up', b.dataset.list, position(b)),
  'move-down': (ed, b) => moveItem(ed, 'move-down', b.dataset.list, position(b)),
  'skill-add': ed => addSkills(ed, $('#new-skill').value),
  'skill-suggestion': (ed, b) => addSkills(ed, b.dataset.text),
  'skill-remove': (ed, b) => removeSkill(ed, position(b)),
  'skill-left': (ed, b) => moveSkillEarlier(ed, position(b)),
  'insert-line': (ed, b) => insertLine(ed, b.dataset.target, b.dataset.text),
  undo: ed => undo(ed),

  // ready-made examples
  examples: (ed, b) => openExamples(ed, b.dataset.type, b.dataset.targetPath),
  'use-example': (ed, b) => useExample(ed, b.dataset.text),
  'open-ready-example': ed => openExamples(ed, 'resume', ''),
  'load-example-resume': (ed, b) => loadExample(ed, b.dataset.slug),

  // appearance
  template: (ed, b) => chooseTemplate(ed, b.dataset.template),
  color: (ed, b) => chooseColor(ed, b.dataset.color),
  'photo-choose': () => $('#photo-file').click(),
  'photo-remove': ed => removePhoto(ed),

  // download
  'download-pdf': ed => downloadPdf(ed),
  'download-docx': ed => downloadDocx(ed),
  'doc-export': ed => exportCurrent(ed),
  'doc-export-all': ed => exportAll(ed),

  // my résumés
  'open-resumes': ed => openResumes(ed),
  'close-dialog': (_ed, b) => b.closest('dialog').close(),
  'doc-open': (ed, b) => openDocument(ed, b.dataset.id),
  'doc-new': ed => createDocument(ed),
  'doc-duplicate': (ed, b) => copyDocument(ed, b.dataset.id),
  'doc-remove': (ed, b) => deleteDocument(ed, b.dataset.id),
  'doc-import': () => $('#import-file').click(),
  'delete-all': ed => deleteAll(ed),
};

export function setupActions(ed) {
  document.addEventListener('click', ev => {
    const button = ev.target.closest('[data-action]');
    if (button && Object.hasOwn(ACTIONS, button.dataset.action)) ACTIONS[button.dataset.action](ed, button);
  });
}
