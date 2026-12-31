// Editor de currículo. Tudo acontece no navegador: os dados ficam no localStorage e nunca são enviados.
// Este arquivo só abre a sessão e liga as partes; cada assunto mora num editor-*.js.

import { MODELOS } from './modelo.js';
import { ligarAcoes } from './editor-acoes.js';
import { escolherCorLivre, ligarFoto, renderAparencia } from './editor-aparencia.js';
import { ligarImpressao } from './editor-baixar.js';
import { ligarImportacao, renomearDocumento } from './editor-documentos.js';
import { carregarExemplo, renderExemplos, slugValido } from './editor-exemplos.js';
import { ligarFormulario } from './editor-formulario.js';
import { criarEditor, doc, escolherProfissao, marcarSalvo, salvarAoSair } from './editor-nucleo.js';
import { irParaAba, ligarAbas, ligarPrevia, tocar } from './editor-previa.js';
import { renderTudo } from './editor-tela.js';

/** Campos soltos na página, fora do formulário do currículo. */
function ligarCamposAvulsos(ed) {
  document.addEventListener('input', ev => {
    if (ev.target.id === 'cor-livre') escolherCorLivre(ed, ev.target);
    if (ev.target.id === 'doc-renomear') renomearDocumento(ed, ev.target.value);
    if (ev.target.id === 'exemplos-profissao') {
      escolherProfissao(ed, ev.target.value);
      renderExemplos(ed);
    }
  });
}

/** Outra aba do mesmo site alterou os dados: recarrega para não sobrescrever. */
function acompanharOutrasAbas(ed) {
  window.addEventListener('storage', ev => {
    if (ev.key && ev.key.startsWith('curriculo-pronto:curriculos') && !ed.temporizadorSalvar) {
      ed.estado = ed.armazenamento.carregar().estado;
      renderTudo(ed);
    }
  });
}

async function iniciar(ed) {
  const params = new URLSearchParams(window.location.search);
  const modelo = params.get('modelo');
  const exemplo = params.get('exemplo');
  const modeloExiste = MODELOS.some(m => m.id === modelo);
  if (modeloExiste) {
    doc(ed).modelo = modelo;
    ed.armazenamento.salvar(ed.estado);
  }
  renderTudo(ed);
  marcarSalvo(ed, ed.armazenamento.salvar(ed.estado));
  if (slugValido(exemplo)) {
    const ok = await carregarExemplo(ed, exemplo);
    if (ok && modeloExiste) {
      doc(ed).modelo = modelo;
      renderAparencia(ed);
      tocar(ed);
    }
    if (ok && window.matchMedia('(max-width: 999px)').matches) irParaAba(ed, 'previa');
  }
  if (modelo || exemplo) window.history.replaceState(null, '', window.location.pathname);
  document.documentElement.dataset.editorPronto = '1';
}

const ed = criarEditor();
salvarAoSair(ed);
ligarFormulario(ed);
ligarAcoes(ed);
ligarCamposAvulsos(ed);
ligarFoto(ed);
ligarPrevia(ed);
ligarAbas(ed);
ligarImpressao(ed);
ligarImportacao(ed);
acompanharOutrasAbas(ed);
iniciar(ed);
