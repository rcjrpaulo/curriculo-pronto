// Markdown articles: situations (at the root) and guides (/guias/...), and the two lists.

import { TEMPLATES } from '../../../src/js/model.js';
import { escapeHtml as e } from '../markdown.mjs';
import { articleCard, brDate, sheet, tableOfContents } from './common.mjs';

/** The next four articles of the list, wrapping around at the end: each page points to different ones. */
function neighbors(list, article) {
  const position = list.findIndex(x => x.slug === article.slug);
  return [...list.slice(position + 1), ...list.slice(0, position)].slice(0, 4);
}

function articleExample(ctx, occupation, template) {
  const { url } = ctx;
  return `<section><h2 id="exemplo-de-curriculo">Exemplo de currículo: ${e(occupation.occupation.toLowerCase())}</h2>
<div class="resume-example">
  <p class="resume-example__notice">Exemplo fictício, para servir de referência.</p>
  ${sheet(template ? { ...occupation.example, template } : occupation.example, { h: 3, full: true })}
  <div class="resume-example__actions">
    <a class="btn" href="${url(`/criar-curriculo/?exemplo=${occupation.slug}${template ? `&modelo=${template}` : ''}`)}">Usar este exemplo</a>
    <a class="btn btn--light" href="${url(`/curriculo-de-${occupation.slug}/`)}">Ver a página de ${e(occupation.occupation.toLowerCase())}</a>
  </div>
</div></section>`;
}

export function articlePage(ctx, article) {
  const { url, situations, guides, bySlug, page, md, site } = ctx;
  const isGuide = article.type === 'guide';
  const path = isGuide ? `/guias/${article.slug}/` : `/${article.slug}/`;
  const m = article.meta;
  const body = md(article.body);
  const h2 = body.headings.filter(t => t.level === 2);
  const occupation = m.example ? bySlug.get(m.example) : null;
  const prefix = isGuide ? '/guias/' : '/';
  const jsonld = [site.articleJsonld({ title: m.title, description: m.description, path, updatedAt: m.updatedAt })];
  if (m.questions?.length) jsonld.push(site.faqJsonld(m.questions));
  return page({
    path,
    title: m.seoTitle || m.title,
    description: m.description,
    ogType: 'article',
    trail: [isGuide ? ['/guias/', 'Guias'] : ['/curriculo-para-cada-situacao/', 'Situações'], [path, m.shortTitle]],
    css: occupation ? ['/assets/css/resume.css'] : [],
    jsonld,
    content: `
<div class="container">
  <header class="page-head">
    <h1>${e(m.title)}</h1>
    <p class="lead">${e(m.summary)}</p>
    <p class="page-meta">Por Equipe ${e(site.name)} · Atualizado em ${brDate(m.updatedAt)}</p>
  </header>
  <div class="two-columns mt-md">
    <article>
      <div class="prose">${body.html}</div>
      ${site.adSlot('article-middle')}
      ${occupation ? articleExample(ctx, occupation, m.template) : ''}
      <div class="prose">
        ${site.faqHtml(m.questions)}
        ${site.sourcesHtml(m.sources)}
        ${site.affiliates()}
      </div>
      ${site.editorCallout(m.template ? `Comece pelo modelo ${TEMPLATES.find(x => x.id === m.template).name}` : 'Coloque em prática agora', 'O editor é gratuito, não pede cadastro e guarda tudo só no seu aparelho.', m.template ? `/criar-curriculo/?modelo=${m.template}` : '/criar-curriculo/')}
    </article>
    <aside class="sidebar">
      ${tableOfContents(h2.map(t => [t.id, t.text]))}
      <div class="box"><h2>${isGuide ? 'Outros guias' : 'Outras situações'}</h2><ul>${neighbors(
        isGuide ? guides : situations,
        article
      )
        .map(v => `<li><a href="${url(`${prefix}${v.slug}/`)}">${e(v.meta.shortTitle)}</a></li>`)
        .join('')}</ul></div>
      <div class="box box--featured"><h2>Criar currículo grátis</h2><p>Sem cadastro e sem cobrança para baixar o PDF.</p><a class="btn btn--sm" href="${url('/criar-curriculo/')}">Abrir o editor</a></div>
    </aside>
  </div>
</div>`,
  });
}

export function articleIndex(ctx, type) {
  const { situations, guides, page, md, pageText, site } = ctx;
  const isGuide = type === 'guide';
  const t = pageText(isGuide ? 'guias' : 'curriculo-para-cada-situacao');
  const path = isGuide ? '/guias/' : '/curriculo-para-cada-situacao/';
  const list = isGuide ? guides : situations;
  const prefix = isGuide ? '/guias/' : '/';
  return page({
    path,
    title: t.meta.title,
    description: t.meta.description,
    trail: [[path, t.meta.shortTitle]],
    content: `
<div class="container">
  <header class="page-head"><h1>${e(t.meta.title)}</h1><p class="lead">${e(t.meta.summary)}</p></header>
  <ul class="cards mt-md">${list.map(a => articleCard(ctx, a, prefix)).join('')}</ul>
  <div class="prose mt-lg">${md(t.body).html}</div>
  ${site.editorCallout()}
</div>`,
  });
}
