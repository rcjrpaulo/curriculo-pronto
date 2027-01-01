// Downloads: PDF (browser printing), Word and the .json file.

import { exportFile } from './storage.js';
import { applyColors, fileName, renderResume } from './render.js';
import { $, notify, doc, saveNow } from './editor-core.js';

function downloadFile(name, content, type) {
  const blob = content instanceof Blob ? content : new Blob([content], { type: type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function preparePrint(ed) {
  ed.el.print.innerHTML = renderResume(doc(ed), { h: 1 });
  applyColors(ed.el.print);
}

export function downloadPdf(ed) {
  if (ed.saveTimer) saveNow(ed);
  preparePrint(ed);
  // The page title becomes the suggested name for the PDF file.
  document.title = fileName(doc(ed));
  $('#pdf-help').hidden = false;
  setTimeout(() => window.print(), 60);
}

export function setupPrinting(ed) {
  const originalTitle = document.title;
  window.addEventListener('beforeprint', () => {
    preparePrint(ed);
    document.title = fileName(doc(ed));
  });
  window.addEventListener('afterprint', () => {
    document.title = originalTitle;
  });
}

export async function downloadDocx(ed) {
  try {
    const { buildDocx, DOCX_TYPE } = await import(`./docx.js?v=${ed.version}`);
    downloadFile(`${fileName(doc(ed))}.docx`, new Blob([buildDocx(doc(ed))], { type: DOCX_TYPE }));
    notify(ed, 'Arquivo Word baixado. Ele usa um layout simples, de uma coluna.');
  } catch {
    notify(ed, 'Não foi possível gerar o arquivo Word. Tente de novo.');
  }
}

export function exportCurrent(ed) {
  downloadFile(`${fileName(doc(ed), 'curriculo')}.json`.toLowerCase(), exportFile(doc(ed)), 'application/json');
  notify(ed, 'Arquivo .json baixado. Guarde para continuar em outro aparelho.');
}

export function exportAll(ed) {
  const { order, docs } = ed.state;
  downloadFile('meus-curriculos.json', exportFile(order.map(id => docs[id])), 'application/json');
}
