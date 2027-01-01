// End-to-end test with the Chrome installed on the machine (puppeteer-core), a single instance.
// Starts its own server with dist/ under the basePath, uses the site as a person would and checks:
//   - no request leaves the site origin (LGPD, the Brazilian data protection law: nothing goes to third parties
//   by default);
//   - no console error and no Content-Security-Policy violation;
//   - fill in, switch templates, reload (was it saved?), PDF with real text, Word, .json;
//   - malicious imported file, tampered localStorage and hostile URL parameters;
//   - deleting data, the preferences dialog and, in a variant with ads, the opt-in consent.
// Usage: npm run build && npm run e2e      (PORT=8103 by default; CP_TMP changes the temporary folder)
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { chromePath } from './lib/chrome.mjs';
import { readPdf, countPages } from './lib/pdf.mjs';
import { createSiteServer } from './serve.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(await readFile(path.join(root, 'site.config.json'), 'utf8'));
const basePath = String(cfg.basePath || '').replace(/\/$/, '');
const port = Number(process.env.PORT || 8103);
const origin = `http://localhost:${port}`;
const base = origin + basePath;
const tmp = mkdtempSync(path.join(process.env.CP_TMP || os.tmpdir(), 'cp-e2e-'));
const downloadsDir = path.join(tmp, 'downloads');
const pdfDir = process.env.CP_OUTPUT || path.join(tmp, 'pdf');
for (const p of [downloadsDir, pdfDir]) execFileSync('mkdir', ['-p', p]);

const MOBILE = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const DESKTOP = { width: 1280, height: 900, deviceScaleFactor: 1 };
const wait = ms => new Promise(r => setTimeout(r, ms));

