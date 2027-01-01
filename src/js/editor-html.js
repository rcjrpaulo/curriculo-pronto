// HTML of the form sections. Only builds text from the session: it neither reads nor changes the page.

import { isResumeEmpty } from './model.js';
import { esc } from './render.js';
import { COMMON_SKILLS, SECTIONS } from './editor-fields.js';
import { doc } from './editor-core.js';

export function fieldId(path) {
  return `c-${path.replace(/\./g, '-')}`;
}

const examplesButton = (type, path, text) =>
  type
    ? `<button type="button" class="btn-examples" data-action="examples" data-type="${type}" data-target-path="${path}">${text}</button>`
    : '';

const attribute = (name, value) => (value ? ` ${name}="${value}"` : '');

function inputHtml(field, id, path, value, describedBy) {
  const noSpellcheck =
    field.type === 'email' || field.mode === 'url' ? ' autocapitalize="none" spellcheck="false"' : '';
  return (
    `<input id="${id}" type="${field.type || 'text'}" data-path="${path}" value="${esc(value)}" placeholder="${esc(field.example || '')}"` +
    ` autocomplete="${field.auto || 'off'}"${attribute('inputmode', field.mode)}${attribute('data-mask', field.mask)}${describedBy}${noSpellcheck}>`
  );
}

function selectHtml(field, id, path, value) {
  const options = field.options.map(o => `<option${o === value ? ' selected' : ''}>${esc(o)}</option>`).join('');
  return `<select id="${id}" data-path="${path}">${options}</select>`;
}

const textareaHtml = (field, id, path, value, describedBy) =>
  `<textarea id="${id}" data-path="${path}" rows="${field.lines}" placeholder="${esc(field.example || '')}"${describedBy}>${esc(value)}</textarea>`;

function fieldHtml(field, path, value, item) {
  const id = fieldId(path);
  const className = `field${field.short ? ' field--short' : ''}${field.type === 'checkbox' ? ' field--checkbox' : ''}`;
  if (field.type === 'checkbox') {
    return `<div class="${className}"><label class="checkbox"><input type="checkbox" id="${id}" data-path="${path}"${value ? ' checked' : ''}> <span>${esc(field.label)}</span></label></div>`;
  }

  const label = `<label for="${id}">${esc(field.label)}${field.optional ? ' <span class="optional">opcional</span>' : ''}</label>`;
  const hint = field.hint ? `<p class="hint" id="${id}-hint">${esc(field.hint)}</p>` : '';
  const describedBy = field.hint ? ` aria-describedby="${id}-hint"` : '';
  if (field.type === 'select') {
    return `<div class="${className}">${label}${selectHtml(field, id, path, value)}${hint}</div>`;
  }
  if (field.type === 'textarea') {
    const examples = examplesButton(field.examples, path, 'Ver frases prontas por profissão');
    return `<div class="${className} field--wide">${label}${textareaHtml(field, id, path, value, describedBy)}${hint}${examples}</div>`;
  }
  const hidden = field.hiddenWhen && item && item[field.hiddenWhen] ? ' hidden' : '';
  return `<div class="${className}"${hidden}>${label}${inputHtml(field, id, path, value, describedBy)}${hint}</div>`;
}

function fieldsSectionHtml(ed, section) {
  const c = doc(ed).resume;
  return `<div class="fields">${section.fields.map(field => fieldHtml(field, `${section.id}.${field.id}`, c[section.id][field.id])).join('')}</div>`;
}

function textSectionHtml(ed, section) {
  const c = doc(ed).resume;
  const id = fieldId(section.id);
  const value = c[section.id];
  const quickLines = section.quickLines
    ? `<div class="quick" aria-label="Sugestões para inserir"><span class="quick__label">Toque para inserir:</span>${section.quickLines
        .map(
          r =>
            `<button type="button" class="chip" data-action="insert-line" data-target="${section.id}" data-text="${esc(r)}">+ ${esc(r.trim())}${r.endsWith(' ') ? '...' : ''}</button>`
        )
        .join('')}</div>`
    : '';
  return (
    `<div class="field field--wide"><label for="${id}">${esc(section.label)}</label>` +
    `<textarea id="${id}" data-path="${section.id}" rows="${section.lines}" placeholder="${esc(section.example)}" aria-describedby="${id}-hint">${esc(value)}</textarea>` +
    `<p class="hint" id="${id}-hint">${esc(section.hint)}${section.max ? ` <span class="count" data-count="${section.id}" data-max="${section.max}"></span>` : ''}</p>` +
    examplesButton(section.examples, section.id, 'Ver exemplos prontos por profissão') +
    quickLines +
    '</div>'
  );
}

function listSectionHtml(ed, section) {
  const items = doc(ed).resume[section.id];
  const cards = items
    .map((item, i) => {
      const title =
        section.itemTitle(item).trim() ||
        `Nova ${section.itemName}`.replace('Nova curso', 'Novo curso').replace('Nova idioma', 'Novo idioma');
      return (
        `<fieldset class="item" data-item="${section.id}.${i}"><legend class="item__title" data-item-title="${section.id}.${i}">${esc(title)}</legend>` +
        '<div class="item__actions">' +
        `<button type="button" class="icon" data-action="move-up" data-list="${section.id}" data-i="${i}" aria-label="Mover para cima"${i === 0 ? ' disabled' : ''}>↑</button>` +
        `<button type="button" class="icon" data-action="move-down" data-list="${section.id}" data-i="${i}" aria-label="Mover para baixo"${i === items.length - 1 ? ' disabled' : ''}>↓</button>` +
        `<button type="button" class="icon icon--danger" data-action="remove" data-list="${section.id}" data-i="${i}" aria-label="Remover ${esc(section.itemName)}">✕</button>` +
        '</div>' +
        `<div class="fields">${section.fields.map(field => fieldHtml(field, `${section.id}.${i}.${field.id}`, item[field.id], item)).join('')}</div>` +
        '</fieldset>'
      );
    })
    .join('');
  const article = ['curso', 'idioma'].includes(section.itemName) ? 'um' : 'uma';
  const other = ['curso', 'idioma'].includes(section.itemName) ? 'outro' : 'outra';
  return `${cards}<button type="button" class="btn-add" data-action="add" data-list="${section.id}">+ Adicionar ${items.length ? other : article} ${esc(section.itemName)}</button>`;
}

