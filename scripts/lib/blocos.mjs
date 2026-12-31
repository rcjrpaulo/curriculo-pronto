// Blocos que várias páginas reaproveitam: perguntas, fontes, chamada para o editor e monetização
// (que só existe no HTML quando o site.config.json tem o campo correspondente preenchido).

import { escaparHtml as e } from './markdown.mjs';

export function faqHtml(perguntas, titulo = 'Perguntas frequentes', nivel = 2) {
  if (!perguntas || perguntas.length === 0) return '';
  return `<section class="faq"><h${nivel} id="perguntas-frequentes">${e(titulo)}</h${nivel}>${perguntas
    .map(q => `<details><summary>${e(q.p)}</summary><div><p>${e(q.r)}</p></div></details>`)
    .join('')}</section>`;
}

export function fontesHtml(fontes) {
  if (!fontes || fontes.length === 0) return '';
  return `<section class="fontes"><h2 id="fontes">Fontes consultadas</h2><ul>${fontes
    .map(f => {
      const data = f.consultadoEm ? ` (consulta em ${f.consultadoEm.split('-').reverse().join('/')})` : '';
      return `<li><a href="${e(f.url)}" rel="noopener noreferrer external nofollow">${e(f.titulo)}</a>${data}</li>`;
    })
    .join('')}</ul></section>`;
}

// Espaço de anúncio: só entra no HTML se houver adsenseClient. Sem isso, não existe e não ocupa espaço.
export function anuncio({ temAnuncio }, posicao) {
  if (!temAnuncio) return '';
  return `<div class="ad-slot" data-ad-slot="${e(posicao)}" aria-label="Publicidade"></div>`;
}

export function afiliados({ cfg }) {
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

export function apoio({ cfg, nome }) {
  if (!cfg.pixChave) return '';
  return `<section class="caixa"><h2>Apoie o projeto</h2><p>O ${e(nome)} é gratuito. Se ele ajudou você, dá para contribuir com qualquer valor por Pix. É opcional e não libera nada a mais: tudo já é liberado.</p>
<div class="pix"><code id="chave-pix">${e(cfg.pixChave)}</code><button type="button" class="btn-copiar" data-copiar="#chave-pix">Copiar chave Pix</button></div></section>`;
}

export function chamadaEditor(
  { url },
  titulo = 'Monte o seu agora',
  texto = 'Grátis de verdade: sem cadastro e sem cobrança para baixar o PDF.',
  href = '/criar-curriculo/',
  rotulo = 'Criar meu currículo'
) {
  return `<aside class="chamada"><div><h2>${e(titulo)}</h2><p>${e(texto)}</p></div><a class="btn btn--grande" href="${url(href)}">${e(rotulo)}</a></aside>`;
}
