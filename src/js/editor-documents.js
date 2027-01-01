// "Meus currículos" (my résumés): list, new, duplicate, delete, rename and import .json.

import {
  MAX_FILE_SIZE,
  MAX_DOCUMENTS,
  addDocument,
  activateDocument,
  duplicateDocument,
  importFile,
  removeDocument,
  freeSlots,
} from './storage.js';
import { esc } from './render.js';
import { $, LIST_FULL, scheduleSave, notify, askConfirmation, doc, keepForUndo, saveNow } from './editor-core.js';
import { goToTab } from './editor-preview.js';
import { showActiveDocument, renderAll } from './editor-screen.js';

function shortDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function renderResumes(ed) {
  const list = $('#resume-list');
  list.innerHTML = ed.state.order
    .map(id => {
      const d = ed.state.docs[id];
      const active = id === ed.state.active;
      const name = d.resume.personal.name.trim();
      return (
        `<li class="doc${active ? ' doc--active' : ''}"><div class="doc__info"><strong>${esc(d.title)}</strong>` +
        `<span>${esc(name || 'Sem nome ainda')} · alterado em ${shortDate(d.updatedAt)}${active ? ' · aberto agora' : ''}</span></div>` +
        '<div class="doc__actions">' +
        (active
          ? ''
          : `<button type="button" class="btn btn--sm" data-action="doc-open" data-id="${esc(id)}">Abrir</button>`) +
        `<button type="button" class="btn btn--sm btn--light" data-action="doc-duplicate" data-id="${esc(id)}">Duplicar</button>` +
        `<button type="button" class="btn btn--sm btn--light btn--danger" data-action="doc-remove" data-id="${esc(id)}">Apagar</button>` +
        '</div></li>'
      );
    })
    .join('');
  $('#doc-rename').value = doc(ed).title;
}

export function openResumes(ed) {
  renderResumes(ed);
  ed.el.docsDialog.showModal();
}

export function openDocument(ed, id) {
  ed.state = activateDocument(ed.state, id);
  showActiveDocument(ed);
  ed.el.docsDialog.close();
}

export function createDocument(ed) {
  if (!freeSlots(ed.state)) {
    notify(ed, LIST_FULL);
    return;
  }
  ed.state = addDocument(ed.state, {
    title: `Currículo ${ed.state.order.length + 1}`,
    template: doc(ed).template,
    color: doc(ed).color,
  });
  showActiveDocument(ed);
  ed.el.docsDialog.close();
  goToTab(ed, 'form');
}

export function copyDocument(ed, id) {
  if (!freeSlots(ed.state)) {
    notify(ed, LIST_FULL);
    return;
  }
  ed.state = duplicateDocument(ed.state, id);
  saveNow(ed);
  renderAll(ed);
  renderResumes(ed);
  notify(ed, 'Cópia criada. Você já está editando a cópia.');
}

export function deleteDocument(ed, id) {
  askConfirmation(
    ed,
    'Apagar este currículo?',
    `"${ed.state.docs[id].title}" será apagado deste aparelho.`,
    'Apagar',
    () => {
      keepForUndo(ed);
      ed.state = removeDocument(ed.state, id);
      saveNow(ed);
      renderAll(ed);
      renderResumes(ed);
      notify(ed, 'Currículo apagado.', true);
    }
  );
}

export function deleteAll(ed) {
  askConfirmation(
    ed,
    'Apagar tudo deste aparelho?',
    'Todos os currículos e fotos guardados neste navegador serão apagados. Não dá para desfazer. Se quiser guardar uma cópia, exporte o arquivo .json antes.',
    'Apagar tudo',
    () => {
      ed.storage.deleteAll();
      ed.state = ed.storage.load().state;
      showActiveDocument(ed);
      ed.el.docsDialog.close();
      notify(ed, 'Tudo apagado. Você está com um currículo em branco.');
    }
  );
}

export function renameDocument(ed, title) {
  doc(ed).title = title.slice(0, 80) || 'Meu currículo';
  ed.el.docTitle.textContent = doc(ed).title;
  scheduleSave(ed);
}

export function setupImport(ed) {
  $('#import-file').addEventListener('change', async ev => {
    const file = ev.target.files[0];
    ev.target.value = '';
    if (!file) return;
    try {
      if (file.size > MAX_FILE_SIZE)
        throw new Error('Este arquivo é grande demais para ser um currículo exportado pelo site.');
      const imported = importFile(await file.text());
      if (!freeSlots(ed.state)) throw new Error(LIST_FULL);
      const docs = imported.slice(0, freeSlots(ed.state));
      for (const d of docs.reverse()) ed.state = addDocument(ed.state, d);
      showActiveDocument(ed);
      renderResumes(ed);
      if (docs.length < imported.length)
        notify(
          ed,
          `Importei ${docs.length} de ${imported.length} currículos: o limite é ${MAX_DOCUMENTS}. Apague algum e importe de novo.`
        );
      else notify(ed, docs.length === 1 ? 'Currículo importado.' : `${docs.length} currículos importados.`);
    } catch (e) {
      notify(ed, e.message);
    }
  });
}
