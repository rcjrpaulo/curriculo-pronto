// Páginas das ferramentas de texto: gerador de carta de apresentação e de mensagem para enviar o currículo.
// A lógica está em src/js/carta.js (funções puras) e src/js/ferramentas.js (tela).

import { SITUACOES_CARTA, TIPOS_MENSAGEM } from '../../../src/js/carta.js';
import { escaparHtml as e } from '../markdown.mjs';

function campo({
  id,
  rotulo,
  dica,
  exemplo = '',
  tipo = 'text',
  opcional = false,
  auto = 'off',
  curto = false,
  linhas = 0,
  modo = '',
}) {
  const rot = `${e(rotulo)}${opcional ? ' <span class="opcional">opcional</span>' : ''}`;
  const dicaHtml = dica ? `<p class="dica" id="f-${id}-dica">${e(dica)}</p>` : '';
  const desc = dica ? ` aria-describedby="f-${id}-dica"` : '';
  const controle = linhas
    ? `<textarea id="f-${id}" data-campo="${id}" rows="${linhas}" placeholder="${e(exemplo)}"${desc}></textarea>`
    : `<input id="f-${id}" data-campo="${id}" type="${tipo}" placeholder="${e(exemplo)}" autocomplete="${auto}"${modo ? ` inputmode="${modo}"` : ''}${desc}>`;
  return `<div class="campo${curto ? ' campo--curto' : ''}" data-grupo="${id}"><label for="f-${id}">${rot}</label>${controle}${dicaHtml}</div>`;
}

function selecao(id, rotulo, opcoes) {
  return `<div class="campo" data-grupo="${id}"><label for="f-${id}">${e(rotulo)}</label><select id="f-${id}" data-campo="${id}">${opcoes
    .map(o => `<option value="${e(o.id)}">${e(o.nome)}</option>`)
    .join('')}</select></div>`;
}

function moldura(ctx, { slug, caminho, ferramenta, formulario, resultado }) {
  const { site, pagina, md, textoDaPagina } = ctx;
  const t = textoDaPagina(slug);
  const corpo = md(t.corpo);
  const jsonld = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: t.meta.titulo,
      url: site.abs(caminho),
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Qualquer navegador atual',
      inLanguage: 'pt-BR',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'BRL' },
    },
  ];
  if (t.meta.perguntas?.length) jsonld.push(site.jsonldFaq(t.meta.perguntas));
  return pagina({
    caminho,
    titulo: t.meta.tituloSeo || t.meta.titulo,
    descricao: t.meta.descricao,
    trilha: [[caminho, t.meta.tituloCurto]],
    css: ['/assets/css/editor.css', '/assets/css/ferramentas.css'],
    modulos: ['/assets/js/ferramentas.js'],
    jsonld,
    conteudo: `
<div class="contem">
  <header class="cab-pagina"><h1>${e(t.meta.titulo)}</h1><p class="lide">${e(t.meta.resumo)}</p></header>
  <section class="ferramenta" data-ferramenta="${ferramenta}" aria-label="${e(t.meta.tituloCurto)}">
    <form class="ferramenta__form" novalidate>
      <noscript><p class="nota">O gerador precisa de JavaScript. Ative o JavaScript do navegador e recarregue a página.</p></noscript>
      ${formulario}
      <p class="dica">O texto é montado no seu navegador a partir de modelos fixos, sem inteligência artificial. Nada do que você digita é enviado.</p>
    </form>
    <div class="ferramenta__saida">
      ${resultado}
    </div>
  </section>
  ${site.anuncio('ferramenta-meio')}
  <div class="texto mt-g">${corpo.html}${site.faqHtml(t.meta.perguntas)}${site.afiliados()}</div>
  ${site.chamadaEditor('Ainda não tem o currículo?', 'Monte agora, grátis e sem cadastro, e baixe em PDF.')}
</div>`,
  });
}

