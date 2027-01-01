// Content rules and texts in less common situations: what the validator reports, and what the person reads when
// only part of the fields is filled in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { JSDOM } from 'jsdom';
import { loadContent, validateAll } from '../scripts/lib/content.mjs';
import { createSite } from '../scripts/lib/layout.mjs';
import { markdownToHtml } from '../scripts/lib/markdown.mjs';
import { createInstitutionalPages } from '../scripts/lib/pages/institutional.mjs';
import { createPages } from '../scripts/lib/pages.mjs';
import { validateConfig } from '../scripts/lib/config.mjs';
import { securityTxtFile } from '../scripts/lib/security.mjs';
import { validateOccupationSet, validateOccupation } from '../scripts/lib/validation.mjs';
import { validateArticle } from '../scripts/lib/validation-article.mjs';
import { validateExample } from '../scripts/lib/validation-example.mjs';
import { activateDocument, duplicateDocument, normalizeState, removeDocument } from '../src/js/storage.js';
import { buildLetter, buildMessage } from '../src/js/letter.js';
import { documentXml, buildDocx } from '../src/js/docx.js';
import { maskDate, maskPhone } from '../src/js/editor-fields.js';
import { generateId, parseDate, period } from '../src/js/model.js';
import { applyColors, renderResume, safeUrl } from '../src/js/render.js';
import { check } from '../src/js/checker.js';
import { createZip, readZip } from '../src/js/zip.js';
import { salesDoc, readJson, root } from './_support.mjs';
import { fullConfig, defaultConfig } from './_screen.mjs';

const content = await loadContent(root);
content.contentDate = '2026-12-30';
const salesperson = () => readJson('content/occupations/vendedor.json');

/** Changes a copy and checks that the rule reports exactly the expected fragment. */
function reports(validate, base, cases) {
  for (const [expected, change] of cases) {
    const copy = structuredClone(base);
    const changed = change(copy) ?? copy;
    const errors = validate(changed);
    assert.ok(
      errors.some(e => e.includes(expected)),
      `missing "${expected}" in ${JSON.stringify(errors)}`
    );
  }
}

test('occupation validator: each field that breaks a rule is reported', () => {
  const ctx = { fileSlug: 'vendedor', existingSlugs: new Set(content.occupations.map(p => p.slug)) };
  assert.deepEqual(validateOccupation(salesperson(), ctx), []);
  reports(p => validateOccupation(p, ctx), salesperson(), [
    ['slug: use lowercase', p => void (p.slug = 'Vendedor Ágil')],
    ['unknown field "extra"', p => void (p.extra = 1)],
    ['occupation: too long (61', p => void (p.occupation = 'x'.repeat(61))],
    ['occupation: must be a non-empty text', p => void (p.occupation = ' Vendedor')],
    ['occupation: contains a forbidden fragment', p => void (p.occupation = '<b>Vendedor</b>')],
    ['occupation: has double spaces', p => void (p.occupation = 'Vendedor  externo')],
    ['verbs: must be a list', p => void (p.verbs = 'vender')],
    ['verbs: has 15 items, maximum 14', p => void (p.verbs = Array.from({ length: 15 }, (_, i) => `verbo ${i}`))],
    ['verbs[8]: repeated item', p => void (p.verbs = [...p.verbs.slice(0, 8), p.verbs[0].toUpperCase()])],
    ['sources: must be a list', p => void (p.sources = {})],
    ['sources[0]: must be an object', p => void (p.sources = ['x'])],
    [
      'sources[0].url: must be an https address',
      p => void (p.sources = [{ title: 'Fonte', url: 'javascript:alert(1)' }]),
    ],
    [
      'sources[0].accessedOn: use YYYY-MM-DD',
      p => void (p.sources = [{ title: 'Fonte', url: 'https://exemplo.com', accessedOn: '30/12/2026' }]),
    ],
    ['questions: use 2 to 5', p => void (p.questions = [])],
    ['questions[0]: must be an object', p => void (p.questions[0] = 'x')],
    ['the question must end with "?"', p => void (p.questions[0].question = 'Isto não é uma pergunta.')],
    ['related: give 2 to 5', p => void (p.related = ['x'])],
    ['related: invalid slug', p => void (p.related[0] = '../x')],
    ['related: do not point to the page itself', p => void (p.related[0] = 'vendedor')],
    ['related: there is a repeated slug', p => void (p.related[1] = p.related[0])],
  ]);
});

