// HTML of the editor page (/criar-curriculo/). The logic is in src/js/editor.js.

import { LOGO_SVG } from '../frame.mjs';

function topBar(site) {
  return `<div class="app-top">
  <a class="brand" href="${site.url('/')}" aria-label="${site.name}: página inicial">${LOGO_SVG}<span>Currículo <b>Pronto</b></span></a>
  <button type="button" class="app-doc" data-action="open-resumes" aria-haspopup="dialog">
    <span class="app-doc__label">Currículo aberto</span>
    <span class="app-doc__name"><span id="doc-title">Meu currículo</span> <span aria-hidden="true">▾</span></span>
  </button>
  <span class="app-saved" id="save-status" role="status" data-state="ok">Salvo neste aparelho</span>
  <button type="button" class="btn btn--sm app-download" data-action="download-pdf">Baixar PDF</button>
</div>

<h1 class="sr-only">Criar currículo grátis</h1>

<div class="app-tabs" role="tablist" aria-label="Partes do editor">
  <button type="button" role="tab" id="tab-form" data-tab-button="form" aria-selected="true" aria-controls="panel-form">Preencher</button>
  <button type="button" role="tab" id="tab-preview" data-tab-button="preview" aria-selected="false" aria-controls="panel-preview" tabindex="-1">Ver currículo</button>
  <button type="button" role="tab" id="tab-check" data-tab-button="check" aria-selected="false" aria-controls="panel-check" tabindex="-1">Verificar <span class="counter" data-notice-counter hidden></span></button>
</div>`;
}

function leftPanel(site) {
  return `<div class="app-left">
    <section class="panel panel--form" id="panel-form" role="tabpanel" aria-labelledby="tab-form">
      <noscript><p class="note">O editor precisa de JavaScript para funcionar. Ative o JavaScript do navegador e recarregue a página.</p></noscript>
      <form id="form" autocomplete="on" novalidate></form>
      <p class="short-privacy">Seus dados ficam guardados só neste navegador. Nada é enviado para servidor. <a href="${site.url('/privacidade/')}">Como funciona</a></p>
    </section>

    <section class="panel panel--check" id="panel-check" role="tabpanel" aria-labelledby="tab-check">
      <h2>Verificador do currículo</h2>
      <p id="notice-summary" class="notice-summary"></p>
      <ul id="notice-list" class="notice-list"></ul>
      <details class="how-it-checks">
        <summary>O que o verificador confere</summary>
        <p>Ele aplica uma lista fixa de regras: contato faltando ou com formato estranho, e-mail informal ou digitado errado, objetivo genérico ou longo, datas faltando ou trocadas, descrições longas, falta de números, excesso ou falta de habilidades, documentos pessoais no texto e currículo com mais de duas páginas.</p>
        <p>Não existe nota nem inteligência artificial: o verificador não sabe se o conteúdo é bom para a vaga, só aponta problemas de forma que costumam atrapalhar.</p>
      </details>
    </section>
  </div>`;
}

const PREVIEW_PANEL = `<section class="panel panel--preview" id="panel-preview" role="tabpanel" aria-labelledby="tab-preview">
    <div class="appearance">
      <div class="appearance__group">
        <span class="appearance__label" id="label-template">Modelo</span>
        <div class="template-choice" id="template-choice" role="group" aria-labelledby="label-template"></div>
      </div>
      <div class="appearance__row">
        <div class="appearance__group">
          <span class="appearance__label" id="label-color">Cor</span>
          <div class="color-choice" id="color-choice" role="group" aria-labelledby="label-color"></div>
        </div>
        <div class="appearance__group appearance__group--photo">
          <span class="appearance__label">Foto</span>
          <div class="photo-area" id="photo-area"></div>
          <input type="file" id="photo-file" accept="image/*" hidden>
        </div>
      </div>
    </div>

    <div class="sheet-frame" id="sheet-frame">
      <div class="sheet" id="sheet" aria-label="Pré-visualização do currículo"></div>
    </div>

    <div class="download">
      <div class="download__buttons">
        <button type="button" class="btn" data-action="download-pdf">Baixar PDF</button>
        <button type="button" class="btn btn--light" data-action="download-docx">Baixar Word (.docx)</button>
      </div>
      <p class="download__info"><span id="page-info">1 página</span> · Grátis, sem cadastro e sem marca d'água.</p>
      <div class="pdf-help" id="pdf-help" hidden>
        <strong>Como salvar em PDF</strong>
        <p>Vai abrir a janela de impressão do navegador. Em <em>Destino</em> (ou <em>Impressora</em>), escolha <strong>Salvar como PDF</strong> e confirme. No iPhone, toque em compartilhar na tela de impressão e depois em <strong>Salvar em Arquivos</strong>.</p>
        <p>Se aparecerem data e endereço do site nas bordas, desmarque <em>Cabeçalhos e rodapés</em> nas opções da impressão.</p>
      </div>
      <details class="pdf-help-more">
        <summary>Por que o PDF sai pela janela de impressão?</summary>
        <p>Porque assim o texto do PDF é texto de verdade: dá para selecionar, copiar e ser lido pelos sistemas de triagem das empresas (ATS). O arquivo é montado no seu aparelho, sem passar por servidor.</p>
        <p>O arquivo Word (.docx) usa sempre um layout simples, de uma coluna e sem foto, que é o formato mais seguro quando o site de vagas pede Word.</p>
      </details>
    </div>
  </section>`;

