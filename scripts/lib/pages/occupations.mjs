// "Currículo de <occupation>" and the list of all the occupations.

import { TEMPLATES } from '../../../src/js/model.js';
import { escapeHtml as e } from '../markdown.mjs';
import { occupationCard, sheet, copyableList, tableOfContents } from './common.mjs';

function example(ctx, p, lowerName) {
  const { url } = ctx;
  const template = TEMPLATES.find(m => m.id === p.example.template);
  return `<section>
        <h2 id="exemplo" class="mt-0">Exemplo de currículo de ${e(lowerName)}</h2>
        <div class="resume-example">
          <p class="resume-example__notice">Exemplo fictício: a pessoa, as empresas e os números foram inventados para servir de referência. Modelo ${e(template.name)}.</p>
          ${sheet(p.example, { h: 3, full: true })}
          <div class="resume-example__actions">
            <a class="btn" href="${url(`/criar-curriculo/?exemplo=${p.slug}`)}">Usar este exemplo</a>
            <a class="btn btn--light" href="${url('/modelos-de-curriculo/')}">Ver outros modelos</a>
          </div>
        </div>
      </section>`;
}

function texts(ctx, p, lowerName) {
  const { url, areas, site } = ctx;
  const area = areas.find(a => a.slug === p.area);
  return `<div class="prose">
        <h2 id="recrutador">O que o recrutador procura em um currículo de ${e(lowerName)}</h2>
        <ul>${p.recruiter.map(i => `<li>${e(i)}</li>`).join('')}</ul>

        <h2 id="objetivos">Objetivos prontos para currículo de ${e(lowerName)}</h2>
        <p>Escolha o que mais parece com a sua situação e troque os detalhes. O objetivo deve mudar a cada vaga.</p>
        ${copyableList(p.objectives)}
        <p>Mais opções em <a href="${url(`/objetivo-para-curriculo/${p.area}/`)}">objetivos para ${e(area.shortName)}</a>.</p>

        ${site.adSlot('occupation-middle')}

        <h2 id="resumo">Resumo profissional de ${e(lowerName)}</h2>
        <p>O resumo vai logo depois do objetivo e precisa ser verdadeiro para você. Use como ponto de partida.</p>
        ${copyableList(p.summaries)}

        <h2 id="habilidades">Habilidades para currículo de ${e(lowerName)}</h2>
        <h3>Técnicas</h3>
        <ul class="tag-list">${p.technicalSkills.map(h => `<li>${e(h)}</li>`).join('')}</ul>
        <h3>Comportamentais</h3>
        <ul class="tag-list">${p.softSkills.map(h => `<li>${e(h)}</li>`).join('')}</ul>
        <p>Liste só o que você consegue comprovar em uma conversa. De 6 a 10 itens é o bastante.</p>

        <h2 id="realizacoes">Verbos e realizações típicas</h2>
        <p>Comece cada linha da experiência por um verbo de ação:</p>
        <ul class="tag-list">${p.verbs.map(v => `<li>${e(v)}</li>`).join('')}</ul>
        <p>Exemplos de como transformar tarefa em resultado. Os números são ilustrativos: use os seus.</p>
        <ul>${p.achievements.map(r => `<li>${e(r)}</li>`).join('')}</ul>

        <h2 id="erros">Erros comuns no currículo de ${e(lowerName)}</h2>
        <ul>${p.mistakes.map(r => `<li>${e(r)}</li>`).join('')}</ul>

        ${site.faqHtml(p.questions)}
        ${site.sourcesHtml(p.sources)}
        ${site.affiliates()}
      </div>`;
}

function sidebar(ctx, p, lowerName) {
  const { url, bySlug } = ctx;
  const sections = [
    ['exemplo', `Exemplo de currículo de ${lowerName}`],
    ['recrutador', 'O que o recrutador procura'],
    ['objetivos', 'Objetivos prontos'],
    ['resumo', 'Resumo profissional'],
    ['habilidades', 'Habilidades'],
    ['realizacoes', 'Verbos e realizações'],
    ['erros', 'Erros comuns'],
    ['perguntas-frequentes', 'Perguntas frequentes'],
  ];
  const related = p.related.map(s => bySlug.get(s)).filter(Boolean);
  return `<aside class="sidebar">
      ${tableOfContents(sections)}
      <div class="box"><h2>Profissões parecidas</h2><ul>${related.map(r => `<li><a href="${url(`/curriculo-de-${r.slug}/`)}">Currículo de ${e(r.occupation)}</a></li>`).join('')}</ul></div>
      <div class="box"><h2>Leia também</h2><ul>
        <li><a href="${url('/guias/como-fazer-um-curriculo/')}">Como fazer um currículo passo a passo</a></li>
        <li><a href="${url('/guias/como-passar-na-triagem-automatica-ats/')}">Como passar na triagem automática (ATS)</a></li>
        <li><a href="${url('/guias/como-enviar-curriculo-por-email-e-whatsapp/')}">Como enviar por e-mail e WhatsApp</a></li>
        <li><a href="${url('/habilidades-para-curriculo/')}">Habilidades para currículo</a></li>
      </ul></div>
    </aside>`;
}