const FORMULARIO_CARTA = `
<fieldset class="grupo"><legend>A vaga</legend><div class="campos">
  ${campo({ id: 'vaga', rotulo: 'Vaga ou cargo', exemplo: 'Auxiliar administrativo' })}
  ${campo({ id: 'empresa', rotulo: 'Empresa', exemplo: 'Mercado Bom Dia', opcional: true, auto: 'organization' })}
  ${campo({ id: 'destinatario', rotulo: 'Nome de quem vai ler', exemplo: 'Sra. Paula Mendes', opcional: true, dica: 'Se o anúncio não disser, deixe em branco.' })}
  ${campo({ id: 'ondeViu', rotulo: 'Onde você viu a vaga', exemplo: 'no site de vagas da empresa', opcional: true })}
</div></fieldset>
<fieldset class="grupo"><legend>Sobre você</legend><div class="campos">
  ${selecao('situacao', 'Sua situação', SITUACOES_CARTA)}
  ${campo({ id: 'apresentacao', rotulo: 'Quem é você, em uma frase', linhas: 2, exemplo: 'Sou auxiliar administrativo há 3 anos, com experiência em contas a pagar e atendimento a fornecedores' })}
  ${campo({ id: 'ponto1', rotulo: 'Um resultado ou ponto forte', linhas: 2, exemplo: 'No último emprego, organizei o arquivo de notas fiscais e reduzi o tempo de busca de documentos', dica: 'Frase completa. De preferência, algo que a vaga pede.' })}
  ${campo({ id: 'ponto2', rotulo: 'Outro resultado ou ponto forte', linhas: 2, opcional: true, exemplo: 'Tenho curso de Excel intermediário e uso planilhas todos os dias' })}
  ${campo({ id: 'motivo', rotulo: 'Por que essa empresa? Complete: "Quero fazer parte da equipe porque..."', linhas: 2, opcional: true, exemplo: 'já sou cliente da loja e conheço o cuidado de vocês com o atendimento' })}
  ${campo({ id: 'disponibilidade', rotulo: 'Disponibilidade', opcional: true, exemplo: 'Tenho disponibilidade para início imediato' })}
</div></fieldset>
<fieldset class="grupo"><legend>Seus dados</legend><div class="campos">
  ${campo({ id: 'nome', rotulo: 'Seu nome', exemplo: 'Maria Aparecida de Souza', auto: 'name' })}
  ${campo({ id: 'cidade', rotulo: 'Cidade', exemplo: 'Recife', opcional: true, curto: true, auto: 'address-level2' })}
  ${campo({ id: 'telefone', rotulo: 'Telefone', exemplo: '(81) 91234-5678', opcional: true, curto: true, tipo: 'tel', auto: 'tel-national', modo: 'tel' })}
  ${campo({ id: 'email', rotulo: 'E-mail', exemplo: 'maria.souza@email.com', opcional: true, tipo: 'email', auto: 'email', modo: 'email' })}
  ${selecao('tom', 'Tom da carta', [
    { id: 'formal', nome: 'Formal (Prezada equipe... Atenciosamente)' },
    { id: 'direto', nome: 'Direto (Olá... Agradeço a atenção)' },
  ])}
</div></fieldset>`;

const RESULTADO_CARTA = `
<h2 id="resultado-titulo">Sua carta</h2>
<label class="so-leitor" for="saida-corpo">Texto da carta (você pode editar)</label>
<textarea id="saida-corpo" class="saida" rows="18" aria-describedby="saida-dica"></textarea>
<p class="dica" id="saida-dica">Pode editar o texto aqui antes de copiar. Se mudar um campo ao lado, a carta é montada de novo.</p>
<div class="ferramenta__acoes">
  <button type="button" class="btn btn-copiar-grande" data-copiar-saida="#saida-corpo">Copiar carta</button>
  <button type="button" class="btn btn--claro" data-baixar-txt="carta-de-apresentacao.txt">Baixar .txt</button>
  <button type="button" class="btn btn--claro" data-imprimir>Imprimir ou salvar em PDF</button>
  <button type="button" class="link link--perigo" data-limpar>Limpar campos</button>
</div>`;

function carta(ctx) {
  return moldura(ctx, {
    slug: 'gerador-de-carta-de-apresentacao',
    caminho: '/gerador-de-carta-de-apresentacao/',
    ferramenta: 'carta',
    formulario: FORMULARIO_CARTA,
    resultado: RESULTADO_CARTA,
  });
}

