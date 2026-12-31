// Montagem das páginas de conteúdo. Cada função devolve { caminho, html }.

import { MODELOS } from '../../src/js/modelo.js';
import { renderCurriculo } from '../../src/js/render.js';
import { escaparHtml as e, markdownParaHtml } from './markdown.mjs';

const dataBr = iso => iso.split('-').reverse().join('/');

export function criarPaginas(site, conteudo, modelosTexto) {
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

  // Currículo renderizado dentro de uma "folha" em escala.
  function folha(documento, { h = 3, inteira = false, decorativa = false } = {}) {
    const attrs = decorativa ? ' aria-hidden="true" inert data-nosnippet' : '';
    return `<div class="folha" data-folha="${inteira ? 'inteira' : 'capa'}"${attrs}>${renderCurriculo(documento, { h })}</div>`;
  }

  const exemploDe = slug => porSlug.get(slug)?.exemplo || profissoes[0].exemplo;

  // Em cada modelo mostramos o exemplo de uma profissão diferente.
  const VITRINE = {
    classico: 'auxiliar-administrativo',
    moderno: 'vendedor',
    compacto: 'analista-de-rh',
    'primeiro-emprego': 'jovem-aprendiz',
    executivo: 'contador',
    criativo: 'designer',
  };
  const docDoModelo = idModelo => {
    const ex = exemploDe(VITRINE[idModelo]);
    return { modelo: idModelo, cor: ex.cor, curriculo: ex.curriculo };
  };
  const profissaoDaVitrine = idModelo => porSlug.get(VITRINE[idModelo]) || profissoes[0];

  function gradeModelos(nivel = 3) {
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

  const cartaoProfissao = p =>
    `<li><a class="cartao" href="${url(`/curriculo-de-${p.slug}/`)}"><strong>Currículo de ${e(p.profissao)}</strong><span>Exemplo pronto, objetivos e habilidades</span></a></li>`;
  const cartaoArtigo = (a, prefixo) =>
    `<li><a class="cartao" href="${url(`${prefixo}${a.slug}/`)}"><strong>${e(a.meta.tituloCurto)}</strong><span>${e(a.meta.resumo)}</span></a></li>`;

  // ------------------------------------------------------------------------------------------
  // Home
  // ------------------------------------------------------------------------------------------
  const FAQ_HOME = [
    {
      p: 'É grátis mesmo? Em que momento cobram?',
      r: "Em nenhum. Criar, editar, trocar de modelo e baixar o currículo em PDF ou Word é gratuito, sem limite de downloads e sem marca d'água. Não existe plano pago nem cadastro de cartão.",
    },
    {
      p: 'Preciso criar conta ou informar e-mail?',
      r: 'Não. O editor abre direto e não pede cadastro. O e-mail que você digita é só o que vai aparecer no seu currículo.',
    },
    {
      p: 'Para onde vão os meus dados?',
      r: 'Para lugar nenhum. Tudo o que você digita, inclusive a foto, fica guardado no armazenamento do próprio navegador, no seu aparelho. O site não tem servidor que receba currículos. Você pode apagar tudo a qualquer momento pelo botão "Apagar tudo".',
    },
    {
      p: 'O PDF passa nos sistemas de triagem (ATS)?',
      r: 'O PDF é gerado com texto de verdade, selecionável, que é o que esses sistemas conseguem ler. O modelo Clássico é o mais seguro, por ter uma coluna só. Nenhum formato garante aprovação: o que mais pesa é o conteúdo ter relação com a vaga.',
    },
    {
      p: 'Consigo continuar depois ou em outro aparelho?',
      r: 'Sim. O currículo fica salvo automaticamente no navegador em que você criou. Para levar a outro aparelho ou guardar uma cópia, use "Exportar" para baixar um arquivo .json e "Importar" no outro aparelho.',
    },
    {
      p: 'Funciona no celular?',
      r: 'Funciona. O editor foi pensado primeiro para o celular: você preenche em uma aba, vê o currículo em outra e salva o PDF pela opção de imprimir do próprio navegador.',
    },
    {
      p: 'Como o site se mantém?',
      r: 'É um projeto independente. As páginas de conteúdo podem exibir anúncios identificados como publicidade. O editor continua gratuito e nenhum dado de currículo é coletado, até porque o site não os recebe.',
    },
  ];

  function home() {
    const heroiDoc = docDoModelo('moderno');
    const destaque = [
      'auxiliar-administrativo',
      'vendedor',
      'atendente',
      'recepcionista',
      'operador-de-caixa',
      'motorista',
      'auxiliar-de-producao',
      'tecnico-de-enfermagem',
      'jovem-aprendiz',
      'estoquista',
      'professor',
      'auxiliar-de-limpeza',
    ]
      .map(s => porSlug.get(s))
      .filter(Boolean);
    const conteudoHtml = `
<section class="heroi">
  <div class="contem heroi__grade">
    <div>
      <h1>Faça seu currículo e baixe em PDF. <span class="marca-texto">Grátis de verdade.</span></h1>
      <p class="heroi__sub">Sem cadastro e sem cobrança na hora de baixar. Você preenche, escolhe o modelo e salva. O que você digita fica só no seu aparelho.</p>
      <div class="heroi__acoes">
        <a class="btn btn--grande" href="${url('/criar-curriculo/')}">Criar meu currículo</a>
        <a class="btn btn--claro" href="#modelos">Ver os 6 modelos</a>
      </div>
      <p class="heroi__nota">Abre direto no editor. Funciona no celular.</p>
    </div>
    <div class="heroi__folha">${folha(heroiDoc, { h: 5, decorativa: true })}</div>
  </div>
  <div class="contem">
    <ul class="promessas">
      <li><strong>Baixar não custa nada</strong><span>PDF e Word liberados, sem limite e sem marca d'água. Não existe plano pago.</span></li>
      <li><strong>Sem cadastro</strong><span>Nada de criar conta, confirmar e-mail ou deixar telefone para "liberar o download".</span></li>
      <li><strong>Seus dados não saem do aparelho</strong><span>O currículo é montado e guardado no seu navegador. O site não recebe nem armazena nada.</span></li>
    </ul>
  </div>
</section>

<section class="bloco" id="modelos">
  <div class="contem">
    <div class="bloco__cab"><div><h2>Seis modelos, todos liberados</h2><p>Troque de modelo e de cor quando quiser: o texto se rearruma sozinho.</p></div><a href="${url('/modelos-de-curriculo/')}">Comparar os modelos →</a></div>
    ${gradeModelos(3)}
  </div>
</section>

<section class="bloco">
  <div class="contem">
    <h2>Como funciona</h2>
    <ol class="passos">
      <li><strong>Preencha por partes</strong><span>Dados pessoais, objetivo, experiência, formação e habilidades, com dica em cada campo e frases prontas por profissão.</span></li>
      <li><strong>Confira e ajuste</strong><span>Veja o currículo em tamanho A4 enquanto digita. O verificador aponta o que falta, sem nota inventada.</span></li>
      <li><strong>Baixe e envie</strong><span>Salve em PDF com texto selecionável ou em Word. Depois, use os modelos de e-mail e de carta de apresentação.</span></li>
    </ol>
    ${site.chamadaEditor('Leva uns dez minutos', 'Comece em branco ou a partir de um exemplo pronto da sua profissão.')}
  </div>
</section>

<section class="bloco">
  <div class="contem">
    <div class="bloco__cab"><div><h2>Exemplos de currículo por profissão</h2><p>Cada página traz um currículo completo, objetivos, resumo e habilidades da área. Um toque abre o exemplo no editor.</p></div><a href="${url('/exemplos-de-curriculo/')}">Ver as ${profissoes.length} profissões →</a></div>
    <ul class="cartoes">${destaque.map(cartaoProfissao).join('')}</ul>
  </div>
</section>

<section class="bloco">
  <div class="contem">
    <div class="bloco__cab"><div><h2>Currículo para a sua situação</h2><p>Primeiro emprego, tempo parado, mudança de área: cada caso pede uma ordem diferente das informações.</p></div><a href="${url('/curriculo-para-cada-situacao/')}">Todas as situações →</a></div>
    <ul class="etiquetas">${situacoes.map(s => `<li><a href="${url(`/${s.slug}/`)}">${e(s.meta.tituloCurto)}</a></li>`).join('')}</ul>
  </div>
</section>

<section class="bloco">
  <div class="contem">
    <div class="bloco__cab"><div><h2>Frases prontas e ferramentas</h2></div></div>
    <ul class="cartoes">
      <li><a class="cartao" href="${url('/objetivo-para-curriculo/')}"><strong>Objetivo para currículo</strong><span>Exemplos por área para copiar e adaptar.</span></a></li>
      <li><a class="cartao" href="${url('/resumo-profissional/')}"><strong>Resumo profissional</strong><span>Como escrever e modelos por profissão.</span></a></li>
      <li><a class="cartao" href="${url('/habilidades-para-curriculo/')}"><strong>Habilidades para currículo</strong><span>Listas técnicas e comportamentais.</span></a></li>
      <li><a class="cartao" href="${url('/gerador-de-carta-de-apresentacao/')}"><strong>Carta de apresentação</strong><span>Preencha os campos e copie a carta pronta.</span></a></li>
      <li><a class="cartao" href="${url('/gerador-de-email-para-enviar-curriculo/')}"><strong>E-mail para enviar currículo</strong><span>Assunto e mensagem para e-mail e WhatsApp.</span></a></li>
    </ul>
  </div>
</section>

<section class="bloco">
  <div class="contem">
    <div class="bloco__cab"><div><h2>Guias diretos ao ponto</h2></div><a href="${url('/guias/')}">Todos os guias →</a></div>
    <ul class="cartoes">${guias
      .slice(0, 6)
      .map(g => cartaoArtigo(g, '/guias/'))
      .join('')}</ul>
  </div>
</section>

<section class="bloco">
  <div class="contem texto">
    ${site.faqHtml(FAQ_HOME, 'Perguntas frequentes')}
  </div>
</section>
${site.apoio() ? `<section class="bloco"><div class="contem texto">${site.apoio()}</div></section>` : ''}
`;
    return pagina({
      caminho: '/',
      titulo: 'Currículo Pronto: criar currículo grátis em PDF, sem cadastro',
      tituloCompleto: 'Criar currículo grátis em PDF, sem cadastro | Currículo Pronto',
      descricao:
        'Gerador de currículo gratuito de verdade: 6 modelos, download em PDF e Word sem cadastro e sem cobrança. Seus dados ficam só no seu aparelho.',
      conteudo: conteudoHtml,
      css: ['/assets/css/curriculo.css'],
      jsonld: [
        {
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: site.nome,
          url: site.abs('/'),
          inLanguage: 'pt-BR',
          description: 'Gerador de currículo gratuito que roda todo no navegador.',
          publisher: { '@type': 'Organization', name: site.nome, url: site.abs('/'), logo: site.abs('/icone-512.png') },
        },
        site.jsonldFaq(FAQ_HOME),
      ],
    });
  }

  // ------------------------------------------------------------------------------------------
  // Modelos
  // ------------------------------------------------------------------------------------------
  function indiceModelos() {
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
  ${gradeModelos(2)}
  ${site.anuncio('modelos-meio')}
  <div class="texto mt-g">${corpo.html}${site.faqHtml(t.meta.perguntas)}</div>
  ${site.chamadaEditor()}
</div>`,
    });
  }

  function paginaModelo(m) {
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

  // ------------------------------------------------------------------------------------------
  // Profissões
  // ------------------------------------------------------------------------------------------
  const listaCopiavel = itens =>
    `<ul class="lista-copiavel">${itens.map(t => `<li><span>${e(t)}</span><button type="button" class="btn-copiar" data-copiar-anterior>Copiar</button></li>`).join('')}</ul>`;
  const nomeArea = slug => areas.find(a => a.slug === slug);

  function paginaProfissao(p) {
    const caminho = `/curriculo-de-${p.slug}/`;
    const area = nomeArea(p.area);
    const nomeMin = p.profissao.toLowerCase();
    const titulo = `Currículo de ${p.profissao}: exemplo pronto e como fazer`;
    const relacionadas = p.relacionadas.map(s => porSlug.get(s)).filter(Boolean);
    const modelo = MODELOS.find(m => m.id === p.exemplo.modelo);
    const sumario = [
      ['exemplo', `Exemplo de currículo de ${nomeMin}`],
      ['recrutador', 'O que o recrutador procura'],
      ['objetivos', 'Objetivos prontos'],
      ['resumo', 'Resumo profissional'],
      ['habilidades', 'Habilidades'],
      ['realizacoes', 'Verbos e realizações'],
      ['erros', 'Erros comuns'],
      ['perguntas-frequentes', 'Perguntas frequentes'],
    ];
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
      <section>
        <h2 id="exemplo" class="mt-0">Exemplo de currículo de ${e(nomeMin)}</h2>
        <div class="exemplo-curriculo">
          <p class="exemplo-curriculo__aviso">Exemplo fictício: a pessoa, as empresas e os números foram inventados para servir de referência. Modelo ${e(modelo.nome)}.</p>
          ${folha(p.exemplo, { h: 3, inteira: true })}
          <div class="exemplo-curriculo__acoes">
            <a class="btn" href="${url(`/criar-curriculo/?exemplo=${p.slug}`)}">Usar este exemplo</a>
            <a class="btn btn--claro" href="${url('/modelos-de-curriculo/')}">Ver outros modelos</a>
          </div>
        </div>
      </section>
      <div class="texto">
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
      </div>
      ${site.chamadaEditor(`Monte o seu currículo de ${nomeMin}`, 'Abra o exemplo no editor, troque os dados pelos seus e baixe em PDF. Grátis e sem cadastro.', `/criar-curriculo/?exemplo=${p.slug}`, 'Usar este exemplo')}
    </div>
    <aside class="lateral">
      <nav class="caixa sumario" aria-label="Nesta página"><h2>Nesta página</h2><ol>${sumario.map(([id, rot]) => `<li><a href="#${id}">${e(rot)}</a></li>`).join('')}</ol></nav>
      <div class="caixa"><h2>Profissões parecidas</h2><ul>${relacionadas.map(r => `<li><a href="${url(`/curriculo-de-${r.slug}/`)}">Currículo de ${e(r.profissao)}</a></li>`).join('')}</ul></div>
      <div class="caixa"><h2>Leia também</h2><ul>
        <li><a href="${url('/guias/como-fazer-um-curriculo/')}">Como fazer um currículo passo a passo</a></li>
        <li><a href="${url('/guias/como-passar-na-triagem-automatica-ats/')}">Como passar na triagem automática (ATS)</a></li>
        <li><a href="${url('/guias/como-enviar-curriculo-por-email-e-whatsapp/')}">Como enviar por e-mail e WhatsApp</a></li>
        <li><a href="${url('/habilidades-para-curriculo/')}">Habilidades para currículo</a></li>
      </ul></div>
    </aside>
  </div>
</div>`,
    });
  }

  function indiceProfissoes() {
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
        `<section class="grupo-area"><h2 id="${g.area.slug}">${e(g.area.nome)}</h2><ul class="cartoes">${g.lista.map(cartaoProfissao).join('')}</ul></section>`
    )
    .join('')}
  </div>
  ${site.anuncio('profissoes-fim')}
  ${site.chamadaEditor('Não achou a sua profissão?', 'O editor serve para qualquer área. Comece em branco e use as dicas de cada campo.')}