export function occupationPage(ctx, p) {
  const { url, page, site, content } = ctx;
  const path = `/curriculo-de-${p.slug}/`;
  const lowerName = p.occupation.toLowerCase();
  const title = `Currículo de ${p.occupation}: exemplo pronto e como fazer`;
  return page({
    path,
    title,
    description: p.description,
    ogType: 'article',
    trail: [
      ['/exemplos-de-curriculo/', 'Exemplos de currículo'],
      [path, p.occupation],
    ],
    css: ['/assets/css/resume.css'],
    jsonld: [
      site.articleJsonld({ title, description: p.description, path, updatedAt: content.contentDate }),
      site.faqJsonld(p.questions),
    ],
    content: `
<div class="container">
  <header class="page-head">
    <h1>Currículo de ${e(p.occupation)}: exemplo pronto e como fazer</h1>
    <p class="lead">${e(p.intro)}</p>
    ${p.synonyms ? `<p class="page-meta">Também serve para: ${p.synonyms.map(e).join(', ')}.</p>` : ''}
    <div class="page-head__actions">
      <a class="btn btn--large" href="${url(`/criar-curriculo/?exemplo=${p.slug}`)}">Usar este exemplo</a>
      <a class="btn btn--light" href="${url('/criar-curriculo/')}">Começar em branco</a>
    </div>
  </header>
  <div class="two-columns mt-md">
    <div>
      ${example(ctx, p, lowerName)}
      ${texts(ctx, p, lowerName)}
      ${site.editorCallout(`Monte o seu currículo de ${lowerName}`, 'Abra o exemplo no editor, troque os dados pelos seus e baixe em PDF. Grátis e sem cadastro.', `/criar-curriculo/?exemplo=${p.slug}`, 'Usar este exemplo')}
    </div>
    ${sidebar(ctx, p, lowerName)}
  </div>
</div>`,
  });
}

export function occupationIndex(ctx) {
  const { areas, occupations, page, site } = ctx;
  const path = '/exemplos-de-curriculo/';
  const groups = areas
    .map(a => ({ area: a, list: occupations.filter(p => p.area === a.slug) }))
    .filter(g => g.list.length);
  return page({
    path,
    title: `Exemplos de currículo por profissão: ${occupations.length} modelos prontos`,
    description: `Exemplos de currículo prontos para ${occupations.length} profissões, com objetivos, resumo e habilidades de cada área. Abra no editor e baixe em PDF grátis.`,
    trail: [[path, 'Exemplos de currículo']],
    jsonld: [
      {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: 'Exemplos de currículo por profissão',
        itemListElement: occupations.map((p, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: `Currículo de ${p.occupation}`,
          url: site.abs(`/curriculo-de-${p.slug}/`),
        })),
      },
    ],
    content: `
<div class="container">
  <header class="page-head">
    <h1>Exemplos de currículo por profissão</h1>
    <p class="lead">São ${occupations.length} profissões. Cada página tem um currículo completo de exemplo (fictício), objetivos e resumo prontos, as habilidades que a área pede e os erros que mais derrubam candidatos. Um toque abre o exemplo no editor para você trocar pelos seus dados.</p>
  </header>
  <div class="mt-md">
  ${groups
    .map(
      g =>
        `<section class="area-group"><h2 id="${g.area.slug}">${e(g.area.name)}</h2><ul class="cards">${g.list.map(p => occupationCard(ctx, p)).join('')}</ul></section>`
    )
    .join('')}
  </div>
  ${site.adSlot('occupations-end')}
  ${site.editorCallout('Não achou a sua profissão?', 'O editor serve para qualquer área. Comece em branco e use as dicas de cada campo.')}
</div>`,
  });
}
