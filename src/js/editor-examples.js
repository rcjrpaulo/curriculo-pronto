// Ready-made examples: sentences by occupation and example résumés, fetched from the site itself.

import { addDocument, removeDocument, freeSlots } from './storage.js';
import { addSkills, withLine, resolvePath, renderSectionBody } from './editor-form.js';
import { $, LIST_FULL, notify, doc, chooseOccupation, keepForUndo } from './editor-core.js';
import { touch } from './editor-preview.js';
import { showActiveDocument } from './editor-screen.js';
import { isResumeEmpty } from './model.js';
import { esc } from './render.js';

const EXAMPLES_TITLES = {
  objectives: 'Objetivos prontos',
  summaries: 'Resumos prontos',
  skills: 'Habilidades por profissão',
  achievements: 'Frases de experiência',
  resume: 'Começar por um exemplo',
};
const VALID_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const isValidSlug = slug => typeof slug === 'string' && slug.length <= 80 && VALID_SLUG.test(slug);

async function loadSuggestions(ed) {
  if (ed.suggestions) return ed.suggestions;
  const response = await fetch(`${ed.base}/data/suggestions.json?v=${ed.version}`);
  if (!response.ok) throw new Error('failed to load');
  ed.suggestions = await response.json();
  return ed.suggestions;
}

export async function openExamples(ed, type, path) {
  ed.examplesTarget = { type, path };
  $('#examples-title').textContent = EXAMPLES_TITLES[type];
  $('#examples-list').innerHTML = '<p class="hint">Carregando...</p>';
  ed.el.examplesDialog.showModal();
  try {
    await loadSuggestions(ed);
    const selector = $('#examples-occupation');
    if (selector.options.length <= 1) {
      selector.innerHTML =
        '<option value="">Escolha a profissão</option>' +
        ed.suggestions.occupations.map(p => `<option value="${esc(p.slug)}">${esc(p.name)}</option>`).join('');
    }
    selector.value = ed.chosenOccupation;
    renderExamples(ed);
  } catch {
    $('#examples-list').innerHTML =
      '<p class="hint">Não consegui carregar os exemplos. Confira a conexão e tente de novo.</p>';
  }
}

export function renderExamples(ed) {
  const list = $('#examples-list');
  const { type } = ed.examplesTarget;
  const occupation = ed.suggestions.occupations.find(p => p.slug === ed.chosenOccupation);
  if (!occupation) {
    list.innerHTML = '<p class="hint">Escolha uma profissão acima para ver os exemplos.</p>';
    return;
  }
  if (type === 'resume') {
    list.innerHTML =
      `<p>Abre um currículo completo de <strong>${esc(occupation.name)}</strong>, com pessoa e empresas fictícias, como um novo currículo na sua lista. Depois é só trocar os dados pelos seus.</p>` +
      `<button type="button" class="btn" data-action="load-example-resume" data-slug="${esc(occupation.slug)}">Abrir exemplo de ${esc(occupation.name)}</button>`;
    return;
  }
  const items = occupation[type] || [];
  const verb = type === 'skills' ? 'Adicionar' : type === 'achievements' ? 'Inserir' : 'Usar este';
  list.innerHTML =
    (type === 'achievements'
      ? '<p class="hint">Os números são ilustrativos: troque pelos seus, e só use o que for verdade.</p>'
      : '') +
    `<ul class="examples">${items
      .map(
        t =>
          `<li><span>${esc(t)}</span><button type="button" class="btn btn--sm btn--light" data-action="use-example" data-text="${esc(t)}">${verb}</button></li>`
      )
      .join('')}</ul>`;
}

export function useExample(ed, text) {
  const { type, path } = ed.examplesTarget;
  const c = doc(ed).resume;
  if (type === 'skills') {
    addSkills(ed, text);
    notify(ed, 'Habilidade adicionada.');
    return;
  }
  const { target, key, parts } = resolvePath(ed, path);
  if (!target) return;
  keepForUndo(ed);
  if (type === 'achievements') {
    target[key] = withLine(String(target[key] || ''), text);
    notify(ed, 'Linha inserida. Ajuste para a sua realidade.', true);
  } else {
    const hadText = String(c[key] || '').trim();
    target[key] = text;
    ed.el.examplesDialog.close();
    notify(ed, hadText ? 'Texto substituído.' : 'Texto inserido. Adapte para a sua vaga.', Boolean(hadText));
  }
  renderSectionBody(ed, parts[0]);
  touch(ed);
}

/** Returns true when the example was opened. */
export async function loadExample(ed, slug) {
  try {
    if (!isValidSlug(slug)) throw new Error('invalid slug');
    const response = await fetch(`${ed.base}/data/examples/${encodeURIComponent(slug)}.json?v=${ed.version}`);
    if (!response.ok) throw new Error('not found');
    const example = await response.json();
    const currentIsEmpty = isResumeEmpty(doc(ed).resume);
    const previousId = ed.state.active;
    if (!freeSlots(ed.state)) {
      if (!currentIsEmpty) {
        notify(ed, LIST_FULL);
        return false;
      }
      ed.state = removeDocument(ed.state, previousId);
    }
    ed.state = addDocument(ed.state, {
      template: example.template,
      color: example.color,
      resume: example.resume,
      title: `Exemplo: ${typeof example.occupation === 'string' ? example.occupation : slug}`,
    });
    // if the previous résumé was blank, it does not need to stay in the list
    if (currentIsEmpty && ed.state.order.length > 1) ed.state = removeDocument(ed.state, previousId);
    chooseOccupation(ed, slug);
    showActiveDocument(ed);
    if (ed.el.examplesDialog.open) ed.el.examplesDialog.close();
    notify(ed, 'Exemplo aberto. Os dados são fictícios: troque pelos seus.');
    return true;
  } catch {
    notify(ed, 'Não consegui abrir esse exemplo.');
    return false;
  }
}
