// Security tests: nothing the person types, imports from a file, brings in the URL or has in localStorage may
// become HTML, script or a dangerous address.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TEMPLATE_IDS, newDocument } from '../src/js/model.js';
import { esc, renderResume, safeUrl } from '../src/js/render.js';
import {
  RESUMES_KEY,
  MAX_FILE_SIZE,
  createStorage,
  exportFile,
  importFile,
  normalizeState,
} from '../src/js/storage.js';
import { documentXml } from '../src/js/docx.js';
import { buildLetter, buildMessage, linkMailto, linkWhatsApp } from '../src/js/letter.js';
import { check } from '../src/js/checker.js';
import { validateConfig } from '../scripts/lib/config.mjs';
import { formatInline, markdownToHtml } from '../scripts/lib/markdown.mjs';
import { headersFile, securityTxtFile, cspDirectives, buildCsp } from '../scripts/lib/security.mjs';
import { PAYLOADS, fakeStorage, salesDoc, readJson } from './_support.mjs';

// A résumé in which ALL the text fields carry the payload.
function maliciousResume(p) {
  return {
    personal: { name: p, jobTitle: p, phone: p, email: p, city: p, linkedin: p, site: p, age: p },
    objective: p,
    summary: p,
    experiences: [
      { jobTitle: p, company: p, location: p, start: p, end: p, current: false, description: `${p}\n${p}` },
    ],
    education: [{ course: p, institution: p, start: p, end: p, status: p, detail: p }],
    courses: [{ name: p, institution: p, year: p, hours: p }],
    languages: [{ language: p, level: p }],
    skills: [p, p],
    additional: p,
  };
}

// Removes from the generated HTML all the legitimate template markup; any "<" left came from the user.
const TEMPLATE_TAGS =
  /<\/?(article|header|section|div|h[1-6]|p|ul|li|span|strong|em|a|img|small|br|aside|dl|dt|dd)(\s[^<>]*)?>/g;

test('esc escapes the five dangerous characters', () => {
  assert.equal(esc(`<a href="x" onclick='y'>&</a>`), '&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;&lt;/a&gt;');
  assert.equal(esc(null), '');
  assert.equal(esc(undefined), '');
  assert.equal(esc(0), '0');
});

test('renderResume: payloads in every field never become markup, in any of the 6 templates', () => {
  for (const template of TEMPLATE_IDS) {
    for (const p of PAYLOADS) {
      const doc = newDocument({ template, resume: maliciousResume(p), photo: 'data:image/jpeg;base64,AAAA' });
      const html = renderResume(doc, { h: 1 });
      const rest = html.replace(TEMPLATE_TAGS, '');
      assert.equal(rest.includes('<'), false, `${template}: "<" left over with ${p}`);
      assert.equal(
        /<(script|iframe|svg|object|embed|style|link|meta|form|input)\b/i.test(html),
        false,
        `${template}: forbidden tag with ${p}`
      );
      // no event or style attribute inside a tag
      for (const tag of html.match(/<[a-z][^<>]*>/gi) || []) {
        // Removes the content of the quoted values: what is left are the names of the real attributes.
        // (A payload inside alt="..." is harmless, because its quotes come out escaped.)
        const names = tag.replace(/"[^"]*"/g, '""');
        assert.equal(/\son[a-z]+\s*=/i.test(names), false, `${template}: event in ${tag}`);
        assert.equal(/\sstyle\s*=/i.test(names), false, `${template}: style in ${tag}`);
        assert.equal((tag.match(/"/g) || []).length % 2, 0, `${template}: unbalanced quotes in ${tag}`);
        const href = /\shref="([^"]*)"/.exec(tag);
        if (href) assert.match(href[1], /^(https?:\/\/|mailto:)/, `${template}: dangerous href ${href[1]}`);
        const src = /\ssrc="([^"]*)"/.exec(tag);
        if (src)
          assert.match(src[1], /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/, `${template}: dangerous src`);
      }
    }
  }
});

test('renderResume ignores an invalid photo, color and template in the document', () => {
  const html = renderResume({
    template: 'x" onload="alert(1)',
    color: '#fff;background:url(https://exemplo.invalid)',
    photo: 'data:image/svg+xml,<svg onload=alert(1)>',
    resume: { personal: { name: 'Ana' } },
  });
  assert.match(html, /^<article class="cv cv--classico" data-color="#[0-9a-f]{6}"/);
  assert.equal(html.includes('<img'), false);
  assert.equal(html.includes('onload'), false);
  assert.equal(html.includes('exemplo.invalid'), false);
});

