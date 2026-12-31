// Moldura comum de todas as páginas: <head> com SEO, cabeçalho, rodapé e os blocos de monetização
// (que só existem no HTML quando o site.config.json tem o campo correspondente preenchido).

import { escaparHtml as e } from './markdown.mjs';
import { montarCsp } from './seguranca.mjs';

export const LOGO_SVG =
  '<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false"><path d="M7 3h13l6 6v18a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" fill="var(--verde)"/>' +
  '<path d="M20 3v4a2 2 0 0 0 2 2h4z" fill="var(--ambar)"/>' +
  '<path d="M10.5 17.6l3.6 3.6 7.4-7.6" fill="none" stroke="var(--sobre-verde)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export function criarSite(cfg, versao) {
  const base = String(cfg.basePath || '').replace(/\/$/, '');
  const origem = String(cfg.baseUrl || '').replace(/\/$/, '');
  const nome = cfg.nome;

  // caminho interno ("/guias/x/") -> href com basePath
  const url = caminho => `${base}${caminho.startsWith('/') ? caminho : `/${caminho}`}`;
  const abs = caminho => `${origem}${caminho.startsWith('/') ? caminho : `/${caminho}`}`;
  const recurso = caminho => `${url(caminho)}?v=${versao}`;
  const temAnuncio = Boolean(cfg.adsenseClient);
  const temGa = Boolean(cfg.ga4Id);
  const temConsentimento = temAnuncio || temGa;
  const csp = montarCsp(cfg);

  const NAV = [
    ['/modelos-de-curriculo/', 'Modelos'],
    ['/exemplos-de-curriculo/', 'Exemplos por profissão'],
    ['/guias/', 'Guias'],
    ['/gerador-de-carta-de-apresentacao/', 'Carta de apresentação'],
  ];

  function cabecalho(caminhoAtual) {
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

  function rodape(dados) {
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

  function migalhas(trilha) {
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

  function jsonldMigalhas(trilha) {
    const itens = [['/', 'Início'], ...trilha];
    return {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: itens.map(([href, rotulo], i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: rotulo,
        item: abs(href),
      })),
    };
  }

  function jsonldFaq(perguntas) {
    return {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: perguntas.map(q => ({
        '@type': 'Question',
        name: q.p,
        acceptedAnswer: { '@type': 'Answer', text: q.r },
      })),
    };
  }

  function jsonldArtigo({ titulo, descricao, caminho, atualizadoEm }) {
    return {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: titulo,
      description: descricao,
      inLanguage: 'pt-BR',
      mainEntityOfPage: abs(caminho),
      image: abs('/og.png'),
      dateModified: atualizadoEm,
      datePublished: atualizadoEm,
      author: { '@type': 'Organization', name: `Equipe ${nome}`, url: abs('/sobre/') },
      publisher: { '@type': 'Organization', name: nome, url: abs('/') },
    };
  }

  function faqHtml(perguntas, titulo = 'Perguntas frequentes', nivel = 2) {
    if (!perguntas || perguntas.length === 0) return '';
    return `<section class="faq"><h${nivel} id="perguntas-frequentes">${e(titulo)}</h${nivel}>${perguntas
      .map(q => `<details><summary>${e(q.p)}</summary><div><p>${e(q.r)}</p></div></details>`)
      .join('')}</section>`;
  }

  function fontesHtml(fontes) {
    if (!fontes || fontes.length === 0) return '';
    return `<section class="fontes"><h2 id="fontes">Fontes consultadas</h2><ul>${fontes
      .map(f => {
        const data = f.consultadoEm ? ` (consulta em ${f.consultadoEm.split('-').reverse().join('/')})` : '';
        return `<li><a href="${e(f.url)}" rel="noopener noreferrer external nofollow">${e(f.titulo)}</a>${data}</li>`;
      })
      .join('')}</ul></section>`;
  }

  // Espaço de anúncio: só entra no HTML se houver adsenseClient. Sem isso, não existe e não ocupa espaço.
  function anuncio(posicao) {
    if (!temAnuncio) return '';
    return `<div class="ad-slot" data-ad-slot="${e(posicao)}" aria-label="Publicidade"></div>`;
  }

  function afiliados() {
    const itens = Object.values(cfg.afiliados || {}).filter(a => a && a.url && a.rotulo);
    if (itens.length === 0) return '';
    return `<aside class="afiliados caixa"><p class="afiliados__rotulo">Indicações com link de afiliado</p><ul>${itens
      .map(
        a =>
          `<li><a href="${e(a.url)}" rel="sponsored noopener noreferrer nofollow" target="_blank">${e(a.rotulo)}</a> <small>(link de afiliado)</small>${a.descricao ? `<br><span>${e(a.descricao)}</span>` : ''}</li>`
      )
      .join(
        ''
      )}</ul><p><small>Se você comprar por estes links, o site pode receber uma comissão, sem custo extra para você.</small></p></aside>`;
  }

  function apoio() {
    if (!cfg.pixChave) return '';
    return `<section class="caixa"><h2>Apoie o projeto</h2><p>O ${e(nome)} é gratuito. Se ele ajudou você, dá para contribuir com qualquer valor por Pix. É opcional e não libera nada a mais: tudo já é liberado.</p>
<div class="pix"><code id="chave-pix">${e(cfg.pixChave)}</code><button type="button" class="btn-copiar" data-copiar="#chave-pix">Copiar chave Pix</button></div></section>`;
  }

  function chamadaEditor(
    titulo = 'Monte o seu agora',
    texto = 'Grátis de verdade: sem cadastro e sem cobrança para baixar o PDF.',
    href = '/criar-curriculo/',
    rotulo = 'Criar meu currículo'
  ) {
    return `<aside class="chamada"><div><h2>${e(titulo)}</h2><p>${e(texto)}</p></div><a class="btn btn--grande" href="${url(href)}">${e(rotulo)}</a></aside>`;
  }

  /*
   * pagina({ caminho, titulo, descricao, conteudo, trilha, jsonld, css, modulos, tituloCompleto, noindex, corpoClasse, semMoldura, dados })
   */
  function pagina(p) {
    // Títulos longos ficam sem o nome do site no fim, para não serem cortados no resultado da busca.
    const comMarca = `${p.titulo} | ${nome}`;
    const tituloTag = p.tituloCompleto || (comMarca.length <= 65 ? comMarca : p.titulo);
    const canonica = abs(p.caminho);
    const jsonld = [...(p.jsonld || [])];
    if (p.trilha && p.trilha.length) jsonld.push(jsonldMigalhas(p.trilha));
    const css = ['/assets/css/site.css', ...(p.css || [])];
    // A configuração vai em atributos data-* (lidos pelos scripts): nenhuma página tem script em linha.
    const dados = [`data-base="${e(base)}"`, `data-v="${e(versao)}"`];
    if (temAnuncio) dados.push(`data-ads="${e(cfg.adsenseClient)}"`);
    if (temGa) dados.push(`data-ga="${e(cfg.ga4Id)}"`);
    return `<!doctype html>
<html lang="pt-BR" ${dados.join(' ')}>
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${e(csp)}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(tituloTag)}</title>
<meta name="description" content="${e(p.descricao)}">
${p.noindex ? '<meta name="robots" content="noindex,follow">' : `<link rel="canonical" href="${e(canonica)}">`}
<meta property="og:type" content="${p.ogTipo || 'website'}">
<meta property="og:locale" content="pt_BR">
<meta property="og:site_name" content="${e(nome)}">
<meta property="og:title" content="${e(p.titulo)}">
<meta property="og:description" content="${e(p.descricao)}">
<meta property="og:url" content="${e(canonica)}">
<meta property="og:image" content="${e(abs('/og.png'))}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${e(nome)}: gerador de currículo gratuito">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${e(p.titulo)}">
<meta name="twitter:description" content="${e(p.descricao)}">
<meta name="twitter:image" content="${e(abs('/og.png'))}">
<meta name="theme-color" content="#fbf8f2" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#11161b" media="(prefers-color-scheme: dark)">
<link rel="icon" href="${url('/favicon.svg')}" type="image/svg+xml">
<link rel="icon" href="${url('/favicon-48.png')}" sizes="48x48" type="image/png">
<link rel="apple-touch-icon" href="${url('/apple-touch-icon.png')}">
<link rel="manifest" href="${url('/manifest.webmanifest')}">
${css.map(c => `<link rel="stylesheet" href="${recurso(c)}">`).join('\n')}
${temAnuncio ? `<script src="${recurso('/assets/js/inicio.js')}"></script>\n` : ''}${jsonld.map(j => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('\n')}
</head>
<body${p.corpoClasse ? ` class="${p.corpoClasse}"` : ''}>
${p.semMoldura ? '' : cabecalho(p.caminho)}
${p.semMoldura ? '' : migalhas(p.trilha)}
<main id="conteudo">
${p.conteudo}
</main>
${p.semMoldura ? '' : rodape(p.dados || {})}
<script src="${recurso('/assets/js/site.js')}" defer></script>
<script src="${recurso('/assets/js/privacidade.js')}" defer></script>
${(p.modulos || []).map(m => `<script type="module" src="${recurso(m)}"></script>`).join('\n')}
</body>
</html>
`;
  }

  return {
    cfg,
    nome,
    base,
    url,
    abs,
    recurso,
    csp,
    pagina,
    migalhas,
    jsonldFaq,
    jsonldArtigo,
    faqHtml,
    fontesHtml,
    anuncio,
    afiliados,
    apoio,
    chamadaEditor,
    temAnuncio,
    temGa,
    temConsentimento,
    cabecalho,
    rodape,
  };
}
