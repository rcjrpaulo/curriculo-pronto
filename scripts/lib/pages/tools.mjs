// Pages of the text tools: generators of cover letters and of messages to send the résumé.
// The logic is in src/js/letter.js (pure functions) and src/js/tools.js (screen).

import { LETTER_SITUATIONS, MESSAGE_TYPES } from '../../../src/js/letter.js';
import { escapeHtml as e } from '../markdown.mjs';

function field({
  id,
  label,
  hint,
  example = '',
  type = 'text',
  optional = false,
  auto = 'off',
  short = false,
  lines = 0,
  mode = '',
}) {
  const labelHtml = `${e(label)}${optional ? ' <span class="optional">opcional</span>' : ''}`;
  const hintHtml = hint ? `<p class="hint" id="f-${id}-hint">${e(hint)}</p>` : '';
  const describedBy = hint ? ` aria-describedby="f-${id}-hint"` : '';
  const control = lines
    ? `<textarea id="f-${id}" data-field="${id}" rows="${lines}" placeholder="${e(example)}"${describedBy}></textarea>`
    : `<input id="f-${id}" data-field="${id}" type="${type}" placeholder="${e(example)}" autocomplete="${auto}"${mode ? ` inputmode="${mode}"` : ''}${describedBy}>`;
  return `<div class="field${short ? ' field--short' : ''}" data-group="${id}"><label for="f-${id}">${labelHtml}</label>${control}${hintHtml}</div>`;
}

function selectField(id, label, options) {
  return `<div class="field" data-group="${id}"><label for="f-${id}">${e(label)}</label><select id="f-${id}" data-field="${id}">${options
    .map(o => `<option value="${e(o.id)}">${e(o.name)}</option>`)
    .join('')}</select></div>`;
}

function frame(ctx, { slug, path, tool, form, result }) {
  const { site, page, md, pageText } = ctx;
  const t = pageText(slug);
  const body = md(t.body);
  const jsonld = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: t.meta.title,
      url: site.abs(path),
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Qualquer navegador atual',
      inLanguage: 'pt-BR',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'BRL' },
    },
  ];
  if (t.meta.questions?.length) jsonld.push(site.faqJsonld(t.meta.questions));
  return page({
    path,
    title: t.meta.seoTitle || t.meta.title,
    description: t.meta.description,
    trail: [[path, t.meta.shortTitle]],
    css: ['/assets/css/editor.css', '/assets/css/tools.css'],
    modules: ['/assets/js/tools.js'],
    jsonld,
    content: `
<div class="container">
  <header class="page-head"><h1>${e(t.meta.title)}</h1><p class="lead">${e(t.meta.summary)}</p></header>
  <section class="tool" data-tool="${tool}" aria-label="${e(t.meta.shortTitle)}">
    <form class="tool__form" novalidate>
      <noscript><p class="note">O gerador precisa de JavaScript. Ative o JavaScript do navegador e recarregue a página.</p></noscript>
      ${form}
      <p class="hint">O texto é montado no seu navegador a partir de modelos fixos, sem inteligência artificial. Nada do que você digita é enviado.</p>
    </form>
    <div class="tool__output">
      ${result}
    </div>
  </section>
  ${site.adSlot('tool-middle')}
  <div class="prose mt-lg">${body.html}${site.faqHtml(t.meta.questions)}${site.affiliates()}</div>
  ${site.editorCallout('Ainda não tem o currículo?', 'Monte agora, grátis e sem cadastro, e baixe em PDF.')}
</div>`,
  });
}

const LETTER_FORM = `
<fieldset class="group"><legend>A vaga</legend><div class="fields">
  ${field({ id: 'position', label: 'Vaga ou cargo', example: 'Auxiliar administrativo' })}
  ${field({ id: 'company', label: 'Empresa', example: 'Mercado Bom Dia', optional: true, auto: 'organization' })}
  ${field({ id: 'recipient', label: 'Nome de quem vai ler', example: 'Sra. Paula Mendes', optional: true, hint: 'Se o anúncio não disser, deixe em branco.' })}
  ${field({ id: 'foundAt', label: 'Onde você viu a vaga', example: 'no site de vagas da empresa', optional: true })}
</div></fieldset>
<fieldset class="group"><legend>Sobre você</legend><div class="fields">
  ${selectField('situation', 'Sua situação', LETTER_SITUATIONS)}
  ${field({ id: 'introduction', label: 'Quem é você, em uma frase', lines: 2, example: 'Sou auxiliar administrativo há 3 anos, com experiência em contas a pagar e atendimento a fornecedores' })}
  ${field({ id: 'strength1', label: 'Um resultado ou ponto forte', lines: 2, example: 'No último emprego, organizei o arquivo de notas fiscais e reduzi o tempo de busca de documentos', hint: 'Frase completa. De preferência, algo que a vaga pede.' })}
  ${field({ id: 'strength2', label: 'Outro resultado ou ponto forte', lines: 2, optional: true, example: 'Tenho curso de Excel intermediário e uso planilhas todos os dias' })}
  ${field({ id: 'reason', label: 'Por que essa empresa? Complete: "Quero fazer parte da equipe porque..."', lines: 2, optional: true, example: 'já sou cliente da loja e conheço o cuidado de vocês com o atendimento' })}
  ${field({ id: 'availability', label: 'Disponibilidade', optional: true, example: 'Tenho disponibilidade para início imediato' })}
</div></fieldset>
<fieldset class="group"><legend>Seus dados</legend><div class="fields">
  ${field({ id: 'name', label: 'Seu nome', example: 'Maria Aparecida de Souza', auto: 'name' })}
  ${field({ id: 'city', label: 'Cidade', example: 'Recife', optional: true, short: true, auto: 'address-level2' })}
  ${field({ id: 'phone', label: 'Telefone', example: '(81) 91234-5678', optional: true, short: true, type: 'tel', auto: 'tel-national', mode: 'tel' })}
  ${field({ id: 'email', label: 'E-mail', example: 'maria.souza@email.com', optional: true, type: 'email', auto: 'email', mode: 'email' })}
  ${selectField('tone', 'Tom da carta', [
    { id: 'formal', name: 'Formal (Prezada equipe... Atenciosamente)' },
    { id: 'direct', name: 'Direto (Olá... Agradeço a atenção)' },
  ])}
</div></fieldset>`;