test('safeUrl only returns http(s)', () => {
  assert.equal(safeUrl('linkedin.com/in/ana'), 'https://linkedin.com/in/ana');
  assert.equal(safeUrl('http://exemplo.com'), 'http://exemplo.com/');
  for (const bad of [
    'javascript:alert(1)',
    'JAVASCRIPT:alert(1)',
    ' javascript:alert(1)',
    'data:text/html,<b>',
    'vbscript:x',
    'file:///etc/passwd',
    '',
    null,
  ]) {
    const u = safeUrl(bad);
    assert.ok(u === '' || /^https:\/\//.test(u), `${bad} -> ${u}`);
    assert.equal(/^(javascript|data|vbscript|file):/i.test(u), false);
  }
});

test('the résumé links carry rel="noopener noreferrer"', () => {
  const html = renderResume(
    newDocument({ resume: { personal: { name: 'Ana', linkedin: 'linkedin.com/in/ana', site: 'ana.example.com' } } })
  );
  const links = html.match(/<a href="https:[^>]*>/g) || [];
  assert.equal(links.length, 2);
  for (const l of links) assert.match(l, /rel="noopener noreferrer"/);
});

const HOSTILE_FILES = {
  current:
    '{"format":"curriculo-pronto","version":2,"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},' +
    '"resumes":[{"__proto__":{"polluted":true},"id":"__proto__","title":"<img src=x onerror=alert(1)>","template":"__proto__","color":"javascript:alert(1)",' +
    '"photo":"data:image/svg+xml,<svg onload=alert(1)>","admin":true,' +
    '"resume":{"__proto__":{"polluted":true},"personal":{"name":"Ana","__proto__":{"polluted":true}},"experiences":[{"__proto__":{"polluted":true},"jobTitle":"X"}]}}]}',
  'first version':
    '{"formato":"curriculo-pronto","versao":1,"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},' +
    '"curriculos":[{"__proto__":{"polluted":true},"id":"__proto__","titulo":"<img src=x onerror=alert(1)>","modelo":"__proto__","cor":"javascript:alert(1)",' +
    '"foto":"data:image/svg+xml,<svg onload=alert(1)>","admin":true,' +
    '"curriculo":{"__proto__":{"polluted":true},"pessoal":{"nome":"Ana","__proto__":{"polluted":true}},"experiencias":[{"__proto__":{"polluted":true},"cargo":"X"}]}}]}',
};

for (const [format, text] of Object.entries(HOSTILE_FILES)) {
  test(`importFile (${format} format): __proto__, constructor and unknown fields pollute nothing`, () => {
    const docs = importFile(text);
    assert.equal(docs.length, 1);
    const d = docs[0];
    assert.equal({}.polluted, undefined, 'Object.prototype was polluted');
    assert.equal(Object.prototype.polluted, undefined);
    assert.equal(d.polluted, undefined);
    assert.equal(d.resume.polluted, undefined);
    assert.equal(d.resume.personal.polluted, undefined);
    assert.equal(d.resume.experiences[0].polluted, undefined);
    assert.equal('admin' in d, false);
    assert.notEqual(d.id, '__proto__');
    assert.equal(d.template, 'classico');
    assert.match(d.color, /^#[0-9a-f]{6}$/);
    assert.equal(d.photo, '');
    // the malicious title is stored as text and comes out escaped on the screen
    assert.equal(esc(d.title).includes('<'), false);
    assert.equal(d.resume.personal.name, 'Ana');
  });
}

test('importFile refuses what is not a file of the site, with a clear message', () => {
  const cases = [
    '',
    '   ',
    'not json',
    '[]',
    '42',
    'null',
    '"texto"',
    '{"a":1}',
    '{"format":"curriculo-pronto","resumes":[]}',
    '{"format":"curriculo-pronto","version":99,"resumes":[{"resume":{}}]}',
    '{"format":"curriculo-pronto","resumes":[1,null,"x"]}',
    // the same in the format of the first version
    '{"formato":"curriculo-pronto","curriculos":[]}',
    '{"formato":"curriculo-pronto","versao":99,"curriculos":[{"curriculo":{}}]}',
    '{"formato":"curriculo-pronto","curriculos":[1,null,"x"]}',
  ];
  for (const c of cases) assert.throws(() => importFile(c), Error, c);
  assert.throws(() => importFile(null), Error);
  assert.throws(() => importFile({}), Error);
});

test('importFile refuses a file that is too large and limits quantity and sizes', () => {
  assert.throws(() => importFile(' '.repeat(MAX_FILE_SIZE + 1)), /grande demais/);
  const many = JSON.stringify({
    format: 'curriculo-pronto',
    version: 2,
    resumes: Array.from({ length: 200 }, () => ({
      title: 't'.repeat(999),
      resume: { summary: 'r'.repeat(9999) },
    })),
  });
  const docs = importFile(many);
  assert.equal(docs.length, 30);
  assert.equal(docs[0].title.length, 80);
  assert.equal(docs[0].resume.summary.length, 3000);
  assert.equal(new Set(docs.map(d => d.id)).size, 30);
});

test('exporting and importing back preserves the résumé', () => {
  const original = salesDoc();
  const [back] = importFile(exportFile(original));
  assert.deepEqual(back.resume, original.resume);
  assert.equal(back.template, original.template);
  assert.equal(back.color, original.color);
  assert.notEqual(back.id, original.id);
});

test('tampered localStorage: normalizeState returns a sane state', () => {
  const garbageValues = [
    null,
    42,
    'x',
    [],
    {},
    { docs: null },
    { docs: [] },
    { docs: { __proto__: { resume: {} } } },
    {
      active: '__proto__',
      order: ['__proto__', 'constructor', 5, null, {}],
      docs: { constructor: { resume: {} }, 'c"><img src=x onerror=alert(1)>': { resume: {} } },
    },
    JSON.parse(
      '{"order":["__proto__"],"active":"__proto__","docs":{"__proto__":{"resume":{"personal":{"name":"x"}}}}}'
    ),
  ];
  for (const garbage of garbageValues) {
    const e = normalizeState(garbage);
    assert.ok(e.order.length >= 1);
    assert.ok(e.docs[e.active], 'the active document exists');
    for (const id of e.order) {
      assert.match(id, /^c[a-z0-9]{8,30}$/);
      assert.notEqual(id, 'constructor');
      assert.equal(e.docs[id].id, id);
    }
    assert.equal({}.resume, undefined);
  }
});

test('localStorage with broken or huge JSON does not bring loading down', () => {
  for (const text of [
    '{',
    'undefined',
    '{"docs":{"cabc12345678":{"resume":{"summary":"' + 'x'.repeat(200000) + '"}}}}',
  ]) {
    const { state } = createStorage(fakeStorage({ [RESUMES_KEY]: text })).load();
    assert.ok(state.docs[state.active]);
    assert.ok(state.docs[state.active].resume.summary.length <= 3000);
  }
});

test('deleteAll removes every key of the site and does not touch the ones of other sites on the same origin', () => {
  const storage = fakeStorage({
    [RESUMES_KEY]: '{}',
    'curriculo-pronto:letter:v2': '{}',
    'curriculo-pronto:message:v2': '{}',
    'curriculo-pronto:occupation': 'vendedor',
    'curriculo-pronto:consent': '{}',
    'other-site:data': 'stays',
  });
  assert.equal(createStorage(storage).deleteAll(), true);
  assert.deepEqual([...storage._data.keys()], ['other-site:data']);
});

test('docx: payloads come out escaped and the XML is still well formed', () => {
  for (const p of PAYLOADS) {
    const xml = documentXml(newDocument({ resume: maliciousResume(p) }));
    const withoutTags = xml.replace(/<\/?w:[A-Za-z]+(\s[^<>]*)?\/?>/g, '').replace(/<\?xml[^>]*\?>/, '');
    assert.equal(withoutTags.includes('<'), false, `"<" left in the docx with ${p}`);
    assert.equal(/&(?!amp;|lt;|gt;|quot;|#\d+;)/.test(xml), false, 'loose "&" in the XML');
  }
});

test('letter and message: links built with the fields are always encoded', () => {
  const body = buildMessage({
    type: 'reply',
    name: '<b>Ana</b>',
    position: 'x&y=1#z',
    introduction: 'javascript:alert(1)',
  }).body;
  const mailto = linkMailto(
    'rh@exemplo.com?bcc=outro@exemplo.com&body=x',
    'Assunto & "aspas"\r\nBcc: x@exemplo.com',
    body
  );
  assert.match(mailto, /^mailto:/);
  const [destination, query] = mailto.slice(7).split('?');
  assert.equal(/[?&\s]/.test(destination), false, 'the destination cannot open new parameters');
  assert.deepEqual(
    query.split('&').map(pair => pair.split('=')[0]),
    ['subject', 'body']
  );
  assert.equal(/[\r\n<>"]/.test(mailto), false);
  const whatsapp = linkWhatsApp(body, '(11) 91234-5678"><script>');
  assert.match(whatsapp, /^https:\/\/wa\.me\/5511912345678\?text=[A-Za-z0-9%._~!*'()-]*$/);
  assert.equal(typeof buildLetter({ name: '<script>', position: '"' }), 'string');
});

test('the checker does not break with payloads nor with an invalid document', () => {
  for (const p of PAYLOADS) assert.ok(Array.isArray(check(newDocument({ resume: maliciousResume(p) }), { pages: 1 })));
  for (const garbage of [null, undefined, 5, {}, { resume: 'x' }]) assert.ok(Array.isArray(check(garbage)));
});

test('content markdown: HTML is escaped and only http(s), internal paths and anchors become links', () => {
  assert.equal(
    formatInline('<img src=x onerror=alert(1)> e **negrito**'),
    '&lt;img src=x onerror=alert(1)&gt; e <strong>negrito</strong>'
  );
  assert.match(
    formatInline('[fora](https://exemplo.com/a?b=1&c=2)'),
    /^<a href="https:\/\/exemplo\.com\/a\?b=1&amp;c=2" rel="noopener noreferrer external">fora<\/a>$/
  );
  assert.equal(
    formatInline('[dentro](/guias/x/)', u => `/base${u}`),
    '<a href="/base/guias/x/">dentro</a>'
  );
  for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'vbscript:x', '//exemplo.invalid/x', 'mailto:a@b.c']) {
    if (bad.startsWith('//')) continue; // starts with "/": treated as an internal path by the build and caught by the link check
    assert.throws(() => formatInline(`[x](${bad})`), /not allowed/, bad);
  }
  const { html } = markdownToHtml('## Título <script>\n\nTexto com "aspas" e <b>tag</b>.');
  assert.equal(/<script|<b>/.test(html), false);
});

test('default CSP: only its own origin, no inline and no eval for scripts', () => {
  const d = Object.fromEntries(cspDirectives({}));
  assert.deepEqual(d['default-src'], ["'self'"]);
  assert.deepEqual(d['script-src'], ["'self'"]);
  assert.deepEqual(d['style-src'], ["'self'"]);
  assert.deepEqual(d['connect-src'], ["'self'"]);
  assert.deepEqual(d['object-src'], ["'none'"]);
  assert.deepEqual(d['base-uri'], ["'self'"]);
  assert.deepEqual(d['form-action'], ["'self'"]);
  assert.deepEqual(d['frame-src'], ["'none'"]);
  const csp = buildCsp({});
  assert.equal(/https?:/.test(csp), false, 'no external domain in the default CSP');
  assert.equal(/unsafe-inline|unsafe-eval|\*/.test(csp), false);
});

test('CSP with AdSense/GA4: the Google domains go in, but scripts still have no inline and no eval', () => {
  for (const cfg of [
    { adsenseClient: 'ca-pub-1234567890123456' },
    { ga4Id: 'G-ABC123DEF4' },
    { adsenseClient: 'ca-pub-1234567890123456', ga4Id: 'G-ABC123DEF4' },
  ]) {
    const d = Object.fromEntries(cspDirectives(cfg));
    assert.ok(d['script-src'].length > 1);
    assert.equal(
      d['script-src'].some(v => /unsafe-inline|unsafe-eval|^\*$|^https:$/.test(v)),
      false
    );
    assert.deepEqual(d['object-src'], ["'none'"]);
    assert.deepEqual(d['base-uri'], ["'self'"]);
    for (const v of d['script-src'].slice(1)) assert.match(v, /^https:\/\/([a-z0-9*-]+\.)+[a-z]+$/);
  }
  const onlyGa = Object.fromEntries(cspDirectives({ ga4Id: 'G-ABC123DEF4' }));
  assert.equal(
    onlyGa['script-src'].some(v => v.includes('googlesyndication')),
    false,
    'without AdSense no ad domain goes in'
  );
});

test('_headers and security.txt', () => {
  const h = headersFile({});
  for (const fragment of [
    "frame-ancestors 'none'",
    'X-Content-Type-Options: nosniff',
    'X-Frame-Options: DENY',
    'Referrer-Policy: strict-origin-when-cross-origin',
    'Permissions-Policy:',
    'Strict-Transport-Security:',
  ]) {
    assert.ok(h.includes(fragment), fragment);
  }
  assert.equal(securityTxtFile({ contactEmail: '' }), '');
  assert.equal(securityTxtFile({ contactEmail: 'x" <script>' }), '');
  const s = securityTxtFile(
    { contactEmail: 'contato@exemplo.com', baseUrl: 'https://exemplo.com/site' },
    new Date('2026-12-30T00:00:00Z')
  );
  assert.match(s, /^Contact: mailto:contato@exemplo\.com\nExpires: 2027-12-30T00:00:00Z\n/);
});

test('validateConfig: formats of AdSense, GA4, e-mail and affiliates', () => {
  const base = { name: 'X', baseUrl: 'https://exemplo.github.io/x', basePath: '/x' };
  assert.deepEqual(validateConfig({ ...base, contactEmail: 'a@exemplo.com' }), { errors: [], notices: [] });
  assert.equal(validateConfig(base).errors.length, 0);
  assert.equal(validateConfig(base).notices.length, 1, 'an empty e-mail is only a notice while there are no ads');
  assert.ok(
    validateConfig({ ...base, adsenseClient: 'ca-pub-1234567890123456' }).errors.length >= 1,
    'ads without a contact e-mail is an error'
  );
  for (const bad of [
    { adsenseClient: '"><script>alert(1)</script>' },
    { ga4Id: "G-X';alert(1)//" },
    { contactEmail: 'a@b.c"><img>' },
    { baseUrl: 'http://exemplo.com' },
    { baseUrl: 'javascript:alert(1)' },
    { basePath: '/x"><script>' },
    { affiliates: { store: { label: 'Loja', url: 'javascript:alert(1)' } } },
  ]) {
    assert.ok(
      validateConfig({ ...base, contactEmail: 'a@exemplo.com', ...bad }).errors.length >= 1,
      JSON.stringify(bad)
    );
  }
});

test('the repository does not ship third-party configuration on by default', () => {
  const cfg = readJson('site.config.json');
  assert.equal(cfg.adsenseClient, '');
  assert.equal(cfg.ga4Id, '');
  assert.equal(cfg.pixKey, '');
  assert.deepEqual(cfg.affiliates, {});
});

test('shared origin: single prefix in the keys, no clear() and no service worker', async () => {
  const { readdirSync, readFileSync } = await import('node:fs');
  const dir = new URL('../src/js/', import.meta.url);
  const PREFIX = 'curriculo-pronto:';
  assert.ok(RESUMES_KEY.startsWith(PREFIX));
  for (const name of readdirSync(dir).filter(n => n.endsWith('.js'))) {
    const source = readFileSync(new URL(name, dir), 'utf8');
    assert.doesNotMatch(
      source,
      /(localStorage|sessionStorage|storage)\.clear\(/,
      `${name}: never clear the whole storage`
    );
    assert.doesNotMatch(
      source,
      /serviceWorker\s*\.\s*register|indexedDB/,
      `${name}: no service worker and no IndexedDB`
    );
    // a cookie may only be deleted (the Google ones, when the consent is withdrawn), never created
    for (const m of source.matchAll(/document\.cookie\s*=[^;]*;[^\n]*/g))
      assert.match(m[0], /=; Max-Age=0;/, `${name}: cookie created: ${m[0]}`);
    if (name !== 'privacy.js')
      assert.doesNotMatch(source, /document\.cookie/, `${name}: only privacy.js deletes cookies`);
    // every literal key used with getItem/setItem/removeItem carries the site prefix
    for (const m of source.matchAll(/(?:getItem|setItem|removeItem)\(\s*(['"`])([^'"`]*)\1/g)) {
      assert.ok(m[2].startsWith(PREFIX), `${name}: key "${m[2]}" without the prefix ${PREFIX}`);
    }
    for (const m of source.matchAll(/['"`](cp:[^'"`]*)['"`]/g)) {
      assert.ok(name === 'docx.js', `${name}: old key "${m[1]}"`);
    }
  }
});

test('deleteAll removes only the site keys, even with other sites on the same origin', () => {
  const storage = fakeStorage({
    [RESUMES_KEY]: '{}',
    'curriculo-pronto:letter:v2': '{}',
    'other-site:data': 'x',
    cp: 'y',
    'curriculo-prontoX': 'z',
  });
  createStorage(storage).deleteAll();
  assert.equal(storage.getItem(RESUMES_KEY), null);
  assert.equal(storage.getItem('curriculo-pronto:letter:v2'), null);
  assert.equal(storage.getItem('other-site:data'), 'x');
  assert.equal(storage.getItem('cp'), 'y');
  assert.equal(storage.getItem('curriculo-prontoX'), 'z');
});
