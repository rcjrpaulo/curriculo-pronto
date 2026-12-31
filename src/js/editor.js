// Editor de currículo. Tudo acontece no navegador: os dados ficam no localStorage e nunca são enviados.

import { CORES, MODELOS, corValida, curriculoEstaVazio, itemVazio } from './modelo.js';
import { aplicarCores, esc, nomeDeArquivo, renderCurriculo } from './render.js';
import { resumoDaVerificacao, verificar } from './verificador.js';
import {
  adicionarDocumento,
  ativarDocumento,
  criarArmazenamento,
  duplicarDocumento,
  LIMITE_ARQUIVO,
  MAX_DOCUMENTOS,
  exportarArquivo,
  importarArquivo,
  vagas,
  normalizarEstado,
  removerDocumento,
} from './armazenamento.js';
import { HABILIDADES_COMUNS, SECOES, estimarPaginas, mascararData, mascararTelefone } from './editor-campos.js';

// Configuração do site: vem de atributos data-* do <html>, escritos pelo build (sem script em linha).
const RAIZ = document.documentElement.dataset;
const BASE = /^(\/[A-Za-z0-9._~-]+)*$/.test(RAIZ.base || '') ? RAIZ.base || '' : '';
const VERSAO = /^[a-f0-9]{1,16}$/.test(RAIZ.v || '') ? RAIZ.v : '';
const $ = (sel, raiz = document) => raiz.querySelector(sel);
const $$ = (sel, raiz = document) => Array.from(raiz.querySelectorAll(sel));

const armazenamento = criarArmazenamento(armazemDoNavegador());
const carregado = armazenamento.carregar();
let estado = carregado.estado;
let secaoAberta = 'pessoal';
let abaAtiva = 'form';
let paginasEstimadas = 1;
let sugestoes = null; // carregado sob demanda de dados/sugestoes.json
// Valor lido do navegador é entrada não confiável (outro site da mesma origem pode ter escrito).
let profissaoEscolhida = lerPreferencia('curriculo-pronto:profissao') || '';
if (!/^[a-z0-9-]{1,80}$/.test(profissaoEscolhida)) profissaoEscolhida = '';
let alvoExemplos = null; // { tipo, indice }
let desfazer = null;
let temporizadorSalvar = null;
let temporizadorAviso = null;

const el = {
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

function doc() {
  return estado.docs[estado.ativo];
}

// Com os cookies bloqueados, alguns navegadores negam até o acesso a window.localStorage (lançam erro).
// Nesse caso o editor funciona igual, só não guarda: carregar e salvar tratam o null como falha.
function armazemDoNavegador() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function lerPreferencia(chave) {
  try {
    return window.localStorage.getItem(chave);
  } catch {
    return null;
  }
}

function gravarPreferencia(chave, valor) {
  try {
    window.localStorage.setItem(chave, valor);
  } catch {
    /* sem armazenamento: segue sem lembrar */
  }
}

// ---------------------------------------------------------------------------------------------
// Salvar
// ---------------------------------------------------------------------------------------------

function marcarSalvo(ok) {
  el.salvo.dataset.estado = ok ? 'ok' : 'erro';
  el.salvo.textContent = ok ? 'Salvo neste aparelho' : 'Não foi possível salvar';
  el.salvo.title = ok
    ? 'Seus dados ficam guardados só neste navegador. Nada é enviado para a internet.'
    : 'O navegador bloqueou o armazenamento (modo anônimo ou espaço cheio). Exporte o arquivo .json para não perder o currículo.';
}

function salvarAgora() {
  clearTimeout(temporizadorSalvar);
  temporizadorSalvar = null;
  marcarSalvo(armazenamento.salvar(estado));
}

function agendarSalvar() {
  el.salvo.dataset.estado = 'salvando';
  el.salvo.textContent = 'Salvando...';
  clearTimeout(temporizadorSalvar);
  temporizadorSalvar = setTimeout(salvarAgora, 350);
}

function tocar() {
  doc().atualizadoEm = new Date().toISOString();
  agendarSalvar();
  atualizarPrevia();
}

window.addEventListener('pagehide', () => {
  if (temporizadorSalvar) salvarAgora();
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && temporizadorSalvar) salvarAgora();
});

// ---------------------------------------------------------------------------------------------
// Avisos rápidos (com "Desfazer")
// ---------------------------------------------------------------------------------------------

const LISTA_CHEIA = `Você já tem ${MAX_DOCUMENTOS} currículos guardados, que é o limite. Apague um para abrir espaço.`;

function avisar(mensagem, comDesfazer = false) {
  clearTimeout(temporizadorAviso);
  el.aviso.innerHTML = `<span>${esc(mensagem)}</span>${comDesfazer ? '<button type="button" data-acao="desfazer">Desfazer</button>' : ''}`;
  el.aviso.hidden = false;
  temporizadorAviso = setTimeout(
    () => {
      el.aviso.hidden = true;
      if (comDesfazer) desfazer = null;
    },
    comDesfazer ? 8000 : 3500
  );
}

function guardarParaDesfazer() {
  desfazer = JSON.stringify(estado);
}

// ---------------------------------------------------------------------------------------------
// Formulário
// ---------------------------------------------------------------------------------------------

function idCampo(caminho) {
  return `c-${caminho.replace(/\./g, '-')}`;
}

