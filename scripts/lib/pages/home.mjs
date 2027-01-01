// Home page. One function per block, in the order they appear.

import { escapeHtml as e } from '../markdown.mjs';
import { articleCard, occupationCard, sheet, templateGrid } from './common.mjs';

const FAQ_HOME = [
  {
    question: 'É grátis mesmo? Em que momento cobram?',
    answer:
      "Em nenhum. Criar, editar, trocar de modelo e baixar o currículo em PDF ou Word é gratuito, sem limite de downloads e sem marca d'água. Não existe plano pago nem cadastro de cartão.",
  },
  {
    question: 'Preciso criar conta ou informar e-mail?',
    answer:
      'Não. O editor abre direto e não pede cadastro. O e-mail que você digita é só o que vai aparecer no seu currículo.',
  },
  {
    question: 'Para onde vão os meus dados?',
    answer:
      'Para lugar nenhum. Tudo o que você digita, inclusive a foto, fica guardado no armazenamento do próprio navegador, no seu aparelho. O site não tem servidor que receba currículos. Você pode apagar tudo a qualquer momento pelo botão "Apagar tudo".',
  },
  {
    question: 'O PDF passa nos sistemas de triagem (ATS)?',
    answer:
      'O PDF é gerado com texto de verdade, selecionável, que é o que esses sistemas conseguem ler. O modelo Clássico é o mais seguro, por ter uma coluna só. Nenhum formato garante aprovação: o que mais pesa é o conteúdo ter relação com a vaga.',
  },
  {
    question: 'Consigo continuar depois ou em outro aparelho?',
    answer:
      'Sim. O currículo fica salvo automaticamente no navegador em que você criou. Para levar a outro aparelho ou guardar uma cópia, use "Exportar" para baixar um arquivo .json e "Importar" no outro aparelho.',
  },
  {
    question: 'Funciona no celular?',
    answer:
      'Funciona. O editor foi pensado primeiro para o celular: você preenche em uma aba, vê o currículo em outra e salva o PDF pela opção de imprimir do próprio navegador.',
  },
  {
    question: 'Como o site se mantém?',
    answer:
      'É um projeto independente. As páginas de conteúdo podem exibir anúncios identificados como publicidade. O editor continua gratuito e nenhum dado de currículo é coletado, até porque o site não os recebe.',
  },
];

const FEATURED = [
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
];

function hero(ctx) {
  const { url, templateDoc } = ctx;
  return `<section class="hero">
  <div class="container hero__grid">
    <div>
      <h1>Faça seu currículo e baixe em PDF. <span class="brand-text">Grátis de verdade.</span></h1>
      <p class="hero__sub">Sem cadastro e sem cobrança na hora de baixar. Você preenche, escolhe o modelo e salva. O que você digita fica só no seu aparelho.</p>
      <div class="hero__actions">
        <a class="btn btn--large" href="${url('/criar-curriculo/')}">Criar meu currículo</a>
        <a class="btn btn--light" href="#modelos">Ver os 6 modelos</a>
      </div>
      <p class="hero__note">Abre direto no editor. Funciona no celular.</p>
    </div>
    <div class="hero__sheet">${sheet(templateDoc('moderno'), { h: 5, decorative: true })}</div>
  </div>
  <div class="container">
    <ul class="promises">
      <li><strong>Baixar não custa nada</strong><span>PDF e Word liberados, sem limite e sem marca d'água. Não existe plano pago.</span></li>
      <li><strong>Sem cadastro</strong><span>Nada de criar conta, confirmar e-mail ou deixar telefone para "liberar o download".</span></li>
      <li><strong>Seus dados não saem do aparelho</strong><span>O currículo é montado e guardado no seu navegador. O site não recebe nem armazena nada.</span></li>
    </ul>
  </div>
</section>`;
}

function templates(ctx) {
  const { url } = ctx;
  return `<section class="block" id="modelos">
  <div class="container">
    <div class="block__head"><div><h2>Seis modelos, todos liberados</h2><p>Troque de modelo e de cor quando quiser: o texto se rearruma sozinho.</p></div><a href="${url('/modelos-de-curriculo/')}">Comparar os modelos →</a></div>
    ${templateGrid(ctx, 3)}
  </div>
</section>`;
}

function howItWorks(ctx) {
  const { site } = ctx;
  return `<section class="block">
  <div class="container">
    <h2>Como funciona</h2>
    <ol class="steps">
      <li><strong>Preencha por partes</strong><span>Dados pessoais, objetivo, experiência, formação e habilidades, com dica em cada campo e frases prontas por profissão.</span></li>
      <li><strong>Confira e ajuste</strong><span>Veja o currículo em tamanho A4 enquanto digita. O verificador aponta o que falta, sem nota inventada.</span></li>
      <li><strong>Baixe e envie</strong><span>Salve em PDF com texto selecionável ou em Word. Depois, use os modelos de e-mail e de carta de apresentação.</span></li>
    </ol>
    ${site.editorCallout('Leva uns dez minutos', 'Comece em branco ou a partir de um exemplo pronto da sua profissão.')}
  </div>
</section>`;
}

