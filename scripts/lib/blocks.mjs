// Blocks reused by several pages: questions, sources, editor callout and monetization (which only exists in the
// HTML when site.config.json has the corresponding field filled in).

import { escapeHtml as e } from './markdown.mjs';

export function faqHtml(questions, title = 'Perguntas frequentes', level = 2) {
  if (!questions || questions.length === 0) return '';
  return `<section class="faq"><h${level} id="perguntas-frequentes">${e(title)}</h${level}>${questions
    .map(q => `<details><summary>${e(q.question)}</summary><div><p>${e(q.answer)}</p></div></details>`)
    .join('')}</section>`;
}

export function sourcesHtml(sources) {
  if (!sources || sources.length === 0) return '';
  return `<section class="sources"><h2 id="fontes">Fontes consultadas</h2><ul>${sources
    .map(f => {
      const date = f.accessedOn ? ` (consulta em ${f.accessedOn.split('-').reverse().join('/')})` : '';
      return `<li><a href="${e(f.url)}" rel="noopener noreferrer external nofollow">${e(f.title)}</a>${date}</li>`;
    })
    .join('')}</ul></section>`;
}

// Ad slot: only goes into the HTML when there is an adsenseClient. Without it, it does not exist and takes no
// space.
export function adSlot({ hasAds }, position) {
  if (!hasAds) return '';
  return `<div class="ad-slot" data-ad-slot="${e(position)}" aria-label="Publicidade"></div>`;
}

export function affiliates({ cfg }) {
  const items = Object.values(cfg.affiliates || {}).filter(a => a && a.url && a.label);
  if (items.length === 0) return '';
  return `<aside class="affiliates box"><p class="affiliates__label">Indicações com link de afiliado</p><ul>${items
    .map(
      a =>
        `<li><a href="${e(a.url)}" rel="sponsored noopener noreferrer nofollow" target="_blank">${e(a.label)}</a> <small>(link de afiliado)</small>${a.description ? `<br><span>${e(a.description)}</span>` : ''}</li>`
    )
    .join(
      ''
    )}</ul><p><small>Se você comprar por estes links, o site pode receber uma comissão, sem custo extra para você.</small></p></aside>`;
}

export function support({ cfg, name }) {
  if (!cfg.pixKey) return '';
  return `<section class="box"><h2>Apoie o projeto</h2><p>O ${e(name)} é gratuito. Se ele ajudou você, dá para contribuir com qualquer valor por Pix. É opcional e não libera nada a mais: tudo já é liberado.</p>
<div class="pix"><code id="pix-key">${e(cfg.pixKey)}</code><button type="button" class="btn-copy" data-copy="#pix-key">Copiar chave Pix</button></div></section>`;
}

export function editorCallout(
  { url },
  title = 'Monte o seu agora',
  text = 'Grátis de verdade: sem cadastro e sem cobrança para baixar o PDF.',
  href = '/criar-curriculo/',
  label = 'Criar meu currículo'
) {
  return `<aside class="callout"><div><h2>${e(title)}</h2><p>${e(text)}</p></div><a class="btn btn--large" href="${url(href)}">${e(label)}</a></aside>`;
}
