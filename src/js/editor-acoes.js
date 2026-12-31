// O que cada botão do editor faz: `data-acao` no HTML -> função aqui. Botão novo começa por esta tabela.

import { escolherCor, escolherModelo, removerFoto } from './editor-aparencia.js';
import { baixarDocx, baixarPdf, exportarAtual, exportarTodos } from './editor-baixar.js';
import {
  abrirCurriculos,
  abrirDocumento,
  apagarDocumento,
  apagarTudo,
  copiarDocumento,
  criarDocumento,
} from './editor-documentos.js';
import { abrirExemplos, carregarExemplo, usarExemplo } from './editor-exemplos.js';
import {
  abrirSecao,
  adicionarHabilidades,
  adicionarItem,
  anteciparHabilidade,
  inserirLinha,
  irParaCampo,
  moverItem,
  removerHabilidade,
  removerItem,
} from './editor-formulario.js';
import { $ } from './editor-nucleo.js';
import { irParaAba } from './editor-previa.js';
import { desfazer } from './editor-tela.js';

const posicao = botao => Number(botao.dataset.i);

const ACOES = {
  // formulário
  'abrir-secao': (ed, b) => abrirSecao(ed, b.dataset.secao, b.dataset.rolar === '1'),
  'ir-aba': (ed, b) => irParaAba(ed, b.dataset.aba),
  'ir-campo': (ed, b) => irParaCampo(ed, b.dataset.secao, b.dataset.indice),
  adicionar: (ed, b) => adicionarItem(ed, b.dataset.lista),
  remover: (ed, b) => removerItem(ed, b.dataset.lista, posicao(b)),
  subir: (ed, b) => moverItem(ed, 'subir', b.dataset.lista, posicao(b)),
  descer: (ed, b) => moverItem(ed, 'descer', b.dataset.lista, posicao(b)),
  'hab-adicionar': ed => adicionarHabilidades(ed, $('#nova-habilidade').value),
  'hab-sugestao': (ed, b) => adicionarHabilidades(ed, b.dataset.texto),
  'hab-remover': (ed, b) => removerHabilidade(ed, posicao(b)),
  'hab-esq': (ed, b) => anteciparHabilidade(ed, posicao(b)),
  'inserir-linha': (ed, b) => inserirLinha(ed, b.dataset.alvo, b.dataset.texto),
  desfazer: ed => desfazer(ed),

  // exemplos prontos
  exemplos: (ed, b) => abrirExemplos(ed, b.dataset.tipo, b.dataset.caminhoAlvo),
  'usar-exemplo': (ed, b) => usarExemplo(ed, b.dataset.texto),
  'abrir-exemplo-pronto': ed => abrirExemplos(ed, 'curriculo', ''),
  'carregar-curriculo-exemplo': (ed, b) => carregarExemplo(ed, b.dataset.slug),

  // aparência
  modelo: (ed, b) => escolherModelo(ed, b.dataset.modelo),
  cor: (ed, b) => escolherCor(ed, b.dataset.cor),
  'foto-escolher': () => $('#arquivo-foto').click(),
  'foto-remover': ed => removerFoto(ed),

  // baixar
  'baixar-pdf': ed => baixarPdf(ed),
  'baixar-docx': ed => baixarDocx(ed),
  'doc-exportar': ed => exportarAtual(ed),
  'doc-exportar-todos': ed => exportarTodos(ed),

  // meus currículos
  'abrir-curriculos': ed => abrirCurriculos(ed),
  'fechar-dialogo': (_ed, b) => b.closest('dialog').close(),
  'doc-abrir': (ed, b) => abrirDocumento(ed, b.dataset.id),
  'doc-novo': ed => criarDocumento(ed),
  'doc-duplicar': (ed, b) => copiarDocumento(ed, b.dataset.id),
  'doc-remover': (ed, b) => apagarDocumento(ed, b.dataset.id),
  'doc-importar': () => $('#arquivo-importar').click(),
  'apagar-tudo': ed => apagarTudo(ed),
};

export function ligarAcoes(ed) {
  document.addEventListener('click', ev => {
    const botao = ev.target.closest('[data-acao]');
    if (botao && Object.hasOwn(ACOES, botao.dataset.acao)) ACOES[botao.dataset.acao](ed, botao);
  });
}
