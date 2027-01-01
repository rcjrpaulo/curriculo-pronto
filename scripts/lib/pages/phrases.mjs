// Objectives, summary and skills: Markdown text plus the lists built from the occupations.

import { escapeHtml as e } from '../markdown.mjs';
import { brDate, groupsByArea, copyableList, tableOfContents } from './common.mjs';

function pageWithLists(ctx, { slug, path, generated, extraTocItems = [] }) {
  const { url, page, md, pageText, site } = ctx;
  const t = pageText(slug);
  const body = md(t.body);
  const jsonld = [
    site.articleJsonld({
      title: t.meta.title,
      description: t.meta.description,
      path,
      updatedAt: t.meta.updatedAt,
    }),
  ];
  if (t.meta.questions?.length) jsonld.push(site.faqJsonld(t.meta.questions));
  const h2 = [...body.headings.filter(x => x.level === 2), ...extraTocItems];
  return page({
    path,
    title: t.meta.seoTitle || t.meta.title,
    description: t.meta.description,
    ogType: 'article',
    trail: [[path, t.meta.shortTitle]],
    jsonld,
    content: `
<div class="container">
  <header class="page-head"><h1>${e(t.meta.title)}</h1><p class="lead">${e(t.meta.summary)}</p>
  <p class="page-meta">Por Equipe ${e(site.name)} · Atualizado em ${brDate(t.meta.updatedAt)}</p></header>
  <div class="two-columns mt-md">
    <article>
      <div class="prose">${body.html}</div>
      ${site.adSlot('list-middle')}
      <div class="prose">${generated}${site.faqHtml(t.meta.questions)}${site.affiliates()}</div>
      ${site.editorCallout('Use no seu currículo', 'No editor, estas frases aparecem por profissão e entram com um toque.')}
    </article>
    <aside class="sidebar">
      ${tableOfContents(h2.map(x => [x.id, x.text]))}
      <div class="box"><h2>Relacionado</h2><ul>
        <li><a href="${url('/objetivo-para-curriculo/')}">Objetivo para currículo</a></li>
        <li><a href="${url('/resumo-profissional/')}">Resumo profissional</a></li>
        <li><a href="${url('/habilidades-para-curriculo/')}">Habilidades para currículo</a></li>
        <li><a href="${url('/exemplos-de-curriculo/')}">Exemplos por profissão</a></li>
      </ul></div>
    </aside>
  </div>
</div>`,
  });
}

export function objectivesPage(ctx) {
  const { url } = ctx;
  const groups = groupsByArea(ctx);
  const generated =
    '<h2 id="exemplos-por-area">Exemplos de objetivo por área</h2><p>Dois exemplos de cada área. Na página da área há todos, separados por profissão.</p>' +
    groups
      .map(g => {
        const samples = g.list.slice(0, 2).map(p => p.objectives[0]);
        return `<h3 id="area-${g.area.slug}">${e(g.area.name)}</h3>${copyableList(samples)}<p><a href="${url(`/objetivo-para-curriculo/${g.area.slug}/`)}">Ver todos os objetivos de ${e(g.area.shortName)} →</a></p>`;
      })
      .join('');
  return pageWithLists(ctx, {
    slug: 'objetivo-para-curriculo',
    path: '/objetivo-para-curriculo/',
    generated,
    extraTocItems: [{ id: 'exemplos-por-area', text: 'Exemplos por área' }],
  });
}

