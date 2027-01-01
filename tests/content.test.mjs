import test from 'node:test';
import assert from 'node:assert/strict';
import {
  countWords,
  escapeHtml,
  formatInline,
  markdownToHtml,
  splitFrontMatter,
  slugify,
} from '../scripts/lib/markdown.mjs';
import { loadContent, validateAll } from '../scripts/lib/content.mjs';
import { validateOccupationSet, validateOccupation } from '../scripts/lib/validation.mjs';
import { validateExample } from '../scripts/lib/validation-example.mjs';
import { check } from '../src/js/checker.js';
import { TEMPLATE_IDS, newDocument } from '../src/js/model.js';
import { readJson, root } from './_support.mjs';

test('slugify and escapeHtml', () => {
  assert.equal(slugify('Técnico de Enfermagem (UTI)'), 'tecnico-de-enfermagem-uti');
  assert.equal(slugify('  O que NÃO colocar?  '), 'o-que-nao-colocar');
  assert.equal(escapeHtml('<a href="x">&</a>'), '&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;');
});

test('splitFrontMatter reads the JSON between the --- lines', () => {
  const { meta, body } = splitFrontMatter('---\n{ "title": "X", "order": 2 }\n---\n## Um\n\nTexto.');
  assert.deepEqual(meta, { title: 'X', order: 2 });
  assert.equal(body.trim(), '## Um\n\nTexto.');
  assert.throws(() => splitFrontMatter('no front matter'));
  assert.throws(() => splitFrontMatter('---\n{ quebrado\n---\ntexto'));
});

test('markdown: headings with id, paragraphs, lists, bold, italic and links', () => {
  const { html, headings, links } = markdownToHtml(
    '## Primeiro passo\n\nTexto com **negrito**, *itálico* e [link](/guias/x/).\n\n- um\n- dois\n\n1. a\n2. b\n\n### Detalhe\n\n> Uma nota.',
    {
      resolveLink: u => `/base${u}`,
    }
  );
  assert.deepEqual(headings, [
    { level: 2, text: 'Primeiro passo', id: 'primeiro-passo' },
    { level: 3, text: 'Detalhe', id: 'detalhe' },
  ]);
  assert.ok(html.includes('<h2 id="primeiro-passo">Primeiro passo</h2>'));
  assert.ok(html.includes('<strong>negrito</strong>'));
  assert.ok(html.includes('<em>itálico</em>'));
  assert.ok(html.includes('<a href="/base/guias/x/">link</a>'));
  assert.ok(/<ul>\s*<li>um<\/li>\s*<li>dois<\/li>\s*<\/ul>/.test(html));
  assert.ok(/<ol>\s*<li>a<\/li>\s*<li>b<\/li>\s*<\/ol>/.test(html));
  assert.ok(html.includes('<aside class="note"><p>Uma nota.</p></aside>'));
  assert.ok(links.includes('/guias/x/'));
});

test('markdown: table and the blocks :::exemplo, :::bom, :::ruim, :::nota', () => {
  const { html } = markdownToHtml(
    '| A | B |\n| --- | --- |\n| 1 | 2 |\n\n:::exemplo Objetivo\nLinha um\nLinha dois\n:::\n\n:::bom\nAssim.\n:::\n\n:::ruim Vago\nAssim não.\n:::\n\n:::nota Atenção\nCuidado.\n:::'
  );
  assert.ok(
    html.includes(
      '<div class="table-scroll"><table><thead><tr><th scope="col">A</th><th scope="col">B</th></tr></thead><tbody><tr><td>1</td><td>2</td></tr></tbody></table></div>'
    )
  );
  assert.ok(html.includes('<figcaption>Objetivo</figcaption>'));
  assert.ok(html.includes('Linha um<br>Linha dois'));
  assert.ok(html.includes('btn-copy'));
  assert.ok(html.includes('compare--good') && html.includes('Melhor assim'));
  assert.ok(html.includes('compare--bad') && html.includes('Vago'));
  assert.ok(html.includes('<strong>Atenção</strong>'));
  assert.throws(() => markdownToHtml(':::exemplo\nno end'), /without closing/);
});

test('ids of repeated headings are not repeated', () => {
  const { headings } = markdownToHtml('## Igual\n\na\n\n## Igual\n\nb');
  assert.equal(new Set(headings.map(t => t.id)).size, 2);
});

