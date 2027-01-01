// Turns the résumé data into HTML. It is the same code in the editor (browser) and in the build (Node), so the
// example shown on the pages is identical to what the editor produces.
// The text comes out as real text (no images), so that the PDF is selectable and readable by an ATS.

import { TEMPLATE_IDS, isValidColor, isValidPhoto, normalizeResume } from './model.js';
import { createParts, esc, safeUrl } from './render-parts.js';

export { esc, safeUrl };

function createContext(resumeDoc, options) {
  const h = Math.min(Math.max(Number(options.h) || 2, 1), 4);
  return {
    template: TEMPLATE_IDS.includes(resumeDoc.template) ? resumeDoc.template : 'classico',
    color: isValidColor(resumeDoc.color) ? resumeDoc.color : '#1f4e79',
    blocks: createParts({
      c: normalizeResume(resumeDoc.resume),
      photo: isValidPhoto(resumeDoc.photo) ? resumeDoc.photo : '',
      draft: options.draft === true,
      h,
    }),
  };
}

const LAYOUTS = {
  classico(b) {
    return (
      `<header class="cv-top">${b.name()}${b.jobTitle()}${b.contactLine(' | ')}</header>` +
      b.emptyHint() +
      b.objective() +
      b.summary() +
      b.experiences() +
      b.education() +
      b.courses('Cursos e certificações') +
      b.languages() +
      b.skills() +
      b.additional()
    );
  },
  moderno(b) {
    return (
      // The body comes first in the HTML so that the name is the first thing in the PDF; the grid puts the
      // column on the left.
      `<div class="cv-body"><header class="cv-top">${b.name()}${b.jobTitle()}</header>` +
      b.emptyHint() +
      b.objective() +
      b.summary('Perfil') +
      b.experiences('Experiência') +
      b.education() +
      b.courses() +
      b.additional() +
      '</div>' +
      `<div class="cv-side">${b.photo()}${b.section('contact', 'Contato', b.contactList(true))}${b.skills()}${b.languages()}</div>`
    );
  },
  compacto(b) {
    return (
      `<header class="cv-top"><div class="cv-top__id">${b.name()}${b.jobTitle()}</div>${b.contactList(false)}</header>` +
      b.emptyHint() +
      b.objective() +
      b.summary('Resumo') +
      b.experiences('Experiência') +
      b.education() +
      b.courses() +
      b.skills() +
      b.languages() +
      b.additional('Adicionais')
    );
  },
  'primeiro-emprego'(b) {
    return (
      `<header class="cv-top">${b.photo()}<div class="cv-top__id">${b.name()}${b.jobTitle()}${b.contactLine(' · ')}</div></header>` +
      b.emptyHint() +
      b.objective() +
      b.summary('Sobre mim') +
      b.education('Formação escolar') +
      b.courses('Cursos e certificados') +
      b.skills('O que eu sei fazer') +
      b.languages() +
      b.experiences('Experiências e atividades') +
      b.additional()
    );
  },
  executivo(b) {
    return (
      `<header class="cv-top">${b.name()}${b.jobTitle()}${b.contactLine(' • ')}</header>` +
      b.emptyHint() +
      b.summary('Perfil profissional') +
      b.objective() +
      b.experiences('Experiência profissional') +
      b.education('Formação acadêmica') +
      b.courses('Formação complementar') +
      b.skills('Competências') +
      b.languages() +
      b.additional()
    );
  },
  criativo(b) {
    return (
      `<header class="cv-top">${b.photo()}<div class="cv-top__id">${b.name()}${b.jobTitle()}${b.contactLine(' · ')}</div></header>` +
      '<div class="cv-columns">' +
      `<div class="cv-body">${b.emptyHint()}${b.summary('Sobre mim')}${b.experiences('Experiência')}${b.education()}</div>` +
      `<div class="cv-side">${b.objective()}${b.skills()}${b.languages()}${b.courses()}${b.additional('Mais informações')}</div>` +
      '</div>'
    );
  },
};

// document: { template, color, photo, resume }
// options: { h: heading level of the name (default 2), draft: shows support texts when empty }
export function renderResume(resumeDoc, options = {}) {
  const ctx = createContext(resumeDoc || {}, options);
  const inner = LAYOUTS[ctx.template](ctx.blocks);
  // The color goes in data-color (and not in style="") so that the page works with a security policy (CSP) that
  // forbids inline styles. Whoever inserts the HTML calls applyColors().
  return `<article class="cv cv--${ctx.template}" data-color="${ctx.color}" lang="pt-BR">${inner}</article>`;
}

// Suggested file name: "Curriculo-Maria-Souza"
export function fileName(resumeDoc, prefix = 'Curriculo') {
  const name = String(resumeDoc?.resume?.personal?.name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9 ]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 4)
    .join('-');
  return name ? `${prefix}-${name}` : prefix;
}

// Applies the highlight color of each résumé inside "root" (in the browser).
export function applyColors(root) {
  const targets =
    root.matches && root.matches('.cv[data-color]') ? [root] : Array.from(root.querySelectorAll('.cv[data-color]'));
  for (const cv of targets) {
    const color = cv.getAttribute('data-color');
    if (isValidColor(color)) cv.style.setProperty('--color', color);
  }
}
