// "Currículo de <profissão>" e a lista de todas as profissões.

import { MODELOS } from '../../../src/js/modelo.js';
import { escaparHtml as e } from '../markdown.mjs';
import { cartaoProfissao, folha, listaCopiavel, sumario } from './comum.mjs';

function exemplo(ctx, p, nomeMin) {
  const { url } = ctx;
  const modelo = MODELOS.find(m => m.id === p.exemplo.modelo);
  return `<section>
        <h2 id="exemplo" class="mt-0">Exemplo de currículo de ${e(nomeMin)}</h2>
        <div class="exemplo-curriculo">
          <p class="exemplo-curriculo__aviso">Exemplo fictício: a pessoa, as empresas e os números foram inventados para servir de referência. Modelo ${e(modelo.nome)}.</p>
          ${folha(p.exemplo, { h: 3, inteira: true })}
          <div class="exemplo-curriculo__acoes">
            <a class="btn" href="${url(`/criar-curriculo/?exemplo=${p.slug}`)}">Usar este exemplo</a>
            <a class="btn btn--claro" href="${url('/modelos-de-curriculo/')}">Ver outros modelos</a>
          </div>
        </div>
      </section>`;
}

function textos(ctx, p, nomeMin) {
  const { url, areas, site } = ctx;
  const area = areas.find(a => a.slug === p.area);
  return `<div class="texto">
        <h2 id="recrutador">O que o recrutador procura em um currículo de ${e(nomeMin)}</h2>
        <ul>${p.recrutador.map(i => `<li>${e(i)}</li>`).join('')}</ul>

        <h2 id="objetivos">Objetivos prontos para currículo de ${e(nomeMin)}</h2>
        <p>Escolha o que mais parece com a sua situação e troque os detalhes. O objetivo deve mudar a cada vaga.</p>
        ${listaCopiavel(p.objetivos)}
        <p>Mais opções em <a href="${url(`/objetivo-para-curriculo/${p.area}/`)}">objetivos para ${e(area.nomeCurto)}</a>.</p>

        ${site.anuncio('profissao-meio')}

        <h2 id="resumo">Resumo profissional de ${e(nomeMin)}</h2>
        <p>O resumo vai logo depois do objetivo e precisa ser verdadeiro para você. Use como ponto de partida.</p>
        ${listaCopiavel(p.resumos)}

        <h2 id="habilidades">Habilidades para currículo de ${e(nomeMin)}</h2>
        <h3>Técnicas</h3>
        <ul class="tags-lista">${p.habilidadesTecnicas.map(h => `<li>${e(h)}</li>`).join('')}</ul>
        <h3>Comportamentais</h3>
        <ul class="tags-lista">${p.habilidadesComportamentais.map(h => `<li>${e(h)}</li>`).join('')}</ul>
        <p>Liste só o que você consegue comprovar em uma conversa. De 6 a 10 itens é o bastante.</p>

        <h2 id="realizacoes">Verbos e realizações típicas</h2>
        <p>Comece cada linha da experiência por um verbo de ação:</p>
        <ul class="tags-lista">${p.verbos.map(v => `<li>${e(v)}</li>`).join('')}</ul>
        <p>Exemplos de como transformar tarefa em resultado. Os números são ilustrativos: use os seus.</p>
        <ul>${p.realizacoes.map(r => `<li>${e(r)}</li>`).join('')}</ul>

        <h2 id="erros">Erros comuns no currículo de ${e(nomeMin)}</h2>
        <ul>${p.erros.map(r => `<li>${e(r)}</li>`).join('')}</ul>

        ${site.faqHtml(p.perguntas)}
        ${site.fontesHtml(p.fontes)}
        ${site.afiliados()}
      </div>`;
}

function lateral(ctx, p, nomeMin) {
  const { url, porSlug } = ctx;
  const secoes = [
    ['exemplo', `Exemplo de currículo de ${nomeMin}`],
    ['recrutador', 'O que o recrutador procura'],
    ['objetivos', 'Objetivos prontos'],
    ['resumo', 'Resumo profissional'],
    ['habilidades', 'Habilidades'],
    ['realizacoes', 'Verbos e realizações'],
    ['erros', 'Erros comuns'],
    ['perguntas-frequentes', 'Perguntas frequentes'],
  ];
  const relacionadas = p.relacionadas.map(s => porSlug.get(s)).filter(Boolean);
  return `<aside class="lateral">
      ${sumario(secoes)}
      <div class="caixa"><h2>Profissões parecidas</h2><ul>${relacionadas.map(r => `<li><a href="${url(`/curriculo-de-${r.slug}/`)}">Currículo de ${e(r.profissao)}</a></li>`).join('')}</ul></div>
      <div class="caixa"><h2>Leia também</h2><ul>
        <li><a href="${url('/guias/como-fazer-um-curriculo/')}">Como fazer um currículo passo a passo</a></li>
        <li><a href="${url('/guias/como-passar-na-triagem-automatica-ats/')}">Como passar na triagem automática (ATS)</a></li>
        <li><a href="${url('/guias/como-enviar-curriculo-por-email-e-whatsapp/')}">Como enviar por e-mail e WhatsApp</a></li>
        <li><a href="${url('/habilidades-para-curriculo/')}">Habilidades para currículo</a></li>
      </ul></div>
    </aside>`;
}

