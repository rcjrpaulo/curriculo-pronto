// HTML da página do editor (/criar-curriculo/). A lógica fica em src/js/editor.js.

import { LOGO_SVG } from '../moldura.mjs';

function topo(site) {
  return `<div class="app-topo">
  <a class="marca" href="${site.url('/')}" aria-label="${site.nome}: página inicial">${LOGO_SVG}<span>Currículo <b>Pronto</b></span></a>
  <button type="button" class="app-doc" data-acao="abrir-curriculos" aria-haspopup="dialog">
    <span class="app-doc__rotulo">Currículo aberto</span>
    <span class="app-doc__nome"><span id="doc-titulo">Meu currículo</span> <span aria-hidden="true">▾</span></span>
  </button>
  <span class="app-salvo" id="estado-salvo" role="status" data-estado="ok">Salvo neste aparelho</span>
  <button type="button" class="btn btn--p app-baixar" data-acao="baixar-pdf">Baixar PDF</button>
</div>

<h1 class="so-leitor">Criar currículo grátis</h1>

<div class="app-abas" role="tablist" aria-label="Partes do editor">
  <button type="button" role="tab" id="aba-form" data-aba-botao="form" aria-selected="true" aria-controls="painel-form">Preencher</button>
  <button type="button" role="tab" id="aba-previa" data-aba-botao="previa" aria-selected="false" aria-controls="painel-previa" tabindex="-1">Ver currículo</button>
  <button type="button" role="tab" id="aba-verificar" data-aba-botao="verificar" aria-selected="false" aria-controls="painel-verificar" tabindex="-1">Verificar <span class="contador" data-contador-avisos hidden></span></button>
</div>`;
}

function painelEsquerdo(site) {
  return `<div class="app-esquerda">
    <section class="painel painel--form" id="painel-form" role="tabpanel" aria-labelledby="aba-form">
      <noscript><p class="nota">O editor precisa de JavaScript para funcionar. Ative o JavaScript do navegador e recarregue a página.</p></noscript>
      <form id="form" autocomplete="on" novalidate></form>
      <p class="privacidade-curta">Seus dados ficam guardados só neste navegador. Nada é enviado para servidor. <a href="${site.url('/privacidade/')}">Como funciona</a></p>
    </section>

    <section class="painel painel--verificar" id="painel-verificar" role="tabpanel" aria-labelledby="aba-verificar">
      <h2>Verificador do currículo</h2>
      <p id="resumo-avisos" class="resumo-avisos"></p>
      <ul id="lista-avisos" class="lista-avisos"></ul>
      <details class="como-verifica">
        <summary>O que o verificador confere</summary>
        <p>Ele aplica uma lista fixa de regras: contato faltando ou com formato estranho, e-mail informal ou digitado errado, objetivo genérico ou longo, datas faltando ou trocadas, descrições longas, falta de números, excesso ou falta de habilidades, documentos pessoais no texto e currículo com mais de duas páginas.</p>
        <p>Não existe nota nem inteligência artificial: o verificador não sabe se o conteúdo é bom para a vaga, só aponta problemas de forma que costumam atrapalhar.</p>
      </details>
    </section>
  </div>`;
}

const PAINEL_PREVIA = `<section class="painel painel--previa" id="painel-previa" role="tabpanel" aria-labelledby="aba-previa">
    <div class="aparencia">
      <div class="aparencia__grupo">
        <span class="aparencia__rotulo" id="rot-modelo">Modelo</span>
        <div class="escolha-modelo" id="escolha-modelo" role="group" aria-labelledby="rot-modelo"></div>
      </div>
      <div class="aparencia__linha">
        <div class="aparencia__grupo">
          <span class="aparencia__rotulo" id="rot-cor">Cor</span>
          <div class="escolha-cor" id="escolha-cor" role="group" aria-labelledby="rot-cor"></div>
        </div>
        <div class="aparencia__grupo aparencia__grupo--foto">
          <span class="aparencia__rotulo">Foto</span>
          <div class="area-foto" id="area-foto"></div>
          <input type="file" id="arquivo-foto" accept="image/*" hidden>
        </div>
      </div>
    </div>

    <div class="moldura-folha" id="moldura-folha">
      <div class="folha" id="folha" aria-label="Pré-visualização do currículo"></div>
    </div>

    <div class="baixar">
      <div class="baixar__botoes">
        <button type="button" class="btn" data-acao="baixar-pdf">Baixar PDF</button>
        <button type="button" class="btn btn--claro" data-acao="baixar-docx">Baixar Word (.docx)</button>
      </div>
      <p class="baixar__info"><span id="info-paginas">1 página</span> · Grátis, sem cadastro e sem marca d'água.</p>
      <div class="ajuda-pdf" id="ajuda-pdf" hidden>
        <strong>Como salvar em PDF</strong>
        <p>Vai abrir a janela de impressão do navegador. Em <em>Destino</em> (ou <em>Impressora</em>), escolha <strong>Salvar como PDF</strong> e confirme. No iPhone, toque em compartilhar na tela de impressão e depois em <strong>Salvar em Arquivos</strong>.</p>
        <p>Se aparecerem data e endereço do site nas bordas, desmarque <em>Cabeçalhos e rodapés</em> nas opções da impressão.</p>
      </div>
      <details class="ajuda-pdf-mais">
        <summary>Por que o PDF sai pela janela de impressão?</summary>
        <p>Porque assim o texto do PDF é texto de verdade: dá para selecionar, copiar e ser lido pelos sistemas de triagem das empresas (ATS). O arquivo é montado no seu aparelho, sem passar por servidor.</p>
        <p>O arquivo Word (.docx) usa sempre um layout simples, de uma coluna e sem foto, que é o formato mais seguro quando o site de vagas pede Word.</p>
      </details>
    </div>
  </section>`;

