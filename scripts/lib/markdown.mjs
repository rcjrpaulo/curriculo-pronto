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
    throw new Error(`cabeçalho não é JSON válido: ${e.message}`);
  }
  return { meta, corpo: m[2] };
}

// Devolve { html, titulos: [{ nivel, texto, id }], links: [destinos escritos no texto] }
export function markdownParaHtml(fonte, opcoes = {}) {
  const resolverLink = opcoes.resolverLink || (u => u);
  const linhasFonte = String(fonte).replace(/\r\n/g, '\n').split('\n');
  const saida = [];
  const titulos = [];
  const links = [];
  const idsUsados = new Set();
  const fmt = t => {
    for (const m of t.matchAll(/\[([^\]]+)\]\(([^)\s]+)\)/g)) links.push(m[2]);
    return formatarLinha(t, resolverLink);
  };

  let i = 0;
  const vazia = l => l === undefined || l.trim() === '';

  while (i < linhasFonte.length) {
    const linha = linhasFonte[i];
    if (vazia(linha)) {
      i++;
      continue;
    }

    let m = /^(#{2,3})\s+(.*)$/.exec(linha);
    if (m) {
      const nivel = m[1].length;
      const texto = m[2].trim();
      let id = slugificar(texto) || 'secao';
      while (idsUsados.has(id)) id += '-2';
      idsUsados.add(id);
      titulos.push({ nivel, texto, id });
      saida.push(`<h${nivel} id="${id}">${fmt(texto)}</h${nivel}>`);
      i++;
      continue;
    }

    m = /^:::(exemplo|bom|ruim|nota)\s*(.*)$/.exec(linha);
    if (m) {
      const tipo = m[1];
      const titulo = m[2].trim();
      const dentro = [];
      i++;
      while (i < linhasFonte.length && linhasFonte[i].trim() !== ':::') {
        dentro.push(linhasFonte[i]);
        i++;
      }
      if (i >= linhasFonte.length) throw new Error(`bloco :::${tipo} sem fechamento (:::)`);
      i++;
      const cru = dentro.join('\n').trim();
      const paragrafos = cru
        .split(/\n\s*\n/)
        .map(par => `<p>${par.split('\n').map(fmt).join('<br>')}</p>`)
        .join('');
      if (tipo === 'exemplo') {
        saida.push(
          `<figure class="exemplo"><figcaption>${titulo ? fmt(titulo) : 'Exemplo'}</figcaption><div class="exemplo__texto" data-copiavel>${paragrafos}</div>` +
            `<button type="button" class="btn-copiar" data-copiar-anterior>Copiar</button></figure>`
        );
      } else if (tipo === 'nota') {
        saida.push(`<aside class="nota">${titulo ? `<strong>${fmt(titulo)}</strong>` : ''}${paragrafos}</aside>`);
      } else {
        const rotulo = titulo || (tipo === 'bom' ? 'Melhor assim' : 'Evite');
        saida.push(
          `<div class="compara compara--${tipo}"><span class="compara__rotulo">${fmt(rotulo)}</span>${paragrafos}</div>`
        );
      }
      continue;
    }

    if (/^>\s?/.test(linha)) {
      const dentro = [];
      while (i < linhasFonte.length && /^>\s?/.test(linhasFonte[i])) {
        dentro.push(linhasFonte[i].replace(/^>\s?/, ''));
        i++;
      }
      saida.push(`<aside class="nota"><p>${dentro.map(fmt).join(' ')}</p></aside>`);
      continue;
    }

    if (/^\|/.test(linha)) {
      const tabela = [];
      while (i < linhasFonte.length && /^\|/.test(linhasFonte[i])) {
        tabela.push(linhasFonte[i]);
        i++;
      }
      const celulas = l =>
        l
          .trim()
          .replace(/^\||\|$/g, '')
          .split('|')
          .map(c => c.trim());
      const cabecalho = celulas(tabela[0]);
      const corpo = tabela.slice(1).filter(l => !/^\|[\s:|-]+\|?$/.test(l.trim()));
      saida.push(
        '<div class="tabela-rolavel"><table><thead><tr>' +
          cabecalho.map(c => `<th scope="col">${fmt(c)}</th>`).join('') +
          '</tr></thead><tbody>' +
          corpo
            .map(
              l =>
                `<tr>${celulas(l)
                  .map(c => `<td>${fmt(c)}</td>`)
                  .join('')}</tr>`
            )
            .join('') +
          '</tbody></table></div>'
      );
      continue;
    }

    if (/^[-*]\s+/.test(linha) || /^\d+\.\s+/.test(linha)) {
      const ordenada = /^\d+\.\s+/.test(linha);
      const re = ordenada ? /^\d+\.\s+/ : /^[-*]\s+/;
      const itens = [];
      while (i < linhasFonte.length && (re.test(linhasFonte[i]) || /^\s{2,}\S/.test(linhasFonte[i]))) {
        if (re.test(linhasFonte[i])) itens.push(linhasFonte[i].replace(re, ''));
        else itens[itens.length - 1] += ` ${linhasFonte[i].trim()}`;
        i++;
      }
      const tag = ordenada ? 'ol' : 'ul';
      saida.push(`<${tag}>${itens.map(t => `<li>${fmt(t)}</li>`).join('')}</${tag}>`);
      continue;
    }

    const paragrafo = [];
    while (
      i < linhasFonte.length &&
      !vazia(linhasFonte[i]) &&
      !/^(#{2,3}\s|:::|>\s?|\||[-*]\s+|\d+\.\s+)/.test(linhasFonte[i])
    ) {
      paragrafo.push(linhasFonte[i].trim());
      i++;
    }
    if (paragrafo.length === 0) {
      // linha que começa com marcador desconhecido: trata como parágrafo para não travar
      paragrafo.push(linha.trim());
      i++;
    }
    saida.push(`<p>${fmt(paragrafo.join(' '))}</p>`);
  }

  return { html: saida.join('\n'), titulos, links };
}

export function contarPalavras(fonte) {
  return String(fonte)
    .replace(/[#>*|:\-[\]()]/g, ' ')
    .split(/\s+/)
    .filter(Boolean).length;
}