// ---------- small step runner ----------
let passed = 0;
const failures = [];
function ok(condition, message) {
  if (!condition) throw new Error(message);
}
async function step(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ok  ${name}`);
  } catch (e) {
    failures.push(`${name}: ${e.message}`);
    console.log(`FAIL  ${name}\n      ${e.message}`);
  }
}

// ---------- network and console watch ----------
const network = { total: 0, external: [], expected: [] };
const consoleErrors = [];
async function watch(page, { allowedOrigin = origin, expectedThirdParties = null } = {}) {
  await page.setRequestInterception(true);
  page.on('request', req => {
    const url = req.url();
    network.total++;
    if (/^(data|blob|about):/.test(url) || url.startsWith(allowedOrigin + '/')) return req.continue();
    // Everything that would leave the origin is blocked here and counted as a failure, except in the variant
    // with ads, after consent, where the attempt is the expected behavior.
    if (expectedThirdParties && expectedThirdParties.active) network.expected.push(url);
    else network.external.push(`${url} (requested by ${page.url()})`);
    return req.abort();
  });
  page.on('console', m => {
    if (m.type() !== 'error') return;
    if (expectedThirdParties && expectedThirdParties.active && /ERR_FAILED|Failed to load resource/.test(m.text()))
      return;
    consoleErrors.push(`${m.text()} (at ${page.url()})`);
  });
  page.on('pageerror', e => consoleErrors.push(`${e.message} (at ${page.url()})`));
}

async function openEditor(page, query = '') {
  await page.goto(`${base}/criar-curriculo/${query}`, { waitUntil: 'networkidle0' });
  await page.waitForSelector('html[data-editor-ready="1"]');
}
async function openSection(page, id) {
  const button = `[data-action="open-section"][data-section="${id}"]:not([data-scroll])`;
  await page.waitForSelector(button);
  if ((await page.$eval(button, b => b.getAttribute('aria-expanded'))) !== 'true') {
    await page.$eval(button, b => b.click());
  }
  await page.waitForSelector(`${button}[aria-expanded="true"]`);
}
async function type(page, route, value) {
  const selector = `[data-path="${route}"]`;
  await page.waitForSelector(selector, { visible: true });
  await page.$eval(selector, c => c.scrollIntoView({ block: 'center' }));
  await page.type(selector, value);
}
const click = (page, selector) =>
  page.evaluate(s => {
    const target = [...document.querySelectorAll(s)].find(e => e.offsetParent !== null) || document.querySelector(s);
    if (!target) throw new Error(`could not find ${s}`);
    target.click();
  }, selector);
const saved = page => page.evaluate(() => window.localStorage.getItem('curriculo-pronto:resumes:v2') || '');
const hasNoOverflow = page => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
async function makePdf(page, file) {
  // The "Baixar PDF" button opens the browser print dialog. Here the print dialog is replaced by a marker and
  // the PDF comes out of the same Chrome print engine (the one behind --print-to-pdf).
  await page.evaluate(() => {
    window.__printed = false;
    window.print = () => {
      window.__printed = true;
    };
  });
  await click(page, '[data-action="download-pdf"]');
  await page.waitForFunction(() => window.__printed === true);
  await page.pdf({ path: file, preferCSSPageSize: true, printBackground: true });
  return file;
}
async function waitForFile(suffix, alreadySeen) {
  for (let i = 0; i < 100; i++) {
    const isNew = readdirSync(downloadsDir).find(n => n.endsWith(suffix) && !alreadySeen.has(n));
    if (isNew) {
      await wait(150);
      return path.join(downloadsDir, isNew);
    }
    await wait(100);
  }
  throw new Error(`the file ${suffix} was not downloaded`);
}

const PERSON = {
  name: 'Marina Teste Figueiredo',
  jobTitle: 'Auxiliar administrativo',
  email: 'marina.figueiredo@exemplo.com.br',
  city: 'Campinas, SP',
  objective: 'Atuar como auxiliar administrativo, com foco em organização de documentos e atendimento.',
  company: 'Papelaria Aurora Fictícia',
  role: 'Atendente de loja',
  task: 'Atendi cerca de 60 clientes por dia e organizei o estoque.',
  course: 'Ensino Médio completo',
  school: 'Escola Estadual Exemplo',
  skill: 'Pacote Office',
};

const server = createSiteServer();
await new Promise((resolve, reject) => {
  server.once('error', e => reject(new Error(`could not open port ${port}: ${e.message}`)));
  server.listen(port, '127.0.0.1', resolve);
});
let adsServer = null;
const browser = await puppeteer.launch({
  executablePath: chromePath(),
  headless: true,
  userDataDir: path.join(tmp, 'profile'),
  // CP_NO_SANDBOX=1 for environments (container, CI) where Chrome cannot create its own sandbox.
  args: ['--disable-gpu', ...(process.env.CP_NO_SANDBOX === '1' ? ['--no-sandbox'] : [])],
});

try {
  const page = await browser.newPage();
  await watch(page);
  const cdp = await page.createCDPSession();
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloadsDir });

  console.log('\nMobile (390x844)');
  await page.setViewport(MOBILE);

  await step('home opens and "Criar meu currículo" leads to the editor in one tap', async () => {
    await page.goto(`${base}/`, { waitUntil: 'networkidle0' });
    ok(await hasNoOverflow(page), 'the home page scrolls horizontally on mobile');
    const destination = await page.evaluate(() => {
      const a = [...document.querySelectorAll('main a')].find(e => /Criar meu currículo/i.test(e.textContent));
      return a ? a.getAttribute('href') : null;
    });
    ok(destination && destination.includes('/criar-curriculo/'), `the main button points to ${destination}`);
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'networkidle0' }),
      page.evaluate(h => document.querySelector(`main a[href="${h}"]`).click(), destination),
    ]);
    await page.waitForSelector('html[data-editor-ready="1"]');
    ok(await hasNoOverflow(page), 'the editor scrolls horizontally on mobile');
  });

  await step('fills in personal data, objective, experience, education and skill', async () => {
    await openSection(page, 'personal');
    await type(page, 'personal.name', PERSON.name);
    await type(page, 'personal.jobTitle', PERSON.jobTitle);
    await type(page, 'personal.phone', '19987654321');
    await type(page, 'personal.email', PERSON.email);
    await type(page, 'personal.city', PERSON.city);
    const phone = await page.$eval('[data-path="personal.phone"]', c => c.value);
    ok(phone === '(19) 98765-4321', `the phone mask gave "${phone}"`);

    await openSection(page, 'objective');
    await type(page, 'objective', PERSON.objective);

    await openSection(page, 'experiences');
    await click(page, '[data-action="add"][data-list="experiences"]');
    await type(page, 'experiences.0.jobTitle', PERSON.role);
    await type(page, 'experiences.0.company', PERSON.company);
    await type(page, 'experiences.0.start', '032022');
    await type(page, 'experiences.0.end', '082024');
    await type(page, 'experiences.0.description', PERSON.task);
    const start = await page.$eval('[data-path="experiences.0.start"]', c => c.value);
    ok(start === '03/2022', `the date mask gave "${start}"`);

    await openSection(page, 'education');
    await click(page, '[data-action="add"][data-list="education"]');
    await type(page, 'education.0.course', PERSON.course);
    await type(page, 'education.0.institution', PERSON.school);
    await type(page, 'education.0.end', '2021');

    await openSection(page, 'skills');
    await page.waitForSelector('#new-skill', { visible: true });
    await page.type('#new-skill', PERSON.skill);
    await click(page, '[data-action="skill-add"]');
    await page.waitForFunction(
      h => (window.localStorage.getItem('curriculo-pronto:resumes:v2') || '').includes(h),
      {},
      PERSON.skill
    );
  });

  await step('the "Ver currículo" tab shows the sheet with the data', async () => {
    await click(page, '[data-tab-button="preview"]');
    await page.waitForSelector('#sheet .cv', { visible: true });
    const text = await page.$eval('#sheet .cv', e => e.textContent);
    for (const fragment of [PERSON.name, PERSON.company, PERSON.school, PERSON.skill])
      ok(text.includes(fragment), `the preview does not show "${fragment}"`);
    const width = await page.$eval('#sheet', e => e.getBoundingClientRect().width);
    ok(width > 250 && width <= 390, `sheet with ${width} px on mobile`);
    ok(await hasNoOverflow(page), 'the preview tab scrolls horizontally');
  });

  await step('switches template and color', async () => {
    await click(page, '[data-action="template"][data-template="moderno"]');
    await page.waitForSelector('#sheet .cv.cv--moderno');
    const colors = await page.$$eval('[data-action="color"]', bs => bs.map(b => b.dataset.color));
    ok(colors.length >= 5, 'fewer than 5 colors to choose from');
    await click(page, `[data-action="color"][data-color="${colors[2]}"]`);
    await page.waitForFunction(c => document.querySelector('#sheet .cv').dataset.color === c, {}, colors[2]);
    await page.waitForFunction(() =>
      /"template":"moderno"/.test(window.localStorage.getItem('curriculo-pronto:resumes:v2') || '')
    );
  });

  await step('reloads the page and everything is saved', async () => {
    await page.reload({ waitUntil: 'networkidle0' });
    await page.waitForSelector('html[data-editor-ready="1"]');
    const name = await page.$eval('[data-path="personal.name"]', c => c.value);
    ok(name === PERSON.name, `after reloading the name is "${name}"`);
    ok(await page.$('#sheet .cv.cv--moderno'), 'the chosen template was not stored');
    const text = await page.$eval('#sheet .cv', e => e.textContent);
    ok(text.includes(PERSON.company) && text.includes(PERSON.task), 'the experience did not come back after reloading');
  });

  await step('the checker lists objective improvements', async () => {
    await click(page, '[data-tab-button="check"]');
    await page.waitForSelector('#notice-list', { visible: true });
    const summary = await page.$eval('#notice-summary', e => e.textContent.trim());
    ok(summary.length > 10, 'the checker did not write the summary');
    ok(!/nota|pontuação|score/i.test(summary), `the checker must not give a score: "${summary}"`);
  });

  let flowPdf = null;
  await step('PDF from the "Baixar PDF" button: real text, in the right order, on 1 A4 page', async () => {
    flowPdf = await makePdf(page, path.join(pdfDir, 'moderno-flow.pdf'));
    const pdf = readPdf(flowPdf);
    ok(pdf, 'no pdftotext and no PDFKit to read the PDF');
    const t = pdf.text.replace(/\s+/g, ' ');
    for (const fragment of [
      PERSON.name,
      PERSON.email,
      '(19) 98765-4321',
      PERSON.company,
      PERSON.task,
      PERSON.school,
      PERSON.skill,
    ]) {
      ok(t.includes(fragment), `the PDF does not have the text "${fragment}" (${pdf.tool})`);
    }
    ok(
      t.indexOf(PERSON.name) < t.indexOf(PERSON.company) && t.indexOf(PERSON.company) < t.indexOf(PERSON.school),
      'PDF reading order: name, experience, education'
    );
    ok(pdf.pages === 1, `the PDF came out with ${pdf.pages} pages`);
    const box = /\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)/.exec(readFileSync(flowPdf).toString('latin1'));
    ok(
      box && Math.abs(Number(box[1]) - 595) < 2 && Math.abs(Number(box[2]) - 842) < 2,
      `page outside A4: ${box && box.slice(1).join('x')}`
    );
  });

  await step('downloads the Word file (.docx) with the text inside', async () => {
    const before = new Set(readdirSync(downloadsDir));
    await click(page, '[data-tab-button="preview"]');
    await click(page, '[data-action="download-docx"]');
    const file = await waitForFile('.docx', before);
    const bytes = readFileSync(file);
    ok(bytes.subarray(0, 2).toString('latin1') === 'PK', 'the .docx is not a zip');
    ok(
      bytes.includes(Buffer.from(PERSON.name, 'utf8')) && bytes.includes(Buffer.from('word/document.xml')),
      'the .docx does not have the name or the document.xml'
    );
    execFileSync('unzip', ['-tq', file], { stdio: 'ignore' });
  });

  let exported = null;
  await step('exports the résumé as .json', async () => {
    const before = new Set(readdirSync(downloadsDir));
    await click(page, '[data-action="open-resumes"]');
    await page.waitForSelector('#dlg-resumes[open]');
    await click(page, '[data-action="doc-export"]');
    exported = JSON.parse(readFileSync(await waitForFile('.json', before), 'utf8'));
    ok(
      exported.resumes.length === 1 && exported.resumes[0].resume.personal.name === PERSON.name,
      'the exported .json does not have the résumé'
    );
  });

  await step(
    'imports a malicious file without running anything (XSS, javascript:, __proto__, fake photo)',
    async () => {
      const attack = '<img src=x onerror="window.__xss=1">';
      const doc = structuredClone(exported.resumes[0]);
      doc.title = `${attack}"><script>window.__xss=2</script>`;
      doc.template = '"><svg onload=window.__xss=3>';
      doc.color = 'red;background:url(https://exemplo.invalid/x)';
      doc.photo = 'data:text/html;base64,PHNjcmlwdD53aW5kb3cuX194c3M9NDwvc2NyaXB0Pg==';
      doc.id = '__proto__';
      doc.resume.personal.name = attack;
      doc.resume.personal.linkedin = 'javascript:window.__xss=5';
      doc.resume.personal.site = 'data:text/html,<script>window.__xss=6</script>';
      doc.resume.objective = '</textarea><script>window.__xss=7</script>';
      doc.resume.skills = [attack, '"><iframe src=https://exemplo.invalid>'];
      doc.resume.experiences[0].description = `${attack}\n- <b onmouseover=window.__xss=8>item</b>`;
      doc.resume.unknownField = { x: 1 };
      const file = path.join(tmp, 'malicious.json');
      const text = JSON.stringify({ format: exported.format, version: exported.version, resumes: [doc] }).replace(
        '{"format"',
        '{"__proto__":{"polluted":1},"constructor":{"prototype":{"polluted":1}},"format"'
      );
      writeFileSync(file, text);
      const field = await page.$('#import-file');
      await field.uploadFile(file);
      await page.waitForFunction(() => /importado/.test(document.querySelector('#notice').textContent));
      await wait(400);
      const r = await page.evaluate(() => ({
        xss: window.__xss,
        polluted: {}.polluted,
        images: document.querySelectorAll('img[src="x"], iframe, svg[onload]').length,
        scripts: [...document.scripts].filter(s => !s.src && s.type !== 'application/ld+json').length,
        badLinks: [...document.querySelectorAll('a[href]')].filter(a =>
          /^(javascript|data|vbscript):/i.test(a.getAttribute('href'))
        ).length,
        withEvents: [...document.querySelectorAll('*')].filter(e =>
          [...e.attributes].some(a => a.name.startsWith('on'))
        ).length,
        nameOnSheet: document.querySelector('#sheet .cv').textContent.includes('<img src=x onerror="window.__xss=1">'),
        template: document.querySelector('#sheet .cv').className,
        color: document.querySelector('#sheet .cv').dataset.color,
        photo: document.querySelectorAll('#sheet img').length,
        saved: window.localStorage.getItem('curriculo-pronto:resumes:v2'),
      }));
      ok(r.xss === undefined, `code from the imported file ran (__xss=${r.xss})`);
      ok(r.polluted === undefined, 'Object.prototype was polluted by the imported file');
      ok(
        r.images === 0 && r.scripts === 0 && r.withEvents === 0,
        `HTML from the file got into the page (${JSON.stringify(r)})`
      );
      ok(r.badLinks === 0, 'a javascript:/data: link from the file became a link on the page');
      ok(r.nameOnSheet, 'the malicious text should appear as plain text on the sheet');
      ok(
        /cv--(classico|moderno|compacto|primeiro-emprego|executivo|criativo)$/.test(
          r.template.trim().split(/\s+/).pop()
        ),
        `invalid template accepted: ${r.template}`
      );
      ok(/^#[0-9a-f]{6}$/i.test(r.color), `invalid color accepted: ${r.color}`);
      const savedDocs = Object.values(JSON.parse(r.saved).docs);
      ok(r.photo === 0 && savedDocs.every(d => d.photo === ''), 'a photo that is not an image was accepted');
      ok(
        savedDocs.every(d => /^c[a-z0-9]{8,30}$/.test(d.id)),
        'an id coming from the file was accepted'
      );
      ok(
        !r.saved.includes('unknownField') && !r.saved.includes('"__proto__"'),
        'an unknown field of the file was stored'
      );
    }
  );

  await step(
    'refuses a file that is not a résumé and a file that is too large, without losing what was there',
    async () => {
      const before = await saved(page);
      for (const [name, content, expected] of [
        ['not-json.json', '<html><script>window.__xss=9</script>', /não é um \.json válido/],
        ['other.json', '{"any":"thing"}', /não foi exportado/],
        ['huge.json', `{"format":"x","junk":"${'a'.repeat(8_100_000)}"}`, /grande demais/],
      ]) {
        const file = path.join(tmp, name);
        writeFileSync(file, content);
        await page.$eval('#notice', e => (e.textContent = ''));
        await (await page.$('#import-file')).uploadFile(file);
        await page.waitForFunction(() => document.querySelector('#notice').textContent.length > 5);
        const notice = await page.$eval('#notice', e => e.textContent);
        ok(expected.test(notice), `${name}: unexpected notice "${notice}"`);
      }
      ok((await saved(page)) === before, 'a refused file changed the stored data');
      ok((await page.evaluate(() => window.__xss)) === undefined, 'a refused file ran code');
    }
  );

  await step('tampered localStorage does not break the editor nor inject HTML', async () => {
    for (const value of [
      '{{{ this is not json',
      '"<img src=x onerror=window.__xss=10>"',
      JSON.stringify({
        version: 1,
        active: '__proto__',
        order: ['constructor', 'cabc12345', 'doesnotexist'],
        docs: {
          constructor: { id: 'constructor', resume: {} },
          cabc12345: {
            id: 'cabc12345',
            title: '<img src=x onerror=window.__xss=11>',
            template: 'x" onload="window.__xss=12',
            color: 'javascript:1',
            photo: 'javascript:window.__xss=13',
            resume: {
              personal: { name: { toString: 1 }, site: 'javascript:window.__xss=14' },
              experiences: 'not a list',
              skills: [1, null, { a: 1 }, '<script>window.__xss=15</script>'],
            },
          },
        },
      }),
      JSON.stringify({ version: 1, order: 'x'.repeat(50000), docs: 'x'.repeat(50000) }),
    ]) {
      await page.evaluate(v => window.localStorage.setItem('curriculo-pronto:resumes:v2', v), value);
      await page.reload({ waitUntil: 'networkidle0' });
      await page.waitForSelector('html[data-editor-ready="1"]');
      const r = await page.evaluate(() => ({
        xss: window.__xss,
        bad:
          document.querySelectorAll('img[src="x"], [onload], [onerror]').length +
          [...document.querySelectorAll('a[href]')].filter(a => /^javascript:/i.test(a.getAttribute('href'))).length,
        sheet: Boolean(document.querySelector('#sheet .cv')),
      }));
      ok(r.xss === undefined && r.bad === 0, `tampered data became code or HTML (${JSON.stringify(r)})`);
      ok(r.sheet, 'the editor did not open with the tampered localStorage');
    }
  });

  await step('hostile URL parameters are ignored (no error, no redirect, no external request)', async () => {
    for (const query of [
      '?modelo=%3Cscript%3Ewindow.__xss%3D20%3C%2Fscript%3E&exemplo=..%2F..%2F..%2Fetc%2Fpasswd',
      '?exemplo=https%3A%2F%2Fexemplo.invalid%2Fx.json&modelo=__proto__',
      '?exemplo=%2F%2Fexemplo.invalid%2Fx&next=https%3A%2F%2Fexemplo.invalid&url=javascript%3Aalert(1)',
      `?exemplo=${'a'.repeat(500)}`,
    ]) {
      await openEditor(page, query);
      ok(new URL(page.url()).origin === origin, `left the origin: ${page.url()}`);
      ok((await page.evaluate(() => window.__xss)) === undefined, 'a URL parameter ran code');
      ok(await page.$('#sheet .cv'), 'the editor did not open');
    }
    await openEditor(page, '?modelo=executivo');
    ok(await page.$('#sheet .cv.cv--executivo'), '?modelo=executivo did not choose the template');
  });

  await step('"Apagar tudo" in the editor clears résumés and photo from the device', async () => {
    await click(page, '[data-action="open-resumes"]');
    await page.waitForSelector('#dlg-resumes[open]');
    await click(page, '[data-action="delete-all"]');
    await page.waitForSelector('#dlg-confirm[open]');
    await click(page, '#confirm-yes');
    await page.waitForFunction(
      n => !(window.localStorage.getItem('curriculo-pronto:resumes:v2') || '').includes(n),
      {},
      PERSON.name
    );
    const g = await saved(page);
    ok(!g.includes('onerror') && !g.includes('Marina'), 'data was left after deleting everything');
  });

  await step('the letter and message generators work and store only on the device', async () => {
    await page.goto(`${base}/gerador-de-carta-de-apresentacao/`, { waitUntil: 'networkidle0' });
    ok(await hasNoOverflow(page), 'letter generator scrolls horizontally on mobile');
    const fields = await page.$$eval('[data-field]', cs =>
      cs.filter(c => c.tagName === 'INPUT' && c.type === 'text').map(c => c.dataset.field)
    );
    ok(fields.length >= 3, `few fields in the letter: ${fields}`);
    await page.type(`[data-field="${fields[0]}"]`, '<b>Marina</b> Teste');
    await wait(300);
    const output = await page.$eval('#output-body', e => ('value' in e ? e.value : e.textContent));
    ok(output.includes('<b>Marina</b> Teste'), 'the letter did not use the typed name as text');
    ok((await page.$$('#output-body b')).length === 0, 'the typed text became HTML in the letter');
    await page.goto(`${base}/gerador-de-email-para-enviar-curriculo/`, { waitUntil: 'networkidle0' });
    ok(
      (await page.$eval('#output-body', e => ('value' in e ? e.value : e.textContent))).length > 40,
      'the message generator did not write anything'
    );
  });

  await step('occupation page: "Usar este exemplo" opens the editor filled in', async () => {
    await page.goto(`${base}/curriculo-de-vendedor/`, { waitUntil: 'networkidle0' });
    ok(await hasNoOverflow(page), 'occupation page scrolls horizontally on mobile');
    const href = await page.evaluate(() => {
      const a = [...document.querySelectorAll('a')].find(e => /Usar este exemplo/i.test(e.textContent));
      return a ? a.href : null;
    });
    ok(href && href.includes('/criar-curriculo/?exemplo=vendedor'), `example link: ${href}`);
    await page.goto(href, { waitUntil: 'networkidle0' });
    await page.waitForSelector('html[data-editor-ready="1"]');
    await page.waitForFunction(() => document.querySelector('[data-path="personal.name"]')?.value.length > 3);
    ok((await page.$eval('#sheet .cv', e => e.textContent.length)) > 400, 'the example did not fill the sheet');
  });

  await step('privacy: "Apagar meus dados deste aparelho" clears the site storage', async () => {
    await page.goto(`${base}/privacidade/`, { waitUntil: 'networkidle0' });
    await page.evaluate(() => {
      window.localStorage.setItem('curriculo-pronto:letter:v2', '{"name":"x"}');
      window.localStorage.setItem('other-site:key', 'not ours');
    });
    ok(
      (await page.evaluate(
        () => Object.keys(window.localStorage).filter(k => k.startsWith('curriculo-pronto:')).length
      )) >= 2,
      'there was no data to delete'
    );
    page.once('dialog', d => d.accept());
    await click(page, '[data-delete-data]');
    await page.waitForFunction(
      () => Object.keys(window.localStorage).filter(k => k.startsWith('curriculo-pronto:')).length === 0
    );
    ok(
      (await page.evaluate(() => window.localStorage.getItem('other-site:key'))) === 'not ours',
      'deleted a key that does not belong to the site'
    );
    await page.evaluate(() => window.localStorage.removeItem('other-site:key'));
    const registrations = await page.evaluate(async () =>
      'serviceWorker' in navigator ? (await navigator.serviceWorker.getRegistrations()).length : 0
    );
    ok(registrations === 0, 'the site registered a service worker');
    ok(
      /Endereço compartilhado com outros sites/.test(await page.$eval('main', m => m.textContent)) ===
        /\.github\.io$/.test(new URL(cfg.baseUrl).host),
      'the shared address warning is not as expected in the policy'
    );
  });

  await step('data written by the first version of the site (keys in Portuguese) opens in full', async () => {
    // Captured from that version. Seeded on a page that does not read the keys, then the real screens open.
    const first = JSON.parse(await readFile(path.join(root, 'tests/fixtures/first-version.json'), 'utf8'));
    await page.evaluate(storage => {
      for (const [k, v] of Object.entries(storage))
        window.localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
    }, first.storage);
    for (const [address, text] of [
      ['gerador-de-carta-de-apresentacao', first.letterText],
      ['gerador-de-email-para-enviar-curriculo', first.messageText],
    ]) {
      await page.goto(`${base}/${address}/`, { waitUntil: 'networkidle0' });
      const body = await page.$eval('#output-body', c => c.value);
      // the letter starts with the city and today's date
      const withoutDate = t => t.replace(/^(.*), \d+ de .* de \d{4}/, '$1');
      ok(withoutDate(body) === withoutDate(text), `${address}: the old draft gave another text`);
    }
    await openEditor(page);
    const sheet = await page.$eval('#sheet', e => e.textContent);
    for (const t of ['Ana Lima', 'Repositora', 'Guarujá', 'Excel', 'Inglês', 'CNH B'])
      ok(sheet.includes(t), `"${t}" did not arrive in the editor`);
    ok(await page.$('#sheet .cv--moderno img'), 'the template or the photo was lost');
    const keys = await page.evaluate(() => Object.keys(window.localStorage).sort().join());
    ok(
      keys ===
        'curriculo-pronto:letter:v2,curriculo-pronto:message:v2,curriculo-pronto:occupation,curriculo-pronto:resumes:v2',
      `keys after the migration: ${keys}`
    );
    const before = await saved(page);
    const file = path.join(tmp, 'first-version.json');
    writeFileSync(file, JSON.stringify(first.file));
    await (await page.$('#import-file')).uploadFile(file);
    await page.waitForFunction(
      n => JSON.parse(window.localStorage.getItem('curriculo-pronto:resumes:v2')).order.length === n,
      {},
      JSON.parse(before).order.length + first.file.curriculos.length
    );
    await page.evaluate(() => window.localStorage.clear());
  });

  await step('footer: "Preferências de privacidade" opens the dialog, with nothing to allow by default', async () => {
    await page.goto(`${base}/`, { waitUntil: 'networkidle0' });
    ok(!(await page.$('.consent')), 'the consent banner appeared without configured ads');
    await click(page, 'footer [data-open-preferences]');
    await page.waitForSelector('dialog.pref[open]');
    const text = await page.$eval('dialog.pref', e => e.textContent);
    ok(/Apagar meus dados deste aparelho/.test(text) && /não usa cookies/.test(text), 'incomplete preferences dialog');
    ok(
      (await page.$$('dialog.pref input[type="checkbox"]')).length === 0,
      'there are consent checkboxes without configured third parties'
    );
  });

  await step('320 px width without horizontal scrolling (home, editor, occupation, guide)', async () => {
    await page.setViewport({ ...MOBILE, width: 320, height: 640 });
    for (const route of [
      '/',
      '/criar-curriculo/',
      '/curriculo-de-vendedor/',
      '/guias/como-fazer-um-curriculo/',
      '/privacidade/',
    ]) {
      await page.goto(base + route, { waitUntil: 'networkidle0' });
      ok(
        await hasNoOverflow(page),
        `${route} overflows at 320 px (${await page.evaluate(() => document.documentElement.scrollWidth)} px)`
      );
    }
  });

  console.log('\nDesktop (1280x900)');
  await page.setViewport(DESKTOP);

  await step('editor on desktop shows form and sheet side by side', async () => {
    await openEditor(page, '?exemplo=vendedor');
    await page.waitForFunction(() => document.querySelector('[data-path="personal.name"]')?.value.length > 3);
    const r = await page.evaluate(() => {
      const f = document.querySelector('#panel-form').getBoundingClientRect();
      const p = document.querySelector('#sheet').getBoundingClientRect();
      return { form: f.width, sheet: p.width, side: p.left >= f.right - 1 };
    });
    ok(r.form > 300 && r.sheet > 300 && r.side, `desktop layout: ${JSON.stringify(r)}`);
  });

  const templates = await page.$$eval('[data-action="template"]', bs => bs.map(b => b.dataset.template));
  await step(`the ${templates.length} templates generate an A4 PDF with real text and in reading order`, async () => {
    ok(templates.length === 6, `expected 6 templates, found ${templates.length}`);
    const { name, company } = await page.evaluate(() => {
      const state = JSON.parse(window.localStorage.getItem('curriculo-pronto:resumes:v2'));
      const c = state.docs[state.active].resume;
      return { name: c.personal.name, company: c.experiences[0].company };
    });
    const summary = [];
    for (const m of templates) {
      await click(page, `[data-action="template"][data-template="${m}"]`);
      await page.waitForSelector(`#sheet .cv.cv--${m}`);
      const file = await makePdf(page, path.join(pdfDir, `vendedor-${m}.pdf`));
      const pdf = readPdf(file) || { text: null, pages: countPages(file) };
      if (pdf.text !== null) {
        // case insensitive: some templates show the name and the headings in uppercase
        const t = pdf.text.replace(/\s+/g, ' ').toLowerCase();
        ok(
          t.includes(name.toLowerCase()) && t.includes(company.toLowerCase()),
          `template ${m}: the PDF does not have the name or the company`
        );
        ok(
          t.indexOf(name.toLowerCase()) < t.indexOf(company.toLowerCase()),
          `template ${m}: reading order swapped in the PDF`
        );
        ok(
          /experiência/.test(t) && /formação/.test(t) && /objetivo/.test(t),
          `template ${m}: section headings illegible in the PDF (letters split apart?)`
        );
      }
      // In its own template the example must fit on 1 page (next step); in the others, up to 2.
      ok(pdf.pages >= 1 && pdf.pages <= 2, `template ${m}: the example came out with ${pdf.pages} pages`);
      summary.push(`${m}=${pdf.pages}p`);
    }
    console.log(`      ${summary.join('  ')}`);
  });

  await step('the occupation examples fit on 1 A4 page in the template where they appear', async () => {
    const slugs = readdirSync(path.join(root, 'content/occupations'))
      .filter(n => n.endsWith('.json'))
      .map(n => n.replace(/\.json$/, ''));
    ok(slugs.length >= 40, `only ${slugs.length} occupations`);
    const overflows = [];
    for (const slug of slugs) {
      const response = await page.goto(`${base}/curriculo-de-${slug}/`, { waitUntil: 'domcontentloaded' });
      ok(response.status() === 200, `/curriculo-de-${slug}/ answered ${response.status()}`);
      await page.waitForSelector('.cv');
      // Height/width ratio of the sheet: 297/210 when it fits on one page (independent of the scale).
      const sheets = await page.$eval('.cv', cv => cv.scrollHeight / cv.offsetWidth / (297 / 210));
      if (sheets > 1.003) overflows.push(`${slug} (${sheets.toFixed(2)} page)`);
    }
    ok(overflows.length === 0, `examples that go over one page: ${overflows.join(', ')}`);
  });

  await step('content pages open without errors and without requesting anything outside the origin', async () => {
    for (const route of [
      '/',
      '/modelos-de-curriculo/',
      '/curriculo-de-jovem-aprendiz/',
      '/curriculo-para-primeiro-emprego/',
      '/objetivo-para-curriculo/',
      '/guias/',
      '/guias/foto-no-curriculo/',
      '/sobre/',
      '/contato/',
      '/termos/',
      '/privacidade/',
      '/pagina-que-nao-existe/',
    ]) {
      const response = await page.goto(base + route, { waitUntil: 'networkidle0' });
      const expected = route === '/pagina-que-nao-existe/' ? 404 : 200;
      ok(response.status() === expected, `${route} answered ${response.status()}`);
      ok((await page.$$('h1')).length === 1, `${route} without a single h1`);
      const csp = await page.$eval('meta[http-equiv="Content-Security-Policy"]', m => m.content).catch(() => '');
      ok(
        /default-src 'self'/.test(csp) && /script-src 'self'(;|$)/.test(csp) && /object-src 'none'/.test(csp),
        `${route} without a restrictive CSP`
      );
    }
  });
  // 404 on purpose in the step above: Chrome logs "Failed to load resource" for it.
  for (let i = consoleErrors.length - 1; i >= 0; i--)
    if (/404/.test(consoleErrors[i]) && /pagina-que-nao-existe/.test(consoleErrors[i])) consoleErrors.splice(i, 1);

  await step('the CSP really blocks embedded scripts and styles', async () => {
    await page.goto(`${base}/sobre/`, { waitUntil: 'networkidle0' });
    const before = consoleErrors.length;
    const r = await page.evaluate(async () => {
      const violations = [];
      document.addEventListener('securitypolicyviolation', e => violations.push(e.violatedDirective));
      const s = document.createElement('script');
      s.textContent = 'window.__inline = 1';
      document.head.appendChild(s);
      const d = document.createElement('div');
      d.setAttribute('onclick', 'window.__inline = 2');
      document.body.appendChild(d);
      d.click();
      // Text passed to setTimeout is evaluated as code: without 'unsafe-eval', the CSP blocks it.
      try {
        // eslint-disable-next-line no-implied-eval -- it is exactly what the CSP must block in this test
        setTimeout('window.__evaluated = 1', 0);
      } catch {
        /* expected */
      }
      await new Promise(ok2 => setTimeout(ok2, 150));
      return { inline: window.__inline, evaluated: window.__evaluated === 1, violations };
    });
    consoleErrors.splice(before); // the violations provoked here are the expected result
    ok(r.inline === undefined, 'an embedded script ran despite the CSP');
    ok(r.evaluated === false, 'code in text (eval) ran despite the CSP');
    ok(r.violations.length >= 2, `expected recorded CSP violations, got ${r.violations.length}`);
  });
  await page.close();

  // ---------- Variant with ads and analytics on: opt-in consent ----------
  console.log('\nVariant with AdSense and GA4 configured (consent)');
  const distAds = path.join(tmp, 'dist-ads');
  const cfgAds = path.join(tmp, 'site.config.ads.json');
  writeFileSync(
    cfgAds,
    JSON.stringify({
      ...cfg,
      contactEmail: 'contato@exemplo.com.br',
      adsenseClient: 'ca-pub-1234567890123456',
      ga4Id: 'G-TESTE12345',
    })
  );
  execFileSync(process.execPath, [path.join(root, 'scripts/build.mjs')], {
    env: { ...process.env, CP_DIST: distAds, CP_CONFIG: cfgAds },
    stdio: 'ignore',
  });
  adsServer = createSiteServer({ dist: distAds });
  await new Promise(resolve => adsServer.listen(0, '127.0.0.1', resolve));
  const adsOrigin = `http://localhost:${adsServer.address().port}`;
  const thirdParties = { active: false };
  const context = await browser.createBrowserContext();
  const pAds = await context.newPage();
  await pAds.setViewport(MOBILE);
  await watch(pAds, { allowedOrigin: adsOrigin, expectedThirdParties: thirdParties });
  const clickByText = (selector, text) =>
    pAds.evaluate(
      (s, t) => {
        const b = [...document.querySelectorAll(`${s} button`)].find(e => e.textContent.trim() === t);
        if (!b) throw new Error(`no button "${t}" in ${s}`);
        b.click();
      },
      selector,
      text
    );

  await step('before choosing: banner with equal refuse/accept buttons and no request to Google', async () => {
    await pAds.goto(`${adsOrigin}${basePath}/`, { waitUntil: 'networkidle0' });
    await pAds.waitForSelector('.consent');
    const buttons = await pAds.$$eval('.consent button', bs =>
      bs.map(b => ({ t: b.textContent.trim(), c: b.className, w: Math.round(b.getBoundingClientRect().height) }))
    );
    const refuse = buttons.find(b => /^Recusar/.test(b.t));
    const accept = buttons.find(b => /^Aceitar/.test(b.t));
    ok(refuse && accept, `banner buttons: ${buttons.map(b => b.t)}`);
    ok(refuse.c === accept.c && refuse.w === accept.w, 'refuse and accept look different');
    ok(network.external.length === 0, `there was an external request before the consent: ${network.external}`);
    ok(
      (await pAds.$$('script[src*="google"], iframe, ins.adsbygoogle')).length === 0,
      'there is a Google script on the page before the consent'
    );
    const mode = await pAds.evaluate(() => JSON.stringify(Array.from(window.dataLayer || [], a => Array.from(a))));
    ok(
      /"consent","default",\{"ad_storage":"denied","ad_user_data":"denied","ad_personalization":"denied","analytics_storage":"denied"\}/.test(
        mode
      ),
      `Consent Mode v2 default is not all denied: ${mode}`
    );
    const csp = await pAds.$eval('meta[http-equiv="Content-Security-Policy"]', m => m.content);
    ok(
      /googlesyndication/.test(csp) && !/script-src[^;]*'unsafe-inline'/.test(csp) && !/unsafe-eval/.test(csp),
      'CSP of the variant with ads is not as expected'
    );
  });

  await step('refuse: nothing from third parties loads, and the choice stays only in the browser', async () => {
    await clickByText(
      '.consent',
      (await pAds.$$eval('.consent button', bs => bs.map(b => b.textContent.trim()))).find(t => /^Recusar/.test(t))
    );
    await wait(300);
    await pAds.goto(`${adsOrigin}${basePath}/curriculo-de-vendedor/`, { waitUntil: 'networkidle0' });
    ok(!(await pAds.$('.consent')), 'the banner came back after refusing');
    ok(network.external.length === 0, `external request after refusing: ${network.external}`);
    const choice = JSON.parse(await pAds.evaluate(() => window.localStorage.getItem('curriculo-pronto:consent')));
    ok(choice.ads === false && choice.analytics === false, 'the refusal was not stored');
    ok((await pAds.cookies()).length === 0, 'the site set a cookie');
  });

  await step(
    'preferences: separate and unchecked boxes; accepting only ads loads only AdSense, without personalization',
    async () => {
      await pAds.evaluate(() => document.querySelector('footer [data-open-preferences]').click());
      await pAds.waitForSelector('dialog.pref[open]');
      const boxes = await pAds.$$eval('dialog.pref input[type="checkbox"]', cs =>
        cs.map(c => ({ id: c.id, checked: c.checked }))
      );
      ok(boxes.length === 2 && boxes.every(c => !c.checked), `consent boxes: ${JSON.stringify(boxes)}`);
      thirdParties.active = true;
      await pAds.evaluate(() => document.querySelector('#pref-ads').click());
      await clickByText('dialog.pref', 'Salvar escolha');
      await wait(800);
      ok(
        network.expected.some(u => u.startsWith('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js')),
        'AdSense was not requested after the acceptance'
      );
      ok(
        !network.expected.some(u => /googletagmanager|google-analytics/.test(u)),
        'Analytics was requested without accepting analytics'
      );
      const r = await pAds.evaluate(() => ({
        npa: window.adsbygoogle && window.adsbygoogle.requestNonPersonalizedAds,
        mode: JSON.stringify(Array.from(window.dataLayer, a => Array.from(a)).pop()),
      }));
      ok(r.npa === 1, 'non-personalized ads were not requested');
      ok(
        /"ad_storage":"granted"/.test(r.mode) &&
          /"ad_personalization":"denied"/.test(r.mode) &&
          /"analytics_storage":"denied"/.test(r.mode),
        `Consent Mode after the acceptance: ${r.mode}`
      );
    }
  );

  await step('revoking from the footer reloads the page and goes back to loading nothing', async () => {
    thirdParties.active = false;
    const before = network.external.length;
    await pAds.evaluate(() => document.querySelector('footer [data-open-preferences]').click());
    await pAds.waitForSelector('dialog.pref[open]');
    await Promise.all([
      pAds.waitForNavigation({ waitUntil: 'networkidle0' }),
      clickByText('dialog.pref', 'Recusar tudo'),
    ]);
    await wait(300);
    ok(network.external.length === before, `external request after revoking: ${network.external.slice(before)}`);
    ok((await pAds.$$('script[src*="google"]')).length === 0, 'the Google script is still on the page after revoking');
  });
  await context.close();

  console.log('');
  await step('no request left the site origin with the default configuration', async () => {
    ok(network.total > 100, `few requests observed (${network.total}); is the watch off?`);
    ok(
      network.external.length === 0,
      `${network.external.length} external request(s):\n      ${network.external.join('\n      ')}`
    );
  });
  await step('no console error and no CSP violation during use', async () => {
    ok(
      consoleErrors.length === 0,
      `${consoleErrors.length} error(s):\n      ${consoleErrors.slice(0, 10).join('\n      ')}`
    );
  });
} finally {
  await browser.close();
  await new Promise(r => server.close(r));
  if (adsServer) await new Promise(r => adsServer.close(r));
}

console.log(
  `\ne2e: ${passed} step(s) ok, ${failures.length} failure(s). ${network.total} requests observed, ${network.external.length} leaving the origin. PDFs in ${pdfDir}`
);
if (!existsSync(pdfDir)) process.exit(1);
if (failures.length) {
  for (const f of failures) console.error(` - ${f}`);
  process.exit(1);
}
