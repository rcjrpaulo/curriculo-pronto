// Objetivos, resumo e habilidades: texto em Markdown mais as listas montadas a partir das profissões.

import { escaparHtml as e } from '../markdown.mjs';
import { dataBr, gruposPorArea, listaCopiavel, sumario } from './comum.mjs';

function paginaComListas(ctx, { slug, caminho, gerado, sumarioExtra = [] }) {
  const { url, pagina, md, textoDaPagina, site } = ctx;
  const t = textoDaPagina(slug);
  const corpo = md(t.corpo);
  const jsonld = [
    site.jsonldArtigo({
      titulo: t.meta.titulo,
      descricao: t.meta.descricao,
      caminho,
      atualizadoEm: t.meta.atualizadoEm,
    }),
  ];
  if (t.meta.perguntas?.length) jsonld.push(site.jsonldFaq(t.meta.perguntas));
  const h2 = [...corpo.titulos.filter(x => x.nivel === 2), ...sumarioExtra];
  return pagina({
    caminho,
    titulo: t.meta.tituloSeo || t.meta.titulo,
    descricao: t.meta.descricao,
    ogTipo: 'article',
    trilha: [[caminho, t.meta.tituloCurto]],
    jsonld,
    conteudo: `
<div class="contem">
  <header class="cab-pagina"><h1>${e(t.meta.titulo)}</h1><p class="lide">${e(t.meta.resumo)}</p>
  <p class="meta-pagina">Por Equipe ${e(site.nome)} · Atualizado em ${dataBr(t.meta.atualizadoEm)}</p></header>
  <div class="duas-colunas mt-m">
    <article>
      <div class="texto">${corpo.html}</div>
      ${site.anuncio('lista-meio')}
      <div class="texto">${gerado}${site.faqHtml(t.meta.perguntas)}${site.afiliados()}</div>
      ${site.chamadaEditor('Use no seu currículo', 'No editor, estas frases aparecem por profissão e entram com um toque.')}
    </article>
    <aside class="lateral">
      ${sumario(h2.map(x => [x.id, x.texto]))}
      <div class="caixa"><h2>Relacionado</h2><ul>
        <li><a href="${url('/objetivo-para-curriculo/')}">Objetivo para currículo</a></li>
        <li><a href="${url('/resumo-profissional/')}">Resumo profissional</a></li>
        <li><a href="${url('/habilidades-para-curriculo/')}">Habilidades para currículo</a></li>
        <li><a href="${url('/exemplos-de-curriculo/')}">Exemplos por profissão</a></li>
      </ul></div>
    </aside>
  </div>
</div>`,
  });
}

export function paginaObjetivos(ctx) {
  const { url } = ctx;
  const grupos = gruposPorArea(ctx);
  const gerado =
    '<h2 id="exemplos-por-area">Exemplos de objetivo por área</h2><p>Dois exemplos de cada área. Na página da área há todos, separados por profissão.</p>' +
    grupos
      .map(g => {
        const amostra = g.lista.slice(0, 2).map(p => p.objetivos[0]);
        return `<h3 id="area-${g.area.slug}">${e(g.area.nome)}</h3>${listaCopiavel(amostra)}<p><a href="${url(`/objetivo-para-curriculo/${g.area.slug}/`)}">Ver todos os objetivos de ${e(g.area.nomeCurto)} →</a></p>`;
      })
      .join('');
  return paginaComListas(ctx, {
    slug: 'objetivo-para-curriculo',
    caminho: '/objetivo-para-curriculo/',
    gerado,
    sumarioExtra: [{ id: 'exemplos-por-area', texto: 'Exemplos por área' }],
  });
}