function htmlCampo(campo, caminho, valor, item) {
  const id = idCampo(caminho);
  const rotulo = `${esc(campo.rotulo)}${campo.opcional ? ' <span class="opcional">opcional</span>' : ''}`;
  const dica = campo.dica ? `<p class="dica" id="${id}-dica">${esc(campo.dica)}</p>` : '';
  const descrito = campo.dica ? ` aria-describedby="${id}-dica"` : '';
  const oculto = campo.ocultoSe && item && item[campo.ocultoSe] ? ' hidden' : '';
  const classe = `campo${campo.curto ? ' campo--curto' : ''}${campo.tipo === 'checkbox' ? ' campo--marcar' : ''}`;

  if (campo.tipo === 'checkbox') {
    return `<div class="${classe}"><label class="marcar"><input type="checkbox" id="${id}" data-caminho="${caminho}"${valor ? ' checked' : ''}> <span>${esc(campo.rotulo)}</span></label></div>`;
  }
  if (campo.tipo === 'select') {
    return `<div class="${classe}"><label for="${id}">${rotulo}</label><select id="${id}" data-caminho="${caminho}">${campo.opcoes
      .map(o => `<option${o === valor ? ' selected' : ''}>${esc(o)}</option>`)
      .join('')}</select>${dica}</div>`;
  }
  if (campo.tipo === 'textarea') {
    return (
      `<div class="${classe} campo--largo"><label for="${id}">${rotulo}</label>` +
      `<textarea id="${id}" data-caminho="${caminho}" rows="${campo.linhas}" placeholder="${esc(campo.exemplo || '')}"${descrito}>${esc(valor)}</textarea>${dica}` +
      (campo.exemplos
        ? `<button type="button" class="btn-exemplos" data-acao="exemplos" data-tipo="${campo.exemplos}" data-caminho-alvo="${caminho}">Ver frases prontas por profissão</button>`
        : '') +
      '</div>'
    );
  }
  return (
    `<div class="${classe}"${oculto}><label for="${id}">${rotulo}</label>` +
    `<input id="${id}" type="${campo.tipo || 'text'}" data-caminho="${caminho}" value="${esc(valor)}" placeholder="${esc(campo.exemplo || '')}"` +
    `${campo.auto ? ` autocomplete="${campo.auto}"` : ' autocomplete="off"'}${campo.modo ? ` inputmode="${campo.modo}"` : ''}${campo.mascara ? ` data-mascara="${campo.mascara}"` : ''}${descrito}` +
    `${campo.tipo === 'email' || campo.modo === 'url' ? ' autocapitalize="none" spellcheck="false"' : ''}>${dica}</div>`
  );
}

function htmlSecaoCampos(secao) {
  const c = doc().curriculo;
  return `<div class="campos">${secao.campos.map(campo => htmlCampo(campo, `${secao.id}.${campo.id}`, c[secao.id][campo.id])).join('')}</div>`;
}

function htmlSecaoTexto(secao) {
  const c = doc().curriculo;
  const id = idCampo(secao.id);
  const valor = c[secao.id];
  const rapidos = secao.rapidos
    ? `<div class="rapidos" aria-label="Sugestões para inserir"><span class="rapidos__rotulo">Toque para inserir:</span>${secao.rapidos
        .map(
          r =>
            `<button type="button" class="chip" data-acao="inserir-linha" data-alvo="${secao.id}" data-texto="${esc(r)}">+ ${esc(r.trim())}${r.endsWith(' ') ? '...' : ''}</button>`
        )
        .join('')}</div>`
    : '';
  return (
    `<div class="campo campo--largo"><label for="${id}">${esc(secao.rotulo)}</label>` +
    `<textarea id="${id}" data-caminho="${secao.id}" rows="${secao.linhas}" placeholder="${esc(secao.exemplo)}" aria-describedby="${id}-dica">${esc(valor)}</textarea>` +
    `<p class="dica" id="${id}-dica">${esc(secao.dica)}${secao.max ? ` <span class="contagem" data-contagem="${secao.id}" data-max="${secao.max}"></span>` : ''}</p>` +
    (secao.exemplos
      ? `<button type="button" class="btn-exemplos" data-acao="exemplos" data-tipo="${secao.exemplos}" data-caminho-alvo="${secao.id}">Ver exemplos prontos por profissão</button>`
      : '') +
    rapidos +
    '</div>'
  );
}

function htmlSecaoLista(secao) {
  const itens = doc().curriculo[secao.id];
  const cartoes = itens
    .map((item, i) => {
      const titulo =
        secao.tituloItem(item).trim() ||
        `Nova ${secao.nomeItem}`.replace('Nova curso', 'Novo curso').replace('Nova idioma', 'Novo idioma');
      return (
        `<fieldset class="item" data-item="${secao.id}.${i}"><legend class="item__titulo" data-titulo-item="${secao.id}.${i}">${esc(titulo)}</legend>` +
        '<div class="item__acoes">' +
        `<button type="button" class="icone" data-acao="subir" data-lista="${secao.id}" data-i="${i}" aria-label="Mover para cima"${i === 0 ? ' disabled' : ''}>↑</button>` +
        `<button type="button" class="icone" data-acao="descer" data-lista="${secao.id}" data-i="${i}" aria-label="Mover para baixo"${i === itens.length - 1 ? ' disabled' : ''}>↓</button>` +
        `<button type="button" class="icone icone--perigo" data-acao="remover" data-lista="${secao.id}" data-i="${i}" aria-label="Remover ${esc(secao.nomeItem)}">✕</button>` +
        '</div>' +
        `<div class="campos">${secao.campos.map(campo => htmlCampo(campo, `${secao.id}.${i}.${campo.id}`, item[campo.id], item)).join('')}</div>` +
        '</fieldset>'
      );
    })
    .join('');
  const artigo = ['curso', 'idioma'].includes(secao.nomeItem) ? 'um' : 'uma';
  const outro = ['curso', 'idioma'].includes(secao.nomeItem) ? 'outro' : 'outra';
  return `${cartoes}<button type="button" class="btn-adicionar" data-acao="adicionar" data-lista="${secao.id}">+ Adicionar ${itens.length ? outro : artigo} ${esc(secao.nomeItem)}</button>`;
}

function sugestoesDeHabilidades() {
  const atuais = new Set(doc().curriculo.habilidades.map(h => h.toLowerCase()));
  let fonte = HABILIDADES_COMUNS;
  const prof = sugestoes && profissaoEscolhida ? sugestoes.profissoes.find(p => p.slug === profissaoEscolhida) : null;
  if (prof) fonte = prof.habilidades;
  return { lista: fonte.filter(h => !atuais.has(h.toLowerCase())).slice(0, 12), prof };
}

