// Generation and check of the site, running the scripts as on the command line over copies of the project.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createSiteServer } from '../scripts/serve.mjs';
import { countPages, readPdf } from '../scripts/lib/pdf.mjs';
import { root } from './_support.mjs';
import { fullConfig, defaultConfig } from './_screen.mjs';

const temporary = [];
test.after(() => temporary.forEach(p => rmSync(p, { recursive: true, force: true })));
const newDir = () => {
  const p = mkdtempSync(path.join(tmpdir(), 'cp-unit-'));
  temporary.push(p);
  return p;
};
/** Runs a script of the project. */
function runScript(script, env = {}, args = []) {
  const r = spawnSync(process.execPath, [path.join(root, 'scripts', script), ...args], {
    cwd: root,
    env: { ...process.env, ...env },
    encoding: 'utf8',
  });
  return { code: r.status, output: r.stdout, errors: r.stderr };
}
/** Copy of the project (only what the build reads), to be broken at will. */
function copy(cfg = defaultConfig) {
  const dir = newDir();
  for (const p of ['content', 'src']) cpSync(path.join(root, p), path.join(dir, p), { recursive: true });
  const write = (file, text) => {
    mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    writeFileSync(path.join(dir, file), typeof text === 'string' ? text : JSON.stringify(text));
  };
  const read = file => readFileSync(path.join(dir, file), 'utf8');
  write('site.config.json', cfg);
  return {
    dir,
    write,
    read,
    exists: file => existsSync(path.join(dir, file)),
    runScript: (script, env) => runScript(script, { CP_ROOT: dir, ...env }),
  };
}

const standard = copy();
const defaultBuild = standard.runScript('build.mjs');

test('build with the repository configuration: complete site, approved by the check and without third parties', () => {
  assert.equal(defaultBuild.code, 0, defaultBuild.errors);
  assert.match(defaultBuild.output, /Site generated in dist\/: \d+ pages \+ 404/);
  assert.match(defaultBuild.errors, /WARNING \(LGPD\)[\s\S]*contactEmail/);
  const checked = standard.runScript('check-links.mjs');
  assert.equal(checked.code, 0, checked.errors);
  assert.match(checked.output, /0 problems/);
  const home = standard.read('dist/index.html');
  assert.ok(!/data-ads|data-ga|google|ad-slot/.test(home));
  assert.ok(
    !standard.exists('dist/ads.txt') &&
      !standard.exists('dist/.well-known/security.txt') &&
      !standard.exists('dist/vendor')
  );
  assert.match(standard.read('dist/assets/js/editor.js'), /from '\.\/model\.js\?v=[0-9a-f]{10}'/);
  assert.match(
    standard.read('dist/sitemap.xml'),
    /<loc>https:\/\/[^<]+\/criar-curriculo\/<\/loc><lastmod>[\d-]{10}<\/lastmod><priority>0\.9</
  );
  assert.equal(JSON.parse(standard.read('dist/manifest.webmanifest')).start_url, '/curriculo-pronto/criar-curriculo/');
  assert.ok(JSON.parse(standard.read('dist/data/suggestions.json')).occupations.length >= 40);
});

test('build with ads, analytics, affiliates, Pix and contact', () => {
  const p = copy({
    ...fullConfig,
    baseUrl: 'https://curriculo.example.com',
    basePath: '',
    pixKey: 'pix@exemplo.com',
    affiliates: {
      book: { label: 'Livro <1>', url: 'https://loja.example.com/?a=1&b=2', description: 'Sobre entrevistas' },
      course: { label: 'Curso', url: 'https://curso.example.com/' },
    },
  });
  p.write('vendor/.hidden', 'x');
  p.write('src/css/extra/extra.css', 'a{}');
  p.write('vendor/lib.txt', 'x');
  const r = p.runScript('build.mjs');
  assert.equal(r.code, 0, r.errors);
  assert.match(r.output, /basePath "\/"/);
  assert.ok(!r.errors.includes('LGPD'));
  assert.equal(p.runScript('check-links.mjs').errors, '');
  assert.equal(p.read('dist/ads.txt'), 'google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0\n');
  assert.match(p.read('dist/.well-known/security.txt'), /^Contact: mailto:contato@exemplo\.com/);
  assert.ok(p.exists('dist/vendor/lib.txt') && p.exists('dist/assets/css/extra.css'));
  assert.match(
    p.read('dist/index.html'),
    /<html lang="pt-BR" data-base="" data-v="\w+" data-ads="ca-pub-0000000000000000" data-ga="G-TESTE12345">/
  );
  assert.ok(p.read('dist/index.html').includes('/assets/js/head.js?v='));
  const letter = p.read('dist/gerador-de-carta-de-apresentacao/index.html');
  assert.match(letter, /class="ad-slot" data-ad-slot="tool-middle"/);
  assert.match(
    letter,
    /<a href="https:\/\/loja\.example\.com\/\?a=1&amp;b=2" rel="sponsored noopener noreferrer nofollow" target="_blank">Livro &lt;1&gt;<\/a> <small>\(link de afiliado\)<\/small><br><span>Sobre entrevistas/
  );
  assert.match(p.read('dist/sobre/index.html'), /<code id="pix-key">pix@exemplo\.com<\/code>/);
  assert.match(p.read('dist/contato/index.html'), /mailto:contato@exemplo\.com/);
  const privacy = p.read('dist/privacidade/index.html');
  assert.match(privacy, /Google AdSense/);
  assert.match(privacy, /Google Analytics 4/);
  assert.ok(!privacy.includes('não usa cookies, não exibe anúncios'));
});