export function paginaObjetivosArea(ctx, area) {
  const { url, areas, profissoes, pagina, site, conteudo } = ctx;
  const lista = profissoes.filter(p => p.area === area.slug);
  const caminho = `/objetivo-para-curriculo/${area.slug}/`;
  const total = lista.reduce((s, p) => s + p.objetivos.length, 0);
  const titulo = `Objetivo para currículo: ${total} exemplos para ${area.nomeCurto}`;
  const descricao = `${total} exemplos de objetivo para currículo em ${area.nomeCurto}: ${lista
    .slice(0, 4)
    .map(p => p.profissao.toLowerCase())
    .join(', ')} e mais. Copie e adapte.`.slice(0, 165);
  const outras = areas.filter(a => a.slug !== area.slug && profissoes.some(p => p.area === a.slug));
  return pagina({
    caminho,
    titulo,
    descricao,
    ogTipo: 'article',
    trilha: [
      ['/objetivo-para-curriculo/', 'Objetivo para currículo'],
      [caminho, area.nome],
    ],
    jsonld: [site.jsonldArtigo({ titulo, descricao, caminho, atualizadoEm: conteudo.dataConteudo })],
    conteudo: `
<div class="contem">
  <header class="cab-pagina"><h1>Objetivo para currículo: exemplos para ${e(area.nomeCurto)}</h1><p class="lide">${e(area.intro)}</p></header>
  <div class="duas-colunas mt-m">
    <article>
      <div class="texto">
      ${lista
        .map(
          p =>
            `<h2 id="${p.slug}">Objetivo para currículo de ${e(p.profissao.toLowerCase())}</h2>${listaCopiavel(p.objetivos)}<p>Veja o <a href="${url(`/curriculo-de-${p.slug}/`)}">exemplo completo de currículo de ${e(p.profissao.toLowerCase())}</a>.</p>`
        )
        .join('')}
      ${site.anuncio('objetivo-area-meio')}
      <h2 id="como-adaptar">Como adaptar um objetivo pronto</h2>
      <ol>
        <li>Troque o cargo pelo nome exato que aparece no anúncio da vaga.</li>
        <li>Mantenha só um diferencial, o que tem mais a ver com aquela vaga: tempo de experiência, especialidade, turno ou curso.</li>
        <li>Corte adjetivos. Se a frase continuar fazendo sentido sem a palavra, ela não precisava estar ali.</li>
        <li>Confira se cabe em duas linhas no currículo. Mais do que isso já é resumo profissional.</li>
      </ol>
      <p>Para entender a lógica por trás, leia <a href="${url('/objetivo-para-curriculo/')}">como escrever o objetivo do currículo</a>.</p>
      </div>
      ${site.chamadaEditor('Use no seu currículo', 'No editor, os objetivos aparecem por profissão e entram com um toque.')}
    </article>
    <aside class="lateral">
      ${sumario(lista.map(p => [p.slug, p.profissao]))}
      <div class="caixa"><h2>Outras áreas</h2><ul>${outras.map(a => `<li><a href="${url(`/objetivo-para-curriculo/${a.slug}/`)}">${e(a.nome)}</a></li>`).join('')}</ul></div>
    </aside>
  </div>
</div>`,
  });
}

export function paginaResumos(ctx) {
  const { url } = ctx;
  const gerado =
    '<h2 id="exemplos-por-profissao">Exemplos de resumo profissional por profissão</h2><p>Um exemplo de cada profissão, para adaptar. Na página de cada profissão há mais versões, inclusive para quem está começando.</p>' +
    gruposPorArea(ctx)
      .map(
        g =>
          `<h3 id="area-${g.area.slug}">${e(g.area.nome)}</h3>` +
          g.lista
            .map(
              p =>
                `<figure class="exemplo"><figcaption><a href="${url(`/curriculo-de-${p.slug}/`)}">${e(p.profissao)}</a></figcaption><div class="exemplo__texto"><p>${e(p.resumos[0])}</p></div><button type="button" class="btn-copiar" data-copiar-anterior>Copiar</button></figure>`
            )
            .join('')
      )
      .join('');
  return paginaComListas(ctx, {
    slug: 'resumo-profissional',
    caminho: '/resumo-profissional/',
    gerado,
    sumarioExtra: [{ id: 'exemplos-por-profissao', texto: 'Exemplos por profissão' }],
  });
}

export function paginaHabilidades(ctx) {
  const { url, profissoes } = ctx;
  const contagem = new Map();
  for (const p of profissoes) for (const h of p.habilidadesComportamentais) contagem.set(h, (contagem.get(h) || 0) + 1);
  const comuns = [...contagem.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'))
    .slice(0, 24)
    .map(([h]) => h);
  const gerado =
    '<h2 id="comportamentais-mais-pedidas">Habilidades comportamentais mais citadas</h2><p>As que mais aparecem nas profissões deste site. Escolha três ou quatro que você consegue provar com um exemplo.</p>' +
    `<ul class="tags-lista">${comuns.map(h => `<li>${e(h)}</li>`).join('')}</ul>` +
    '<h2 id="tecnicas-por-profissao">Habilidades técnicas por profissão</h2><p>Use as palavras que aparecem no anúncio da vaga quando elas descreverem algo que você sabe fazer.</p>' +
    gruposPorArea(ctx)
      .map(
        g =>
          `<h3 id="area-${g.area.slug}">${e(g.area.nome)}</h3>` +
          g.lista
            .map(
              p =>
                `<p><strong><a href="${url(`/curriculo-de-${p.slug}/`)}">${e(p.profissao)}</a></strong></p><ul class="tags-lista">${p.habilidadesTecnicas.map(h => `<li>${e(h)}</li>`).join('')}</ul>`
            )
            .join('')
      )
      .join('');
  return paginaComListas(ctx, {
    slug: 'habilidades-para-curriculo',
    caminho: '/habilidades-para-curriculo/',
    gerado,
    sumarioExtra: [
      { id: 'comportamentais-mais-pedidas', texto: 'Comportamentais mais citadas' },
      { id: 'tecnicas-por-profissao', texto: 'Técnicas por profissão' },
    ],
  });
}