function htmlSecaoTags(secao) {
  const habs = doc().curriculo.habilidades;
  const { lista, prof } = sugestoesDeHabilidades();
  return (
    `<ul class="tags" aria-label="Habilidades adicionadas">${habs
      .map(
        (h, i) =>
          `<li><span>${esc(h)}</span>` +
          `<button type="button" data-acao="hab-esq" data-i="${i}" aria-label="Mover ${esc(h)} para antes"${i === 0 ? ' disabled' : ''}>←</button>` +
          `<button type="button" data-acao="hab-remover" data-i="${i}" aria-label="Remover ${esc(h)}">✕</button></li>`
      )
      .join('')}</ul>` +
    '<div class="campo campo--largo"><label for="nova-habilidade">Adicionar habilidade</label>' +
    `<div class="junto"><input id="nova-habilidade" type="text" placeholder="${esc(secao.exemplo)}" autocomplete="off" enterkeyhint="done" maxlength="80"><button type="button" class="btn btn--p" data-acao="hab-adicionar">Adicionar</button></div>` +
    '<p class="dica">Digite uma por vez e toque em Adicionar (ou separe por vírgula).</p></div>' +
    (lista.length
      ? `<div class="rapidos"><span class="rapidos__rotulo">${prof ? `Sugestões para ${esc(prof.nome)}:` : 'Toque para inserir:'}</span>${lista
          .map(
            h =>
              `<button type="button" class="chip" data-acao="hab-sugestao" data-texto="${esc(h)}">+ ${esc(h)}</button>`
          )
          .join('')}</div>`
      : '') +
    `<button type="button" class="btn-exemplos" data-acao="exemplos" data-tipo="habilidades" data-caminho-alvo="habilidades">Ver habilidades por profissão</button>`
  );
}

function situacaoDaSecao(secao) {
  const c = doc().curriculo;
  if (secao.tipo === 'campos') {
    const preenchidos = ['nome', 'telefone', 'email', 'cidade'].filter(k => c.pessoal[k].trim()).length;
    return preenchidos === 4 ? 'ok' : preenchidos ? `${preenchidos} de 4` : '';
  }
  if (secao.tipo === 'texto') return c[secao.id].trim() ? 'ok' : '';
  const n = c[secao.id].length;
  return n ? String(n) : '';
}

function htmlMiolo(secao) {
  if (secao.tipo === 'campos') return htmlSecaoCampos(secao);
  if (secao.tipo === 'texto') return htmlSecaoTexto(secao);
  if (secao.tipo === 'lista') return htmlSecaoLista(secao);
  return htmlSecaoTags(secao);
}

function htmlSecao(secao, indice) {
  const aberta = secao.id === secaoAberta;
  const proxima = SECOES[indice + 1];
  const situacao = situacaoDaSecao(secao);
  return (
    `<section class="sec${aberta ? ' sec--aberta' : ''}" id="sec-${secao.id}" data-secao="${secao.id}">` +
    `<h2 class="sec__cab"><button type="button" class="sec__botao" data-acao="abrir-secao" data-secao="${secao.id}" aria-expanded="${aberta}" aria-controls="miolo-${secao.id}">` +
    `<span class="sec__num">${indice + 1}</span><span class="sec__titulo">${esc(secao.titulo)}</span>` +
    `<span class="sec__situacao${situacao === 'ok' ? ' sec__situacao--ok' : ''}" data-situacao="${secao.id}">${situacao === 'ok' ? '✓' : esc(situacao)}</span>` +
    '<span class="sec__seta" aria-hidden="true"></span></button></h2>' +
    `<div class="sec__miolo" id="miolo-${secao.id}"${aberta ? '' : ' hidden'}>` +
    (secao.ajuda ? `<p class="sec__ajuda">${esc(secao.ajuda)}</p>` : '') +
    `<div data-miolo="${secao.id}">${aberta ? htmlMiolo(secao) : ''}</div>` +
    '<div class="sec__rodape">' +
    (proxima
      ? `<button type="button" class="btn btn--claro" data-acao="abrir-secao" data-secao="${proxima.id}" data-rolar="1">Próximo: ${esc(proxima.titulo)} →</button>`
      : '<button type="button" class="btn" data-acao="ir-aba" data-aba="previa">Ver o currículo pronto →</button>') +
    '</div></div></section>'
  );
}

function htmlInicio() {
  if (!curriculoEstaVazio(doc().curriculo)) return '';
  return (
    '<div class="inicio" id="inicio">' +
    '<p><strong>Comece do seu jeito.</strong> Preencha as seções abaixo ou abra um currículo de exemplo da sua profissão e troque os dados pelos seus.</p>' +
    '<button type="button" class="btn btn--claro" data-acao="abrir-exemplo-pronto">Começar por um exemplo pronto</button>' +
    '</div>'
  );
}

function renderForm() {
  el.form.innerHTML = htmlInicio() + SECOES.map(htmlSecao).join('');
  atualizarContagens();
}

function renderMiolo(idSecao) {
  const secao = SECOES.find(s => s.id === idSecao);
  const alvo = $(`[data-miolo="${idSecao}"]`, el.form);
  if (secao && alvo) alvo.innerHTML = htmlMiolo(secao);
  atualizarSituacoes();
  atualizarContagens();
}

function atualizarSituacoes() {
  for (const secao of SECOES) {
    const alvo = $(`[data-situacao="${secao.id}"]`, el.form);
    if (!alvo) continue;
    const s = situacaoDaSecao(secao);
    alvo.textContent = s === 'ok' ? '✓' : s;
    alvo.classList.toggle('sec__situacao--ok', s === 'ok');
  }
  const inicio = $('#inicio', el.form);
  if (inicio && !curriculoEstaVazio(doc().curriculo)) inicio.remove();
}

function atualizarContagens() {
  for (const alvo of $$('[data-contagem]', el.form)) {
    const n = doc().curriculo[alvo.dataset.contagem].length;
    const max = Number(alvo.dataset.max);
    alvo.textContent = n ? `${n}/${max}` : '';
    alvo.classList.toggle('contagem--passou', n > max);
  }
}

function abrirSecao(id, rolar = false) {
  if (secaoAberta === id && !rolar) {
    secaoAberta = '';
  } else {
    secaoAberta = id;
  }
  renderForm();
  if (secaoAberta && rolar) {
    const alvo = $(`#sec-${id}`);
    if (alvo) alvo.scrollIntoView({ block: 'start', behavior: 'smooth' });
    const primeiro = $(`#miolo-${id} input, #miolo-${id} textarea`);
    if (primeiro && window.matchMedia('(min-width: 1000px)').matches) primeiro.focus({ preventScroll: true });
  }
}

