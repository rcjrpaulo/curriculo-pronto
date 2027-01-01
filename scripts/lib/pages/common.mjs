// What more than one page family uses: the context (content, frame, shortcuts), the résumé sheet, the cards and
// the lists with a "Copiar" (copy) button.

import { TEMPLATES } from '../../../src/js/model.js';
import { renderResume } from '../../../src/js/render.js';
import { escapeHtml as e, markdownToHtml } from '../markdown.mjs';

export const brDate = iso => iso.split('-').reverse().join('/');

// Résumé rendered inside a scaled "sheet".
export function sheet(resumeDoc, { h = 3, full = false, decorative = false } = {}) {
  const attrs = decorative ? ' aria-hidden="true" inert data-nosnippet' : '';
  return `<div class="sheet" data-sheet="${full ? 'full' : 'cover'}"${attrs}>${renderResume(resumeDoc, { h })}</div>`;
}

// In each template we show the example of a different occupation.
const SHOWCASE = {
  classico: 'auxiliar-administrativo',
  moderno: 'vendedor',
  compacto: 'analista-de-rh',
  'primeiro-emprego': 'jovem-aprendiz',
  executivo: 'contador',
  criativo: 'designer',
};

/** Gathers what the pages need: the content, the site frame and the shortcuts to build each page. */
export function createContext(site, content, templateTexts) {
  const { url } = site;
  const { areas, occupations, situations, guides, pages } = content;
  const bySlug = new Map(occupations.map(p => [p.slug, p]));
  const footerData = { situations, guides };
  const page = p => ({ path: p.path, html: site.page({ ...p, data: footerData }) });
  const md = source => markdownToHtml(source, { resolveLink: u => (u.startsWith('/') ? url(u) : u) });
  const pageText = slug => {
    const p = pages.find(x => x.slug === slug);
    if (!p) throw new Error(`missing the file content/pages/${slug}.md`);
    return p;
  };

  const exampleOf = slug => bySlug.get(slug)?.example || occupations[0].example;

  const templateDoc = templateId => {
    const ex = exampleOf(SHOWCASE[templateId]);
    return { template: templateId, color: ex.color, resume: ex.resume };
  };
  const showcaseOccupation = templateId => bySlug.get(SHOWCASE[templateId]) || occupations[0];
  return {
    site,
    url,
    content,
    templateTexts,
    areas,
    occupations,
    situations,
    guides,
    bySlug,
    page,
    md,
    pageText,
    templateDoc,
    showcaseOccupation,
  };
}

export function templateGrid(ctx, level = 3) {
  const { url, templateDoc, showcaseOccupation } = ctx;
  return `<ul class="templates">${TEMPLATES.map(m => {
    const occupation = showcaseOccupation(m.id);
    return `<li class="template">
  <a class="template__sheet" href="${url(`/modelos-de-curriculo/${m.id}/`)}" aria-label="Ver o modelo ${e(m.name)}">${sheet(templateDoc(m.id), { h: 5, decorative: true })}</a>
  <h${level}><a href="${url(`/modelos-de-curriculo/${m.id}/`)}">${e(m.name)}</a></h${level}>
  <p>${e(m.summary)} <span class="sr-only">Exemplo exibido: ${e(occupation.occupation)}.</span></p>
  <a class="template__use" href="${url(`/criar-curriculo/?modelo=${m.id}`)}">Usar este modelo →</a>
</li>`;
  }).join('')}</ul>`;
}

export const occupationCard = ({ url }, p) =>
  `<li><a class="card" href="${url(`/curriculo-de-${p.slug}/`)}"><strong>Currículo de ${e(p.occupation)}</strong><span>Exemplo pronto, objetivos e habilidades</span></a></li>`;

export const articleCard = ({ url }, a, prefix) =>
  `<li><a class="card" href="${url(`${prefix}${a.slug}/`)}"><strong>${e(a.meta.shortTitle)}</strong><span>${e(a.meta.summary)}</span></a></li>`;

export const copyableList = items =>
  `<ul class="copyable-list">${items.map(t => `<li><span>${e(t)}</span><button type="button" class="btn-copy" data-copy-previous>Copiar</button></li>`).join('')}</ul>`;

export const groupsByArea = ({ areas, occupations }) =>
  areas.map(a => ({ area: a, list: occupations.filter(p => p.area === a.slug) })).filter(g => g.list.length);

/** "Nesta página" (on this page) side table of contents. items: [[id, text]] */
export const tableOfContents = items =>
  `<nav class="box toc" aria-label="Nesta página"><h2>Nesta página</h2><ol>${items.map(([id, text]) => `<li><a href="#${id}">${e(text)}</a></li>`).join('')}</ol></nav>`;

/** Plain text page: title, body and a one-level trail. */
export function simplePage({ page }, { path, title, description, label, body }) {
  return page({
    path,
    title,
    description,
    trail: [[path, label]],
    content: `<div class="container"><header class="page-head"><h1>${e(title)}</h1></header><div class="prose">${body}</div></div>`,
  });
}
