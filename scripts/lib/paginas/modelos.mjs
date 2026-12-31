// Modelos de currículo: a lista e a página de cada um.

import { MODELOS } from '../../../src/js/modelo.js';
import { escaparHtml as e } from '../markdown.mjs';
import { folha, gradeModelos } from './comum.mjs';

export function indiceModelos(ctx) {
  const { pagina, md, textoDaPagina, site } = ctx;
  const t = textoDaPagina('modelos-de-curriculo');
  const corpo = md(t.corpo);
  return pagina({
    caminho: '/modelos-de-curriculo/',
    titulo: t.meta.titulo,
    descricao: t.meta.descricao,
    trilha: [['/modelos-de-curriculo/', 'Modelos de currículo']],
    css: ['/assets/css/curriculo.css'],
    jsonld: t.meta.perguntas ? [site.jsonldFaq(t.meta.perguntas)] : [],
    conteudo: `
<div class="contem">
  <header class="cab-pagina"><h1>${e(t.meta.titulo)}</h1><p class="lide">${e(t.meta.resumo)}</p></header>
  ${gradeModelos(ctx, 2)}
  ${site.anuncio('modelos-meio')}
  <div class="texto mt-g">${corpo.html}${site.faqHtml(t.meta.perguntas)}</div>
  ${site.chamadaEditor()}
</div>`,
  });
}

export function paginaModelo(ctx, m) {
  const { url, pagina, docDoModelo, profissaoDaVitrine, modelosTexto, site } = ctx;
  const t = modelosTexto[m.id];
  const prof = profissaoDaVitrine(m.id);
  const outros = MODELOS.filter(x => x.id !== m.id);
  return pagina({
    caminho: `/modelos-de-curriculo/${m.id}/`,
    titulo: t.titulo,
    descricao: t.descricao,
    trilha: [
      ['/modelos-de-curriculo/', 'Modelos de currículo'],
      [`/modelos-de-curriculo/${m.id}/`, m.nome],
    ],
    css: ['/assets/css/curriculo.css'],
    jsonld: [site.jsonldFaq(t.perguntas)],
    conteudo: `
<div class="contem">
  <header class="cab-pagina">
    <h1>${e(t.titulo)}</h1>
    <p class="lide">${e(t.lide)}</p>
    <div class="cab-pagina__acoes"><a class="btn btn--grande" href="${url(`/criar-curriculo/?modelo=${m.id}`)}">Usar o modelo ${e(m.nome)}</a></div>
  </header>
  <div class="duas-colunas mt-m">
    <div>
      <div class="exemplo-curriculo">
        <p class="exemplo-curriculo__aviso">Modelo ${e(m.nome)} preenchido com um exemplo fictício de ${e(prof.profissao.toLowerCase())}. No editor você troca a cor e os dados.</p>
        ${folha(docDoModelo(m.id), { h: 3, inteira: true })}
        <div class="exemplo-curriculo__acoes">
          <a class="btn" href="${url(`/criar-curriculo/?modelo=${m.id}`)}">Começar em branco com este modelo</a>
          <a class="btn btn--claro" href="${url(`/criar-curriculo/?exemplo=${prof.slug}&modelo=${m.id}`)}">Abrir este exemplo no editor</a>
        </div>
      </div>
      <div class="texto">
        ${t.texto.map(par => `<p>${e(par)}</p>`).join('')}
        <h2>Para quem o modelo ${e(m.nome)} funciona melhor</h2>
        <ul>${t.indicado.map(i => `<li>${e(i)}</li>`).join('')}</ul>
        <h2>Quando escolher outro modelo</h2>
        <ul>${t.evite.map(i => `<li>${e(i)}</li>`).join('')}</ul>
        ${site.anuncio('modelo-meio')}
        ${site.faqHtml(t.perguntas)}
      </div>
    </div>
    <aside class="lateral">
      <div class="caixa"><h2>Outros modelos</h2><ul>${outros.map(o => `<li><a href="${url(`/modelos-de-curriculo/${o.id}/`)}">${e(o.nome)}</a>: ${e(o.resumo)}</li>`).join('')}</ul></div>
      <div class="caixa caixa--destaque"><h2>Todos são gratuitos</h2><p>Dá para trocar de modelo a qualquer momento no editor, sem perder o que já foi digitado.</p><a class="btn btn--p" href="${url('/criar-curriculo/')}">Abrir o editor</a></div>
    </aside>
  </div>
</div>`,
  });
}