const LETTER_RESULT = `
<h2 id="result-title">Sua carta</h2>
<label class="sr-only" for="output-body">Texto da carta (você pode editar)</label>
<textarea id="output-body" class="output" rows="18" aria-describedby="output-hint"></textarea>
<p class="hint" id="output-hint">Pode editar o texto aqui antes de copiar. Se mudar um campo ao lado, a carta é montada de novo.</p>
<div class="tool__actions">
  <button type="button" class="btn btn-copy-large" data-copy-output="#output-body">Copiar carta</button>
  <button type="button" class="btn btn--light" data-download-txt="carta-de-apresentacao.txt">Baixar .txt</button>
  <button type="button" class="btn btn--light" data-print>Imprimir ou salvar em PDF</button>
  <button type="button" class="link link--danger" data-clear>Limpar campos</button>
</div>`;

function letter(ctx) {
  return frame(ctx, {
    slug: 'gerador-de-carta-de-apresentacao',
    path: '/gerador-de-carta-de-apresentacao/',
    tool: 'letter',
    form: LETTER_FORM,
    result: LETTER_RESULT,
  });
}

const EMAIL_FORM = `
<fieldset class="group"><legend>O envio</legend><div class="fields">
  ${selectField('channel', 'Por onde você vai enviar', [
    { id: 'email', name: 'E-mail' },
    { id: 'whatsapp', name: 'WhatsApp' },
  ])}
  ${selectField('type', 'Tipo de mensagem', MESSAGE_TYPES)}
  ${field({ id: 'position', label: 'Vaga ou cargo', example: 'Vendedor' })}
  ${field({ id: 'company', label: 'Empresa', example: 'Passo Certo Calçados', optional: true, auto: 'organization' })}
  ${field({ id: 'code', label: 'Código da vaga', example: 'VEND-123', optional: true, short: true, hint: 'Se o anúncio tiver.' })}
  ${field({ id: 'recipient', label: 'Nome de quem recebe', example: 'Paula', optional: true, short: true })}
  ${field({ id: 'referredBy', label: 'Quem indicou você', example: 'João Lima, do setor de compras' })}
  ${field({ id: 'sentDate', label: 'Quando você enviou o currículo', example: 'no dia 10/01', optional: true })}
</div></fieldset>
<fieldset class="group"><legend>Sobre você</legend><div class="fields">
  ${field({ id: 'name', label: 'Seu nome', example: 'Rafael Prado', auto: 'name' })}
  ${field({ id: 'introduction', label: 'Você em uma frase', lines: 2, optional: true, example: 'Tenho 4 anos de experiência em vendas de calçados e disponibilidade para horário de shopping', hint: 'O motivo para abrirem o seu anexo.' })}
  ${field({ id: 'phone', label: 'Seu telefone', example: '(31) 91234-5678', optional: true, type: 'tel', auto: 'tel-national', mode: 'tel' })}
  ${field({ id: 'recipientContact', label: 'E-mail ou WhatsApp de quem vai receber', example: 'vagas@empresa.com.br', optional: true, hint: 'Só para os botões "Abrir no e-mail" e "Abrir no WhatsApp". Não é guardado.' })}
</div></fieldset>`;

const EMAIL_RESULT = `
<h2 id="result-title">Sua mensagem</h2>
<div data-subject-block>
  <label for="output-subject">Assunto do e-mail</label>
  <div class="joined"><input id="output-subject" class="output output--line" type="text"><button type="button" class="btn btn--sm btn--light" data-copy-output="#output-subject">Copiar</button></div>
</div>
<label for="output-body" class="mt-sm">Mensagem</label>
<textarea id="output-body" class="output" rows="14" aria-describedby="output-hint"></textarea>
<p class="hint" id="output-hint">Pode editar antes de copiar. Lembre-se de anexar o currículo em PDF: o botão de abrir o e-mail não anexa arquivos.</p>
<div class="tool__actions">
  <button type="button" class="btn btn-copy-large" data-copy-output="#output-body">Copiar mensagem</button>
  <a class="btn btn--light" data-open-email href="#">Abrir no meu e-mail</a>
  <a class="btn btn--light" data-open-whatsapp href="#" rel="noopener noreferrer external" target="_blank">Abrir no WhatsApp</a>
  <button type="button" class="link link--danger" data-clear>Limpar campos</button>
</div>`;

function email(ctx) {
  return frame(ctx, {
    slug: 'gerador-de-email-para-enviar-curriculo',
    path: '/gerador-de-email-para-enviar-curriculo/',
    tool: 'message',
    form: EMAIL_FORM,
    result: EMAIL_RESULT,
  });
}

export function createToolPages(site, basePages) {
  const ctx = { site, ...basePages };
  return { letter: () => letter(ctx), email: () => email(ctx) };
}