test('example validator: only a fictitious, complete and clean résumé passes', () => {
  const c = change => e => change(e.resume);
  reports(validateExample, salesperson().example, [
    ['example.template: "x" does not exist', e => void (e.template = 'x')],
    ['example.color: use a color', e => void (e.color = 'red')],
    ['resume: must be an object', e => void (e.resume = null)],
    ['is not in the canonical format', e => void delete e.resume.objective],
    ['use a fictitious first and last name', c(x => void (x.personal.name = 'Rafael'))],
    ['clearly fictitious', c(x => void (x.personal.phone = '(11) 91234-5678'))],
    ['give the city and the state', c(x => void (x.personal.city = ''))],
    ['linkedin.com/in/nome-exemplo', c(x => void (x.personal.linkedin = 'linkedin.com/in/alguem'))],
    ['personal.site: leave it empty', c(x => void (x.personal.site = 'https://real.com'))],
    ['needs an objective', c(x => void (x.objective = ''))],
    ['at least one education item', c(x => void (x.education = []))],
    ['use 6 to 12 skills (has 1)', c(x => void (x.skills = ['Excel']))],
    ['start: invalid date "13/2020"', c(x => void (x.experiences[0].start = '13/2020'))],
    ['end: invalid date "ontem"', c(x => void Object.assign(x.experiences[0], { current: false, end: 'ontem' }))],
    ['leave "end" empty', c(x => void Object.assign(x.experiences[0], { current: true, end: '01/2024' }))],
    ['contains a forbidden fragment', c(x => void (x.objective = 'Lorem ipsum'))],
    [
      'the site checker reports "Falta a data de saída',
      c(x => void Object.assign(x.experiences[0], { current: false, end: '' })),
    ],
    ['The example must be clean', c(x => void (x.experiences[0].description = ''))],
  ]);
});

test('occupations cannot repeat the intro or the fictitious name, and an incomplete file is tolerated', () => {
  const [a, b] = [salesperson(), { ...salesperson(), slug: 'outra' }];
  const errors = validateOccupationSet([a, b, { slug: 'vazia', intro: 'x' }]);
  assert.ok(errors.some(e => e === 'outra: same intro as vendedor'));
  assert.ok(errors.some(e => e.startsWith('outra: the fictitious name')));
  assert.ok(!errors.some(e => e.startsWith('vazia')));
});

test('article validator: front matter, questions, size and markup', () => {
  const ctx = { occupationSlugs: new Set(['vendedor']) };
  const good = structuredClone(content.guides[0]);
  good.meta.example = 'vendedor';
  assert.deepEqual(validateArticle(good, ctx), []);
  const m = (field, value) => a => void (a.meta[field] = value);
  reports(a => validateArticle(a, ctx), good, [
    ['missing "title"', m('title', ' ')],
    ['unknown field "author"', m('author', 'x')],
    ['must be lowercase, with hyphens', a => void (a.slug = 'Título')],
    ['"title" must have 20 to 90 characters (has 5)', m('title', 'curto')],
    ['"shortTitle" must have up to 40', m('shortTitle', 'x'.repeat(41))],
    ['"description" must have 110 to 165 characters (has 1)', m('description', 'x')],
    ['"summary" must have 60 to 240 characters (has 1)', m('summary', 'x')],
    ['"updatedAt" must be', m('updatedAt', '30/12/2026')],
    ['points to the occupation "astronauta"', m('example', 'astronauta')],
    ['invalid "template" "x"', m('template', 'x')],
    ['"questions" must be a list', m('questions', 'x')],
    ['questions[0] needs "question"', m('questions', [{ question: 'Sem interrogação', answer: 'curta' }])],
    ['text too short (2 words, minimum 450)', a => void (a.body = 'Duas palavras')],
    ['at least 3 subheadings', a => void (a.body = 'palavra '.repeat(500))],
    ['block :::exemplo without closing', a => void (a.body += '\n\n:::exemplo\nx')],
    ['do not use HTML in the text', a => void (a.body += '\n\n<script>alert(1)</script>')],
    ['contains placeholder text', a => void (a.body += '\n\nTODO')],
  ]);
});

test('validation of the whole set: incomplete area or area without occupations, and a colliding address', () => {
  reports(validateAll, content, [
    ['area without "name"', c => void (c.areas[0].name = '')],
    [
      'the area "nova" has no occupation',
      c => void c.areas.push({ slug: 'nova', name: 'N', shortName: 'N', intro: 'x' }),
    ],
    ['the URL /curriculo-de-vendedor/ collides with', c => void (c.situations[0].slug = 'curriculo-de-vendedor')],
  ]);
});

