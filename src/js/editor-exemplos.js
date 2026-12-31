// Exemplos prontos: frases por profissão e currículos de exemplo, buscados do próprio site.

import { adicionarDocumento, removerDocumento, vagas } from './armazenamento.js';
import { adicionarHabilidades, comLinha, lerCaminho, renderMiolo } from './editor-formulario.js';
import { $, LISTA_CHEIA, avisar, doc, escolherProfissao, guardarParaDesfazer } from './editor-nucleo.js';
import { tocar } from './editor-previa.js';
import { mostrarDocumentoAtivo } from './editor-tela.js';
import { curriculoEstaVazio } from './modelo.js';
import { esc } from './render.js';

const TITULOS_EXEMPLOS = {
  objetivos: 'Objetivos prontos',
  resumos: 'Resumos prontos',
  habilidades: 'Habilidades por profissão',
  realizacoes: 'Frases de experiência',
  curriculo: 'Começar por um exemplo',
};
const SLUG_VALIDO = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const slugValido = slug => typeof slug === 'string' && slug.length <= 80 && SLUG_VALIDO.test(slug);

async function carregarSugestoes(ed) {
  if (ed.sugestoes) return ed.sugestoes;
  const resposta = await fetch(`${ed.base}/dados/sugestoes.json?v=${ed.versao}`);
  if (!resposta.ok) throw new Error('falha ao carregar');
  ed.sugestoes = await resposta.json();
  return ed.sugestoes;
}

export async function abrirExemplos(ed, tipo, caminho) {
  ed.alvoExemplos = { tipo, caminho };
  $('#exemplos-titulo').textContent = TITULOS_EXEMPLOS[tipo];
  $('#exemplos-lista').innerHTML = '<p class="dica">Carregando...</p>';
  ed.el.dlgExemplos.showModal();
  try {
    await carregarSugestoes(ed);
    const seletor = $('#exemplos-profissao');
    if (seletor.options.length <= 1) {
      seletor.innerHTML =
        '<option value="">Escolha a profissão</option>' +
        ed.sugestoes.profissoes.map(p => `<option value="${esc(p.slug)}">${esc(p.nome)}</option>`).join('');
    }
    seletor.value = ed.profissaoEscolhida;
    renderExemplos(ed);
  } catch {
    $('#exemplos-lista').innerHTML =
      '<p class="dica">Não consegui carregar os exemplos. Confira a conexão e tente de novo.</p>';
  }
}

export function renderExemplos(ed) {
  const lista = $('#exemplos-lista');
  const { tipo } = ed.alvoExemplos;
  const prof = ed.sugestoes.profissoes.find(p => p.slug === ed.profissaoEscolhida);
  if (!prof) {
    lista.innerHTML = '<p class="dica">Escolha uma profissão acima para ver os exemplos.</p>';
    return;
  }
  if (tipo === 'curriculo') {
    lista.innerHTML =
      `<p>Abre um currículo completo de <strong>${esc(prof.nome)}</strong>, com pessoa e empresas fictícias, como um novo currículo na sua lista. Depois é só trocar os dados pelos seus.</p>` +
      `<button type="button" class="btn" data-acao="carregar-curriculo-exemplo" data-slug="${esc(prof.slug)}">Abrir exemplo de ${esc(prof.nome)}</button>`;
    return;
  }
  const itens = prof[tipo] || [];
  const verbo = tipo === 'habilidades' ? 'Adicionar' : tipo === 'realizacoes' ? 'Inserir' : 'Usar este';
  lista.innerHTML =
    (tipo === 'realizacoes'
      ? '<p class="dica">Os números são ilustrativos: troque pelos seus, e só use o que for verdade.</p>'
      : '') +
    `<ul class="exemplos">${itens
      .map(
        t =>
          `<li><span>${esc(t)}</span><button type="button" class="btn btn--p btn--claro" data-acao="usar-exemplo" data-texto="${esc(t)}">${verbo}</button></li>`
      )
      .join('')}</ul>`;
}

export function usarExemplo(ed, texto) {
  const { tipo, caminho } = ed.alvoExemplos;
  const c = doc(ed).curriculo;
  if (tipo === 'habilidades') {
    adicionarHabilidades(ed, texto);
    avisar(ed, 'Habilidade adicionada.');
    return;
  }
  const { alvo, chave, partes } = lerCaminho(ed, caminho);
  if (!alvo) return;
  guardarParaDesfazer(ed);
  if (tipo === 'realizacoes') {
    alvo[chave] = comLinha(String(alvo[chave] || ''), texto);
    avisar(ed, 'Linha inserida. Ajuste para a sua realidade.', true);
  } else {
    const tinha = String(c[chave] || '').trim();
    alvo[chave] = texto;
    ed.el.dlgExemplos.close();
    avisar(ed, tinha ? 'Texto substituído.' : 'Texto inserido. Adapte para a sua vaga.', Boolean(tinha));
  }
  renderMiolo(ed, partes[0]);
  tocar(ed);
}

/** Devolve true se o exemplo abriu. */
export async function carregarExemplo(ed, slug) {
  try {
    if (!slugValido(slug)) throw new Error('endereço inválido');
    const resposta = await fetch(`${ed.base}/dados/exemplos/${encodeURIComponent(slug)}.json?v=${ed.versao}`);
    if (!resposta.ok) throw new Error('não encontrado');
    const exemplo = await resposta.json();
    const atualVazio = curriculoEstaVazio(doc(ed).curriculo);
    const idAntigo = ed.estado.ativo;
    if (!vagas(ed.estado)) {
      if (!atualVazio) {
        avisar(ed, LISTA_CHEIA);
        return false;
      }
      ed.estado = removerDocumento(ed.estado, idAntigo);
    }
    ed.estado = adicionarDocumento(ed.estado, {
      modelo: exemplo.modelo,
      cor: exemplo.cor,
      curriculo: exemplo.curriculo,
      titulo: `Exemplo: ${typeof exemplo.profissao === 'string' ? exemplo.profissao : slug}`,
    });
    // se o currículo anterior estava em branco, ele não precisa ficar na lista
    if (atualVazio && ed.estado.ordem.length > 1) ed.estado = removerDocumento(ed.estado, idAntigo);
    escolherProfissao(ed, slug);
    mostrarDocumentoAtivo(ed);
    if (ed.el.dlgExemplos.open) ed.el.dlgExemplos.close();
    avisar(ed, 'Exemplo aberto. Os dados são fictícios: troque pelos seus.');
    return true;
  } catch {
    avisar(ed, 'Não consegui abrir esse exemplo.');
    return false;
  }
}
