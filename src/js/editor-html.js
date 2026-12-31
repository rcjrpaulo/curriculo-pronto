// HTML das seções do formulário. Só monta texto a partir da sessão: não lê nem muda a página.

import { curriculoEstaVazio } from './modelo.js';
import { esc } from './render.js';
import { HABILIDADES_COMUNS, SECOES } from './editor-campos.js';
import { doc } from './editor-nucleo.js';

export function idCampo(caminho) {
  return `c-${caminho.replace(/\./g, '-')}`;
}

const botaoExemplos = (tipo, caminho, texto) =>
  tipo
    ? `<button type="button" class="btn-exemplos" data-acao="exemplos" data-tipo="${tipo}" data-caminho-alvo="${caminho}">${texto}</button>`
    : '';

const atributo = (nome, valor) => (valor ? ` ${nome}="${valor}"` : '');

function htmlEntrada(campo, id, caminho, valor, descrito) {
  const semCorretor = campo.tipo === 'email' || campo.modo === 'url' ? ' autocapitalize="none" spellcheck="false"' : '';
  return (
    `<input id="${id}" type="${campo.tipo || 'text'}" data-caminho="${caminho}" value="${esc(valor)}" placeholder="${esc(campo.exemplo || '')}"` +
    ` autocomplete="${campo.auto || 'off'}"${atributo('inputmode', campo.modo)}${atributo('data-mascara', campo.mascara)}${descrito}${semCorretor}>`
  );
}

function htmlOpcoes(campo, id, caminho, valor) {
  const opcoes = campo.opcoes.map(o => `<option${o === valor ? ' selected' : ''}>${esc(o)}</option>`).join('');
  return `<select id="${id}" data-caminho="${caminho}">${opcoes}</select>`;
}

const htmlAreaDeTexto = (campo, id, caminho, valor, descrito) =>
  `<textarea id="${id}" data-caminho="${caminho}" rows="${campo.linhas}" placeholder="${esc(campo.exemplo || '')}"${descrito}>${esc(valor)}</textarea>`;

function htmlCampo(campo, caminho, valor, item) {
  const id = idCampo(caminho);
  const classe = `campo${campo.curto ? ' campo--curto' : ''}${campo.tipo === 'checkbox' ? ' campo--marcar' : ''}`;
  if (campo.tipo === 'checkbox') {
    return `<div class="${classe}"><label class="marcar"><input type="checkbox" id="${id}" data-caminho="${caminho}"${valor ? ' checked' : ''}> <span>${esc(campo.rotulo)}</span></label></div>`;
  }

  const rotulo = `<label for="${id}">${esc(campo.rotulo)}${campo.opcional ? ' <span class="opcional">opcional</span>' : ''}</label>`;
  const dica = campo.dica ? `<p class="dica" id="${id}-dica">${esc(campo.dica)}</p>` : '';
  const descrito = campo.dica ? ` aria-describedby="${id}-dica"` : '';
  if (campo.tipo === 'select') {
    return `<div class="${classe}">${rotulo}${htmlOpcoes(campo, id, caminho, valor)}${dica}</div>`;
  }
  if (campo.tipo === 'textarea') {
    const exemplos = botaoExemplos(campo.exemplos, caminho, 'Ver frases prontas por profissão');
    return `<div class="${classe} campo--largo">${rotulo}${htmlAreaDeTexto(campo, id, caminho, valor, descrito)}${dica}${exemplos}</div>`;
  }
  const oculto = campo.ocultoSe && item && item[campo.ocultoSe] ? ' hidden' : '';
  return `<div class="${classe}"${oculto}>${rotulo}${htmlEntrada(campo, id, caminho, valor, descrito)}${dica}</div>`;
}

function htmlSecaoCampos(ed, secao) {
  const c = doc(ed).curriculo;
  return `<div class="campos">${secao.campos.map(campo => htmlCampo(campo, `${secao.id}.${campo.id}`, c[secao.id][campo.id])).join('')}</div>`;
}

function htmlSecaoTexto(ed, secao) {
  const c = doc(ed).curriculo;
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
    botaoExemplos(secao.exemplos, secao.id, 'Ver exemplos prontos por profissão') +
    rapidos +
    '</div>'
  );
}