</div>`,
    });
  }

  // ------------------------------------------------------------------------------------------
  // Artigos: situações (na raiz) e guias (/guias/...)
  // ------------------------------------------------------------------------------------------
  function paginaArtigo(artigo) {
    const ehGuia = artigo.tipo === 'guia';
    const caminho = ehGuia ? `/guias/${artigo.slug}/` : `/${artigo.slug}/`;
    const m = artigo.meta;
    const corpo = md(artigo.corpo);
    const h2 = corpo.titulos.filter(t => t.nivel === 2);
    const prof = m.exemplo ? porSlug.get(m.exemplo) : null;
    const irmaos = (ehGuia ? guias : situacoes).filter(x => x.slug !== artigo.slug);
    const posicao = (ehGuia ? guias : situacoes).findIndex(x => x.slug === artigo.slug);
    const vizinhos = [...irmaos.slice(posicao), ...irmaos.slice(0, posicao)].slice(0, 4);
    const prefixo = ehGuia ? '/guias/' : '/';
    const blocoExemplo = prof
      ? `<section><h2 id="exemplo-de-curriculo">Exemplo de currículo: ${e(prof.profissao.toLowerCase())}</h2>
<div class="exemplo-curriculo">
  <p class="exemplo-curriculo__aviso">Exemplo fictício, para servir de referência.</p>
  ${folha(m.modelo ? { ...prof.exemplo, modelo: m.modelo } : prof.exemplo, { h: 3, inteira: true })}
  <div class="exemplo-curriculo__acoes">
    <a class="btn" href="${url(`/criar-curriculo/?exemplo=${prof.slug}${m.modelo ? `&modelo=${m.modelo}` : ''}`)}">Usar este exemplo</a>
    <a class="btn btn--claro" href="${url(`/curriculo-de-${prof.slug}/`)}">Ver a página de ${e(prof.profissao.toLowerCase())}</a>
  </div>
