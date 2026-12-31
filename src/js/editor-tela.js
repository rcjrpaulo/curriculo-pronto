// Redesenha a página inteira do editor, depois de trocar de currículo ou desfazer.

import { normalizarEstado } from './armazenamento.js';
import { renderAparencia } from './editor-aparencia.js';
import { renderForm } from './editor-formulario.js';
import { doc, salvarAgora } from './editor-nucleo.js';
import { atualizarPrevia } from './editor-previa.js';

export function renderTudo(ed) {
  ed.el.docTitulo.textContent = doc(ed).titulo;
  renderForm(ed);
  renderAparencia(ed);
  atualizarPrevia(ed);
}

/** Guarda já a lista de currículos e volta o formulário para a primeira seção. */
export function mostrarDocumentoAtivo(ed) {
  salvarAgora(ed);
  ed.secaoAberta = 'pessoal';
  renderTudo(ed);
}

export function desfazer(ed) {
  if (!ed.desfazer) return;
  ed.estado = normalizarEstado(JSON.parse(ed.desfazer));
  ed.desfazer = null;
  ed.el.aviso.hidden = true;
  salvarAgora(ed);
  renderTudo(ed);
}