function skillSuggestions(ed) {
  const currentSkills = new Set(doc(ed).resume.skills.map(h => h.toLowerCase()));
  let source = COMMON_SKILLS;
  const occupation =
    ed.suggestions && ed.chosenOccupation ? ed.suggestions.occupations.find(p => p.slug === ed.chosenOccupation) : null;
  if (occupation) source = occupation.skills;
  return { list: source.filter(h => !currentSkills.has(h.toLowerCase())).slice(0, 12), occupation };
}

function tagsSectionHtml(ed, section) {
  const skills = doc(ed).resume.skills;
  const { list, occupation } = skillSuggestions(ed);
  return (
    `<ul class="tags" aria-label="Habilidades adicionadas">${skills
      .map(
        (h, i) =>
          `<li><span>${esc(h)}</span>` +
          `<button type="button" data-action="skill-left" data-i="${i}" aria-label="Mover ${esc(h)} para antes"${i === 0 ? ' disabled' : ''}>←</button>` +
          `<button type="button" data-action="skill-remove" data-i="${i}" aria-label="Remover ${esc(h)}">✕</button></li>`
      )
      .join('')}</ul>` +
    '<div class="field field--wide"><label for="new-skill">Adicionar habilidade</label>' +
    `<div class="joined"><input id="new-skill" type="text" placeholder="${esc(section.example)}" autocomplete="off" enterkeyhint="done" maxlength="80"><button type="button" class="btn btn--sm" data-action="skill-add">Adicionar</button></div>` +
    '<p class="hint">Digite uma por vez e toque em Adicionar (ou separe por vírgula).</p></div>' +
    (list.length
      ? `<div class="quick"><span class="quick__label">${occupation ? `Sugestões para ${esc(occupation.name)}:` : 'Toque para inserir:'}</span>${list
          .map(
            h =>
              `<button type="button" class="chip" data-action="skill-suggestion" data-text="${esc(h)}">+ ${esc(h)}</button>`
          )
          .join('')}</div>`
      : '') +
    examplesButton('skills', 'skills', 'Ver habilidades por profissão')
  );
}

export function sectionStatus(ed, section) {
  const c = doc(ed).resume;
  if (section.type === 'fields') {
    const filled = ['name', 'phone', 'email', 'city'].filter(k => c.personal[k].trim()).length;
    return filled === 4 ? 'ok' : filled ? `${filled} de 4` : '';
  }
  if (section.type === 'text') return c[section.id].trim() ? 'ok' : '';
  const n = c[section.id].length;
  return n ? String(n) : '';
}

export function sectionBodyHtml(ed, section) {
  if (section.type === 'fields') return fieldsSectionHtml(ed, section);
  if (section.type === 'text') return textSectionHtml(ed, section);
  if (section.type === 'list') return listSectionHtml(ed, section);
  return tagsSectionHtml(ed, section);
}

export function sectionHtml(ed, section, index) {
  const isOpen = section.id === ed.openSectionId;
  const next = SECTIONS[index + 1];
  const status = sectionStatus(ed, section);
  return (
    `<section class="sec${isOpen ? ' sec--open' : ''}" id="sec-${section.id}" data-section="${section.id}">` +
    `<h2 class="sec__head"><button type="button" class="sec__button" data-action="open-section" data-section="${section.id}" aria-expanded="${isOpen}" aria-controls="body-${section.id}">` +
    `<span class="sec__num">${index + 1}</span><span class="sec__title">${esc(section.title)}</span>` +
    `<span class="sec__status${status === 'ok' ? ' sec__status--ok' : ''}" data-status="${section.id}">${status === 'ok' ? '✓' : esc(status)}</span>` +
    '<span class="sec__arrow" aria-hidden="true"></span></button></h2>' +
    `<div class="sec__body" id="body-${section.id}"${isOpen ? '' : ' hidden'}>` +
    (section.help ? `<p class="sec__help">${esc(section.help)}</p>` : '') +
    `<div data-inner="${section.id}">${isOpen ? sectionBodyHtml(ed, section) : ''}</div>` +
    '<div class="sec__footer">' +
    (next
      ? `<button type="button" class="btn btn--light" data-action="open-section" data-section="${next.id}" data-scroll="1">Próximo: ${esc(next.title)} →</button>`
      : '<button type="button" class="btn" data-action="go-to-tab" data-tab="preview">Ver o currículo pronto →</button>') +
    '</div></div></section>'
  );
}

export function startHtml(ed) {
  if (!isResumeEmpty(doc(ed).resume)) return '';
  return (
    '<div class="start" id="start">' +
    '<p><strong>Comece do seu jeito.</strong> Preencha as seções abaixo ou abra um currículo de exemplo da sua profissão e troque os dados pelos seus.</p>' +
    '<button type="button" class="btn btn--light" data-action="open-ready-example">Começar por um exemplo pronto</button>' +
    '</div>'
  );
}
