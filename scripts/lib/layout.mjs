// Assembles the whole page: <head> with SEO and CSP, frame, content and scripts.
// createSite() joins the configuration with the pieces of frame.mjs, blocks.mjs and structured-data.mjs.

import { affiliates, adSlot, support, editorCallout, faqHtml, sourcesHtml } from './blocks.mjs';
import { articleJsonld, faqJsonld, breadcrumbJsonld } from './structured-data.mjs';
import { escapeHtml as e } from './markdown.mjs';
import { dependenciesOf } from './modules.mjs';
import { header, breadcrumbs, footer } from './frame.mjs';
import { buildCsp } from './security.mjs';

// Long titles go without the site name at the end, so that they are not cut in the search results.
function tabTitle({ name }, p) {
  const withBrand = `${p.title} | ${name}`;
  return p.fullTitle || (withBrand.length <= 65 ? withBrand : p.title);
}

// The configuration goes in data-* attributes (read by the scripts): no page has an inline script.
function rootAttributes({ cfg, base, version, hasAds, hasGa }) {
  const data = [`data-base="${e(base)}"`, `data-v="${e(version)}"`];
  if (hasAds) data.push(`data-ads="${e(cfg.adsenseClient)}"`);
  if (hasGa) data.push(`data-ga="${e(cfg.ga4Id)}"`);
  return data.join(' ');
}

function socialMetas({ abs, name }, p, canonical) {
  return `<meta property="og:type" content="${p.ogType || 'website'}">
<meta property="og:locale" content="pt_BR">
<meta property="og:site_name" content="${e(name)}">
<meta property="og:title" content="${e(p.title)}">
<meta property="og:description" content="${e(p.description)}">
<meta property="og:url" content="${e(canonical)}">
<meta property="og:image" content="${e(abs('/og.png'))}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${e(name)}: gerador de currículo gratuito">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${e(p.title)}">
<meta name="twitter:description" content="${e(p.description)}">
<meta name="twitter:image" content="${e(abs('/og.png'))}">`;
}

function headHtml(site, p) {
  const { url, abs, asset } = site;
  const canonical = abs(p.path);
  const css = ['/assets/css/site.css', ...(p.css || [])];
  const jsonld = [...(p.jsonld || [])];
  if (p.trail && p.trail.length) jsonld.push(breadcrumbJsonld(site, p.trail));
  // The browser would only discover the imports after downloading each module: announcing them here avoids the
  // queue.
  const modules = dependenciesOf(p.modules || []);
  return `<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${e(site.csp)}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(tabTitle(site, p))}</title>
<meta name="description" content="${e(p.description)}">
${p.noindex ? '<meta name="robots" content="noindex,follow">' : `<link rel="canonical" href="${e(canonical)}">`}
${socialMetas(site, p, canonical)}
<meta name="theme-color" content="#fbf8f2" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#11161b" media="(prefers-color-scheme: dark)">
<link rel="icon" href="${url('/favicon.svg')}" type="image/svg+xml">
<link rel="icon" href="${url('/favicon-48.png')}" sizes="48x48" type="image/png">
<link rel="apple-touch-icon" href="${url('/apple-touch-icon.png')}">
<link rel="manifest" href="${url('/manifest.webmanifest')}">
${css.map(c => `<link rel="stylesheet" href="${asset(c)}">`).join('\n')}${modules.map(m => `\n<link rel="modulepreload" href="${asset(m)}">`).join('')}
${site.hasAds ? `<script src="${asset('/assets/js/head.js')}"></script>\n` : ''}${jsonld.map(j => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('\n')}
</head>`;
}

/*
 * page({ path, title, description, content, trail, jsonld, css, modules, fullTitle, noindex, bodyClass,
 * noFrame, data })
 */
function page(site, p) {
  const { asset } = site;
  return `<!doctype html>
<html lang="pt-BR" ${rootAttributes(site)}>
${headHtml(site, p)}
<body${p.bodyClass ? ` class="${p.bodyClass}"` : ''}>
${p.noFrame ? '' : header(site, p.path)}
${p.noFrame ? '' : breadcrumbs(site, p.trail)}
<main id="conteudo">
${p.content}
</main>
${p.noFrame ? '' : footer(site, p.data || {})}
<script src="${asset('/assets/js/site.js')}" defer></script>
<script src="${asset('/assets/js/privacy.js')}" defer></script>
${(p.modules || []).map(m => `<script type="module" src="${asset(m)}"></script>`).join('\n')}
</body>
</html>
`;
}

export function createSite(cfg, version) {
  const base = String(cfg.basePath || '').replace(/\/$/, '');
  const origin = String(cfg.baseUrl || '').replace(/\/$/, '');
  const withSlash = path => (path.startsWith('/') ? path : `/${path}`);
  // internal path ("/guias/x/") -> href with basePath
  const url = path => `${base}${withSlash(path)}`;
  const hasAds = Boolean(cfg.adsenseClient);
  const hasGa = Boolean(cfg.ga4Id);
  const site = {
    cfg,
    version,
    name: cfg.name,
    base,
    url,
    abs: path => `${origin}${withSlash(path)}`,
    asset: path => `${url(path)}?v=${version}`,
    csp: buildCsp(cfg),
    hasAds,
    hasGa,
    hasConsent: hasAds || hasGa,
    faqJsonld,
    faqHtml,
    sourcesHtml,
  };
  return Object.assign(site, {
    page: p => page(site, p),
    articleJsonld: article => articleJsonld(site, article),
    adSlot: position => adSlot(site, position),
    affiliates: () => affiliates(site),
    support: () => support(site),
    editorCallout: (...texts) => editorCallout(site, ...texts),
  });
}