test('countWords ignores the markup', () => {
  // rough count: the link destination counts as one word
  assert.equal(countWords('## Título\n\nUm **dois** [três](/x/) quatro.'), 6);
  assert.equal(formatInline('a * b * c'), 'a * b * c');
});

const content = await loadContent(root);

test('all the content of the repository passes the validator', () => {
  assert.deepEqual(content.readErrors, []);
  assert.deepEqual(validateAll(content), []);
});

test('minimum quantities requested: 40 occupations, 10 situations, 10 guides, 6 described templates', () => {
  assert.ok(content.occupations.length >= 40);
  assert.ok(content.situations.length >= 10);
  assert.ok(content.guides.length >= 10);
  const templates = readJson('content/templates.json');
  assert.deepEqual(Object.keys(templates).sort(), [...TEMPLATE_IDS].sort());
  for (const slug of [
    'como-fazer-um-curriculo',
    'como-passar-na-triagem-automatica-ats',
    'como-enviar-curriculo-por-email-e-whatsapp',
  ]) {
    assert.ok(
      content.guides.some(g => g.slug === slug),
      `guide ${slug} is mentioned by the pages`
    );
  }
});

test('occupation examples: clearly fictitious data and nothing to fix', () => {
  const names = new Set();
  for (const p of content.occupations) {
    const c = p.example.resume;
    assert.match(c.personal.email, /@exemplo\.com$/, p.slug);
    assert.match(c.personal.phone, /^\(\d{2}\) 9\d{4}-0000$/, p.slug);
    assert.equal(names.has(c.personal.name), false, `repeated name: ${c.personal.name}`);
    names.add(c.personal.name);
    assert.ok(TEMPLATE_IDS.includes(p.example.template), p.slug);
    const fix = check(newDocument(p.example), { pages: 1, today: new Date('2026-12-30T12:00:00') }).filter(
      a => a.level === 'fix'
    );
    assert.deepEqual(
      fix.map(a => a.id),
      [],
      p.slug
    );
    for (const rel of p.related)
      assert.ok(
        content.occupations.some(x => x.slug === rel),
        `${p.slug} -> ${rel}`
      );
    assert.ok(
      content.areas.some(a => a.slug === p.area),
      `${p.slug}: area ${p.area}`
    );
  }
});

test('validateOccupation reports what is missing in an incomplete file', () => {
  const good = readJson('content/occupations/vendedor.json');
  const ctx = { fileSlug: 'vendedor', areas: new Set(content.areas.map(a => a.slug)) };
  assert.deepEqual(validateOccupation(good, ctx), []);
  const noObjectives = { ...good, objectives: ['curto'] };
  assert.ok(validateOccupation(noObjectives, ctx).length >= 1);
  const wrongSlug = { ...good, slug: 'outro' };
  assert.ok(validateOccupation(wrongSlug, ctx).length >= 1);
  const realEmail = structuredClone(good);
  realEmail.example.resume.personal.email = 'rafael@provedor-qualquer.com.br';
  assert.ok(validateExample(realEmail.example).length >= 1, 'the example e-mail must be @exemplo.com');
  assert.ok(validateOccupation(null, ctx).length >= 1);
});

test('the validator reports text repeated between occupations and a related one that does not exist', () => {
  const good = readJson('content/occupations/vendedor.json');
  assert.ok(validateOccupationSet([good, structuredClone(good)]).length >= 1);
  const ctx = { fileSlug: 'vendedor', existingSlugs: new Set(['vendedor', 'atendente']) };
  assert.ok(
    validateOccupation({ ...good, related: ['nao-existe', 'atendente'] }, ctx).some(e => e.includes('nao-existe'))
  );
});

test('the sources cited in the content are https and have an access date', () => {
  let total = 0;
  for (const a of [...content.situations, ...content.guides, ...content.pages]) {
    for (const f of a.meta.sources || []) {
      total++;
      assert.match(f.url, /^https:\/\//, a.slug);
      assert.match(f.accessedOn || '', /^\d{4}-\d{2}-\d{2}$/, `${a.slug}: ${f.title}`);
    }
  }
  for (const p of content.occupations) for (const f of p.sources || []) assert.match(f.url, /^https:\/\//, p.slug);
  assert.ok(total >= 10, `only ${total} sources in situations and guides`);
});