const FORMULARIO_EMAIL = `
<fieldset class="grupo"><legend>O envio</legend><div class="campos">
  ${selecao('canal', 'Por onde você vai enviar', [
    { id: 'email', nome: 'E-mail' },
    { id: 'whatsapp', nome: 'WhatsApp' },
  ])}
  ${selecao('tipo', 'Tipo de mensagem', TIPOS_MENSAGEM)}
  ${campo({ id: 'vaga', rotulo: 'Vaga ou cargo', exemplo: 'Vendedor' })}
  ${campo({ id: 'empresa', rotulo: 'Empresa', exemplo: 'Passo Certo Calçados', opcional: true, auto: 'organization' })}
  ${campo({ id: 'codigo', rotulo: 'Código da vaga', exemplo: 'VEND-123', opcional: true, curto: true, dica: 'Se o anúncio tiver.' })}
  ${campo({ id: 'destinatario', rotulo: 'Nome de quem recebe', exemplo: 'Paula', opcional: true, curto: true })}
  ${campo({ id: 'indicadoPor', rotulo: 'Quem indicou você', exemplo: 'João Lima, do setor de compras' })}
  ${campo({ id: 'dataEnvio', rotulo: 'Quando você enviou o currículo', exemplo: 'no dia 10/01', opcional: true })}
</div></fieldset>
<fieldset class="grupo"><legend>Sobre você</legend><div class="campos">
  ${campo({ id: 'nome', rotulo: 'Seu nome', exemplo: 'Rafael Prado', auto: 'name' })}
  ${campo({ id: 'apresentacao', rotulo: 'Você em uma frase', linhas: 2, opcional: true, exemplo: 'Tenho 4 anos de experiência em vendas de calçados e disponibilidade para horário de shopping', dica: 'O motivo para abrirem o seu anexo.' })}
  ${campo({ id: 'telefone', rotulo: 'Seu telefone', exemplo: '(31) 91234-5678', opcional: true, tipo: 'tel', auto: 'tel-national', modo: 'tel' })}
  ${campo({ id: 'paraQuem', rotulo: 'E-mail ou WhatsApp de quem vai receber', exemplo: 'vagas@empresa.com.br', opcional: true, dica: 'Só para os botões "Abrir no e-mail" e "Abrir no WhatsApp". Não é guardado.' })}
</div></fieldset>`;

const RESULTADO_EMAIL = `
<h2 id="resultado-titulo">Sua mensagem</h2>
<div data-bloco-assunto>
  <label for="saida-assunto">Assunto do e-mail</label>
  <div class="junto"><input id="saida-assunto" class="saida saida--linha" type="text"><button type="button" class="btn btn--p btn--claro" data-copiar-saida="#saida-assunto">Copiar</button></div>
</div>
<label for="saida-corpo" class="mt-p">Mensagem</label>
<textarea id="saida-corpo" class="saida" rows="14" aria-describedby="saida-dica"></textarea>
<p class="dica" id="saida-dica">Pode editar antes de copiar. Lembre-se de anexar o currículo em PDF: o botão de abrir o e-mail não anexa arquivos.</p>
<div class="ferramenta__acoes">
  <button type="button" class="btn btn-copiar-grande" data-copiar-saida="#saida-corpo">Copiar mensagem</button>
  <a class="btn btn--claro" data-abrir-email href="#">Abrir no meu e-mail</a>
  <a class="btn btn--claro" data-abrir-whatsapp href="#" rel="noopener noreferrer external" target="_blank">Abrir no WhatsApp</a>
  <button type="button" class="link link--perigo" data-limpar>Limpar campos</button>
</div>`;

function email(ctx) {
  return moldura(ctx, {
    slug: 'gerador-de-email-para-enviar-curriculo',
    caminho: '/gerador-de-email-para-enviar-curriculo/',
    ferramenta: 'mensagem',
    formulario: FORMULARIO_EMAIL,
    resultado: RESULTADO_EMAIL,
  });
}

export function criarPaginasFerramentas(site, paginasBase) {
  const ctx = { site, ...paginasBase };
  return { carta: () => carta(ctx), email: () => email(ctx) };
}
