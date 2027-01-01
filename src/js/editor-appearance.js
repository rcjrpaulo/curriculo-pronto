// Résumé appearance: template, color and photo.

import { COLORS, TEMPLATES, isValidColor } from './model.js';
import { esc } from './render.js';
import { $, $$, notify, doc } from './editor-core.js';
import { touch } from './editor-preview.js';

export function renderAppearance(ed) {
  const d = doc(ed);
  ed.el.templates.innerHTML = TEMPLATES.map(
    m =>
      `<button type="button" class="template-option${m.id === d.template ? ' template-option--active' : ''}" data-action="template" data-template="${m.id}" aria-pressed="${m.id === d.template}" title="${esc(m.summary)}">` +
      `<span class="mini mini--${m.id}" aria-hidden="true"><i></i><i></i><i></i></span>${esc(m.name)}</button>`
  ).join('');
  const isCustom = !COLORS.some(c => c.hex === d.color);
  ed.el.colors.innerHTML =
    COLORS.map(
      c =>
        `<button type="button" class="color-option${c.hex === d.color ? ' color-option--active' : ''}" data-action="color" data-color="${c.hex}" data-swatch="${c.hex}" aria-label="Cor ${esc(c.name)}" aria-pressed="${c.hex === d.color}" title="${esc(c.name)}"></button>`
    ).join('') +
    `<label class="color-option color-option--custom${isCustom ? ' color-option--active' : ''}" data-swatch="${isCustom ? esc(d.color) : 'transparent'}" title="Escolher outra cor"><span class="sr-only">Escolher outra cor</span><input type="color" id="custom-color" value="${esc(d.color)}"></label>`;
  for (const swatch of $$('[data-swatch]', ed.el.colors)) {
    const color = swatch.dataset.swatch;
    if (color === 'transparent' || isValidColor(color)) swatch.style.setProperty('--swatch', color);
  }
  const template = TEMPLATES.find(m => m.id === d.template);
  ed.el.photo.innerHTML = d.photo
    ? `<img src="${esc(d.photo)}" alt="" width="36" height="36"><button type="button" class="link" data-action="photo-choose">Trocar foto</button><button type="button" class="link link--danger" data-action="photo-remove">Remover</button>` +
      (template.photo ? '' : '<span class="photo-note">O modelo ' + esc(template.name) + ' não mostra foto.</span>')
    : `<button type="button" class="link" data-action="photo-choose">+ Adicionar foto (opcional)</button>${template.photo ? '' : '<span class="photo-note">O modelo ' + esc(template.name) + ' não mostra foto.</span>'}`;
}

export function chooseTemplate(ed, template) {
  if (!TEMPLATES.some(m => m.id === template)) return;
  doc(ed).template = template;
  renderAppearance(ed);
  touch(ed);
}

export function chooseColor(ed, color) {
  if (!isValidColor(color)) return;
  doc(ed).color = color;
  renderAppearance(ed);
  touch(ed);
}

/** Custom color: changes only the swatch, because redrawing the buttons would close the open color picker. */
export function chooseCustomColor(ed, field) {
  if (!isValidColor(field.value)) return;
  doc(ed).color = field.value.toLowerCase();
  const custom = field.closest('.color-option');
  $$('.color-option', ed.el.colors).forEach(b => b.classList.toggle('color-option--active', b === custom));
  custom.style.setProperty('--swatch', doc(ed).color);
  touch(ed);
}

export function removePhoto(ed) {
  doc(ed).photo = '';
  renderAppearance(ed);
  touch(ed);
}

// The photo is reduced in the browser itself (square, 400 px) before being stored.
function readPhoto(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('Escolha um arquivo de imagem (JPG ou PNG).'));
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const side = Math.min(img.naturalWidth, img.naturalHeight);
      const size = Math.min(400, side);
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, size, size);
      // crops a square, slightly above the center (where the face usually is in portrait photos)
      const sx = (img.naturalWidth - side) / 2;
      const sy = Math.max(0, (img.naturalHeight - side) * 0.3);
      ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.86));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Não consegui abrir essa imagem. Tente outra foto.'));
    };
    img.src = url;
  });
}

export function setupPhoto(ed) {
  $('#photo-file').addEventListener('change', async ev => {
    const file = ev.target.files[0];
    ev.target.value = '';
    if (!file) return;
    try {
      doc(ed).photo = await readPhoto(file);
      renderAppearance(ed);
      touch(ed);
      const template = TEMPLATES.find(m => m.id === doc(ed).template);
      notify(
        ed,
        template.photo
          ? 'Foto adicionada. Ela fica só neste aparelho.'
          : `Foto guardada, mas o modelo ${template.name} não mostra foto.`
      );
    } catch (e) {
      notify(ed, e.message);
    }
  });
}
