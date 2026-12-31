// Cabeçalho, rodapé e migalhas: o que se repete em volta do conteúdo.

import { escaparHtml as e } from './markdown.mjs';

export const LOGO_SVG =
  '<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false"><path d="M7 3h13l6 6v18a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" fill="var(--verde)"/>' +
  '<path d="M20 3v4a2 2 0 0 0 2 2h4z" fill="var(--ambar)"/>' +
  '<path d="M10.5 17.6l3.6 3.6 7.4-7.6" fill="none" stroke="var(--sobre-verde)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const NAV = [
  ['/modelos-de-curriculo/', 'Modelos'],
  ['/exemplos-de-curriculo/', 'Exemplos por profissão'],
  ['/guias/', 'Guias'],
  ['/gerador-de-carta-de-apresentacao/', 'Carta de apresentação'],
];

export function cabecalho({ url, nome }, caminhoAtual) {
  const link = ([href, rotulo]) =>
    `<a href="${url(href)}"${caminhoAtual.startsWith(href) ? ' aria-current="page"' : ''}>${rotulo}</a>`;
  return `<a class="pular" href="#conteudo">Pular para o conteúdo</a>
<header class="topo">
  <div class="contem topo__linha">
    <a class="marca" href="${url('/')}" aria-label="${e(nome)}: página inicial">${LOGO_SVG}<span>Currículo <b>Pronto</b></span></a>
    <nav class="nav" aria-label="Principal">${NAV.map(link).join('')}</nav>
    <a class="btn btn--p btn--topo" href="${url('/criar-curriculo/')}">Criar<span class="btn--topo__resto">&nbsp;currículo</span></a>
    <details class="menu">
      <summary aria-label="Abrir menu">Menu</summary>
      <nav class="menu__painel" aria-label="Menu">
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

export function rodape({ url, nome }, dados) {
  const lista = itens =>
    `<ul>${itens.map(([href, rotulo]) => `<li><a href="${url(href)}">${e(rotulo)}</a></li>`).join('')}</ul>`;
  const situacoes = (dados.situacoes || []).slice(0, 5).map(s => [`/${s.slug}/`, s.meta.tituloCurto]);
  const guias = (dados.guias || []).slice(0, 5).map(g => [`/guias/${g.slug}/`, g.meta.tituloCurto]);
  const ano = new Date().getFullYear();
  return `<footer class="rodape">
  <div class="contem">
    <div class="rodape__grade">
      <div><h2>Ferramentas</h2>${lista([
        ['/criar-curriculo/', 'Criar currículo'],
        ['/modelos-de-curriculo/', 'Modelos de currículo'],
        ['/gerador-de-carta-de-apresentacao/', 'Carta de apresentação'],
        ['/gerador-de-email-para-enviar-curriculo/', 'E-mail para enviar currículo'],
      ])}</div>
      <div><h2>Exemplos</h2>${lista([
        ['/exemplos-de-curriculo/', 'Currículo por profissão'],
        ['/objetivo-para-curriculo/', 'Objetivos para currículo'],
        ['/resumo-profissional/', 'Resumo profissional'],
        ['/habilidades-para-curriculo/', 'Habilidades para currículo'],
      ])}</div>
      <div><h2>Situações</h2>${lista([...situacoes, ['/curriculo-para-cada-situacao/', 'Todas as situações']])}</div>
      <div><h2>Guias</h2>${lista([...guias, ['/guias/', 'Todos os guias']])}</div>
      <div><h2>O site</h2>${lista([
        ['/sobre/', 'Sobre'],
        ['/contato/', 'Contato'],
        ['/privacidade/', 'Política de privacidade'],
        ['/termos/', 'Termos de uso'],
      ])}</div>
    </div>
    <div class="rodape__fim">
      <p>${e(nome)} é gratuito: criar, editar e baixar o currículo não custa nada e não pede cadastro. O que você digita fica guardado só no seu navegador.</p>
      <p>Os currículos de exemplo são fictícios. Os textos são orientações gerais e não garantem contratação.</p>
      <p>© ${ano} ${e(nome)}. Feito pela Equipe ${e(nome)}. <a href="${url('/privacidade/')}#seus-dados" data-abrir-preferencias>Preferências de privacidade</a></p>
    </div>
  </div>
</footer>`;
}

export function migalhas({ url }, trilha) {
  if (!trilha || trilha.length === 0) return '';
  const itens = [['/', 'Início'], ...trilha];
  return `<nav class="migalhas contem" aria-label="Você está em"><ol>${itens
    .map(([href, rotulo], i) =>
      i === itens.length - 1
        ? `<li aria-current="page">${e(rotulo)}</li>`
        : `<li><a href="${url(href)}">${e(rotulo)}</a></li>`
    )
    .join('')}</ol></nav>`;
}
