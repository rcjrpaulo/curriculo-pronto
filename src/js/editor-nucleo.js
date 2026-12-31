// Base do editor: a sessão aberta (`ed`), os elementos da página, o salvamento e os avisos rápidos.
// O estado mora só no objeto `ed`, criado uma vez em editor.js e passado a cada função.

import { MAX_DOCUMENTOS, criarArmazenamento } from './armazenamento.js';
import { esc } from './render.js';

export const $ = (sel, raiz = document) => raiz.querySelector(sel);
export const $$ = (sel, raiz = document) => Array.from(raiz.querySelectorAll(sel));

export const LISTA_CHEIA = `Você já tem ${MAX_DOCUMENTOS} currículos guardados, que é o limite. Apague um para abrir espaço.`;
const CHAVE_PROFISSAO = 'curriculo-pronto:profissao';

// Com os cookies bloqueados, alguns navegadores negam até o acesso a window.localStorage (lançam erro).
// Nesse caso o editor funciona igual, só não guarda: carregar e salvar tratam o null como falha.
function armazemDoNavegador() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

// Configuração do site: vem de atributos data-* do <html>, escritos pelo build (sem script em linha).
function lerConfiguracao() {
  const raiz = document.documentElement.dataset;
  return {
    base: /^(\/[A-Za-z0-9._~-]+)*$/.test(raiz.base || '') ? raiz.base || '' : '',
    versao: /^[a-f0-9]{1,16}$/.test(raiz.v || '') ? raiz.v : '',
  };
}

// Valor lido do navegador é entrada não confiável (outro site da mesma origem pode ter escrito).
function lerProfissao() {
  try {
    const valor = window.localStorage.getItem(CHAVE_PROFISSAO) || '';
    return /^[a-z0-9-]{1,80}$/.test(valor) ? valor : '';
  } catch {
    return '';
  }
}

export function escolherProfissao(ed, slug) {
  ed.profissaoEscolhida = slug;
  try {
    window.localStorage.setItem(CHAVE_PROFISSAO, slug);
  } catch {
    /* sem armazenamento: segue sem lembrar */
  }
}

function buscarElementos() {
  return {
    form: $('#form'),
    folha: $('#folha'),
    impressao: $('#impressao'),
    corpo: $('#app-corpo'),
    salvo: $('#estado-salvo'),
    docTitulo: $('#doc-titulo'),
    avisos: $('#lista-avisos'),
    contador: $$('[data-contador-avisos]'),
    resumoAvisos: $('#resumo-avisos'),
    paginas: $('#info-paginas'),
    aviso: $('#aviso'),
    modelos: $('#escolha-modelo'),
    cores: $('#escolha-cor'),
    foto: $('#area-foto'),
    dlgDocs: $('#dlg-curriculos'),
    dlgExemplos: $('#dlg-exemplos'),
    dlgConfirma: $('#dlg-confirma'),
  };
}

/** Abre a sessão de edição: tudo o que muda enquanto a pessoa usa a página fica aqui. */
export function criarEditor() {
  const armazenamento = criarArmazenamento(armazemDoNavegador());
  return {
    ...lerConfiguracao(),
    armazenamento,
    estado: armazenamento.carregar().estado,
    secaoAberta: 'pessoal',
    paginasEstimadas: 1,
    sugestoes: null, // carregado sob demanda de dados/sugestoes.json
    profissaoEscolhida: lerProfissao(),
    alvoExemplos: null, // { tipo, caminho }
    desfazer: null, // JSON do estado anterior
    temporizadorSalvar: null,
    temporizadorAviso: null,
    quadroPendente: 0,
    el: buscarElementos(),
  };
}

export function doc(ed) {
  return ed.estado.docs[ed.estado.ativo];
}

// ----- salvar -----

export function marcarSalvo(ed, ok) {
  ed.el.salvo.dataset.estado = ok ? 'ok' : 'erro';
  ed.el.salvo.textContent = ok ? 'Salvo neste aparelho' : 'Não foi possível salvar';
  ed.el.salvo.title = ok
    ? 'Seus dados ficam guardados só neste navegador. Nada é enviado para a internet.'
    : 'O navegador bloqueou o armazenamento (modo anônimo ou espaço cheio). Exporte o arquivo .json para não perder o currículo.';
}

export function salvarAgora(ed) {
  clearTimeout(ed.temporizadorSalvar);
  ed.temporizadorSalvar = null;
  marcarSalvo(ed, ed.armazenamento.salvar(ed.estado));
}

export function agendarSalvar(ed) {
  ed.el.salvo.dataset.estado = 'salvando';
  ed.el.salvo.textContent = 'Salvando...';
  clearTimeout(ed.temporizadorSalvar);
  ed.temporizadorSalvar = setTimeout(() => salvarAgora(ed), 350);
}

/** Fechar ou esconder a página não pode perder a última digitação. */
export function salvarAoSair(ed) {
  window.addEventListener('pagehide', () => {
    if (ed.temporizadorSalvar) salvarAgora(ed);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && ed.temporizadorSalvar) salvarAgora(ed);
  });
}

// ----- avisos rápidos (com "Desfazer") -----

export function avisar(ed, mensagem, comDesfazer = false) {
  clearTimeout(ed.temporizadorAviso);
  ed.el.aviso.innerHTML = `<span>${esc(mensagem)}</span>${comDesfazer ? '<button type="button" data-acao="desfazer">Desfazer</button>' : ''}`;
  ed.el.aviso.hidden = false;
  ed.temporizadorAviso = setTimeout(
    () => {
      ed.el.aviso.hidden = true;
      if (comDesfazer) ed.desfazer = null;
    },
    comDesfazer ? 8000 : 3500
  );
}

export function guardarParaDesfazer(ed) {
  ed.desfazer = JSON.stringify(ed.estado);
}

export function confirmar(ed, titulo, texto, rotulo, aoConfirmar) {
  $('#confirma-titulo').textContent = titulo;
  $('#confirma-texto').textContent = texto;
  const botao = $('#confirma-sim');
  botao.textContent = rotulo;
  botao.onclick = () => {
    ed.el.dlgConfirma.close();
    aoConfirmar();
  };
  ed.el.dlgConfirma.showModal();
}