// "experiencias.0.cargo" -> objeto e chave a alterar. Só anda por propriedades próprias,
// então um caminho como "__proto__.x" não chega a lugar nenhum.
function lerCaminho(caminho) {
  const partes = String(caminho || '').split('.');
  let alvo = doc().curriculo;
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

// O formulário nunca é enviado: tudo fica no navegador.
el.form.addEventListener('submit', ev => ev.preventDefault());

el.form.addEventListener('input', ev => {
  const campo = ev.target;
  const caminho = campo.dataset && campo.dataset.caminho;
  if (!caminho) return;
  const { alvo, chave, partes } = lerCaminho(caminho);
  if (!alvo) return;

  if (campo.type === 'checkbox') {
    alvo[chave] = campo.checked;
    if (chave === 'atual') {
      if (campo.checked) alvo.fim = '';
      const campoFim = $(`#${idCampo(`${partes[0]}.${partes[1]}.fim`)}`);
      if (campoFim) {
        campoFim.value = '';
        campoFim.closest('.campo').hidden = campo.checked;
      }
    }
  } else {
    let valor = campo.value;
    const noFim = campo.selectionStart === null || campo.selectionStart === valor.length;
    if (campo.dataset.mascara && noFim) {
      const mascarado = campo.dataset.mascara === 'data' ? mascararData(valor) : mascararTelefone(valor);
      if (mascarado !== valor) {
        campo.value = mascarado;
        valor = mascarado;
      }
    }
    alvo[chave] = valor;
  }

  if (partes.length === 3) {
    const secao = SECOES.find(s => s.id === partes[0]);
    const titulo = $(`[data-titulo-item="${partes[0]}.${partes[1]}"]`, el.form);
    if (secao && titulo) titulo.textContent = secao.tituloItem(alvo).trim() || titulo.textContent;
  }
  atualizarSituacoes();
  atualizarContagens();
  tocar();
});

el.form.addEventListener('keydown', ev => {
  if (ev.target.id === 'nova-habilidade' && (ev.key === 'Enter' || ev.key === ',')) {
    ev.preventDefault();
    adicionarHabilidades(ev.target.value);
  }
});

function adicionarHabilidades(texto) {
  const novas = String(texto)
    .split(/[,;\n]/)
    .map(t => t.trim())
    .filter(Boolean);
  if (novas.length === 0) return;
  const habs = doc().curriculo.habilidades;
  for (const h of novas) {
    if (habs.length >= 40) break;
    if (!habs.some(x => x.toLowerCase() === h.toLowerCase())) habs.push(h.slice(0, 80));
  }
  renderMiolo('habilidades');
  tocar();
  const campo = $('#nova-habilidade');
  if (campo) campo.focus();
}

function mover(lista, de, para) {
  if (para < 0 || para >= lista.length) return;
  const [item] = lista.splice(de, 1);
  lista.splice(para, 0, item);
}

document.addEventListener('click', ev => {
  const botao = ev.target.closest('[data-acao]');
  if (!botao) return;
  const acao = botao.dataset.acao;
  const c = doc().curriculo;
  const i = Number(botao.dataset.i);

  switch (acao) {
    case 'abrir-secao':
      abrirSecao(botao.dataset.secao, botao.dataset.rolar === '1');
      break;
    case 'ir-aba':
      irParaAba(botao.dataset.aba);
      break;
    case 'adicionar': {
      const lista = botao.dataset.lista;
      c[lista].push(itemVazio[lista]());
      renderMiolo(lista);
      tocar();
      const novo = $(`[data-item="${lista}.${c[lista].length - 1}"] input`, el.form);
      if (novo) novo.focus();
      break;
    }
    case 'remover': {
      guardarParaDesfazer();
      c[botao.dataset.lista].splice(i, 1);
      renderMiolo(botao.dataset.lista);
      tocar();
      avisar('Item removido.', true);
      break;
    }
    case 'subir':
    case 'descer': {
      const lista = c[botao.dataset.lista];
      const destino = acao === 'subir' ? i - 1 : i + 1;
      mover(lista, i, destino);
      renderMiolo(botao.dataset.lista);
      tocar();
      const mesmo = $(`[data-acao="${acao}"][data-lista="${botao.dataset.lista}"][data-i="${destino}"]`, el.form);
      const alternativa = $(`[data-item="${botao.dataset.lista}.${destino}"] .icone:not([disabled])`, el.form);
      (mesmo && !mesmo.disabled ? mesmo : alternativa)?.focus();
      break;
    }
    case 'hab-adicionar':
      adicionarHabilidades($('#nova-habilidade').value);
      break;
    case 'hab-sugestao':
      adicionarHabilidades(botao.dataset.texto);
      break;
    case 'hab-remover':
      guardarParaDesfazer();
      c.habilidades.splice(i, 1);
      renderMiolo('habilidades');
      tocar();
      avisar('Habilidade removida.', true);
      break;
    case 'hab-esq':
      mover(c.habilidades, i, i - 1);
      renderMiolo('habilidades');
      tocar();
      break;
    case 'inserir-linha': {
      const alvo = botao.dataset.alvo;
      const atual = c[alvo].replace(/\s+$/, '');
      c[alvo] = (atual ? `${atual}\n` : '') + botao.dataset.texto;
      renderMiolo(alvo);
      tocar();
      const campo = $(`#${idCampo(alvo)}`);
      if (campo) {
        campo.focus();
        campo.setSelectionRange(campo.value.length, campo.value.length);
      }
      break;
    }
    case 'exemplos':
      abrirExemplos(botao.dataset.tipo, botao.dataset.caminhoAlvo);
      break;
    case 'usar-exemplo':
      usarExemplo(botao.dataset.texto);
      break;
    case 'abrir-exemplo-pronto':
      abrirExemplos('curriculo', '');
      break;
    case 'carregar-curriculo-exemplo':
      carregarExemplo(botao.dataset.slug);
      break;
    case 'desfazer':
      if (desfazer) {
        estado = normalizarEstado(JSON.parse(desfazer));
        desfazer = null;
        el.aviso.hidden = true;
        salvarAgora();
        renderTudo();
      }
      break;
    case 'modelo':
      if (!MODELOS.some(m => m.id === botao.dataset.modelo)) break;
      doc().modelo = botao.dataset.modelo;
      renderAparencia();
      tocar();
      break;
    case 'cor':
      if (!corValida(botao.dataset.cor)) break;
      doc().cor = botao.dataset.cor;
      renderAparencia();
      tocar();
      break;
    case 'foto-escolher':
      $('#arquivo-foto').click();
      break;
    case 'foto-remover':
      doc().foto = '';
      renderAparencia();
      tocar();
      break;
    case 'baixar-pdf':
      baixarPdf();
      break;
    case 'baixar-docx':
      baixarDocx();
      break;
    case 'abrir-curriculos':
      abrirCurriculos();
      break;
    case 'fechar-dialogo':
      botao.closest('dialog').close();
      break;
    case 'doc-abrir':
      estado = ativarDocumento(estado, botao.dataset.id);
      salvarAgora();
      secaoAberta = 'pessoal';
      renderTudo();
      el.dlgDocs.close();
      break;
    case 'doc-novo':
      if (!vagas(estado)) {
        avisar(LISTA_CHEIA);
        break;
      }
      estado = adicionarDocumento(estado, {
        titulo: `Currículo ${estado.ordem.length + 1}`,
        modelo: doc().modelo,
        cor: doc().cor,
      });
      salvarAgora();
      secaoAberta = 'pessoal';
      renderTudo();
      el.dlgDocs.close();
      irParaAba('form');
      break;
    case 'doc-duplicar':
      if (!vagas(estado)) {
        avisar(LISTA_CHEIA);
        break;
      }
      estado = duplicarDocumento(estado, botao.dataset.id);
      salvarAgora();
      renderTudo();
      renderCurriculos();
      avisar('Cópia criada. Você já está editando a cópia.');
      break;
    case 'doc-remover':
      confirmar(
        'Apagar este currículo?',
        `"${estado.docs[botao.dataset.id].titulo}" será apagado deste aparelho.`,
        'Apagar',
        () => {
          guardarParaDesfazer();
          estado = removerDocumento(estado, botao.dataset.id);
          salvarAgora();
          renderTudo();
          renderCurriculos();
          avisar('Currículo apagado.', true);
        }
      );
      break;
    case 'doc-exportar':
      baixarArquivo(
        `${nomeDeArquivo(doc(), 'curriculo')}.json`.toLowerCase(),
        exportarArquivo(doc()),
        'application/json'
      );
      avisar('Arquivo .json baixado. Guarde para continuar em outro aparelho.');
      break;
    case 'doc-exportar-todos':
      baixarArquivo(
        'meus-curriculos.json',
        exportarArquivo(estado.ordem.map(id => estado.docs[id])),
        'application/json'
      );
      break;
    case 'doc-importar':
      $('#arquivo-importar').click();
      break;
    case 'apagar-tudo':
      confirmar(
        'Apagar tudo deste aparelho?',
        'Todos os currículos e fotos guardados neste navegador serão apagados. Não dá para desfazer. Se quiser guardar uma cópia, exporte o arquivo .json antes.',
        'Apagar tudo',
        () => {
          armazenamento.apagarTudo();
          estado = armazenamento.carregar().estado;
          salvarAgora();
          secaoAberta = 'pessoal';
          renderTudo();
          el.dlgDocs.close();
          avisar('Tudo apagado. Você está com um currículo em branco.');
        }
      );
      break;
    case 'ir-campo':
      irParaCampo(botao.dataset.secao, botao.dataset.indice);
      break;
    default:
      break;
  }
});

// ---------------------------------------------------------------------------------------------
// Aparência: modelo, cor e foto
// ---------------------------------------------------------------------------------------------

function renderAparencia() {
  const d = doc();
  el.modelos.innerHTML = MODELOS.map(
    m =>
      `<button type="button" class="opcao-modelo${m.id === d.modelo ? ' opcao-modelo--ativa' : ''}" data-acao="modelo" data-modelo="${m.id}" aria-pressed="${m.id === d.modelo}" title="${esc(m.resumo)}">` +
      `<span class="mini mini--${m.id}" aria-hidden="true"><i></i><i></i><i></i></span>${esc(m.nome)}</button>`
  ).join('');
  const personalizada = !CORES.some(c => c.hex === d.cor);
  el.cores.innerHTML =
    CORES.map(
      c =>
        `<button type="button" class="opcao-cor${c.hex === d.cor ? ' opcao-cor--ativa' : ''}" data-acao="cor" data-cor="${c.hex}" data-amostra="${c.hex}" aria-label="Cor ${esc(c.nome)}" aria-pressed="${c.hex === d.cor}" title="${esc(c.nome)}"></button>`
    ).join('') +
    `<label class="opcao-cor opcao-cor--livre${personalizada ? ' opcao-cor--ativa' : ''}" data-amostra="${personalizada ? esc(d.cor) : 'transparent'}" title="Escolher outra cor"><span class="so-leitor">Escolher outra cor</span><input type="color" id="cor-livre" value="${esc(d.cor)}"></label>`;
  for (const amostra of $$('[data-amostra]', el.cores)) {
    const cor = amostra.dataset.amostra;
    if (cor === 'transparent' || corValida(cor)) amostra.style.setProperty('--amostra', cor);
  }
  const modelo = MODELOS.find(m => m.id === d.modelo);
  el.foto.innerHTML = d.foto
    ? `<img src="${esc(d.foto)}" alt="" width="36" height="36"><button type="button" class="link" data-acao="foto-escolher">Trocar foto</button><button type="button" class="link link--perigo" data-acao="foto-remover">Remover</button>` +
      (modelo.foto ? '' : '<span class="nota-foto">O modelo ' + esc(modelo.nome) + ' não mostra foto.</span>')
    : `<button type="button" class="link" data-acao="foto-escolher">+ Adicionar foto (opcional)</button>${modelo.foto ? '' : '<span class="nota-foto">O modelo ' + esc(modelo.nome) + ' não mostra foto.</span>'}`;
}

document.addEventListener('input', ev => {
  if (ev.target.id === 'cor-livre' && corValida(ev.target.value)) {
    doc().cor = ev.target.value.toLowerCase();
    const livre = ev.target.closest('.opcao-cor');
    $$('.opcao-cor', el.cores).forEach(b => b.classList.toggle('opcao-cor--ativa', b === livre));
    livre.style.setProperty('--amostra', doc().cor);
    tocar();
  }
  if (ev.target.id === 'doc-renomear') {
    doc().titulo = ev.target.value.slice(0, 80) || 'Meu currículo';
    el.docTitulo.textContent = doc().titulo;
    agendarSalvar();
  }
  if (ev.target.id === 'exemplos-profissao') {
    profissaoEscolhida = ev.target.value;
    gravarPreferencia('curriculo-pronto:profissao', profissaoEscolhida);
    renderExemplos();
  }
});

// A foto é reduzida no próprio navegador (quadrada, 400 px) antes de ser guardada.
function lerFoto(arquivo) {
  return new Promise((resolver, rejeitar) => {
    if (!arquivo || !arquivo.type.startsWith('image/')) {
      rejeitar(new Error('Escolha um arquivo de imagem (JPG ou PNG).'));
      return;
    }
    const url = URL.createObjectURL(arquivo);
    const img = new Image();
    img.onload = () => {
      const lado = Math.min(img.naturalWidth, img.naturalHeight);
      const tamanho = Math.min(400, lado);
      const tela = document.createElement('canvas');
      tela.width = tamanho;
      tela.height = tamanho;
      const ctx = tela.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, tamanho, tamanho);
      // corta um quadrado, um pouco acima do centro (onde costuma estar o rosto em fotos em pé)
      const sx = (img.naturalWidth - lado) / 2;
      const sy = Math.max(0, (img.naturalHeight - lado) * 0.3);
      ctx.drawImage(img, sx, sy, lado, lado, 0, 0, tamanho, tamanho);
      URL.revokeObjectURL(url);
      resolver(tela.toDataURL('image/jpeg', 0.86));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      rejeitar(new Error('Não consegui abrir essa imagem. Tente outra foto.'));
    };
    img.src = url;
  });
}

