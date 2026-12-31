// Formulário: desenha as seções, escreve no currículo o que a pessoa digita e cuida das listas.

import { curriculoEstaVazio, itemVazio } from './modelo.js';
import { SECOES, mascararData, mascararTelefone } from './editor-campos.js';
import { htmlInicio, htmlMiolo, htmlSecao, idCampo, situacaoDaSecao } from './editor-html.js';
import { $, $$, avisar, doc, guardarParaDesfazer } from './editor-nucleo.js';
import { irParaAba, tocar } from './editor-previa.js';

export function renderForm(ed) {
  ed.el.form.innerHTML = htmlInicio(ed) + SECOES.map((secao, i) => htmlSecao(ed, secao, i)).join('');
  atualizarContagens(ed);
}

export function renderMiolo(ed, idSecao) {
  const secao = SECOES.find(s => s.id === idSecao);
  const alvo = $(`[data-miolo="${idSecao}"]`, ed.el.form);
  if (secao && alvo) alvo.innerHTML = htmlMiolo(ed, secao);
  atualizarSituacoes(ed);
  atualizarContagens(ed);
}

export function atualizarSituacoes(ed) {
  for (const secao of SECOES) {
    const alvo = $(`[data-situacao="${secao.id}"]`, ed.el.form);
    if (!alvo) continue;
    const s = situacaoDaSecao(ed, secao);
    alvo.textContent = s === 'ok' ? '✓' : s;
    alvo.classList.toggle('sec__situacao--ok', s === 'ok');
  }
  const inicio = $('#inicio', ed.el.form);
  if (inicio && !curriculoEstaVazio(doc(ed).curriculo)) inicio.remove();
}

export function atualizarContagens(ed) {
  for (const alvo of $$('[data-contagem]', ed.el.form)) {
    const n = doc(ed).curriculo[alvo.dataset.contagem].length;
    const max = Number(alvo.dataset.max);
    alvo.textContent = n ? `${n}/${max}` : '';
    alvo.classList.toggle('contagem--passou', n > max);
  }
}

export function abrirSecao(ed, id, rolar = false) {
  if (ed.secaoAberta === id && !rolar) {
    ed.secaoAberta = '';
  } else {
    ed.secaoAberta = id;
  }
  renderForm(ed);
  if (ed.secaoAberta && rolar) {
    const alvo = $(`#sec-${id}`);
    if (alvo) alvo.scrollIntoView({ block: 'start', behavior: 'smooth' });
    const primeiro = $(`#miolo-${id} input, #miolo-${id} textarea`);
    if (primeiro && window.matchMedia('(min-width: 1000px)').matches) primeiro.focus({ preventScroll: true });
  }
}

// "experiencias.0.cargo" -> objeto e chave a alterar. Só anda por propriedades próprias,
// então um caminho como "__proto__.x" não chega a lugar nenhum.
export function lerCaminho(ed, caminho) {
  const partes = String(caminho || '').split('.');
  let alvo = doc(ed).curriculo;
  for (let i = 0; i < partes.length - 1; i++) {
    if (alvo === null || typeof alvo !== 'object' || !Object.hasOwn(alvo, partes[i]))
      return { alvo: null, chave: '', partes };
    alvo = alvo[partes[i]];
  }
  const chave = partes[partes.length - 1];
  if (alvo === null || typeof alvo !== 'object' || !Object.hasOwn(alvo, chave))
    return { alvo: null, chave: '', partes };
  return { alvo, chave, partes };
}

/** Checkbox: "Trabalho aqui atualmente" também limpa e esconde a data de saída. */
function lerMarcacao(campo, { alvo, chave, partes }) {
  alvo[chave] = campo.checked;
  if (chave !== 'atual') return;
  if (campo.checked) alvo.fim = '';
  const campoFim = $(`#${idCampo(`${partes[0]}.${partes[1]}.fim`)}`);
  if (campoFim) {
    campoFim.value = '';
    campoFim.closest('.campo').hidden = campo.checked;
  }
}

/** A máscara só age com o cursor no fim: corrigir o meio do texto não pode embaralhar o campo. */
function lerTexto(campo) {
  const valor = campo.value;
  const noFim = campo.selectionStart === null || campo.selectionStart === valor.length;
  if (!campo.dataset.mascara || !noFim) return valor;
  const mascarado = campo.dataset.mascara === 'data' ? mascararData(valor) : mascararTelefone(valor);
  if (mascarado !== valor) campo.value = mascarado;
  return mascarado;
}

