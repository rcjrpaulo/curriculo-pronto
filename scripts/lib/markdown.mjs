// Minimal Markdown for the texts in content/guides, content/situations and content/pages.
// Supports: ## and ### headings, paragraphs, lists (- and 1.), > notice, simple tables, **bold**, *italic*,
// [text](link) and the blocks :::exemplo (example), :::bom (good), :::ruim (bad) and :::nota (note).
// Everything is escaped: there is no raw HTML in the content files.

export function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function slugify(s) {
  return String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// resolveLink(url) gets the destination written in the text ("/guias/x/" or "https://...") and returns the
// final href.
export function formatInline(text, resolveLink = u => u) {
  let s = escapeHtml(text);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) => {
    const destination = url.replace(/&amp;/g, '&');
    const isExternal = /^https?:\/\//i.test(destination);
    // Only three kinds of destination are accepted: internal path ("/x/"), anchor ("#x") and http(s).
    // Any other scheme (javascript:, data:, etc.) stops the build.
    if (!isExternal && !/^[/#]/.test(destination))
      throw new Error(`link with a destination that is not allowed: ${destination}`);
    const href = escapeHtml(resolveLink(destination));
    return isExternal
      ? `<a href="${href}" rel="noopener noreferrer external">${label}</a>`
      : `<a href="${href}">${label}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  // italic: *text*, without a space right after the first asterisk or before the last one
  s = s.replace(/(^|[\s(])\*([^*\s](?:[^*\n]*[^*\s])?)\*(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>');
  return s;
}

// Splits the JSON front matter (between --- lines) from the body of the file.
export function splitFrontMatter(source) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(source);
  if (!m) throw new Error('file without front matter: start with --- and a JSON object, and close with ---');
  let meta;
  try {
    meta = JSON.parse(m[1]);
  } catch (e) {
    throw new Error(`the front matter is not valid JSON: ${e.message}`, { cause: e });
  }
  return { meta, body: m[2] };
}

const isBlank = line => line === undefined || line.trim() === '';
const RE_HEADING = /^(#{2,3})\s+(.*)$/;
const RE_BLOCK = /^:::(exemplo|bom|ruim|nota)\s*(.*)$/;
const RE_QUOTE = /^>\s?/;
const RE_TABLE = /^\|/;
const RE_BULLET = /^[-*]\s+/;
const RE_NUMBER = /^\d+\.\s+/;
const RE_BLOCK_START = /^(#{2,3}\s|:::|>\s?|\||[-*]\s+|\d+\.\s+)/;

/** Takes from the start of `lines` the ones that pass the test and returns them. */
function take(lines, predicate) {
  const end = lines.findIndex(l => !predicate(l));
  return lines.splice(0, end === -1 ? lines.length : end);
}

function title(lines, { fmt, headings }) {
  const m = RE_HEADING.exec(lines.shift());
  const level = m[1].length;
  const text = m[2].trim();
  let id = slugify(text) || 'secao';
  while (headings.some(t => t.id === id)) id += '-2';
  headings.push({ level, text, id });
  return `<h${level} id="${id}">${fmt(text)}</h${level}>`;
}

function specialBlock(lines, { fmt }) {
  const [, type, rest] = RE_BLOCK.exec(lines.shift());
  const label = rest.trim();
  const inner = take(lines, l => l.trim() !== ':::');
  if (lines.length === 0) throw new Error(`block :::${type} without closing (:::)`);
  lines.shift();
  const paragraphs = inner
    .join('\n')
    .trim()
    .split(/\n\s*\n/)
    .map(block => `<p>${block.split('\n').map(fmt).join('<br>')}</p>`)
    .join('');
  if (type === 'exemplo') {
    return (
      `<figure class="example"><figcaption>${label ? fmt(label) : 'Exemplo'}</figcaption><div class="example__text" data-copyable>${paragraphs}</div>` +
      `<button type="button" class="btn-copy" data-copy-previous>Copiar</button></figure>`
    );
  }
  if (type === 'nota') {
    return `<aside class="note">${label ? `<strong>${fmt(label)}</strong>` : ''}${paragraphs}</aside>`;
  }
  const isGood = type === 'bom';
  const fallback = isGood ? 'Melhor assim' : 'Evite';
  return `<div class="compare compare--${isGood ? 'good' : 'bad'}"><span class="compare__label">${fmt(label || fallback)}</span>${paragraphs}</div>`;
}

function quote(lines, { fmt }) {
  const inner = take(lines, l => RE_QUOTE.test(l)).map(l => l.replace(RE_QUOTE, ''));
  return `<aside class="note"><p>${inner.map(fmt).join(' ')}</p></aside>`;
}

const cells = line =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map(c => c.trim());

function table(lines, { fmt }) {
  const [header, ...rest] = take(lines, l => RE_TABLE.test(l));
  const body = rest.filter(l => !/^\|[\s:|-]+\|?$/.test(l.trim()));
  const rowHtml = l =>
    `<tr>${cells(l)
      .map(c => `<td>${fmt(c)}</td>`)
      .join('')}</tr>`;
  const headingsHtml = cells(header).map(c => `<th scope="col">${fmt(c)}</th>`);
  return (
    `<div class="table-scroll"><table><thead><tr>${headingsHtml.join('')}</tr></thead>` +
    `<tbody>${body.map(rowHtml).join('')}</tbody></table></div>`
  );
}

function list(lines, { fmt }) {
  const ordered = RE_NUMBER.test(lines[0]);
  const re = ordered ? RE_NUMBER : RE_BULLET;
  const items = [];
  for (const l of take(lines, x => re.test(x) || /^\s{2,}\S/.test(x))) {
    if (re.test(l)) items.push(l.replace(re, ''));
    else items[items.length - 1] += ` ${l.trim()}`;
  }
  const tag = ordered ? 'ol' : 'ul';
  return `<${tag}>${items.map(t => `<li>${fmt(t)}</li>`).join('')}</${tag}>`;
}

function paragraph(lines, { fmt }) {
  const inner = take(lines, l => !isBlank(l) && !RE_BLOCK_START.test(l));
  // line that starts with an unknown marker: treated as a paragraph so as not to hang
  if (inner.length === 0) inner.push(lines.shift());
  return `<p>${fmt(inner.map(l => l.trim()).join(' '))}</p>`;
}

// The first rule that recognizes the line builds the block; the paragraph takes what is left.
const BLOCKS = [
  [RE_HEADING, title],
  [RE_BLOCK, specialBlock],
  [RE_QUOTE, quote],
  [RE_TABLE, table],
  [RE_BULLET, list],
  [RE_NUMBER, list],
  [/^/, paragraph],
];

// Returns { html, headings: [{ level, text, id }], links: [destinations written in the text] }
export function markdownToHtml(source, options = {}) {
  const resolveLink = options.resolveLink || (u => u);
  const lines = String(source).replace(/\r\n/g, '\n').split('\n');
  const output = [];
  const headings = [];
  const links = [];
  const fmt = t => {
    for (const m of t.matchAll(/\[([^\]]+)\]\(([^)\s]+)\)/g)) links.push(m[2]);
    return formatInline(t, resolveLink);
  };

  while (lines.length) {
    if (isBlank(lines[0])) {
      lines.shift();
      continue;
    }
    const [, build] = BLOCKS.find(([re]) => re.test(lines[0]));
    output.push(build(lines, { fmt, headings }));
  }

  return { html: output.join('\n'), headings, links };
}

export function countWords(source) {
  return String(source)
    .replace(/[#>*|:\-[\]()]/g, ' ')
    .split(/\s+/)
    .filter(Boolean).length;
}