test('missing content folders count as empty', async t => {
  const dir = mkdtempSync(path.join(tmpdir(), 'cp-unit-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(path.join(dir, 'content'));
  writeFileSync(path.join(dir, 'content/areas.json'), '[]');
  assert.deepEqual(await loadContent(dir), {
    areas: [],
    occupations: [],
    situations: [],
    guides: [],
    pages: [],
    readErrors: [],
  });
});

test('configuration: required fields and security.txt without baseUrl', () => {
  assert.deepEqual(validateConfig(null).errors, ['invalid site.config.json']);
  const { errors } = validateConfig({ contactEmail: 'a@exemplo.com', affiliates: { x: { label: 'X' } } });
  assert.deepEqual(
    errors.map(e => e.split(' ')[0]),
    ['"name"', '"baseUrl"', 'affiliates.x:']
  );
  assert.match(securityTxtFile({ contactEmail: 'a@exemplo.com' }), /^Canonical: \/\.well-known\/security\.txt$/m);
});

test('markdown: heading with symbols only, blocks without title, item over two lines and unknown marker', () => {
  const { html } = markdownToHtml(
    '## ???\n\n:::exemplo\na\n:::\n\n:::nota\nb\n:::\n\n:::ruim\nc\n:::\n\n- um\n  continua\n- dois\n\n:::outro <b>'
  );
  assert.ok(html.includes('<h2 id="secao">'));
  assert.ok(html.includes('<figcaption>Exemplo</figcaption>'));
  assert.ok(html.includes('<aside class="note"><p>b</p></aside>'));
  assert.ok(html.includes('<span class="compare__label">Evite</span>'));
  assert.ok(html.includes('<ul><li>um continua</li><li>dois</li></ul>'));
  assert.ok(html.includes('<p>:::outro &lt;b&gt;</p>'));
});

test('frame: minimal configuration, path without a slash and page without footer data', () => {
  const site = createSite({ name: 'X & Y' }, 'v1');
  assert.equal(site.url('sobre/'), '/sobre/');
  assert.equal(site.abs('sobre/'), '/sobre/');
  const html = site.page({ path: '/x/', title: 'T', description: 'D', content: '<h1>T</h1>' });
  assert.ok(html.includes('X &amp; Y') && !html.includes('breadcrumbs'));
  assert.match(html, /Todas as situações/);
  assert.equal(site.sourcesHtml([]), '');
  assert.equal(site.faqHtml([]), '');
  assert.ok(!site.sourcesHtml([{ title: 'Lei', url: 'https://exemplo.com' }]).includes('consulta em'));
});

test('content pages with optional fields missing and without the showcase occupations', () => {
  const few = structuredClone(content);
  few.occupations = [few.occupations.find(p => p.slug === 'vendedor')];
  delete few.occupations[0].synonyms;
  for (const p of few.pages) delete p.meta.questions;
  Object.assign(few.guides[0].meta, { example: 'vendedor', template: undefined });
  Object.assign(few.guides[1].meta, { example: undefined });
  few.guides[1].body = '[fora](https://exemplo.com)';
  const pages = createPages(createSite(defaultConfig, 'v1'), few, readJson('content/templates.json'));
  const name = few.occupations[0].example.resume.personal.name;
  assert.ok(
    pages.templatePage({ id: 'executivo', name: 'Executivo', summary: 'x' }).html.includes(name),
    'uses the occupation that exists'
  );
  const index = pages.templateIndex().html;
  assert.ok(!index.includes('FAQPage'));
  assert.match(index, /Exemplo exibido: Vendedor/);
  assert.ok(!pages.occupationPage(few.occupations[0]).html.includes('Também serve para'));
  assert.match(pages.articlePage(few.guides[0]).html, /\?exemplo=vendedor"/);
  const without = pages.articlePage(few.guides[1]).html;
  assert.ok(!without.includes('id="exemplo-de-curriculo"'));
  assert.ok(without.includes('href="https://exemplo.com"'));
});

test('contact and privacy follow what is on in the configuration', () => {
  const pagesOf = cfg => {
    const site = createSite(cfg, 'v1');
    return createInstitutionalPages(site, createPages(site, content, {}), '2026-12-30');
  };
  const own = { ...defaultConfig, baseUrl: 'https://curriculo.example.com' };
  assert.match(pagesOf(own).contact().html, /canal de contato está sendo configurado/);
  assert.ok(!pagesOf(own).privacy().html.includes('dividem a mesma área de armazenamento'));
  assert.match(pagesOf({ name: 'X' }).contact().html, /canal de contato está sendo configurado/);
  const onlyAds = pagesOf({ ...fullConfig, ga4Id: '' }).privacy().html;
  assert.ok(onlyAds.includes('Anúncios (Google AdSense).') && !onlyAds.includes('Estatísticas (Google Analytics 4).'));
  const onlyAnalytics = pagesOf({ ...fullConfig, adsenseClient: '' }).privacy().html;
  assert.ok(
    !onlyAnalytics.includes('Anúncios (Google AdSense).') &&
      onlyAnalytics.includes('Estatísticas (Google Analytics 4).')
  );
});

test('stored state: at most 30 résumés, and an id that does not exist changes nothing', () => {
  const docs = Object.fromEntries(
    Array.from({ length: 40 }, (_, i) => [`cabcdefg${String(i).padStart(2, '0')}`, { title: `n${i}` }])
  );
  const state = normalizeState({ docs: { cempty12345: null, ...docs }, order: 'x' });
  assert.equal(state.order.length, 30);
  assert.ok(!('cempty12345' in state.docs));
  for (const operation of [duplicateDocument, removeDocument, activateDocument])
    assert.equal(operation(state, generateId()), state);
});

test('letter: recipient in both tones, where the position was found and a tampered situation', () => {
  const today = new Date(2026, 11, 30);
  assert.match(buildLetter({ recipient: 'Sra. Paula' }, today), /^Prezado\(a\) Sra\. Paula,$/m);
  assert.match(buildLetter({ recipient: 'Paula', tone: 'direct' }, today), /^Olá, Paula\.$/m);
  assert.match(
    buildLetter({ position: 'caixa', foundAt: 'Instagram da loja' }, today),
    /que encontrei em instagram da loja\./
  );
  assert.equal(buildLetter(null, today), buildLetter({}, today));
  for (const situation of ['constructor', '__proto__', 'toString'])
    assert.equal(buildLetter({ situation }, today), buildLetter({}, today), situation);
});

test('message: position code, introduction, referral and sent date', () => {
  const data = {
    name: 'Ana',
    position: 'caixa',
    recipient: 'Paula',
    code: 'CX-1',
    introduction: 'tenho 2 anos de caixa',
    referredBy: 'João',
    sentDate: '10/01',
  };
  const reply = buildMessage({ ...data, type: 'reply' });
  assert.equal(reply.subject, 'Currículo - caixa - Ana (vaga CX-1)');
  assert.match(
    reply.body,
    /^Olá, Paula\.\n\nMeu nome é Ana e estou enviando meu currículo para a vaga de caixa \(código CX-1\)\.\n\nTenho 2 anos de caixa\./
  );
  assert.match(buildMessage({ ...data, type: 'unsolicited' }).body, /Tenho 2 anos de caixa\./);
  const referral = buildMessage({ ...data, type: 'referral' });
  assert.equal(referral.subject, 'Currículo - caixa - Ana (indicação de João)');
  assert.match(referral.body, /João me indicou para a vaga de caixa e me passou este contato\.\n\nTenho 2 anos/);
  assert.match(buildMessage({ ...data, type: 'follow-up' }).body, /para a vaga de caixa em 10\/01 e continuo/);
  assert.match(
    buildMessage({ ...data, type: 'follow-up', sentDate: 'no dia 10/01' }).body,
    /de caixa no dia 10\/01 e continuo/
  );
  assert.equal(buildMessage(null).subject, 'Currículo');
});

test('masks: incomplete or too long numbers', () => {
  assert.equal(maskDate('03'), '03');
  assert.equal(maskDate('03/'), '03/');
  assert.equal(maskPhone('119123456789'), '119123456789', 'more than 11 digits is left as is');
  assert.equal(maskPhone('(1'), '(1');
  assert.equal(maskPhone('11'), '11');
  assert.equal(maskPhone('119123'), '(11) 9123');
  assert.equal(maskPhone('1191234'), '(11) 9123-4');
  assert.equal(maskPhone(null), '');
});

/** Résumé in which the main fields of each item are missing. */
const incomplete = {
  experiences: [
    { company: 'Loja Azul', location: 'Recife' },
    { description: 'Vendas' },
    { jobTitle: 'Caixa' },
    {},
    'garbage',
  ],
  education: [{ institution: 'Escola Sol' }, { course: 'Médio', status: 'Cursando', detail: 'Noturno' }, {}, null],
  courses: [{ name: 'Excel' }, { name: 'Word', year: '2025' }, 7],
  languages: [{ language: 'Inglês' }, null],
};

test('incomplete résumé: the company or the school becomes the title, without empty lines', () => {
  const html = renderResume({ template: 'classico', resume: incomplete });
  const items = [...new JSDOM(html).window.document.querySelectorAll('.cv-item')].map(i => [
    i.querySelector('.cv-item__title').textContent,
    i.querySelector('.cv-item__sub')?.textContent ?? '',
  ]);
  assert.deepEqual(items, [
    ['Loja Azul', ''],
    ['', ''],
    ['Caixa', ''],
    ['Escola Sol', ''],
    ['Médio', 'Cursando'],
  ]);
  assert.ok(!/undefined|null/.test(html));
  assert.match(renderResume(undefined), /^<article class="cv cv--classico"/);
  const withPhoto = renderResume({ template: 'moderno', photo: 'data:image/png;base64,iVBORw0KGgo=' });
  assert.match(withPhoto, /alt="Foto"/);
  assert.equal(safeUrl(undefined), '');
});

test('Word file of an incomplete résumé: same titles, without empty supporting lines', () => {
  const xml = documentXml({ resume: incomplete });
  const texts = [...xml.matchAll(/w:val="(ItemTitulo|ItemSub|Marcador)"\/><\/w:pPr>(.*?)<\/w:p>/g)].map(
    m => `${m[1]}:${m[2].replace(/<[^>]+>/g, '')}`
  );
  assert.deepEqual(texts.filter(x => x.startsWith('Item')).slice(0, 4), [
    'ItemTitulo:Loja Azul',
    'ItemSub:Recife',
    'ItemTitulo:',
    'ItemTitulo:Caixa',
  ]);
  assert.ok(
    texts.includes('ItemTitulo:Escola Sol') &&
      texts.includes('Marcador:Excel') &&
      texts.includes('Marcador:Word – 2025')
  );
  const parts = Object.fromEntries(readZip(buildDocx({})).map(a => [a.name, new TextDecoder().decode(a.data)]));
  assert.match(parts['word/styles.xml'], /1F4E79/, 'with no chosen color it uses the default blue');
  assert.match(parts['docProps/core.xml'], /<dc:title>Currículo<\/dc:title>/);
});

test('color is also applied when the element itself is the résumé', () => {
  const cv = new JSDOM(renderResume(salesDoc({ color: '#123abc' }))).window.document.querySelector('.cv');
  applyColors(cv);
  assert.equal(cv.style.getPropertyValue('--color'), '#123abc');
});

test('period and checker with partial dates', () => {
  assert.equal(period({}), '');
  for (const year of ['1939', '2101', '05/1939']) assert.equal(parseDate(year), null, year);
  assert.equal(period({ end: '2020' }), '2020');
  const ids = (change, options) => {
    const d = salesDoc();
    change(d.resume);
    return check(d, { today: new Date(2026, 11, 30), ...options }).map(a => a.id);
  };
  assert.ok(!ids(c => void (c.personal.phone = '+55 (81) 90000-0000')).includes('phone-invalid'));
  assert.ok(ids(c => void (c.personal.phone = '55 1234')).includes('phone-invalid'));
  assert.ok(ids(c => void (c.personal.email = 'ana@gmail.con')).includes('email-domain'));
  assert.ok(ids(c => void (c.experiences[0].description = `- ${'x'.repeat(400)}`)).includes('exp-long-line'));
  assert.ok(
    ids(c => void (c.courses = Array.from({ length: 30 }, (_, i) => ({ name: `Curso ${i}` })))).includes(
      'courses-too-many'
    )
  );
  // an end date with only the year counts until December: from 2020 to 01/2021 there is no gap
  const inARow = c =>
    void (c.experiences = [
      { ...c.experiences[0], start: '01/2021', end: '', current: true },
      { ...c.experiences[0], start: '2019', end: '2020', current: false },
    ]);
  assert.ok(!ids(inARow).includes('gap'));
});

test('ZIP: a file that is not a ZIP or has a corrupted index is refused', () => {
  assert.throws(() => readZip(new Uint8Array(40)), /end of ZIP not found/);
  const zip = createZip([{ name: 'a.txt', data: 'oi' }], new Date(2026, 11, 30));
  const index = new DataView(zip.buffer, zip.byteOffset).getUint32(zip.length - 6, true);
  zip[index] = 0;
  assert.throws(() => readZip(zip), /corrupted central directory/);
});
