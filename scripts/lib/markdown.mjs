// Markdown mínimo para os textos de conteudo/guias, conteudo/situacoes e conteudo/paginas.
// Suporta: ## e ### títulos, parágrafos, listas (- e 1.), > aviso, tabelas simples, **negrito**,
// *itálico*, [texto](link) e blocos :::exemplo, :::bom, :::ruim e :::nota.
// Tudo é escapado: não existe HTML cru nos arquivos de conteúdo.

export function escaparHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function slugificar(s) {
  return String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// resolverLink(url) recebe o destino escrito no texto ("/guias/x/" ou "https://...") e devolve o href final.
export function formatarLinha(texto, resolverLink = u => u) {
  let s = escaparHtml(texto);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, rotulo, url) => {
    const destino = url.replace(/&amp;/g, '&');
    const externo = /^https?:\/\//i.test(destino);
    // Só três tipos de destino são aceitos: caminho interno ("/x/"), âncora ("#x") e http(s).
    // Qualquer outro esquema (javascript:, data:, etc.) interrompe o build.
    if (!externo && !/^[/#]/.test(destino)) throw new Error(`link com destino não permitido: ${destino}`);
    const href = escaparHtml(resolverLink(destino));
    return externo
      ? `<a href="${href}" rel="noopener noreferrer external">${rotulo}</a>`
      : `<a href="${href}">${rotulo}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  // itálico: *texto*, sem espaço logo depois do primeiro asterisco nem antes do último
  s = s.replace(/(^|[\s(])\*([^*\s](?:[^*\n]*[^*\s])?)\*(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>');
  return s;
}

// Separa o cabeçalho JSON (entre linhas ---) do corpo do arquivo.
export function separarCabecalho(fonte) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(fonte);
  if (!m) throw new Error('arquivo sem cabeçalho: comece com --- e um objeto JSON, e feche com ---');
  let meta;
  try {
    meta = JSON.parse(m[1]);
  } catch (e) {
    throw new Error(`cabeçalho não é JSON válido: ${e.message}`, { cause: e });
  }
  return { meta, corpo: m[2] };
}

const vazia = linha => linha === undefined || linha.trim() === '';
const RE_TITULO = /^(#{2,3})\s+(.*)$/;
const RE_BLOCO = /^:::(exemplo|bom|ruim|nota)\s*(.*)$/;
const RE_CITACAO = /^>\s?/;
const RE_TABELA = /^\|/;
const RE_MARCADOR = /^[-*]\s+/;
const RE_NUMERO = /^\d+\.\s+/;
const RE_INICIO_DE_BLOCO = /^(#{2,3}\s|:::|>\s?|\||[-*]\s+|\d+\.\s+)/;

/** Tira do começo de `linhas` as que passam no teste e devolve. */
function consumir(linhas, teste) {
  const fim = linhas.findIndex(l => !teste(l));
  return linhas.splice(0, fim === -1 ? linhas.length : fim);
}

function titulo(linhas, { fmt, titulos }) {
  const m = RE_TITULO.exec(linhas.shift());
  const nivel = m[1].length;
  const texto = m[2].trim();
  let id = slugificar(texto) || 'secao';
  while (titulos.some(t => t.id === id)) id += '-2';
  titulos.push({ nivel, texto, id });
  return `<h${nivel} id="${id}">${fmt(texto)}</h${nivel}>`;
}

function blocoEspecial(linhas, { fmt }) {
  const [, tipo, resto] = RE_BLOCO.exec(linhas.shift());
  const rotulo = resto.trim();
  const dentro = consumir(linhas, l => l.trim() !== ':::');
  if (linhas.length === 0) throw new Error(`bloco :::${tipo} sem fechamento (:::)`);
  linhas.shift();
  const paragrafos = dentro
    .join('\n')
    .trim()
    .split(/\n\s*\n/)
    .map(par => `<p>${par.split('\n').map(fmt).join('<br>')}</p>`)
    .join('');
  if (tipo === 'exemplo') {
    return (
      `<figure class="exemplo"><figcaption>${rotulo ? fmt(rotulo) : 'Exemplo'}</figcaption><div class="exemplo__texto" data-copiavel>${paragrafos}</div>` +
      `<button type="button" class="btn-copiar" data-copiar-anterior>Copiar</button></figure>`
    );
  }
  if (tipo === 'nota') {
    return `<aside class="nota">${rotulo ? `<strong>${fmt(rotulo)}</strong>` : ''}${paragrafos}</aside>`;
  }
  const padrao = tipo === 'bom' ? 'Melhor assim' : 'Evite';
  return `<div class="compara compara--${tipo}"><span class="compara__rotulo">${fmt(rotulo || padrao)}</span>${paragrafos}</div>`;
}

function citacao(linhas, { fmt }) {
  const dentro = consumir(linhas, l => RE_CITACAO.test(l)).map(l => l.replace(RE_CITACAO, ''));
  return `<aside class="nota"><p>${dentro.map(fmt).join(' ')}</p></aside>`;
}

const celulas = linha =>
  linha
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map(c => c.trim());

function tabela(linhas, { fmt }) {
  const [cabecalho, ...resto] = consumir(linhas, l => RE_TABELA.test(l));
  const corpo = resto.filter(l => !/^\|[\s:|-]+\|?$/.test(l.trim()));
  const linhaHtml = l =>
    `<tr>${celulas(l)
      .map(c => `<td>${fmt(c)}</td>`)
      .join('')}</tr>`;
  const titulosHtml = celulas(cabecalho).map(c => `<th scope="col">${fmt(c)}</th>`);
  return (
    `<div class="tabela-rolavel"><table><thead><tr>${titulosHtml.join('')}</tr></thead>` +
    `<tbody>${corpo.map(linhaHtml).join('')}</tbody></table></div>`
  );
}

function lista(linhas, { fmt }) {
  const ordenada = RE_NUMERO.test(linhas[0]);
  const re = ordenada ? RE_NUMERO : RE_MARCADOR;
  const itens = [];
  for (const l of consumir(linhas, x => re.test(x) || /^\s{2,}\S/.test(x))) {
    if (re.test(l)) itens.push(l.replace(re, ''));
    else itens[itens.length - 1] += ` ${l.trim()}`;
  }
  const tag = ordenada ? 'ol' : 'ul';
  return `<${tag}>${itens.map(t => `<li>${fmt(t)}</li>`).join('')}</${tag}>`;
}

function paragrafo(linhas, { fmt }) {
  const dentro = consumir(linhas, l => !vazia(l) && !RE_INICIO_DE_BLOCO.test(l));
  // linha que começa com marcador desconhecido: trata como parágrafo para não travar
  if (dentro.length === 0) dentro.push(linhas.shift());
  return `<p>${fmt(dentro.map(l => l.trim()).join(' '))}</p>`;
}

// A primeira regra que reconhece a linha monta o bloco; o parágrafo aceita o que sobrar.
const BLOCOS = [
  [RE_TITULO, titulo],
  [RE_BLOCO, blocoEspecial],
  [RE_CITACAO, citacao],
  [RE_TABELA, tabela],
  [RE_MARCADOR, lista],
  [RE_NUMERO, lista],
  [/^/, paragrafo],
];

// Devolve { html, titulos: [{ nivel, texto, id }], links: [destinos escritos no texto] }
export function markdownParaHtml(fonte, opcoes = {}) {
  const resolverLink = opcoes.resolverLink || (u => u);
  const linhas = String(fonte).replace(/\r\n/g, '\n').split('\n');
  const saida = [];
  const titulos = [];
  const links = [];
  const fmt = t => {
    for (const m of t.matchAll(/\[([^\]]+)\]\(([^)\s]+)\)/g)) links.push(m[2]);
    return formatarLinha(t, resolverLink);
  };

  while (linhas.length) {
    if (vazia(linhas[0])) {
      linhas.shift();
      continue;
    }
    const [, montar] = BLOCOS.find(([re]) => re.test(linhas[0]));
    saida.push(montar(linhas, { fmt, titulos }));
  }

  return { html: saida.join('\n'), titulos, links };
}

export function contarPalavras(fonte) {
  return String(fonte)
    .replace(/[#>*|:\-[\]()]/g, ' ')
    .split(/\s+/)
    .filter(Boolean).length;
}