</div></section>`
      : '';
    const jsonld = [
      site.jsonldArtigo({ titulo: m.titulo, descricao: m.descricao, caminho, atualizadoEm: m.atualizadoEm }),
    ];
    if (m.perguntas?.length) jsonld.push(site.jsonldFaq(m.perguntas));
    return pagina({
      caminho,
      titulo: m.tituloSeo || m.titulo,
      descricao: m.descricao,
      ogTipo: 'article',
      trilha: ehGuia
        ? [
            ['/guias/', 'Guias'],
            [caminho, m.tituloCurto],
          ]
        : [
            ['/curriculo-para-cada-situacao/', 'Situações'],
            [caminho, m.tituloCurto],
          ],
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
      ${blocoExemplo}
      <div class="texto">
        ${site.faqHtml(m.perguntas)}
        ${site.fontesHtml(m.fontes)}
        ${site.afiliados()}
      </div>
      ${site.chamadaEditor(m.modelo ? `Comece pelo modelo ${MODELOS.find(x => x.id === m.modelo).nome}` : 'Coloque em prática agora', 'O editor é gratuito, não pede cadastro e guarda tudo só no seu aparelho.', m.modelo ? `/criar-curriculo/?modelo=${m.modelo}` : '/criar-curriculo/')}
    </article>
    <aside class="lateral">
      <nav class="caixa sumario" aria-label="Nesta página"><h2>Nesta página</h2><ol>${h2.map(t => `<li><a href="#${t.id}">${e(t.texto)}</a></li>`).join('')}</ol></nav>
      <div class="caixa"><h2>${ehGuia ? 'Outros guias' : 'Outras situações'}</h2><ul>${vizinhos.map(v => `<li><a href="${url(`${prefixo}${v.slug}/`)}">${e(v.meta.tituloCurto)}</a></li>`).join('')}</ul></div>
      <div class="caixa caixa--destaque"><h2>Criar currículo grátis</h2><p>Sem cadastro e sem cobrança para baixar o PDF.</p><a class="btn btn--p" href="${url('/criar-curriculo/')}">Abrir o editor</a></div>
    </aside>
  </div>
</div>`,
    });
  }

  function indiceArtigos(tipo) {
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
  <ul class="cartoes mt-m">${lista.map(a => cartaoArtigo(a, prefixo)).join('')}</ul>
  <div class="texto mt-g">${md(t.corpo).html}</div>
  ${site.chamadaEditor()}
</div>`,
    });
  }

  // ------------------------------------------------------------------------------------------
  // Objetivos, resumo e habilidades (texto + listas geradas a partir das profissões)
  // ------------------------------------------------------------------------------------------
  const gruposPorArea = () =>
    areas.map(a => ({ area: a, lista: profissoes.filter(p => p.area === a.slug) })).filter(g => g.lista.length);

  function paginaComListas({ slug, caminho, gerado, sumarioExtra = [] }) {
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
      <nav class="caixa sumario" aria-label="Nesta página"><h2>Nesta página</h2><ol>${h2.map(x => `<li><a href="#${x.id}">${e(x.texto)}</a></li>`).join('')}</ol></nav>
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

  function paginaObjetivos() {
    const grupos = gruposPorArea();
    const gerado =
      '<h2 id="exemplos-por-area">Exemplos de objetivo por área</h2><p>Dois exemplos de cada área. Na página da área há todos, separados por profissão.</p>' +
      grupos
        .map(g => {
          const amostra = g.lista.slice(0, 2).map(p => p.objetivos[0]);
          return `<h3 id="area-${g.area.slug}">${e(g.area.nome)}</h3>${listaCopiavel(amostra)}<p><a href="${url(`/objetivo-para-curriculo/${g.area.slug}/`)}">Ver todos os objetivos de ${e(g.area.nomeCurto)} →</a></p>`;
        })
        .join('');
    return paginaComListas({
      slug: 'objetivo-para-curriculo',
      caminho: '/objetivo-para-curriculo/',
      gerado,
      sumarioExtra: [{ id: 'exemplos-por-area', texto: 'Exemplos por área' }],
    });
  }

  function paginaObjetivosArea(area) {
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
      <nav class="caixa sumario" aria-label="Nesta página"><h2>Nesta página</h2><ol>${lista.map(p => `<li><a href="#${p.slug}">${e(p.profissao)}</a></li>`).join('')}</ol></nav>
      <div class="caixa"><h2>Outras áreas</h2><ul>${outras.map(a => `<li><a href="${url(`/objetivo-para-curriculo/${a.slug}/`)}">${e(a.nome)}</a></li>`).join('')}</ul></div>
    </aside>
  </div>
</div>`,
    });
  }

  function paginaResumos() {
    const gerado =
      '<h2 id="exemplos-por-profissao">Exemplos de resumo profissional por profissão</h2><p>Um exemplo de cada profissão, para adaptar. Na página de cada profissão há mais versões, inclusive para quem está começando.</p>' +
      gruposPorArea()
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
    return paginaComListas({
      slug: 'resumo-profissional',
      caminho: '/resumo-profissional/',
      gerado,
      sumarioExtra: [{ id: 'exemplos-por-profissao', texto: 'Exemplos por profissão' }],
    });
  }

  function paginaHabilidades() {
    const contagem = new Map();
    for (const p of profissoes)
      for (const h of p.habilidadesComportamentais) contagem.set(h, (contagem.get(h) || 0) + 1);
    const comuns = [...contagem.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'))
      .slice(0, 24)
      .map(([h]) => h);
    const gerado =
      '<h2 id="comportamentais-mais-pedidas">Habilidades comportamentais mais citadas</h2><p>As que mais aparecem nas profissões deste site. Escolha três ou quatro que você consegue provar com um exemplo.</p>' +
      `<ul class="tags-lista">${comuns.map(h => `<li>${e(h)}</li>`).join('')}</ul>` +
      '<h2 id="tecnicas-por-profissao">Habilidades técnicas por profissão</h2><p>Use as palavras que aparecem no anúncio da vaga quando elas descreverem algo que você sabe fazer.</p>' +
      gruposPorArea()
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
    return paginaComListas({
      slug: 'habilidades-para-curriculo',
      caminho: '/habilidades-para-curriculo/',
      gerado,
      sumarioExtra: [
        { id: 'comportamentais-mais-pedidas', texto: 'Comportamentais mais citadas' },
        { id: 'tecnicas-por-profissao', texto: 'Técnicas por profissão' },
      ],
    });
  }

  return {
    home,
    indiceModelos,
    paginaModelo,
    paginaProfissao,
    indiceProfissoes,
    paginaArtigo,
    indiceArtigos,
    paginaObjetivos,
    paginaObjetivosArea,
    paginaResumos,
    paginaHabilidades,
    pagina,
    md,
    textoDaPagina,
  };
}
