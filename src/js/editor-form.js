// Form: draws the sections, writes what the person types into the résumé and takes care of the lists.

import { isResumeEmpty, emptyItem } from './model.js';
import { SECTIONS, maskDate, maskPhone } from './editor-fields.js';
import { startHtml, sectionBodyHtml, sectionHtml, fieldId, sectionStatus } from './editor-html.js';
import { $, $$, notify, doc, keepForUndo } from './editor-core.js';
import { goToTab, touch } from './editor-preview.js';

export function renderForm(ed) {
  ed.el.form.innerHTML = startHtml(ed) + SECTIONS.map((section, i) => sectionHtml(ed, section, i)).join('');
  updateCounts(ed);
}

export function renderSectionBody(ed, sectionId) {
  const section = SECTIONS.find(s => s.id === sectionId);
  const target = $(`[data-inner="${sectionId}"]`, ed.el.form);
  if (section && target) target.innerHTML = sectionBodyHtml(ed, section);
  updateStatuses(ed);
  updateCounts(ed);
}

export function updateStatuses(ed) {
  for (const section of SECTIONS) {
    const target = $(`[data-status="${section.id}"]`, ed.el.form);
    if (!target) continue;
    const s = sectionStatus(ed, section);
    target.textContent = s === 'ok' ? '✓' : s;
    target.classList.toggle('sec__status--ok', s === 'ok');
  }
  const start = $('#start', ed.el.form);
  if (start && !isResumeEmpty(doc(ed).resume)) start.remove();
}

export function updateCounts(ed) {
  for (const target of $$('[data-count]', ed.el.form)) {
    const n = doc(ed).resume[target.dataset.count].length;
    const max = Number(target.dataset.max);
    target.textContent = n ? `${n}/${max}` : '';
    target.classList.toggle('count--over', n > max);
  }
}

export function openSection(ed, id, scroll = false) {
  if (ed.openSectionId === id && !scroll) {
    ed.openSectionId = '';
  } else {
    ed.openSectionId = id;
  }
  renderForm(ed);
  if (ed.openSectionId && scroll) {
    const target = $(`#sec-${id}`);
    if (target) target.scrollIntoView({ block: 'start', behavior: 'smooth' });
    const first = $(`#body-${id} input, #body-${id} textarea`);
    if (first && window.matchMedia('(min-width: 1000px)').matches) first.focus({ preventScroll: true });
  }
}

// "experiences.0.jobTitle" -> object and key to change. Only walks through own properties, so a path like
// "__proto__.x" leads nowhere.
export function resolvePath(ed, path) {
  const parts = String(path || '').split('.');
  let target = doc(ed).resume;
  for (let i = 0; i < parts.length - 1; i++) {
    if (target === null || typeof target !== 'object' || !Object.hasOwn(target, parts[i]))
      return { target: null, key: '', parts };
    target = target[parts[i]];
  }
  const key = parts[parts.length - 1];
  if (target === null || typeof target !== 'object' || !Object.hasOwn(target, key))
    return { target: null, key: '', parts };
  return { target, key, parts };
}

/** Checkbox: "Trabalho aqui atualmente" (I currently work here) also clears and hides the end date. */
function readCheckbox(field, { target, key, parts }) {
  target[key] = field.checked;
  if (key !== 'current') return;
  if (field.checked) target.end = '';
  const endField = $(`#${fieldId(`${parts[0]}.${parts[1]}.end`)}`);
  if (endField) {
    endField.value = '';
    endField.closest('.field').hidden = field.checked;
  }
}

/** The mask only acts with the cursor at the end: fixing the middle of the text must not scramble the field. */
function readText(field) {
  const value = field.value;
  const atEnd = field.selectionStart === null || field.selectionStart === value.length;
  if (!field.dataset.mask || !atEnd) return value;
  const masked = field.dataset.mask === 'date' ? maskDate(value) : maskPhone(value);
  if (masked !== value) field.value = masked;
  return masked;
}

function handleInput(ed, field) {
  const path = field.dataset && field.dataset.path;
  if (!path) return;
  const resolved = resolvePath(ed, path);
  const { target, key, parts } = resolved;
  if (!target) return;

  if (field.type === 'checkbox') readCheckbox(field, resolved);
  else target[key] = readText(field);

  if (parts.length === 3) {
    const section = SECTIONS.find(s => s.id === parts[0]);
    const title = $(`[data-item-title="${parts[0]}.${parts[1]}"]`, ed.el.form);
    if (section && title) title.textContent = section.itemTitle(target).trim() || title.textContent;
  }
  updateStatuses(ed);
  updateCounts(ed);
  touch(ed);
}

