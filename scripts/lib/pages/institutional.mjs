// About, Contact, Terms of Use and 404. The Privacy Policy has its own file.
// The texts change with site.config.json (ads, metrics, e-mail), so that they always tell the truth.

import { escapeHtml as e } from '../markdown.mjs';
import { brDate as formatDate, simplePage } from './common.mjs';
import { privacy } from './privacy.mjs';

function about(ctx) {
  const { site, url, name } = ctx;
  return simplePage(ctx, {
    path: '/sobre/',
    title: `Sobre o ${name}`,
    label: 'Sobre',
    description: `O que é o ${name}, por que o download é gratuito de verdade, como o site funciona sem guardar seus dados e como ele se mantém.`,
    body: `
<p>O ${e(name)} é um gerador de currículo que roda inteiro no navegador. Ele nasceu de uma irritação comum: preencher um currículo inteiro em um site e descobrir, só na hora de baixar, que é preciso pagar ou criar uma conta.</p>
<h2>O que prometemos</h2>
<ul>
  <li><strong>Baixar é gratuito.</strong> PDF e Word, quantas vezes você quiser, sem marca d'água. Não existe versão paga.</li>
  <li><strong>Não há cadastro.</strong> O editor abre direto. Não pedimos e-mail, telefone nem senha.</li>
  <li><strong>Seus dados não saem do aparelho.</strong> O currículo é montado e guardado no próprio navegador. O site não tem banco de dados nem servidor que receba currículos, então não há o que vazar, vender ou usar para enviar propaganda.</li>
</ul>
<h2>Como funciona por dentro</h2>
<p>O site é um conjunto de páginas estáticas. O editor é um programa em JavaScript que roda no seu aparelho: ele guarda o que você digita no armazenamento local do navegador e monta o PDF usando a função de imprimir do próprio navegador. Por isso o texto do PDF é texto de verdade, que pode ser selecionado e lido pelos sistemas de triagem das empresas.</p>
<p>O verificador do currículo aplica regras fixas e explicadas na tela. Os geradores de carta e de e-mail são modelos com campos. Nenhuma dessas ferramentas usa inteligência artificial nem envia o seu texto para análise.</p>
<h2>Quem escreve o conteúdo</h2>
<p>Os guias, os exemplos por profissão e as frases prontas são escritos pela Equipe ${e(name)}. Os currículos de exemplo são fictícios: pessoas, empresas e números foram inventados para servir de referência. Onde citamos leis e regras oficiais, indicamos a fonte e a data da consulta.</p>
<p>Nossas orientações são gerais. Elas ajudam a montar um currículo claro e honesto, mas nenhum site pode garantir entrevista ou contratação.</p>
<h2>Como o site se mantém</h2>
<p>É um projeto independente. ${
      site.hasAds
        ? 'As páginas de conteúdo exibem anúncios, sempre identificados como publicidade. O editor não tem anúncio no meio do preenchimento.'
        : 'No momento o site não exibe anúncios. No futuro, as páginas de conteúdo podem exibir publicidade, sempre identificada como tal.'
    } Links de afiliado, quando houver, vêm com o aviso "link de afiliado". Nada disso muda a promessa central: criar e baixar o currículo continua gratuito.</p>
${site.support()}
<p><a href="${url('/contato/')}">Fale com a gente</a> se encontrar um erro ou tiver uma sugestão.</p>`,
  });
}

function contact(ctx) {
  const { url, cfg, name, urlRepo } = ctx;
  const channels = [];
  if (cfg.contactEmail)
    channels.push(`<li>E-mail: <a href="mailto:${e(cfg.contactEmail)}">${e(cfg.contactEmail)}</a></li>`);
  if (urlRepo)
    channels.push(
      `<li>Página do projeto no GitHub, na aba de <a href="${e(urlRepo)}/issues" rel="noopener noreferrer external">problemas e sugestões</a> (é preciso ter conta no GitHub).</li>`
    );
  return simplePage(ctx, {
    path: '/contato/',
    title: 'Contato',
    label: 'Contato',
    description: `Como falar com a Equipe ${name} para avisar de um erro, sugerir uma profissão ou tirar uma dúvida sobre o site.`,
    body: `
<p>Encontrou um erro, tem uma sugestão de profissão ou de guia, ou alguma coisa no editor não funcionou no seu aparelho? Queremos saber.</p>
${channels.length ? `<ul>${channels.join('')}</ul>` : '<p>O canal de contato está sendo configurado. Volte em breve.</p>'}
<h2>Antes de escrever</h2>
<ul>
  <li><strong>Não envie o seu currículo nem documentos.</strong> O site não recebe currículos e não faz intermediação de vagas.</li>
  <li><strong>Não conseguimos recuperar currículos.</strong> Eles ficam guardados só no seu navegador. Se você limpou os dados do navegador ou trocou de aparelho sem exportar o arquivo, não temos cópia.</li>
  <li>Se for um problema no editor, conte qual aparelho e navegador você usa e o que aconteceu.</li>
</ul>
<p>Veja também a <a href="${url('/privacidade/')}">política de privacidade</a> e os <a href="${url('/termos/')}">termos de uso</a>.</p>`,
  });
}