const DIALOGOS = `<div class="app-aviso" id="aviso" role="status" aria-live="polite" hidden></div>

<dialog class="dialogo" id="dlg-curriculos" aria-labelledby="dlg-curriculos-titulo">
  <div class="dialogo__cab"><h2 id="dlg-curriculos-titulo">Meus currículos</h2><button type="button" class="icone" data-acao="fechar-dialogo" aria-label="Fechar">✕</button></div>
  <div class="dialogo__corpo">
    <div class="campo campo--largo"><label for="doc-renomear">Nome do currículo aberto</label><input id="doc-renomear" type="text" maxlength="80" autocomplete="off"><p class="dica">Só para você se organizar (ex.: "Vaga de vendedor"). Não aparece no PDF.</p></div>
    <ul class="docs" id="lista-curriculos"></ul>
    <div class="dialogo__acoes">
      <button type="button" class="btn btn--p" data-acao="doc-novo">+ Novo currículo em branco</button>
      <button type="button" class="btn btn--p btn--claro" data-acao="abrir-exemplo-pronto">Começar por um exemplo</button>
    </div>
    <h3>Guardar e levar para outro aparelho</h3>
    <p class="dica">Os currículos ficam só neste navegador. Para ter uma cópia de segurança ou continuar em outro aparelho, exporte o arquivo e importe lá.</p>
    <div class="dialogo__acoes">
      <button type="button" class="btn btn--p btn--claro" data-acao="doc-exportar">Exportar este (.json)</button>
      <button type="button" class="btn btn--p btn--claro" data-acao="doc-exportar-todos">Exportar todos</button>
      <button type="button" class="btn btn--p btn--claro" data-acao="doc-importar">Importar arquivo</button>
      <input type="file" id="arquivo-importar" accept=".json,application/json" hidden>
    </div>
    <h3>Apagar</h3>
    <p class="dica">Remove todos os currículos e fotos guardados neste navegador.</p>
    <div class="dialogo__acoes"><button type="button" class="btn btn--p btn--claro btn--perigo" data-acao="apagar-tudo">Apagar tudo deste aparelho</button></div>
  </div>
</dialog>

<dialog class="dialogo" id="dlg-exemplos" aria-labelledby="exemplos-titulo">
  <div class="dialogo__cab"><h2 id="exemplos-titulo">Exemplos</h2><button type="button" class="icone" data-acao="fechar-dialogo" aria-label="Fechar">✕</button></div>
  <div class="dialogo__corpo">
    <div class="campo campo--largo"><label for="exemplos-profissao">Profissão</label><select id="exemplos-profissao"><option value="">Escolha a profissão</option></select></div>
    <div id="exemplos-lista"></div>
  </div>
</dialog>

<dialog class="dialogo dialogo--p" id="dlg-confirma" aria-labelledby="confirma-titulo">
  <div class="dialogo__corpo">
    <h2 id="confirma-titulo">Confirmar</h2>
    <p id="confirma-texto"></p>
    <div class="dialogo__acoes dialogo__acoes--fim">
      <button type="button" class="btn btn--p btn--claro" data-acao="fechar-dialogo">Cancelar</button>
      <button type="button" class="btn btn--p btn--perigo-cheio" id="confirma-sim">Apagar</button>
    </div>
  </div>
</dialog>

<div id="impressao" aria-hidden="true"></div>`;

export function paginaEditor(site) {
  const conteudo = `
${topo(site)}

<div class="app-corpo" id="app-corpo" data-aba="form">
  ${painelEsquerdo(site)}

  ${PAINEL_PREVIA}
</div>

${DIALOGOS}
`;

  return site.pagina({
    caminho: '/criar-curriculo/',
    titulo: 'Criar currículo grátis e baixar em PDF',
    descricao:
      'Editor de currículo gratuito de verdade: preencha, escolha entre 6 modelos e baixe em PDF ou Word. Sem cadastro, e os dados ficam só no seu aparelho.',
    conteudo,
    semMoldura: true,
    corpoClasse: 'app',
    css: ['/assets/css/curriculo.css', '/assets/css/editor.css'],
    modulos: ['/assets/js/editor.js'],
    trilha: [['/criar-curriculo/', 'Criar currículo']],
    jsonld: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: `${site.nome}: editor de currículo`,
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