export function areaObjectivesPage(ctx, area) {
  const { url, areas, occupations, page, site, content } = ctx;
  const list = occupations.filter(p => p.area === area.slug);
  const path = `/objetivo-para-curriculo/${area.slug}/`;
  const total = list.reduce((s, p) => s + p.objectives.length, 0);
  const title = `Objetivo para currículo: ${total} exemplos para ${area.shortName}`;
  const description = `${total} exemplos de objetivo para currículo em ${area.shortName}: ${list
    .slice(0, 4)
    .map(p => p.occupation.toLowerCase())
    .join(', ')} e mais. Copie e adapte.`.slice(0, 165);
  const others = areas.filter(a => a.slug !== area.slug && occupations.some(p => p.area === a.slug));
  return page({
    path,
    title,
    description,
    ogType: 'article',
    trail: [
      ['/objetivo-para-curriculo/', 'Objetivo para currículo'],
      [path, area.name],
    ],
    jsonld: [site.articleJsonld({ title, description, path, updatedAt: content.contentDate })],
    content: `
<div class="container">
  <header class="page-head"><h1>Objetivo para currículo: exemplos para ${e(area.shortName)}</h1><p class="lead">${e(area.intro)}</p></header>
  <div class="two-columns mt-md">
    <article>
      <div class="prose">
      ${list
        .map(
          p =>
            `<h2 id="${p.slug}">Objetivo para currículo de ${e(p.occupation.toLowerCase())}</h2>${copyableList(p.objectives)}<p>Veja o <a href="${url(`/curriculo-de-${p.slug}/`)}">exemplo completo de currículo de ${e(p.occupation.toLowerCase())}</a>.</p>`
        )
        .join('')}
      ${site.adSlot('objective-area-middle')}
      <h2 id="como-adaptar">Como adaptar um objetivo pronto</h2>
      <ol>
        <li>Troque o cargo pelo nome exato que aparece no anúncio da vaga.</li>
        <li>Mantenha só um diferencial, o que tem mais a ver com aquela vaga: tempo de experiência, especialidade, turno ou curso.</li>
        <li>Corte adjetivos. Se a frase continuar fazendo sentido sem a palavra, ela não precisava estar ali.</li>
        <li>Confira se cabe em duas linhas no currículo. Mais do que isso já é resumo profissional.</li>
      </ol>
      <p>Para entender a lógica por trás, leia <a href="${url('/objetivo-para-curriculo/')}">como escrever o objetivo do currículo</a>.</p>
      </div>
      ${site.editorCallout('Use no seu currículo', 'No editor, os objetivos aparecem por profissão e entram com um toque.')}
    </article>
    <aside class="sidebar">
      ${tableOfContents(list.map(p => [p.slug, p.occupation]))}
      <div class="box"><h2>Outras áreas</h2><ul>${others.map(a => `<li><a href="${url(`/objetivo-para-curriculo/${a.slug}/`)}">${e(a.name)}</a></li>`).join('')}</ul></div>
    </aside>
  </div>
</div>`,
  });
}

export function summariesPage(ctx) {
  const { url } = ctx;
  const generated =
    '<h2 id="exemplos-por-profissao">Exemplos de resumo profissional por profissão</h2><p>Um exemplo de cada profissão, para adaptar. Na página de cada profissão há mais versões, inclusive para quem está começando.</p>' +
    groupsByArea(ctx)
      .map(
        g =>
          `<h3 id="area-${g.area.slug}">${e(g.area.name)}</h3>` +
          g.list
            .map(
              p =>
                `<figure class="example"><figcaption><a href="${url(`/curriculo-de-${p.slug}/`)}">${e(p.occupation)}</a></figcaption><div class="example__text"><p>${e(p.summaries[0])}</p></div><button type="button" class="btn-copy" data-copy-previous>Copiar</button></figure>`
            )
            .join('')
      )
      .join('');
  return pageWithLists(ctx, {
    slug: 'resumo-profissional',
    path: '/resumo-profissional/',
    generated,
    extraTocItems: [{ id: 'exemplos-por-profissao', text: 'Exemplos por profissão' }],
  });
}

export function skillsPage(ctx) {
  const { url, occupations } = ctx;
  const count = new Map();
  for (const p of occupations) for (const h of p.softSkills) count.set(h, (count.get(h) || 0) + 1);
  const common = [...count.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'))
    .slice(0, 24)
    .map(([h]) => h);
  const generated =
    '<h2 id="comportamentais-mais-pedidas">Habilidades comportamentais mais citadas</h2><p>As que mais aparecem nas profissões deste site. Escolha três ou quatro que você consegue provar com um exemplo.</p>' +
    `<ul class="tag-list">${common.map(h => `<li>${e(h)}</li>`).join('')}</ul>` +
    '<h2 id="tecnicas-por-profissao">Habilidades técnicas por profissão</h2><p>Use as palavras que aparecem no anúncio da vaga quando elas descreverem algo que você sabe fazer.</p>' +
    groupsByArea(ctx)
      .map(
        g =>
          `<h3 id="area-${g.area.slug}">${e(g.area.name)}</h3>` +
          g.list
            .map(
              p =>
                `<p><strong><a href="${url(`/curriculo-de-${p.slug}/`)}">${e(p.occupation)}</a></strong></p><ul class="tag-list">${p.technicalSkills.map(h => `<li>${e(h)}</li>`).join('')}</ul>`
            )
            .join('')
      )
      .join('');
  return pageWithLists(ctx, {
    slug: 'habilidades-para-curriculo',
    path: '/habilidades-para-curriculo/',
    generated,
    extraTocItems: [
      { id: 'comportamentais-mais-pedidas', text: 'Comportamentais mais citadas' },
      { id: 'tecnicas-por-profissao', text: 'Técnicas por profissão' },
    ],
  });
}