function aoDigitar(ed, campo) {
  const caminho = campo.dataset && campo.dataset.caminho;
  if (!caminho) return;
  const lido = lerCaminho(ed, caminho);
  const { alvo, chave, partes } = lido;
  if (!alvo) return;

  if (campo.type === 'checkbox') lerMarcacao(campo, lido);
  else alvo[chave] = lerTexto(campo);

  if (partes.length === 3) {
    const secao = SECOES.find(s => s.id === partes[0]);
    const titulo = $(`[data-titulo-item="${partes[0]}.${partes[1]}"]`, ed.el.form);
    if (secao && titulo) titulo.textContent = secao.tituloItem(alvo).trim() || titulo.textContent;
  }
  atualizarSituacoes(ed);
  atualizarContagens(ed);
  tocar(ed);
}

export function ligarFormulario(ed) {
  // O formulário nunca é enviado: tudo fica no navegador.
  ed.el.form.addEventListener('submit', ev => ev.preventDefault());
  ed.el.form.addEventListener('input', ev => aoDigitar(ed, ev.target));
  ed.el.form.addEventListener('keydown', ev => {
    if (ev.target.id === 'nova-habilidade' && (ev.key === 'Enter' || ev.key === ',')) {
      ev.preventDefault();
      adicionarHabilidades(ed, ev.target.value);
    }
  });
}

export function irParaCampo(ed, secao, indice) {
  irParaAba(ed, 'form');
  ed.secaoAberta = secao;
  renderForm(ed);
  const alvo =
    indice !== '' && indice !== undefined ? $(`[data-item="${secao}.${indice}"]`, ed.el.form) : $(`#sec-${secao}`);
  if (alvo) {
    alvo.scrollIntoView({ block: 'start', behavior: 'smooth' });
    const campo = $('input, textarea, select', alvo.matches('.sec') ? $('.sec__miolo', alvo) : alvo);
    if (campo) campo.focus({ preventScroll: true });
  }
}

// ----- listas (experiências, cursos, idiomas...) -----

function mover(lista, de, para) {
  if (para < 0 || para >= lista.length) return;
  const [item] = lista.splice(de, 1);
  lista.splice(para, 0, item);
}

export function adicionarItem(ed, lista) {
  const itens = doc(ed).curriculo[lista];
  itens.push(itemVazio[lista]());
  renderMiolo(ed, lista);
  tocar(ed);
  const novo = $(`[data-item="${lista}.${itens.length - 1}"] input`, ed.el.form);
  if (novo) novo.focus();
}

export function removerItem(ed, lista, i) {
  guardarParaDesfazer(ed);
  doc(ed).curriculo[lista].splice(i, 1);
  renderMiolo(ed, lista);
  tocar(ed);
  avisar(ed, 'Item removido.', true);
}

/** acao: 'subir' ou 'descer'. O foco acompanha o item, para dar para mover várias vezes pelo teclado. */
export function moverItem(ed, acao, lista, i) {
  const destino = acao === 'subir' ? i - 1 : i + 1;
  mover(doc(ed).curriculo[lista], i, destino);
  renderMiolo(ed, lista);
  tocar(ed);
  const mesmo = $(`[data-acao="${acao}"][data-lista="${lista}"][data-i="${destino}"]`, ed.el.form);
  const alternativa = $(`[data-item="${lista}.${destino}"] .icone:not([disabled])`, ed.el.form);
  (mesmo && !mesmo.disabled ? mesmo : alternativa)?.focus();
}

// ----- habilidades e linhas prontas -----

export function adicionarHabilidades(ed, texto) {
  const novas = String(texto)
    .split(/[,;\n]/)
    .map(t => t.trim())
    .filter(Boolean);
  if (novas.length === 0) return;
  const habs = doc(ed).curriculo.habilidades;
  for (const h of novas) {
    if (habs.length >= 40) break;
    if (!habs.some(x => x.toLowerCase() === h.toLowerCase())) habs.push(h.slice(0, 80));
  }
  renderMiolo(ed, 'habilidades');
  tocar(ed);
  const campo = $('#nova-habilidade');
  if (campo) campo.focus();
}

export function removerHabilidade(ed, i) {
  guardarParaDesfazer(ed);
  doc(ed).curriculo.habilidades.splice(i, 1);
  renderMiolo(ed, 'habilidades');
  tocar(ed);
  avisar(ed, 'Habilidade removida.', true);
}

export function anteciparHabilidade(ed, i) {
  mover(doc(ed).curriculo.habilidades, i, i - 1);
  renderMiolo(ed, 'habilidades');
  tocar(ed);
}

/** Junta uma linha ao fim de um texto que já pode ter outras. */
export function comLinha(texto, linha) {
  const atual = texto.replace(/\s+$/, '');
  return (atual ? `${atual}\n` : '') + linha;
}

export function inserirLinha(ed, secao, linha) {
  const c = doc(ed).curriculo;
  c[secao] = comLinha(c[secao], linha);
  renderMiolo(ed, secao);
  tocar(ed);
  const campo = $(`#${idCampo(secao)}`);
  if (campo) {
    campo.focus();
    campo.setSelectionRange(campo.value.length, campo.value.length);
  }
}