export function setupForm(ed) {
  // The form is never submitted: everything stays in the browser.
  ed.el.form.addEventListener('submit', ev => ev.preventDefault());
  ed.el.form.addEventListener('input', ev => handleInput(ed, ev.target));
  ed.el.form.addEventListener('keydown', ev => {
    if (ev.target.id === 'new-skill' && (ev.key === 'Enter' || ev.key === ',')) {
      ev.preventDefault();
      addSkills(ed, ev.target.value);
    }
  });
}

export function goToField(ed, section, index) {
  goToTab(ed, 'form');
  ed.openSectionId = section;
  renderForm(ed);
  const target =
    index !== '' && index !== undefined ? $(`[data-item="${section}.${index}"]`, ed.el.form) : $(`#sec-${section}`);
  if (target) {
    target.scrollIntoView({ block: 'start', behavior: 'smooth' });
    const field = $('input, textarea, select', target.matches('.sec') ? $('.sec__body', target) : target);
    if (field) field.focus({ preventScroll: true });
  }
}

// ----- lists (experiences, courses, languages...) -----

function move(list, from, to) {
  if (to < 0 || to >= list.length) return;
  const [item] = list.splice(from, 1);
  list.splice(to, 0, item);
}

export function addItem(ed, list) {
  const items = doc(ed).resume[list];
  items.push(emptyItem[list]());
  renderSectionBody(ed, list);
  touch(ed);
  const isNew = $(`[data-item="${list}.${items.length - 1}"] input`, ed.el.form);
  if (isNew) isNew.focus();
}

export function removeItem(ed, list, i) {
  keepForUndo(ed);
  doc(ed).resume[list].splice(i, 1);
  renderSectionBody(ed, list);
  touch(ed);
  notify(ed, 'Item removido.', true);
}

/**
 * action: 'move-up' or 'move-down'. The focus follows the item, so it can be moved several times with the
 * keyboard.
 */
export function moveItem(ed, action, list, i) {
  const destination = action === 'move-up' ? i - 1 : i + 1;
  move(doc(ed).resume[list], i, destination);
  renderSectionBody(ed, list);
  touch(ed);
  const same = $(`[data-action="${action}"][data-list="${list}"][data-i="${destination}"]`, ed.el.form);
  const fallback = $(`[data-item="${list}.${destination}"] .icon:not([disabled])`, ed.el.form);
  (same && !same.disabled ? same : fallback)?.focus();
}

// ----- skills and ready-made lines -----

export function addSkills(ed, text) {
  const added = String(text)
    .split(/[,;\n]/)
    .map(t => t.trim())
    .filter(Boolean);
  if (added.length === 0) return;
  const skills = doc(ed).resume.skills;
  for (const h of added) {
    if (skills.length >= 40) break;
    if (!skills.some(x => x.toLowerCase() === h.toLowerCase())) skills.push(h.slice(0, 80));
  }
  renderSectionBody(ed, 'skills');
  touch(ed);
  const field = $('#new-skill');
  if (field) field.focus();
}

export function removeSkill(ed, i) {
  keepForUndo(ed);
  doc(ed).resume.skills.splice(i, 1);
  renderSectionBody(ed, 'skills');
  touch(ed);
  notify(ed, 'Habilidade removida.', true);
}

export function moveSkillEarlier(ed, i) {
  move(doc(ed).resume.skills, i, i - 1);
  renderSectionBody(ed, 'skills');
  touch(ed);
}

/** Appends a line to the end of a text that may already have others. */
export function withLine(text, line) {
  const current = text.replace(/\s+$/, '');
  return (current ? `${current}\n` : '') + line;
}

export function insertLine(ed, section, line) {
  const c = doc(ed).resume;
  c[section] = withLine(c[section], line);
  renderSectionBody(ed, section);
  touch(ed);
  const field = $(`#${fieldId(section)}`);
  if (field) {
    field.focus();
    field.setSelectionRange(field.value.length, field.value.length);
  }
}