function byOccupation(ctx) {
  const { url, occupations, bySlug } = ctx;
  const featured = FEATURED.map(s => bySlug.get(s)).filter(Boolean);
  return `<section class="block">
  <div class="container">
    <div class="block__head"><div><h2>Exemplos de currículo por profissão</h2><p>Cada página traz um currículo completo, objetivos, resumo e habilidades da área. Um toque abre o exemplo no editor.</p></div><a href="${url('/exemplos-de-curriculo/')}">Ver as ${occupations.length} profissões →</a></div>
    <ul class="cards">${featured.map(p => occupationCard(ctx, p)).join('')}</ul>
  </div>
</section>`;
}

function bySituation(ctx) {
  const { url, situations } = ctx;
  return `<section class="block">
  <div class="container">
    <div class="block__head"><div><h2>Currículo para a sua situação</h2><p>Primeiro emprego, tempo parado, mudança de área: cada caso pede uma ordem diferente das informações.</p></div><a href="${url('/curriculo-para-cada-situacao/')}">Todas as situações →</a></div>
    <ul class="link-tags">${situations.map(s => `<li><a href="${url(`/${s.slug}/`)}">${e(s.meta.shortTitle)}</a></li>`).join('')}</ul>
  </div>
</section>`;
}

function tools(ctx) {
  const { url } = ctx;
  return `<section class="block">
  <div class="container">
    <div class="block__head"><div><h2>Frases prontas e ferramentas</h2></div></div>
    <ul class="cards">
      <li><a class="card" href="${url('/objetivo-para-curriculo/')}"><strong>Objetivo para currículo</strong><span>Exemplos por área para copiar e adaptar.</span></a></li>
      <li><a class="card" href="${url('/resumo-profissional/')}"><strong>Resumo profissional</strong><span>Como escrever e modelos por profissão.</span></a></li>
      <li><a class="card" href="${url('/habilidades-para-curriculo/')}"><strong>Habilidades para currículo</strong><span>Listas técnicas e comportamentais.</span></a></li>
      <li><a class="card" href="${url('/gerador-de-carta-de-apresentacao/')}"><strong>Carta de apresentação</strong><span>Preencha os campos e copie a carta pronta.</span></a></li>
      <li><a class="card" href="${url('/gerador-de-email-para-enviar-curriculo/')}"><strong>E-mail para enviar currículo</strong><span>Assunto e mensagem para e-mail e WhatsApp.</span></a></li>
    </ul>
  </div>
</section>`;
}

function featuredGuides(ctx) {
  const { url, guides } = ctx;
  return `<section class="block">
  <div class="container">
    <div class="block__head"><div><h2>Guias diretos ao ponto</h2></div><a href="${url('/guias/')}">Todos os guias →</a></div>
    <ul class="cards">${guides
      .slice(0, 6)
      .map(g => articleCard(ctx, g, '/guias/'))
      .join('')}</ul>
  </div>
</section>`;
}

function questions(ctx) {
  const { site } = ctx;
  return `<section class="block">
  <div class="container prose">
    ${site.faqHtml(FAQ_HOME, 'Perguntas frequentes')}
  </div>
</section>`;
}

export function home(ctx) {
  const { site, page } = ctx;
  const parts = [hero, templates, howItWorks, byOccupation, bySituation, tools, featuredGuides, questions];
  const contentHtml = `
${parts.map(part => part(ctx)).join('\n\n')}
${site.support() ? `<section class="block"><div class="container prose">${site.support()}</div></section>` : ''}
`;
  return page({
    path: '/',
    title: 'Currículo Pronto: criar currículo grátis em PDF, sem cadastro',
    fullTitle: 'Criar currículo grátis em PDF, sem cadastro | Currículo Pronto',
    description:
      'Gerador de currículo gratuito de verdade: 6 modelos, download em PDF e Word sem cadastro e sem cobrança. Seus dados ficam só no seu aparelho.',
    content: contentHtml,
    css: ['/assets/css/resume.css'],
    jsonld: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: site.name,
        url: site.abs('/'),
        inLanguage: 'pt-BR',
        description: 'Gerador de currículo gratuito que roda todo no navegador.',
        publisher: { '@type': 'Organization', name: site.name, url: site.abs('/'), logo: site.abs('/icone-512.png') },
      },
      site.faqJsonld(FAQ_HOME),
    ],
  });
}
