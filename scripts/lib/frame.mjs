// Header, footer and breadcrumbs: what repeats around the content.

import { escapeHtml as e } from './markdown.mjs';

export const LOGO_SVG =
  '<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false"><path d="M7 3h13l6 6v18a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" fill="var(--green)"/>' +
  '<path d="M20 3v4a2 2 0 0 0 2 2h4z" fill="var(--amber)"/>' +
  '<path d="M10.5 17.6l3.6 3.6 7.4-7.6" fill="none" stroke="var(--on-green)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const NAV = [
  ['/modelos-de-curriculo/', 'Modelos'],
  ['/exemplos-de-curriculo/', 'Exemplos por profissão'],
  ['/guias/', 'Guias'],
  ['/gerador-de-carta-de-apresentacao/', 'Carta de apresentação'],
];

export function header({ url, name }, currentPath) {
  const link = ([href, label]) =>
    `<a href="${url(href)}"${currentPath.startsWith(href) ? ' aria-current="page"' : ''}>${label}</a>`;
  return `<a class="skip-link" href="#conteudo">Pular para o conteúdo</a>
<header class="top">
  <div class="container top__row">
    <a class="brand" href="${url('/')}" aria-label="${e(name)}: página inicial">${LOGO_SVG}<span>Currículo <b>Pronto</b></span></a>
    <nav class="nav" aria-label="Principal">${NAV.map(link).join('')}</nav>
    <a class="btn btn--sm btn--top" href="${url('/criar-curriculo/')}">Criar<span class="btn--top__rest">&nbsp;currículo</span></a>
    <details class="menu">
      <summary aria-label="Abrir menu">Menu</summary>
      <nav class="menu__panel" aria-label="Menu">
        <a href="${url('/criar-curriculo/')}">Criar meu currículo</a>
        ${NAV.map(link).join('')}
        <a href="${url('/curriculo-para-cada-situacao/')}">Currículo para cada situação</a>
        <a href="${url('/objetivo-para-curriculo/')}">Objetivos para currículo</a>
        <a href="${url('/gerador-de-email-para-enviar-curriculo/')}">E-mail para enviar currículo</a>
      </nav>
    </details>
  </div>
</header>`;
}

export function footer({ url, name }, data) {
  const list = items =>
    `<ul>${items.map(([href, label]) => `<li><a href="${url(href)}">${e(label)}</a></li>`).join('')}</ul>`;
  const situations = (data.situations || []).slice(0, 5).map(s => [`/${s.slug}/`, s.meta.shortTitle]);
  const guides = (data.guides || []).slice(0, 5).map(g => [`/guias/${g.slug}/`, g.meta.shortTitle]);
  const year = new Date().getFullYear();
  return `<footer class="footer">
  <div class="container">
    <div class="footer__grid">
      <div><h2>Ferramentas</h2>${list([
        ['/criar-curriculo/', 'Criar currículo'],
        ['/modelos-de-curriculo/', 'Modelos de currículo'],
        ['/gerador-de-carta-de-apresentacao/', 'Carta de apresentação'],
        ['/gerador-de-email-para-enviar-curriculo/', 'E-mail para enviar currículo'],
      ])}</div>
      <div><h2>Exemplos</h2>${list([
        ['/exemplos-de-curriculo/', 'Currículo por profissão'],
        ['/objetivo-para-curriculo/', 'Objetivos para currículo'],
        ['/resumo-profissional/', 'Resumo profissional'],
        ['/habilidades-para-curriculo/', 'Habilidades para currículo'],
      ])}</div>
      <div><h2>Situações</h2>${list([...situations, ['/curriculo-para-cada-situacao/', 'Todas as situações']])}</div>
      <div><h2>Guias</h2>${list([...guides, ['/guias/', 'Todos os guias']])}</div>
      <div><h2>O site</h2>${list([
        ['/sobre/', 'Sobre'],
        ['/contato/', 'Contato'],
        ['/privacidade/', 'Política de privacidade'],
        ['/termos/', 'Termos de uso'],
      ])}</div>
    </div>
    <div class="footer__end">
      <p>${e(name)} é gratuito: criar, editar e baixar o currículo não custa nada e não pede cadastro. O que você digita fica guardado só no seu navegador.</p>
      <p>Os currículos de exemplo são fictícios. Os textos são orientações gerais e não garantem contratação.</p>
      <p>© ${year} ${e(name)}. Feito pela Equipe ${e(name)}. <a href="${url('/privacidade/')}#seus-dados" data-open-preferences>Preferências de privacidade</a></p>
    </div>
  </div>
</footer>`;
}

export function breadcrumbs({ url }, trail) {
  if (!trail || trail.length === 0) return '';
  const items = [['/', 'Início'], ...trail];
  return `<nav class="breadcrumbs container" aria-label="Você está em"><ol>${items
    .map(([href, label], i) =>
      i === items.length - 1
        ? `<li aria-current="page">${e(label)}</li>`
        : `<li><a href="${url(href)}">${e(label)}</a></li>`
    )
    .join('')}</ol></nav>`;
}