function htmlSecaoLista(ed, secao) {
  const itens = doc(ed).curriculo[secao.id];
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

function sugestoesDeHabilidades(ed) {
  const atuais = new Set(doc(ed).curriculo.habilidades.map(h => h.toLowerCase()));
  let fonte = HABILIDADES_COMUNS;
  const prof =
    ed.sugestoes && ed.profissaoEscolhida ? ed.sugestoes.profissoes.find(p => p.slug === ed.profissaoEscolhida) : null;
  if (prof) fonte = prof.habilidades;
  return { lista: fonte.filter(h => !atuais.has(h.toLowerCase())).slice(0, 12), prof };
}

function htmlSecaoTags(ed, secao) {
  const habs = doc(ed).curriculo.habilidades;
  const { lista, prof } = sugestoesDeHabilidades(ed);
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
    botaoExemplos('habilidades', 'habilidades', 'Ver habilidades por profissão')
  );
}

export function situacaoDaSecao(ed, secao) {
  const c = doc(ed).curriculo;
  if (secao.tipo === 'campos') {
    const preenchidos = ['nome', 'telefone', 'email', 'cidade'].filter(k => c.pessoal[k].trim()).length;
    return preenchidos === 4 ? 'ok' : preenchidos ? `${preenchidos} de 4` : '';
  }
  if (secao.tipo === 'texto') return c[secao.id].trim() ? 'ok' : '';
  const n = c[secao.id].length;
  return n ? String(n) : '';
}

export function htmlMiolo(ed, secao) {
  if (secao.tipo === 'campos') return htmlSecaoCampos(ed, secao);
  if (secao.tipo === 'texto') return htmlSecaoTexto(ed, secao);
  if (secao.tipo === 'lista') return htmlSecaoLista(ed, secao);
  return htmlSecaoTags(ed, secao);
}

export function htmlSecao(ed, secao, indice) {
  const aberta = secao.id === ed.secaoAberta;
  const proxima = SECOES[indice + 1];
  const situacao = situacaoDaSecao(ed, secao);
  return (
    `<section class="sec${aberta ? ' sec--aberta' : ''}" id="sec-${secao.id}" data-secao="${secao.id}">` +
    `<h2 class="sec__cab"><button type="button" class="sec__botao" data-acao="abrir-secao" data-secao="${secao.id}" aria-expanded="${aberta}" aria-controls="miolo-${secao.id}">` +
    `<span class="sec__num">${indice + 1}</span><span class="sec__titulo">${esc(secao.titulo)}</span>` +
    `<span class="sec__situacao${situacao === 'ok' ? ' sec__situacao--ok' : ''}" data-situacao="${secao.id}">${situacao === 'ok' ? '✓' : esc(situacao)}</span>` +
    '<span class="sec__seta" aria-hidden="true"></span></button></h2>' +
    `<div class="sec__miolo" id="miolo-${secao.id}"${aberta ? '' : ' hidden'}>` +
    (secao.ajuda ? `<p class="sec__ajuda">${esc(secao.ajuda)}</p>` : '') +
    `<div data-miolo="${secao.id}">${aberta ? htmlMiolo(ed, secao) : ''}</div>` +
    '<div class="sec__rodape">' +
    (proxima
      ? `<button type="button" class="btn btn--claro" data-acao="abrir-secao" data-secao="${proxima.id}" data-rolar="1">Próximo: ${esc(proxima.titulo)} →</button>`
      : '<button type="button" class="btn" data-acao="ir-aba" data-aba="previa">Ver o currículo pronto →</button>') +
    '</div></div></section>'
  );
}

export function htmlInicio(ed) {
  if (!curriculoEstaVazio(doc(ed).curriculo)) return '';
  return (
    '<div class="inicio" id="inicio">' +
    '<p><strong>Comece do seu jeito.</strong> Preencha as seções abaixo ou abra um currículo de exemplo da sua profissão e troque os dados pelos seus.</p>' +
    '<button type="button" class="btn btn--claro" data-acao="abrir-exemplo-pronto">Começar por um exemplo pronto</button>' +
    '</div>'
  );
}