$('#arquivo-foto').addEventListener('change', async ev => {
  const arquivo = ev.target.files[0];
  ev.target.value = '';
  if (!arquivo) return;
  try {
    doc().foto = await lerFoto(arquivo);
    renderAparencia();
    tocar();
    const modelo = MODELOS.find(m => m.id === doc().modelo);
    avisar(
      modelo.foto
        ? 'Foto adicionada. Ela fica só neste aparelho.'
        : `Foto guardada, mas o modelo ${modelo.nome} não mostra foto.`
    );
  } catch (e) {
    avisar(e.message);
  }
});

// ---------------------------------------------------------------------------------------------
// Pré-visualização, páginas e verificador
// ---------------------------------------------------------------------------------------------

const PX_POR_MM = 96 / 25.4;
const ALTURA_A4 = 297 * PX_POR_MM;
const LARGURA_A4 = 210 * PX_POR_MM;

function medirPaginas(cv) {
  const estilo = getComputedStyle(cv);
  let margem = parseFloat(estilo.paddingTop) + parseFloat(estilo.paddingBottom);
  if (!margem) {
    const corpo = $('.cv-corpo', cv);
    if (corpo) {
      const e2 = getComputedStyle(corpo);
      margem = parseFloat(e2.paddingTop) + parseFloat(e2.paddingBottom);
    }
  }
  return { paginas: estimarPaginas(cv.scrollHeight, ALTURA_A4, margem || 0), margem: margem || 0 };
}

