// Baixar: PDF (impressão do navegador), Word e arquivo .json.

import { exportarArquivo } from './armazenamento.js';
import { aplicarCores, nomeDeArquivo, renderCurriculo } from './render.js';
import { $, avisar, doc, salvarAgora } from './editor-nucleo.js';

function baixarArquivo(nome, conteudo, tipo) {
  const blob = conteudo instanceof Blob ? conteudo : new Blob([conteudo], { type: tipo });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function prepararImpressao(ed) {
  ed.el.impressao.innerHTML = renderCurriculo(doc(ed), { h: 1 });
  aplicarCores(ed.el.impressao);
}

export function baixarPdf(ed) {
  if (ed.temporizadorSalvar) salvarAgora(ed);
  prepararImpressao(ed);
  // O título da página vira o nome sugerido para o arquivo PDF.
  document.title = nomeDeArquivo(doc(ed));
  $('#ajuda-pdf').hidden = false;
  setTimeout(() => window.print(), 60);
}

export function ligarImpressao(ed) {
  const tituloOriginal = document.title;
  window.addEventListener('beforeprint', () => {
    prepararImpressao(ed);
    document.title = nomeDeArquivo(doc(ed));
  });
  window.addEventListener('afterprint', () => {
    document.title = tituloOriginal;
  });
}

export async function baixarDocx(ed) {
  try {
    const { gerarDocx, TIPO_DOCX } = await import(`./docx.js?v=${ed.versao}`);
    baixarArquivo(`${nomeDeArquivo(doc(ed))}.docx`, new Blob([gerarDocx(doc(ed))], { type: TIPO_DOCX }));
    avisar(ed, 'Arquivo Word baixado. Ele usa um layout simples, de uma coluna.');
  } catch {
    avisar(ed, 'Não foi possível gerar o arquivo Word. Tente de novo.');
  }
}

export function exportarAtual(ed) {
  baixarArquivo(
    `${nomeDeArquivo(doc(ed), 'curriculo')}.json`.toLowerCase(),
    exportarArquivo(doc(ed)),
    'application/json'
  );
  avisar(ed, 'Arquivo .json baixado. Guarde para continuar em outro aparelho.');
}

export function exportarTodos(ed) {
  const { ordem, docs } = ed.estado;
  baixarArquivo('meus-curriculos.json', exportarArquivo(ordem.map(id => docs[id])), 'application/json');
}
