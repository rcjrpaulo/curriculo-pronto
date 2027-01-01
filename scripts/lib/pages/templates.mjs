// Résumé templates: the list and the page of each one.

import { TEMPLATES } from '../../../src/js/model.js';
import { escapeHtml as e } from '../markdown.mjs';
import { sheet, templateGrid } from './common.mjs';

export function templateIndex(ctx) {
  const { page, md, pageText, site } = ctx;
  const t = pageText('modelos-de-curriculo');
  const body = md(t.body);
  return page({
    path: '/modelos-de-curriculo/',
    title: t.meta.title,
    description: t.meta.description,
    trail: [['/modelos-de-curriculo/', 'Modelos de currículo']],
    css: ['/assets/css/resume.css'],
    jsonld: t.meta.questions ? [site.faqJsonld(t.meta.questions)] : [],
    content: `
<div class="container">
  <header class="page-head"><h1>${e(t.meta.title)}</h1><p class="lead">${e(t.meta.summary)}</p></header>
  ${templateGrid(ctx, 2)}
  ${site.adSlot('templates-middle')}
  <div class="prose mt-lg">${body.html}${site.faqHtml(t.meta.questions)}</div>
  ${site.editorCallout()}
</div>`,
  });
}

export function templatePage(ctx, m) {
  const { url, page, templateDoc, showcaseOccupation, templateTexts, site } = ctx;
  const t = templateTexts[m.id];
  const occupation = showcaseOccupation(m.id);
  const others = TEMPLATES.filter(x => x.id !== m.id);
  return page({
    path: `/modelos-de-curriculo/${m.id}/`,
    title: t.title,
    description: t.description,
    trail: [
      ['/modelos-de-curriculo/', 'Modelos de currículo'],
      [`/modelos-de-curriculo/${m.id}/`, m.name],
    ],
    css: ['/assets/css/resume.css'],
    jsonld: [site.faqJsonld(t.questions)],
    content: `
<div class="container">
  <header class="page-head">
    <h1>${e(t.title)}</h1>
    <p class="lead">${e(t.lead)}</p>
    <div class="page-head__actions"><a class="btn btn--large" href="${url(`/criar-curriculo/?modelo=${m.id}`)}">Usar o modelo ${e(m.name)}</a></div>
  </header>
  <div class="two-columns mt-md">
    <div>
      <div class="resume-example">
        <p class="resume-example__notice">Modelo ${e(m.name)} preenchido com um exemplo fictício de ${e(occupation.occupation.toLowerCase())}. No editor você troca a cor e os dados.</p>
        ${sheet(templateDoc(m.id), { h: 3, full: true })}
        <div class="resume-example__actions">
          <a class="btn" href="${url(`/criar-curriculo/?modelo=${m.id}`)}">Começar em branco com este modelo</a>
          <a class="btn btn--light" href="${url(`/criar-curriculo/?exemplo=${occupation.slug}&modelo=${m.id}`)}">Abrir este exemplo no editor</a>
        </div>
      </div>
      <div class="prose">
        ${t.text.map(paragraph => `<p>${e(paragraph)}</p>`).join('')}
        <h2>Para quem o modelo ${e(m.name)} funciona melhor</h2>
        <ul>${t.recommended.map(i => `<li>${e(i)}</li>`).join('')}</ul>
        <h2>Quando escolher outro modelo</h2>
        <ul>${t.avoid.map(i => `<li>${e(i)}</li>`).join('')}</ul>
        ${site.adSlot('template-middle')}
        ${site.faqHtml(t.questions)}
      </div>
    </div>
    <aside class="sidebar">
      <div class="box"><h2>Outros modelos</h2><ul>${others.map(o => `<li><a href="${url(`/modelos-de-curriculo/${o.id}/`)}">${e(o.name)}</a>: ${e(o.summary)}</li>`).join('')}</ul></div>
      <div class="box box--featured"><h2>Todos são gratuitos</h2><p>Dá para trocar de modelo a qualquer momento no editor, sem perder o que já foi digitado.</p><a class="btn btn--sm" href="${url('/criar-curriculo/')}">Abrir o editor</a></div>
    </aside>
  </div>
</div>`,
  });
}