function ajustarEscala() {
  const cv = $('.cv', el.folha);
  if (!cv) return;
  const largura = el.folha.clientWidth;
  if (!largura) return;
  const escala = largura / LARGURA_A4;
  el.folha.style.setProperty('--escala', String(escala));
  el.folha.style.aspectRatio = 'auto';
  el.folha.style.height = `${Math.max(cv.scrollHeight, ALTURA_A4) * escala}px`;

  const { paginas, margem } = medirPaginas(cv);
  paginasEstimadas = paginas;
  el.folha.dataset.paginas = String(paginas);
  // marcas de quebra de página (aproximadas)
  $$('.quebra', el.folha).forEach(q => q.remove());
  const total = Math.ceil(paginas - 0.001);
  const util = ALTURA_A4 - margem;
  for (let n = 1; n < total; n++) {
    const y = (margem / 2 + util * n) * escala;
    const marca = document.createElement('div');
    marca.className = 'quebra';
    marca.style.top = `${y}px`;
    marca.innerHTML = `<span>página ${n + 1}</span>`;
    el.folha.appendChild(marca);
  }
  el.paginas.textContent = total > 1 ? `Cerca de ${total} páginas` : '1 página';
  el.paginas.classList.toggle('alerta', total > 2);
}

let quadroPendente = 0;
function atualizarPrevia() {
  if (quadroPendente) return;
  quadroPendente = requestAnimationFrame(() => {
    quadroPendente = 0;
    const d = doc();
    const marcas = $$('.quebra', el.folha);
    el.folha.innerHTML = renderCurriculo(d, { h: 2, rascunho: true });
    marcas.forEach(m => el.folha.appendChild(m));
    el.impressao.innerHTML = renderCurriculo(d, { h: 1 });
    aplicarCores(el.folha);
    aplicarCores(el.impressao);
    ajustarEscala();
    renderVerificador();
  });
}

if ('ResizeObserver' in window) {
  new ResizeObserver(() => ajustarEscala()).observe($('#moldura-folha'));
} else {
  window.addEventListener('resize', ajustarEscala);
}

const ROTULOS_NIVEL = { corrigir: 'Corrigir', melhorar: 'Pode melhorar' };

