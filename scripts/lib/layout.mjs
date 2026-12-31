// Monta a página inteira: <head> com SEO e CSP, moldura, conteúdo e scripts.
// criarSite() junta a configuração com as peças de moldura.mjs, blocos.mjs e dados-estruturados.mjs.

import { afiliados, anuncio, apoio, chamadaEditor, faqHtml, fontesHtml } from './blocos.mjs';
import { jsonldArtigo, jsonldFaq, jsonldMigalhas } from './dados-estruturados.mjs';
import { escaparHtml as e } from './markdown.mjs';
import { dependenciasDe } from './modulos.mjs';
import { cabecalho, migalhas, rodape } from './moldura.mjs';
import { montarCsp } from './seguranca.mjs';

// Títulos longos ficam sem o nome do site no fim, para não serem cortados no resultado da busca.
function tituloDaAba({ nome }, p) {
  const comMarca = `${p.titulo} | ${nome}`;
  return p.tituloCompleto || (comMarca.length <= 65 ? comMarca : p.titulo);
}

// A configuração vai em atributos data-* (lidos pelos scripts): nenhuma página tem script em linha.
function atributosDaRaiz({ cfg, base, versao, temAnuncio, temGa }) {
  const dados = [`data-base="${e(base)}"`, `data-v="${e(versao)}"`];
  if (temAnuncio) dados.push(`data-ads="${e(cfg.adsenseClient)}"`);
  if (temGa) dados.push(`data-ga="${e(cfg.ga4Id)}"`);
  return dados.join(' ');
}

function metasSociais({ abs, nome }, p, canonica) {
  return `<meta property="og:type" content="${p.ogTipo || 'website'}">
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
<meta name="twitter:image" content="${e(abs('/og.png'))}">`;
}

function cabecaHtml(site, p) {
  const { url, abs, recurso } = site;
  const canonica = abs(p.caminho);
  const css = ['/assets/css/site.css', ...(p.css || [])];
  const jsonld = [...(p.jsonld || [])];
  if (p.trilha && p.trilha.length) jsonld.push(jsonldMigalhas(site, p.trilha));
  // O navegador só descobriria os imports depois de baixar cada módulo: avisar aqui evita a fila.
  const modulos = dependenciasDe(p.modulos || []);
  return `<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${e(site.csp)}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(tituloDaAba(site, p))}</title>
<meta name="description" content="${e(p.descricao)}">
${p.noindex ? '<meta name="robots" content="noindex,follow">' : `<link rel="canonical" href="${e(canonica)}">`}
${metasSociais(site, p, canonica)}
<meta name="theme-color" content="#fbf8f2" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#11161b" media="(prefers-color-scheme: dark)">
<link rel="icon" href="${url('/favicon.svg')}" type="image/svg+xml">
<link rel="icon" href="${url('/favicon-48.png')}" sizes="48x48" type="image/png">
<link rel="apple-touch-icon" href="${url('/apple-touch-icon.png')}">
<link rel="manifest" href="${url('/manifest.webmanifest')}">
${css.map(c => `<link rel="stylesheet" href="${recurso(c)}">`).join('\n')}${modulos.map(m => `\n<link rel="modulepreload" href="${recurso(m)}">`).join('')}
${site.temAnuncio ? `<script src="${recurso('/assets/js/inicio.js')}"></script>\n` : ''}${jsonld.map(j => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('\n')}
</head>`;
}

/*
 * pagina({ caminho, titulo, descricao, conteudo, trilha, jsonld, css, modulos, tituloCompleto, noindex, corpoClasse, semMoldura, dados })
 */
function pagina(site, p) {
  const { recurso } = site;
  return `<!doctype html>
<html lang="pt-BR" ${atributosDaRaiz(site)}>
${cabecaHtml(site, p)}
<body${p.corpoClasse ? ` class="${p.corpoClasse}"` : ''}>
${p.semMoldura ? '' : cabecalho(site, p.caminho)}
${p.semMoldura ? '' : migalhas(site, p.trilha)}
<main id="conteudo">
${p.conteudo}
</main>
${p.semMoldura ? '' : rodape(site, p.dados || {})}
<script src="${recurso('/assets/js/site.js')}" defer></script>
<script src="${recurso('/assets/js/privacidade.js')}" defer></script>
${(p.modulos || []).map(m => `<script type="module" src="${recurso(m)}"></script>`).join('\n')}
</body>
</html>
`;
}

export function criarSite(cfg, versao) {
  const base = String(cfg.basePath || '').replace(/\/$/, '');
  const origem = String(cfg.baseUrl || '').replace(/\/$/, '');
  const comBarra = caminho => (caminho.startsWith('/') ? caminho : `/${caminho}`);
  // caminho interno ("/guias/x/") -> href com basePath
  const url = caminho => `${base}${comBarra(caminho)}`;
  const temAnuncio = Boolean(cfg.adsenseClient);
  const temGa = Boolean(cfg.ga4Id);
  const site = {
    cfg,
    versao,
    nome: cfg.nome,
    base,
    url,
    abs: caminho => `${origem}${comBarra(caminho)}`,
    recurso: caminho => `${url(caminho)}?v=${versao}`,
    csp: montarCsp(cfg),
    temAnuncio,
    temGa,
    temConsentimento: temAnuncio || temGa,
    jsonldFaq,
    faqHtml,
    fontesHtml,
  };
  return Object.assign(site, {
    pagina: p => pagina(site, p),
    jsonldArtigo: artigo => jsonldArtigo(site, artigo),
    anuncio: posicao => anuncio(site, posicao),
    afiliados: () => afiliados(site),
    apoio: () => apoio(site),
    chamadaEditor: (...textos) => chamadaEditor(site, ...textos),
  });
}