export function paginaProfissao(ctx, p) {
  const { url, pagina, site, conteudo } = ctx;
  const caminho = `/curriculo-de-${p.slug}/`;
  const nomeMin = p.profissao.toLowerCase();
  const titulo = `Currículo de ${p.profissao}: exemplo pronto e como fazer`;
  return pagina({
    caminho,
    titulo,
    descricao: p.descricao,
    ogTipo: 'article',
    trilha: [
      ['/exemplos-de-curriculo/', 'Exemplos de currículo'],
      [caminho, p.profissao],
    ],
    css: ['/assets/css/curriculo.css'],
    jsonld: [
      site.jsonldArtigo({ titulo, descricao: p.descricao, caminho, atualizadoEm: conteudo.dataConteudo }),
      site.jsonldFaq(p.perguntas),
    ],
    conteudo: `
<div class="contem">
  <header class="cab-pagina">
    <h1>Currículo de ${e(p.profissao)}: exemplo pronto e como fazer</h1>
    <p class="lide">${e(p.intro)}</p>
    ${p.sinonimos ? `<p class="meta-pagina">Também serve para: ${p.sinonimos.map(e).join(', ')}.</p>` : ''}
    <div class="cab-pagina__acoes">
      <a class="btn btn--grande" href="${url(`/criar-curriculo/?exemplo=${p.slug}`)}">Usar este exemplo</a>
      <a class="btn btn--claro" href="${url('/criar-curriculo/')}">Começar em branco</a>
    </div>
  </header>
  <div class="duas-colunas mt-m">
    <div>
      ${exemplo(ctx, p, nomeMin)}
      ${textos(ctx, p, nomeMin)}
      ${site.chamadaEditor(`Monte o seu currículo de ${nomeMin}`, 'Abra o exemplo no editor, troque os dados pelos seus e baixe em PDF. Grátis e sem cadastro.', `/criar-curriculo/?exemplo=${p.slug}`, 'Usar este exemplo')}
    </div>
    ${lateral(ctx, p, nomeMin)}
  </div>
</div>`,
  });
}

export function indiceProfissoes(ctx) {
  const { areas, profissoes, pagina, site } = ctx;
  const caminho = '/exemplos-de-curriculo/';
  const grupos = areas
    .map(a => ({ area: a, lista: profissoes.filter(p => p.area === a.slug) }))
    .filter(g => g.lista.length);
  return pagina({
    caminho,
    titulo: `Exemplos de currículo por profissão: ${profissoes.length} modelos prontos`,
    descricao: `Exemplos de currículo prontos para ${profissoes.length} profissões, com objetivos, resumo e habilidades de cada área. Abra no editor e baixe em PDF grátis.`,
    trilha: [[caminho, 'Exemplos de currículo']],
    jsonld: [
      {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: 'Exemplos de currículo por profissão',
        itemListElement: profissoes.map((p, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: `Currículo de ${p.profissao}`,
          url: site.abs(`/curriculo-de-${p.slug}/`),
        })),
      },
    ],
    conteudo: `
<div class="contem">
  <header class="cab-pagina">
    <h1>Exemplos de currículo por profissão</h1>
    <p class="lide">São ${profissoes.length} profissões. Cada página tem um currículo completo de exemplo (fictício), objetivos e resumo prontos, as habilidades que a área pede e os erros que mais derrubam candidatos. Um toque abre o exemplo no editor para você trocar pelos seus dados.</p>
  </header>
  <div class="mt-m">
  ${grupos
    .map(
      g =>
        `<section class="grupo-area"><h2 id="${g.area.slug}">${e(g.area.nome)}</h2><ul class="cartoes">${g.lista.map(p => cartaoProfissao(ctx, p)).join('')}</ul></section>`
    )
    .join('')}
  </div>
  ${site.anuncio('profissoes-fim')}
  ${site.chamadaEditor('Não achou a sua profissão?', 'O editor serve para qualquer área. Comece em branco e use as dicas de cada campo.')}
</div>`,
  });
}