function renderVerificador() {
  const d = doc();
  const vazio = curriculoEstaVazio(d.curriculo);
  const avisos = vazio ? [] : verificar(d, { paginas: paginasEstimadas });
  const r = resumoDaVerificacao(avisos);
  el.contador.forEach(c => {
    c.textContent = r.total ? String(r.total) : '';
    c.hidden = r.total === 0;
  });

  if (vazio) {
    el.resumoAvisos.textContent =
      'Preencha o currículo e volte aqui: o verificador aponta o que falta e o que pode melhorar.';
    el.avisos.innerHTML = '';
    return;
  }
  if (r.total === 0) {
    el.resumoAvisos.innerHTML =
      '<strong>Nenhum problema encontrado pelas regras do verificador.</strong> Releia uma última vez em voz alta e peça para alguém conferir a ortografia.';
    el.avisos.innerHTML = '';
    return;
  }
  const partes = [];
  if (r.corrigir) partes.push(`${r.corrigir} para corrigir`);
  if (r.melhorar) partes.push(`${r.melhorar} que ${r.melhorar === 1 ? 'pode' : 'podem'} melhorar`);
  el.resumoAvisos.innerHTML = `<strong>${partes.join(' e ')}.</strong> São regras fixas, iguais para todo mundo. Você decide o que faz sentido mudar.`;
  const ordenados = [...avisos].sort((a, b) => (a.nivel === b.nivel ? 0 : a.nivel === 'corrigir' ? -1 : 1));
  el.avisos.innerHTML = ordenados
    .map(
      a =>
        `<li class="aviso-item aviso-item--${a.nivel}"><span class="aviso-item__nivel">${ROTULOS_NIVEL[a.nivel]}</span>` +
        `<strong>${esc(a.titulo)}</strong><p>${esc(a.detalhe)}</p>` +
        (a.secao === 'modelo'
          ? '<button type="button" class="link" data-acao="ir-aba" data-aba="previa">Ver modelos</button>'
          : `<button type="button" class="link" data-acao="ir-campo" data-secao="${a.secao}" data-indice="${a.indice ?? ''}">Ir para o campo</button>`) +
        '</li>'
    )
    .join('');
}

function irParaCampo(secao, indice) {
  irParaAba('form');
  secaoAberta = secao;
  renderForm();
  const alvo =
    indice !== '' && indice !== undefined ? $(`[data-item="${secao}.${indice}"]`, el.form) : $(`#sec-${secao}`);
  if (alvo) {
    alvo.scrollIntoView({ block: 'start', behavior: 'smooth' });
    const campo = $('input, textarea, select', alvo.matches('.sec') ? $('.sec__miolo', alvo) : alvo);
    if (campo) campo.focus({ preventScroll: true });
  }
}

// ---------------------------------------------------------------------------------------------
// Abas (no celular) e painéis
// ---------------------------------------------------------------------------------------------

function irParaAba(aba) {
  abaAtiva = aba;
  el.corpo.dataset.aba = aba;
  $$('[data-aba-botao]').forEach(b => {
    const ativa = b.dataset.abaBotao === aba;
    b.setAttribute('aria-selected', String(ativa));
    b.tabIndex = ativa ? 0 : -1;
  });
  if (aba === 'previa') requestAnimationFrame(ajustarEscala);
  window.scrollTo({ top: 0 });
}

$$('[data-aba-botao]').forEach(b => {
  b.addEventListener('click', () => irParaAba(b.dataset.abaBotao));
  b.addEventListener('keydown', ev => {
    if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft') return;
    const grupo = $$('[data-aba-botao]', b.parentElement);
    const prox = grupo[(grupo.indexOf(b) + (ev.key === 'ArrowRight' ? 1 : grupo.length - 1)) % grupo.length];
    prox.focus();
    irParaAba(prox.dataset.abaBotao);
  });
});

// ---------------------------------------------------------------------------------------------
// Baixar: PDF (impressão do navegador), Word e .json
// ---------------------------------------------------------------------------------------------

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

const tituloOriginal = document.title;

function prepararImpressao() {
  el.impressao.innerHTML = renderCurriculo(doc(), { h: 1 });
  aplicarCores(el.impressao);
}

function baixarPdf() {
  if (temporizadorSalvar) salvarAgora();
  prepararImpressao();
  // O título da página vira o nome sugerido para o arquivo PDF.
  document.title = nomeDeArquivo(doc());
  $('#ajuda-pdf').hidden = false;
  setTimeout(() => window.print(), 60);
}

window.addEventListener('beforeprint', () => {
  prepararImpressao();
  document.title = nomeDeArquivo(doc());
});
window.addEventListener('afterprint', () => {
  document.title = tituloOriginal;
});

async function baixarDocx() {
  try {
    const { gerarDocx, TIPO_DOCX } = await import(`./docx.js?v=${VERSAO}`);
    baixarArquivo(`${nomeDeArquivo(doc())}.docx`, new Blob([gerarDocx(doc())], { type: TIPO_DOCX }));
    avisar('Arquivo Word baixado. Ele usa um layout simples, de uma coluna.');
  } catch {
    avisar('Não foi possível gerar o arquivo Word. Tente de novo.');
  }
}

// ---------------------------------------------------------------------------------------------
// Meus currículos
// ---------------------------------------------------------------------------------------------