test('build refuses a wrong configuration', () => {
  const p = copy({ ...defaultConfig, basePath: '/x/' });
  assert.match(p.runScript('build.mjs').errors, /"basePath" must not end with \//);
  p.write('site.config.json', { ...defaultConfig, adsenseClient: 'x"><script>' });
  const r = p.runScript('build.mjs');
  assert.equal(r.code, 1);
  assert.match(r.errors, /"adsenseClient" must have the format/);
  assert.ok(!p.exists('dist'));
});

test('content with problems: validate lists everything and the build refuses to publish', () => {
  const p = copy();
  assert.match(p.runScript('validate.mjs').output, /^Valid content: \d+ occupations/);
  p.write('content/occupations/quebrada.json', '{');
  p.write('content/guides/sem-cabecalho.md', 'just text');
  const v = p.runScript('validate.mjs');
  assert.equal(v.code, 1);
  assert.match(v.errors, /occupations\/quebrada\.json: invalid JSON/);
  assert.match(v.errors, /guides\/sem-cabecalho\.md: /);
  assert.match(v.errors, /2 content problem\(s\)/);
  const b = p.runScript('build.mjs');
  assert.equal(b.code, 1);
  assert.match(b.errors, /Invalid content \(2 problem\(s\)\)/);
  p.write('content/areas.json', '{');
  assert.equal(p.runScript('validate.mjs').code, 1);
});

test('build refuses a template without description and a missing support page', () => {
  const p = copy();
  const templates = JSON.parse(p.read('content/templates.json'));
  p.write('content/templates.json', { ...templates, moderno: undefined });
  assert.match(p.runScript('build.mjs').errors, /missing template "moderno"/);
  p.write('content/templates.json', templates);
  rmSync(path.join(p.dir, 'content/pages/gerador-de-carta-de-apresentacao.md'));
  assert.match(
    p.runScript('build.mjs').errors,
    /missing the file content\/pages\/gerador-de-carta-de-apresentacao\.md/
  );
});

test('build refuses two pages with the same address', () => {
  const p = copy();
  const situation = readFileSync(path.join(root, 'content/situations/curriculo-em-ingles.md'), 'utf8');
  p.write('content/situations/sobre.md', situation);
  assert.match(p.runScript('build.mjs').errors, /two pages with the same address: \/sobre\//);
});

test('CP_DIST: generates in another folder and never cleans a folder that does not belong to the build', () => {
  const p = copy();
  const other = path.join(p.dir, 'output');
  p.write('output/important.txt', 'do not delete');
  const cfg = path.join(p.dir, 'site.config.json');
  assert.match(p.runScript('build.mjs', { CP_DIST: other, CP_CONFIG: cfg }).errors, /is not an output of this build/);
  assert.equal(p.read('output/important.txt'), 'do not delete');
  p.write('output/.nojekyll', '');
  assert.equal(p.runScript('build.mjs', { CP_DIST: other, CP_CONFIG: cfg }).code, 0);
  assert.ok(!p.exists('output/important.txt') && p.exists('output/index.html'));
  // an empty folder will do too (here with the project itself, without CP_ROOT)
  const empty = newDir();
  assert.match(runScript('build.mjs', { CP_DIST: empty }).output, /pages \+ 404/);
});

test('validate single files: shows what is right and what is missing', () => {
  const dir = newDir();
  const broken = path.join(dir, 'quebrado.json');
  const incomplete = path.join(dir, 'incompleto.json');
  writeFileSync(broken, '{');
  writeFileSync(incomplete, '{"slug":"incompleto"}');
  const good = 'content/occupations/vendedor.json';
  const r = runScript('validate.mjs', {}, [good, broken, incomplete]);
  assert.equal(r.code, 1);
  assert.match(r.output, /✓ content\/occupations\/vendedor\.json/);
  assert.match(r.errors, /quebrado\.json\n {4}invalid JSON/);
  assert.match(r.errors, /missing field "occupation"/);
  const ok = runScript('validate.mjs', {}, ['--any', good]);
  assert.equal(ok.code, 0);
  assert.match(ok.output, /Valid files/);
});

// ----- check: a minimal correct site, and each defect it must report -----

const ORIGIN = 'https://exemplo.invalid/s';
const page = ({
  urlPath = '/',
  title = `Título ${urlPath}`,
  description = `Descrição da página ${urlPath} com tamanho suficiente para passar na conferência de setenta letras.`,
  body = '<h1>Oi</h1>',
  head = '',
} = {}) =>
  `<!doctype html><html lang="pt-BR"><head><title>${title}</title><meta name="description" content="${description}">
<link rel="canonical" href="${ORIGIN}${urlPath}"><meta http-equiv="Content-Security-Policy" content="default-src &#39;self&#39;">
<meta name="referrer" content="strict-origin-when-cross-origin"><meta property="og:title"><meta property="og:image"><meta name="twitter:card">
<link rel="manifest" href="/s/manifest.webmanifest"><link rel="icon" href="/s/favicon.svg">${head}</head><body>${body}</body></html>`;
const goodSite = () => ({
  'index.html': page({
    body: '<h1 id="topo">Oi</h1><a href="#topo">a</a><a href="#">b</a><a href="/s/dois/#fim">c</a><a href="/s/dois/?x=1">d</a><a href="mailto:a@exemplo.com">e</a><a href="https://fora.invalid/" rel="noopener noreferrer">f</a><a href="/s/og.png#x">g</a><a href="/s">h</a>',
  }),
  'dois/index.html': page({ urlPath: '/dois/', body: '<h1>Dois</h1><p id="fim"></p>' }),
  '404.html': page({ body: '<h1>404</h1>' }),
  'sitemap.xml': `<loc>${ORIGIN}/</loc><loc>${ORIGIN}/dois/</loc>`,
  'assets/site.css': 'a{background:url(/s/og.png)}',
  'assets/site.js': '',
  'robots.txt': '',
  'manifest.webmanifest': '{}',
  'favicon.svg': '',
  'og.png': '',
  _headers: '',
  '.nojekyll': '',
});
function checkSite(files, cfg = { baseUrl: `${ORIGIN}/`, basePath: '/s/' }) {
  const dir = newDir();
  for (const [file, text] of Object.entries({
    'site.config.json': JSON.stringify(cfg),
    ...Object.fromEntries(Object.entries(files).map(([k, v]) => [`dist/${k}`, v])),
  })) {
    if (text === null) continue;
    mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    writeFileSync(path.join(dir, file), text);
  }
  return runScript('check-links.mjs', { CP_ROOT: dir });
}

test('check: the minimal site passes', () => {
  const r = checkSite(goodSite());
  assert.equal(r.errors, '');
  assert.match(
    r.output,
    /OK: 3 HTML pages, \d+ internal links and assets checked, 1 external links with a safe rel, 2 addresses/
  );
});

test('check: reports each link, SEO and security problem', () => {
  const bad = page({
    body:
      '<h1>a</h1><h1>b</h1><a href="#nada">1</a><a href="relativo/">2</a><a href="/s/nao-existe/">3</a><a href="/fora/">4</a><a href="/s/dois">5</a><a href="/s/dois/#nada">6</a>' +
      '<a href="https://fora.invalid/">7</a><img src="//fora.invalid/x.png"><script>alert(1)</script><script type="application/ld+json">{}</script><style>a{}</style><p style="color:red" onclick="x()">',
  });
  const r = checkSite({ ...goodSite(), 'index.html': bad, 'assets/site.css': '@import "x";' });
  assert.equal(r.code, 1);
  for (const fragment of [
    'more than one <h1>',
    'anchor #nada does not exist on the page',
    'relative address "relativo/"',
    'broken link or outside the basePath: /s/nao-existe/',
    'broken link or outside the basePath: /fora/',
    'link to a folder without the trailing slash: /s/dois',
    'anchor #nada does not exist in /s/dois/',
    'external link without rel',
    'asset loaded from another site',
    'inline script',
    'inline <style>',
    'inline style attribute',
    'inline event handler',
    '/assets/site.css: loads an asset from another site',
  ])
    assert.ok(r.errors.includes(fragment), `missing "${fragment}" in:\n${r.errors}`);
  assert.equal(r.errors.match(/inline script/g).length, 1, 'structured data is not a script');
});

test('check: page without the basics, repeated, with texts of the wrong size and a wrong sitemap', () => {
  const r = checkSite({
    ...goodSite(),
    'dois/index.html': page({ body: '<h1>x</h1><p id="fim"></p>' }),
    'tres/index.html': page({ urlPath: '/tres/', title: 't'.repeat(91), description: 'curta' }),
    'quatro/index.html': '<html></html>',
    'sitemap.xml': `<loc>${ORIGIN}/</loc><loc>https://outro.invalid/</loc><loc>${ORIGIN}/sumiu/</loc>`,
    'robots.txt': null,
  });
  for (const fragment of [
    'repeated title (same as ',
    'repeated description (same as ',
    `differs from "${ORIGIN}/dois/"`,
    'title with 91 characters',
    'description with 5 characters',
    'missing <html lang="pt-BR">',
    '/quatro/index.html: no <title>',
    'no meta description',
    'missing rel="icon"',
    'no <h1>',
    'no Content-Security-Policy',
    'no meta referrer',
    'https://outro.invalid/ outside the baseUrl',
    '/sumiu/ does not exist in dist/',
    'sitemap: 3 addresses for 4 pages',
    'missing robots.txt in dist/',
  ])
    assert.ok(r.errors.includes(fragment), `missing "${fragment}" in:\n${r.errors}`);
});

test('check: many problems are summarized, and a site at the domain root is checked too', () => {
  const many = checkSite({
    ...goodSite(),
    'index.html': page({ body: `<h1>a</h1>${'<a href="x">x</a>'.repeat(100)}` }),
  });
  assert.match(many.errors, /\.\.\. and \d+ more/);
  const atRoot = Object.fromEntries(
    Object.entries(goodSite()).map(([k, v]) => [
      k,
      v.replaceAll(ORIGIN, 'https://exemplo.invalid').replaceAll(/"\/s\/?/g, '"/'),
    ])
  );
  assert.equal(checkSite(atRoot, { baseUrl: 'https://exemplo.invalid' }).errors, '');
  assert.match(checkSite(goodSite(), {}).errors, /canonical/);
});

// ----- e2e support -----

test('PDF reading: uses whichever tool exists on the machine', t => {
  const dir = newDir();
  const pdf = path.join(dir, 'x.pdf');
  writeFileSync(pdf, '/Type /Pages /Type /Page\n/Type/Page>>');
  assert.equal(countPages(pdf), 2);
  const bin = path.join(dir, 'bin');
  mkdirSync(bin);
  const command = (name, script) => {
    writeFileSync(path.join(bin, name), `#!/bin/sh\n${script}\n`);
    chmodSync(path.join(bin, name), 0o755);
  };
  const before = { PATH: process.env.PATH, platform: Object.getOwnPropertyDescriptor(process, 'platform') };
  t.after(() => {
    process.env.PATH = before.PATH;
    Object.defineProperty(process, 'platform', before.platform);
  });
  process.env.PATH = bin;
  const system = value => Object.defineProperty(process, 'platform', { ...before.platform, value });
  system('linux');
  assert.equal(readPdf(pdf), null);
  system('darwin');
  assert.equal(readPdf(pdf), null);
  command('swift', "printf 'no count'");
  assert.deepEqual(readPdf(pdf), { text: 'no count', pages: 2, tool: 'PDFKit' });
  command('arch', "printf 'PAGES=3\\nolá'");
  assert.deepEqual(readPdf(pdf), { text: 'olá', pages: 3, tool: 'PDFKit' });
  command('pdftotext', "printf 'texto'");
  assert.deepEqual(readPdf(pdf), { text: 'texto', pages: 2, tool: 'pdftotext' });
});

test('local server: respects the basePath and serves nothing from outside the folder', async t => {
  const dir = newDir();
  for (const [file, text] of Object.entries({
    'secret.txt': 'secret',
    'dist/404.html': 'nothing here',
    'dist/sobre/index.html': 'sobre',
    'dist-other/x.txt': 'secret',
  })) {
    mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    writeFileSync(path.join(dir, file), text);
  }
  const server = createSiteServer({ dist: path.join(dir, 'dist'), base: '/s' });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  t.after(() => server.close());
  const ask = urlPath =>
    new Promise((ok, failure) => {
      request({ host: '127.0.0.1', port: server.address().port, path: urlPath, agent: false }, res => {
        let body = '';
        res.on('data', x => (body += x)).on('end', () => ok({ code: res.statusCode, body, to: res.headers.location }));
      })
        .on('error', failure)
        .end();
    });
  assert.equal((await ask('/s/sobre/')).body, 'sobre');
  assert.equal((await ask('/')).to, '/s/');
  assert.equal((await ask('/s/sobre?a=1')).to, '/s/sobre/?a=1');
  assert.deepEqual([(await ask('/s/x')).code, (await ask('/s/x')).body], [404, 'nothing here']);
  assert.equal((await ask('/outro/')).code, 404);
  for (const urlPath of ['/s/..%2fsecret.txt', '/s/%2e%2e%2fsecret.txt', '/s/..%2fdist-other%2fx.txt']) {
    const r = await ask(urlPath);
    assert.ok(!r.body.includes('secret') && r.code !== 200, urlPath);
  }
});