function terms(ctx) {
  const { url, name, brDate } = ctx;
  return simplePage(ctx, {
    path: '/termos/',
    title: 'Termos de uso',
    label: 'Termos de uso',
    description: `Regras de uso do ${name}: o que o site oferece de graça, o que é responsabilidade de quem usa e os limites das orientações publicadas.`,
    body: `
<p><em>Atualizados em ${brDate}.</em></p>
<p>Ao usar o ${e(name)}, você concorda com as regras abaixo. Elas são curtas de propósito.</p>

<h2>O que o site oferece</h2>
<p>Um editor de currículo, modelos, geradores de carta e de mensagem e conteúdo de orientação. Tudo é gratuito. Não há cadastro, assinatura nem cobrança para baixar arquivos.</p>

<h2>O conteúdo do currículo é seu</h2>
<p>Você é responsável pelas informações que coloca no seu currículo e pela veracidade delas. Informar dados falsos a um empregador pode ter consequências sérias, inclusive demissão. As frases prontas e os exemplos servem de ponto de partida: adapte para o que é verdade no seu caso.</p>

<h2>Seus dados ficam com você</h2>
<p>Os currículos são guardados apenas no navegador do seu aparelho. Não temos cópia e não conseguimos recuperar dados perdidos por limpeza do navegador, troca de aparelho ou defeito. Para ter uma cópia de segurança, exporte o arquivo .json ou guarde o PDF. Detalhes na <a href="${url('/privacidade/')}">política de privacidade</a>.</p>

<h2>Exemplos fictícios</h2>
<p>Os currículos de exemplo usam pessoas, empresas, instituições e números inventados. Qualquer semelhança com pessoas ou empresas reais é coincidência.</p>

<h2>Orientações gerais, sem garantia de resultado</h2>
<p>Os guias e dicas refletem boas práticas de recrutamento, mas cada empresa tem seus critérios. Não garantimos entrevista, aprovação em triagem automática nem contratação. Textos que mencionam leis têm caráter informativo e não substituem a consulta à legislação, a um advogado, ao sindicato ou aos órgãos oficiais.</p>

<h2>Uso permitido</h2>
<p>Você pode usar os modelos e as frases prontas livremente nos seus currículos, cartas e mensagens. Não é permitido copiar o conteúdo do site em massa para republicar em outro site ou produto.</p>

<h2>Disponibilidade</h2>
<p>O site é oferecido como está. Fazemos o possível para mantê-lo no ar e funcionando nos navegadores atuais, mas ele pode ficar indisponível ou mudar sem aviso. Não nos responsabilizamos por perdas decorrentes de indisponibilidade ou de incompatibilidade com um aparelho específico.</p>

<h2>Publicidade e links</h2>
<p>O site pode exibir publicidade e links de afiliado, sempre identificados. Links para sites de terceiros são oferecidos por conveniência: não controlamos o conteúdo nem as práticas desses sites.</p>

<h2>Contato</h2>
<p>Dúvidas sobre estes termos: <a href="${url('/contato/')}">contato</a>.</p>`,
  });
}

function notFound(ctx) {
  const { url, page } = ctx;
  return page({
    path: '/404.html',
    title: 'Página não encontrada',
    description: 'Esta página não existe ou mudou de endereço.',
    noindex: true,
    content: `<div class="container error-404">
<h1>Esta página não existe</h1>
<p>O endereço pode ter mudado ou ter sido digitado errado.</p>
<p><a class="btn" href="${url('/criar-curriculo/')}">Criar meu currículo</a> <a class="btn btn--light" href="${url('/')}">Ir para o início</a></p>
<p><a href="${url('/exemplos-de-curriculo/')}">Exemplos por profissão</a> · <a href="${url('/modelos-de-curriculo/')}">Modelos</a> · <a href="${url('/guias/')}">Guias</a></p>
</div>`,
  });
}

export function createInstitutionalPages(site, basePages, updateDate) {
  const { url, cfg, name } = site;
  const repo = /^https:\/\/([a-z0-9-]+)\.github\.io\/([A-Za-z0-9._-]+)\/?$/.exec(cfg.baseUrl || '');
  const ctx = {
    site,
    url,
    cfg,
    name,
    page: basePages.page,
    brDate: formatDate(updateDate),
    // On username.github.io/<repo>, all the sites of the same user share the origin (and the localStorage).
    sharedOrigin: Boolean(repo),
    urlRepo: repo ? `https://github.com/${repo[1]}/${repo[2]}` : '',
  };
  return {
    about: () => about(ctx),
    contact: () => contact(ctx),
    privacy: () => privacy(ctx),
    terms: () => terms(ctx),
    notFound: () => notFound(ctx),
  };
}
