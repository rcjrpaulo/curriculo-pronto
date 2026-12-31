// "Meus currículos": lista, novo, duplicar, apagar, renomear e importar .json.

import {
  LIMITE_ARQUIVO,
  MAX_DOCUMENTOS,
  adicionarDocumento,
  ativarDocumento,
  duplicarDocumento,
  importarArquivo,
  removerDocumento,
  vagas,
} from './armazenamento.js';
import { esc } from './render.js';
import {
  $,
  LISTA_CHEIA,
  agendarSalvar,
  avisar,
  confirmar,
  doc,
  guardarParaDesfazer,
  salvarAgora,
} from './editor-nucleo.js';
import { irParaAba } from './editor-previa.js';
import { mostrarDocumentoAtivo, renderTudo } from './editor-tela.js';

function dataCurta(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function renderCurriculos(ed) {
  const lista = $('#lista-curriculos');
  lista.innerHTML = ed.estado.ordem
    .map(id => {
      const d = ed.estado.docs[id];
      const ativo = id === ed.estado.ativo;
      const nome = d.curriculo.pessoal.nome.trim();
      return (
        `<li class="doc${ativo ? ' doc--ativo' : ''}"><div class="doc__info"><strong>${esc(d.titulo)}</strong>` +
        `<span>${esc(nome || 'Sem nome ainda')} · alterado em ${dataCurta(d.atualizadoEm)}${ativo ? ' · aberto agora' : ''}</span></div>` +
        '<div class="doc__acoes">' +
        (ativo
          ? ''
          : `<button type="button" class="btn btn--p" data-acao="doc-abrir" data-id="${esc(id)}">Abrir</button>`) +
        `<button type="button" class="btn btn--p btn--claro" data-acao="doc-duplicar" data-id="${esc(id)}">Duplicar</button>` +
        `<button type="button" class="btn btn--p btn--claro btn--perigo" data-acao="doc-remover" data-id="${esc(id)}">Apagar</button>` +
        '</div></li>'
      );
    })
    .join('');
  $('#doc-renomear').value = doc(ed).titulo;
}

export function abrirCurriculos(ed) {
  renderCurriculos(ed);
  ed.el.dlgDocs.showModal();
}

export function abrirDocumento(ed, id) {
  ed.estado = ativarDocumento(ed.estado, id);
  mostrarDocumentoAtivo(ed);
  ed.el.dlgDocs.close();
}

export function criarDocumento(ed) {
  if (!vagas(ed.estado)) {
    avisar(ed, LISTA_CHEIA);
    return;
  }
  ed.estado = adicionarDocumento(ed.estado, {
    titulo: `Currículo ${ed.estado.ordem.length + 1}`,
    modelo: doc(ed).modelo,
    cor: doc(ed).cor,
  });
  mostrarDocumentoAtivo(ed);
  ed.el.dlgDocs.close();
  irParaAba(ed, 'form');
}

export function copiarDocumento(ed, id) {
  if (!vagas(ed.estado)) {
    avisar(ed, LISTA_CHEIA);
    return;
  }
  ed.estado = duplicarDocumento(ed.estado, id);
  salvarAgora(ed);
  renderTudo(ed);
  renderCurriculos(ed);
  avisar(ed, 'Cópia criada. Você já está editando a cópia.');
}

export function apagarDocumento(ed, id) {
  confirmar(
    ed,
    'Apagar este currículo?',
    `"${ed.estado.docs[id].titulo}" será apagado deste aparelho.`,
    'Apagar',
    () => {
      guardarParaDesfazer(ed);
      ed.estado = removerDocumento(ed.estado, id);
      salvarAgora(ed);
      renderTudo(ed);
      renderCurriculos(ed);
      avisar(ed, 'Currículo apagado.', true);
    }
  );
}

export function apagarTudo(ed) {
  confirmar(
    ed,
    'Apagar tudo deste aparelho?',
    'Todos os currículos e fotos guardados neste navegador serão apagados. Não dá para desfazer. Se quiser guardar uma cópia, exporte o arquivo .json antes.',
    'Apagar tudo',
    () => {
      ed.armazenamento.apagarTudo();
      ed.estado = ed.armazenamento.carregar().estado;
      mostrarDocumentoAtivo(ed);
      ed.el.dlgDocs.close();
      avisar(ed, 'Tudo apagado. Você está com um currículo em branco.');
    }
  );
}

export function renomearDocumento(ed, titulo) {
  doc(ed).titulo = titulo.slice(0, 80) || 'Meu currículo';
  ed.el.docTitulo.textContent = doc(ed).titulo;
  agendarSalvar(ed);
}

export function ligarImportacao(ed) {
  $('#arquivo-importar').addEventListener('change', async ev => {
    const arquivo = ev.target.files[0];
    ev.target.value = '';
    if (!arquivo) return;
    try {
      if (arquivo.size > LIMITE_ARQUIVO)
        throw new Error('Este arquivo é grande demais para ser um currículo exportado pelo site.');
      const lidos = importarArquivo(await arquivo.text());
      if (!vagas(ed.estado)) throw new Error(LISTA_CHEIA);
      const docs = lidos.slice(0, vagas(ed.estado));
      for (const d of docs.reverse()) ed.estado = adicionarDocumento(ed.estado, d);
      mostrarDocumentoAtivo(ed);
      renderCurriculos(ed);
      if (docs.length < lidos.length)
        avisar(
          ed,
          `Importei ${docs.length} de ${lidos.length} currículos: o limite é ${MAX_DOCUMENTOS}. Apague algum e importe de novo.`
        );
      else avisar(ed, docs.length === 1 ? 'Currículo importado.' : `${docs.length} currículos importados.`);
    } catch (e) {
      avisar(ed, e.message);
    }
  });
}
