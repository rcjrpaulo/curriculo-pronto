// Artigos em Markdown: situações (na raiz) e guias (/guias/...), e as duas listas.

import { MODELOS } from '../../../src/js/modelo.js';
import { escaparHtml as e } from '../markdown.mjs';
import { cartaoArtigo, dataBr, folha, sumario } from './comum.mjs';

/** Os quatro artigos seguintes da lista, dando a volta no fim: cada página aponta para outras diferentes. */
function vizinhos(lista, artigo) {
  const posicao = lista.findIndex(x => x.slug === artigo.slug);
  return [...lista.slice(posicao + 1), ...lista.slice(0, posicao)].slice(0, 4);
}

function exemploNoArtigo(ctx, prof, modelo) {
  const { url } = ctx;
  return `<section><h2 id="exemplo-de-curriculo">Exemplo de currículo: ${e(prof.profissao.toLowerCase())}</h2>
<div class="exemplo-curriculo">
  <p class="exemplo-curriculo__aviso">Exemplo fictício, para servir de referência.</p>
  ${folha(modelo ? { ...prof.exemplo, modelo } : prof.exemplo, { h: 3, inteira: true })}
  <div class="exemplo-curriculo__acoes">
    <a class="btn" href="${url(`/criar-curriculo/?exemplo=${prof.slug}${modelo ? `&modelo=${modelo}` : ''}`)}">Usar este exemplo</a>
    <a class="btn btn--claro" href="${url(`/curriculo-de-${prof.slug}/`)}">Ver a página de ${e(prof.profissao.toLowerCase())}</a>
  </div>
</div></section>`;
}

export function paginaArtigo(ctx, artigo) {
  const { url, situacoes, guias, porSlug, pagina, md, site } = ctx;
  const ehGuia = artigo.tipo === 'guia';
  const caminho = ehGuia ? `/guias/${artigo.slug}/` : `/${artigo.slug}/`;
  const m = artigo.meta;
  const corpo = md(artigo.corpo);
  const h2 = corpo.titulos.filter(t => t.nivel === 2);
  const prof = m.exemplo ? porSlug.get(m.exemplo) : null;
  const prefixo = ehGuia ? '/guias/' : '/';
  const jsonld = [
    site.jsonldArtigo({ titulo: m.titulo, descricao: m.descricao, caminho, atualizadoEm: m.atualizadoEm }),
  ];
  if (m.perguntas?.length) jsonld.push(site.jsonldFaq(m.perguntas));
  return pagina({
    caminho,
    titulo: m.tituloSeo || m.titulo,
    descricao: m.descricao,
    ogTipo: 'article',
    trilha: [ehGuia ? ['/guias/', 'Guias'] : ['/curriculo-para-cada-situacao/', 'Situações'], [caminho, m.tituloCurto]],
    css: prof ? ['/assets/css/curriculo.css'] : [],
    jsonld,
    conteudo: `
<div class="contem">
  <header class="cab-pagina">
    <h1>${e(m.titulo)}</h1>
    <p class="lide">${e(m.resumo)}</p>
    <p class="meta-pagina">Por Equipe ${e(site.nome)} · Atualizado em ${dataBr(m.atualizadoEm)}</p>
  </header>
  <div class="duas-colunas mt-m">
    <article>
      <div class="texto">${corpo.html}</div>
      ${site.anuncio('artigo-meio')}
      ${prof ? exemploNoArtigo(ctx, prof, m.modelo) : ''}
      <div class="texto">
        ${site.faqHtml(m.perguntas)}
        ${site.fontesHtml(m.fontes)}
        ${site.afiliados()}
      </div>
      ${site.chamadaEditor(m.modelo ? `Comece pelo modelo ${MODELOS.find(x => x.id === m.modelo).nome}` : 'Coloque em prática agora', 'O editor é gratuito, não pede cadastro e guarda tudo só no seu aparelho.', m.modelo ? `/criar-curriculo/?modelo=${m.modelo}` : '/criar-curriculo/')}
    </article>
    <aside class="lateral">
      ${sumario(h2.map(t => [t.id, t.texto]))}
      <div class="caixa"><h2>${ehGuia ? 'Outros guias' : 'Outras situações'}</h2><ul>${vizinhos(
        ehGuia ? guias : situacoes,
        artigo
      )
        .map(v => `<li><a href="${url(`${prefixo}${v.slug}/`)}">${e(v.meta.tituloCurto)}</a></li>`)
        .join('')}</ul></div>
      <div class="caixa caixa--destaque"><h2>Criar currículo grátis</h2><p>Sem cadastro e sem cobrança para baixar o PDF.</p><a class="btn btn--p" href="${url('/criar-curriculo/')}">Abrir o editor</a></div>
    </aside>
  </div>
</div>`,
  });
}

export function indiceArtigos(ctx, tipo) {
  const { situacoes, guias, pagina, md, textoDaPagina, site } = ctx;
  const ehGuia = tipo === 'guia';
  const t = textoDaPagina(ehGuia ? 'guias' : 'curriculo-para-cada-situacao');
  const caminho = ehGuia ? '/guias/' : '/curriculo-para-cada-situacao/';
  const lista = ehGuia ? guias : situacoes;
  const prefixo = ehGuia ? '/guias/' : '/';
  return pagina({
    caminho,
    titulo: t.meta.titulo,
    descricao: t.meta.descricao,
    trilha: [[caminho, t.meta.tituloCurto]],
    conteudo: `
<div class="contem">
  <header class="cab-pagina"><h1>${e(t.meta.titulo)}</h1><p class="lide">${e(t.meta.resumo)}</p></header>
  <ul class="cartoes mt-m">${lista.map(a => cartaoArtigo(ctx, a, prefixo)).join('')}</ul>
  <div class="texto mt-g">${md(t.corpo).html}</div>
  ${site.chamadaEditor()}
</div>`,
  });
}
