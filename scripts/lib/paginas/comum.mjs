// O que mais de uma família de páginas usa: o contexto (conteúdo, moldura, atalhos), a folha de currículo,
// os cartões e as listas com botão "Copiar".

import { MODELOS } from '../../../src/js/modelo.js';
import { renderCurriculo } from '../../../src/js/render.js';
import { escaparHtml as e, markdownParaHtml } from '../markdown.mjs';

export const dataBr = iso => iso.split('-').reverse().join('/');

// Currículo renderizado dentro de uma "folha" em escala.
export function folha(documento, { h = 3, inteira = false, decorativa = false } = {}) {
  const attrs = decorativa ? ' aria-hidden="true" inert data-nosnippet' : '';
  return `<div class="folha" data-folha="${inteira ? 'inteira' : 'capa'}"${attrs}>${renderCurriculo(documento, { h })}</div>`;
}

// Em cada modelo mostramos o exemplo de uma profissão diferente.
const VITRINE = {
  classico: 'auxiliar-administrativo',
  moderno: 'vendedor',
  compacto: 'analista-de-rh',
  'primeiro-emprego': 'jovem-aprendiz',
  executivo: 'contador',
  criativo: 'designer',
};

/** Reúne o que as páginas precisam: o conteúdo, a moldura do site e os atalhos para montar cada página. */
export function criarContexto(site, conteudo, modelosTexto) {
  const { url } = site;
  const { areas, profissoes, situacoes, guias, paginas } = conteudo;
  const porSlug = new Map(profissoes.map(p => [p.slug, p]));
  const dadosRodape = { situacoes, guias };
  const pagina = p => ({ caminho: p.caminho, html: site.pagina({ ...p, dados: dadosRodape }) });
  const md = fonte => markdownParaHtml(fonte, { resolverLink: u => (u.startsWith('/') ? url(u) : u) });
  const textoDaPagina = slug => {
    const p = paginas.find(x => x.slug === slug);
    if (!p) throw new Error(`falta o arquivo conteudo/paginas/${slug}.md`);
    return p;
  };

  const exemploDe = slug => porSlug.get(slug)?.exemplo || profissoes[0].exemplo;

  const docDoModelo = idModelo => {
    const ex = exemploDe(VITRINE[idModelo]);
    return { modelo: idModelo, cor: ex.cor, curriculo: ex.curriculo };
  };
  const profissaoDaVitrine = idModelo => porSlug.get(VITRINE[idModelo]) || profissoes[0];
  return {
    site,
    url,
    conteudo,
    modelosTexto,
    areas,
    profissoes,
    situacoes,
    guias,
    porSlug,
    pagina,
    md,
    textoDaPagina,
    docDoModelo,
    profissaoDaVitrine,
  };
}

export function gradeModelos(ctx, nivel = 3) {
  const { url, docDoModelo, profissaoDaVitrine } = ctx;
  return `<ul class="modelos">${MODELOS.map(m => {
    const prof = profissaoDaVitrine(m.id);
    return `<li class="modelo">
  <a class="modelo__folha" href="${url(`/modelos-de-curriculo/${m.id}/`)}" aria-label="Ver o modelo ${e(m.nome)}">${folha(docDoModelo(m.id), { h: 5, decorativa: true })}</a>
  <h${nivel}><a href="${url(`/modelos-de-curriculo/${m.id}/`)}">${e(m.nome)}</a></h${nivel}>
  <p>${e(m.resumo)} <span class="so-leitor">Exemplo exibido: ${e(prof.profissao)}.</span></p>
  <a class="modelo__usar" href="${url(`/criar-curriculo/?modelo=${m.id}`)}">Usar este modelo →</a>
</li>`;
  }).join('')}</ul>`;
}

export const cartaoProfissao = ({ url }, p) =>
  `<li><a class="cartao" href="${url(`/curriculo-de-${p.slug}/`)}"><strong>Currículo de ${e(p.profissao)}</strong><span>Exemplo pronto, objetivos e habilidades</span></a></li>`;

export const cartaoArtigo = ({ url }, a, prefixo) =>
  `<li><a class="cartao" href="${url(`${prefixo}${a.slug}/`)}"><strong>${e(a.meta.tituloCurto)}</strong><span>${e(a.meta.resumo)}</span></a></li>`;

export const listaCopiavel = itens =>
  `<ul class="lista-copiavel">${itens.map(t => `<li><span>${e(t)}</span><button type="button" class="btn-copiar" data-copiar-anterior>Copiar</button></li>`).join('')}</ul>`;

export const gruposPorArea = ({ areas, profissoes }) =>
  areas.map(a => ({ area: a, lista: profissoes.filter(p => p.area === a.slug) })).filter(g => g.lista.length);

/** Sumário lateral "Nesta página". itens: [[id, texto]] */
export const sumario = itens =>
  `<nav class="caixa sumario" aria-label="Nesta página"><h2>Nesta página</h2><ol>${itens.map(([id, texto]) => `<li><a href="#${id}">${e(texto)}</a></li>`).join('')}</ol></nav>`;

/** Página de texto corrido: título, corpo e trilha de um nível. */
export function simples({ pagina }, { caminho, titulo, descricao, rotulo, corpo }) {
  return pagina({
    caminho,
    titulo,
    descricao,
    trilha: [[caminho, rotulo]],
    conteudo: `<div class="contem"><header class="cab-pagina"><h1>${e(titulo)}</h1></header><div class="texto">${corpo}</div></div>`,
  });
}