function dataCurta(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function renderCurriculos() {
  const lista = $('#lista-curriculos');
  lista.innerHTML = estado.ordem
    .map(id => {
      const d = estado.docs[id];
      const ativo = id === estado.ativo;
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
  $('#doc-renomear').value = doc().titulo;
}

function abrirCurriculos() {
  renderCurriculos();
  el.dlgDocs.showModal();
}

$('#arquivo-importar').addEventListener('change', async ev => {
  const arquivo = ev.target.files[0];
  ev.target.value = '';
  if (!arquivo) return;
  try {
    if (arquivo.size > LIMITE_ARQUIVO)
      throw new Error('Este arquivo é grande demais para ser um currículo exportado pelo site.');
    const lidos = importarArquivo(await arquivo.text());
    if (!vagas(estado)) throw new Error(LISTA_CHEIA);
    const docs = lidos.slice(0, vagas(estado));
    for (const d of docs.reverse()) estado = adicionarDocumento(estado, d);
    salvarAgora();
    secaoAberta = 'pessoal';
    renderTudo();
    renderCurriculos();
    if (docs.length < lidos.length)
      avisar(
        `Importei ${docs.length} de ${lidos.length} currículos: o limite é ${MAX_DOCUMENTOS}. Apague algum e importe de novo.`
      );
    else avisar(docs.length === 1 ? 'Currículo importado.' : `${docs.length} currículos importados.`);
  } catch (e) {
    avisar(e.message);
  }
});

function confirmar(titulo, texto, rotulo, aoConfirmar) {
  $('#confirma-titulo').textContent = titulo;
  $('#confirma-texto').textContent = texto;
  const botao = $('#confirma-sim');
  botao.textContent = rotulo;
  botao.onclick = () => {
    el.dlgConfirma.close();
    aoConfirmar();
  };
  el.dlgConfirma.showModal();
}

// ---------------------------------------------------------------------------------------------
// Exemplos prontos (frases por profissão e currículos de exemplo)
// ---------------------------------------------------------------------------------------------

async function carregarSugestoes() {
  if (sugestoes) return sugestoes;
  const resposta = await fetch(`${BASE}/dados/sugestoes.json?v=${VERSAO}`);
  if (!resposta.ok) throw new Error('falha ao carregar');
  sugestoes = await resposta.json();
  return sugestoes;
}

const TITULOS_EXEMPLOS = {
  objetivos: 'Objetivos prontos',
  resumos: 'Resumos prontos',
  habilidades: 'Habilidades por profissão',
  realizacoes: 'Frases de experiência',
  curriculo: 'Começar por um exemplo',
};

async function abrirExemplos(tipo, caminho) {
  alvoExemplos = { tipo, caminho };
  $('#exemplos-titulo').textContent = TITULOS_EXEMPLOS[tipo];
  $('#exemplos-lista').innerHTML = '<p class="dica">Carregando...</p>';
  el.dlgExemplos.showModal();
  try {
    await carregarSugestoes();
    const seletor = $('#exemplos-profissao');
    if (seletor.options.length <= 1) {
      seletor.innerHTML =
        '<option value="">Escolha a profissão</option>' +
        sugestoes.profissoes.map(p => `<option value="${esc(p.slug)}">${esc(p.nome)}</option>`).join('');
    }
    seletor.value = profissaoEscolhida;
    renderExemplos();
  } catch {
    $('#exemplos-lista').innerHTML =
      '<p class="dica">Não consegui carregar os exemplos. Confira a conexão e tente de novo.</p>';
  }
}

function renderExemplos() {
  const lista = $('#exemplos-lista');
  const { tipo } = alvoExemplos;
  const prof = sugestoes.profissoes.find(p => p.slug === profissaoEscolhida);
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

function usarExemplo(texto) {
  const { tipo, caminho } = alvoExemplos;
  const c = doc().curriculo;
  if (tipo === 'habilidades') {
    adicionarHabilidades(texto);
    avisar('Habilidade adicionada.');
    return;
  }
  const { alvo, chave, partes } = lerCaminho(caminho);
  if (!alvo) return;
  guardarParaDesfazer();
  if (tipo === 'realizacoes') {
    const atual = String(alvo[chave] || '').replace(/\s+$/, '');
    alvo[chave] = (atual ? `${atual}\n` : '') + texto;
    avisar('Linha inserida. Ajuste para a sua realidade.', true);
  } else {
    const tinha = String(c[chave] || '').trim();
    alvo[chave] = texto;
    el.dlgExemplos.close();
    avisar(tinha ? 'Texto substituído.' : 'Texto inserido. Adapte para a sua vaga.', Boolean(tinha));
  }
  renderMiolo(partes[0]);
  tocar();
}

const SLUG_VALIDO = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

async function carregarExemplo(slug) {
  try {
    if (typeof slug !== 'string' || slug.length > 80 || !SLUG_VALIDO.test(slug)) throw new Error('endereço inválido');
    const resposta = await fetch(`${BASE}/dados/exemplos/${encodeURIComponent(slug)}.json?v=${VERSAO}`);
    if (!resposta.ok) throw new Error('não encontrado');
    const exemplo = await resposta.json();
    const atualVazio = curriculoEstaVazio(doc().curriculo);
    const idAntigo = estado.ativo;
    if (!vagas(estado)) {
      if (!atualVazio) {
        avisar(LISTA_CHEIA);
        return false;
      }
      estado = removerDocumento(estado, idAntigo);
    }
    estado = adicionarDocumento(estado, {
      modelo: exemplo.modelo,
      cor: exemplo.cor,
      curriculo: exemplo.curriculo,
      titulo: `Exemplo: ${typeof exemplo.profissao === 'string' ? exemplo.profissao : slug}`,
    });
    // se o currículo anterior estava em branco, ele não precisa ficar na lista
    if (atualVazio && estado.ordem.length > 1) estado = removerDocumento(estado, idAntigo);
    profissaoEscolhida = slug;
    gravarPreferencia('curriculo-pronto:profissao', slug);
    salvarAgora();
    secaoAberta = 'pessoal';
    renderTudo();
    if (el.dlgExemplos.open) el.dlgExemplos.close();
    avisar('Exemplo aberto. Os dados são fictícios: troque pelos seus.');
    return true;
  } catch {
    avisar('Não consegui abrir esse exemplo.');
    return false;
  }
}

// ---------------------------------------------------------------------------------------------
// Início
// ---------------------------------------------------------------------------------------------

function renderTudo() {
  el.docTitulo.textContent = doc().titulo;
  renderForm();
  renderAparencia();
  atualizarPrevia();
}

async function iniciar() {
  const params = new URLSearchParams(window.location.search);
  const modelo = params.get('modelo');
  const exemplo = params.get('exemplo');
  if (modelo && MODELOS.some(m => m.id === modelo)) {
    doc().modelo = modelo;
    armazenamento.salvar(estado);
  }
  renderTudo();
  marcarSalvo(armazenamento.salvar(estado));
  if (exemplo && exemplo.length <= 80 && SLUG_VALIDO.test(exemplo)) {
    const ok = await carregarExemplo(exemplo);
    if (ok && modelo && MODELOS.some(m => m.id === modelo)) {
      doc().modelo = modelo;
      renderAparencia();
      tocar();
    }
    if (ok && window.matchMedia('(max-width: 999px)').matches) irParaAba('previa');
  }
  if (modelo || exemplo) window.history.replaceState(null, '', window.location.pathname);
  document.documentElement.dataset.editorPronto = '1';
}

// Outra aba do mesmo site alterou os dados: recarrega para não sobrescrever.
window.addEventListener('storage', ev => {
  if (ev.key && ev.key.startsWith('curriculo-pronto:curriculos') && !temporizadorSalvar) {
    estado = armazenamento.carregar().estado;
    renderTudo();
  }
});

iniciar();