const DIALOGS = `<div class="app-notice" id="notice" role="status" aria-live="polite" hidden></div>

<dialog class="dialog" id="dlg-resumes" aria-labelledby="dlg-resumes-title">
  <div class="dialog__head"><h2 id="dlg-resumes-title">Meus currículos</h2><button type="button" class="icon" data-action="close-dialog" aria-label="Fechar">✕</button></div>
  <div class="dialog__body">
    <div class="field field--wide"><label for="doc-rename">Nome do currículo aberto</label><input id="doc-rename" type="text" maxlength="80" autocomplete="off"><p class="hint">Só para você se organizar (ex.: "Vaga de vendedor"). Não aparece no PDF.</p></div>
    <ul class="docs" id="resume-list"></ul>
    <div class="dialog__actions">
      <button type="button" class="btn btn--sm" data-action="doc-new">+ Novo currículo em branco</button>
      <button type="button" class="btn btn--sm btn--light" data-action="open-ready-example">Começar por um exemplo</button>
    </div>
    <h3>Guardar e levar para outro aparelho</h3>
    <p class="hint">Os currículos ficam só neste navegador. Para ter uma cópia de segurança ou continuar em outro aparelho, exporte o arquivo e importe lá.</p>
    <div class="dialog__actions">
      <button type="button" class="btn btn--sm btn--light" data-action="doc-export">Exportar este (.json)</button>
      <button type="button" class="btn btn--sm btn--light" data-action="doc-export-all">Exportar todos</button>
      <button type="button" class="btn btn--sm btn--light" data-action="doc-import">Importar arquivo</button>
      <input type="file" id="import-file" accept=".json,application/json" hidden>
    </div>
    <h3>Apagar</h3>
    <p class="hint">Remove todos os currículos e fotos guardados neste navegador.</p>
    <div class="dialog__actions"><button type="button" class="btn btn--sm btn--light btn--danger" data-action="delete-all">Apagar tudo deste aparelho</button></div>
  </div>
</dialog>

<dialog class="dialog" id="dlg-examples" aria-labelledby="examples-title">
  <div class="dialog__head"><h2 id="examples-title">Exemplos</h2><button type="button" class="icon" data-action="close-dialog" aria-label="Fechar">✕</button></div>
  <div class="dialog__body">
    <div class="field field--wide"><label for="examples-occupation">Profissão</label><select id="examples-occupation"><option value="">Escolha a profissão</option></select></div>
    <div id="examples-list"></div>
  </div>
</dialog>

<dialog class="dialog dialog--sm" id="dlg-confirm" aria-labelledby="confirm-title">
  <div class="dialog__body">
    <h2 id="confirm-title">Confirmar</h2>
    <p id="confirm-text"></p>
    <div class="dialog__actions dialog__actions--end">
      <button type="button" class="btn btn--sm btn--light" data-action="close-dialog">Cancelar</button>
      <button type="button" class="btn btn--sm btn--danger-solid" id="confirm-yes">Apagar</button>
    </div>
  </div>
</dialog>

<div id="print-area" aria-hidden="true"></div>`;

export function editorPage(site) {
  const content = `
${topBar(site)}

<div class="app-body" id="app-body" data-tab="form">
  ${leftPanel(site)}

  ${PREVIEW_PANEL}
</div>

${DIALOGS}
`;

  return site.page({
    path: '/criar-curriculo/',
    title: 'Criar currículo grátis e baixar em PDF',
    description:
      'Editor de currículo gratuito de verdade: preencha, escolha entre 6 modelos e baixe em PDF ou Word. Sem cadastro, e os dados ficam só no seu aparelho.',
    content,
    noFrame: true,
    bodyClass: 'app',
    css: ['/assets/css/resume.css', '/assets/css/editor.css'],
    modules: ['/assets/js/editor.js'],
    trail: [['/criar-curriculo/', 'Criar currículo']],
    jsonld: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: `${site.name}: editor de currículo`,
        url: site.abs('/criar-curriculo/'),
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Qualquer navegador atual',
        inLanguage: 'pt-BR',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'BRL' },
        featureList: [
          '6 modelos de currículo',
          'Download em PDF com texto selecionável',
          'Download em Word (.docx)',
          'Verificador com regras objetivas',
          'Dados guardados apenas no navegador',
        ],
      },
    ],
  });
}
