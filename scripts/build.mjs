// Generates the static site in dist/.
//   npm run build
// Reads site.config.json and content/, validates the content and writes every page, the data used by the
// editor, the sitemap, robots.txt and the manifest. No dependencies besides Node.

import { createHash } from 'node:crypto';
import { existsSync, readdirSync } from 'node:fs';
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TEMPLATES } from '../src/js/model.js';
import { listFiles } from './lib/files.mjs';
import { loadContent, validateAll } from './lib/content.mjs';
import { createSite } from './lib/layout.mjs';
import { editorPage } from './lib/pages/editor.mjs';
import { createToolPages } from './lib/pages/tools.mjs';
import { createInstitutionalPages } from './lib/pages/institutional.mjs';
import { createPages } from './lib/pages.mjs';
import { headersFile, securityTxtFile } from './lib/security.mjs';
import { validateConfig } from './lib/config.mjs';

// CP_ROOT exists so that the tests can run the build on a copy of the project with broken content.
const root = process.env.CP_ROOT
  ? path.resolve(process.env.CP_ROOT)
  : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// CP_CONFIG and CP_DIST exist so that the tests can generate a variant of the site (for example, with ads on)
// in another folder, without touching site.config.json or dist/.
const dist = process.env.CP_DIST ? path.resolve(process.env.CP_DIST) : path.join(root, 'dist');
const configFile = process.env.CP_CONFIG ? path.resolve(process.env.CP_CONFIG) : path.join(root, 'site.config.json');
const start = Date.now();

async function write(relativePath, content) {
  const destination = path.join(dist, relativePath);
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, content);
}

// ---------- Reading and checking ----------

async function readConfig() {
  const cfg = JSON.parse(await readFile(configFile, 'utf8'));
  if (cfg.basePath && /\/$/.test(cfg.basePath))
    throw new Error('site.config.json: "basePath" must not end with / (or leave it empty)');
  const check = validateConfig(cfg);
  if (check.errors.length) throw new Error(`site.config.json:\n  - ${check.errors.join('\n  - ')}`);
  return { cfg, notices: check.notices };
}

/** Date of the most recent text: it is the "last update" of the pages assembled from several files. */
function latestContentDate({ situations, guides, pages }) {
  const dates = [...situations, ...guides, ...pages].map(a => a.meta.updatedAt).filter(Boolean);
  return dates.sort().at(-1) || new Date().toISOString().slice(0, 10);
}

async function readContent() {
  const content = await loadContent(root);
  const errors = validateAll(content);
  if (errors.length) {
    for (const error of errors) console.error(`✗ ${error}`);
    throw new Error(`Invalid content (${errors.length} problem(s)). Run "npm run validate".`);
  }
  const templateTexts = JSON.parse(await readFile(path.join(root, 'content/templates.json'), 'utf8'));
  for (const m of TEMPLATES)
    if (!templateTexts[m.id]) throw new Error(`content/templates.json: missing template "${m.id}"`);
  content.contentDate = latestContentDate(content);
  return { content, templateTexts };
}

/** Version of the CSS and JS files, so that the browser does not use an old copy after a release. */
async function computeVersion(cfg) {
  const sources = [...(await listFiles(path.join(root, 'src/css'))), ...(await listFiles(path.join(root, 'src/js')))];
  const hash = createHash('sha256');
  for (const f of sources) hash.update(await readFile(f));
  hash.update(JSON.stringify(cfg));
  return hash.digest('hex').slice(0, 10);
}

/** With CP_DIST, only cleans the folder if it is empty or really is an output of this build. */
async function cleanOutput() {
  const inUse = existsSync(dist) && readdirSync(dist).length > 0;
  if (process.env.CP_DIST && inUse && !existsSync(path.join(dist, '.nojekyll'))) {
    throw new Error(`CP_DIST points to a folder that is not an output of this build: ${dist}`);
  }
  await rm(dist, { recursive: true, force: true });
  await mkdir(dist, { recursive: true });
}

// ---------- Writing ----------

async function writeAssets(version) {
  for (const f of await listFiles(path.join(root, 'src/css'))) {
    await write(`assets/css/${path.basename(f)}`, await readFile(f));
  }
  for (const f of await listFiles(path.join(root, 'src/js'))) {
    let js = await readFile(f, 'utf8');
    // The modules import each other by relative path: adds the version to each import.
    js = js.replace(/(from\s+['"])(\.\/[\w.-]+\.js)(['"])/g, `$1$2?v=${version}$3`);
    await write(`assets/js/${path.basename(f)}`, js);
  }
  await cp(path.join(root, 'src/static'), dist, { recursive: true });
  try {
    const vendor = (await readdir(path.join(root, 'vendor'))).filter(f => !f.startsWith('.'));
    if (vendor.length) await cp(path.join(root, 'vendor'), path.join(dist, 'vendor'), { recursive: true });
  } catch {
    /* no vendor/: nothing to copy */
  }
}

/** Data the editor fetches when the person opens the ready-made examples. */
async function writeData({ occupations }) {
  const suggestions = {
    occupations: occupations.map(p => ({
      slug: p.slug,
      name: p.occupation,
      objectives: p.objectives,
      summaries: p.summaries,
      skills: [...p.technicalSkills, ...p.softSkills],
      achievements: p.achievements,
    })),
  };
  await write('data/suggestions.json', JSON.stringify(suggestions));
  for (const p of occupations) {
    await write(`data/examples/${p.slug}.json`, JSON.stringify({ occupation: p.occupation, ...p.example }));
  }
}

function buildPages(site, content, templateTexts) {
  const base = createPages(site, content, templateTexts);
  const tools = createToolPages(site, base);
  const institutional = createInstitutionalPages(site, base, content.contentDate);

  const pages = [
    base.home(),
    { path: '/criar-curriculo/', html: editorPage(site) },
    base.templateIndex(),
    ...TEMPLATES.map(m => base.templatePage(m)),
    base.occupationIndex(),
    ...content.occupations.map(p => base.occupationPage(p)),
    base.articleIndex('situation'),
    ...content.situations.map(a => base.articlePage(a)),
    base.articleIndex('guide'),
    ...content.guides.map(a => base.articlePage(a)),
    base.objectivesPage(),
    ...content.areas.filter(a => content.occupations.some(p => p.area === a.slug)).map(a => base.areaObjectivesPage(a)),
    base.summariesPage(),
    base.skillsPage(),
    tools.letter(),
    tools.email(),
    institutional.about(),
    institutional.contact(),
    institutional.privacy(),
    institutional.terms(),
  ];
  return { pages, notFound: institutional.notFound() };
}

async function writePages({ pages, notFound }) {
  const seen = new Set();
  for (const p of pages) {
    if (seen.has(p.path)) throw new Error(`two pages with the same address: ${p.path}`);
    seen.add(p.path);
    await write(path.join(p.path.replace(/^\//, ''), 'index.html'), p.html);
  }
  await write('404.html', notFound.html);
}

const priority = c =>
  c === '/' ? '1.0' : c === '/criar-curriculo/' ? '0.9' : c.split('/').length <= 3 ? '0.7' : '0.6';

async function writeSitemap(site, pages) {
  const today = new Date().toISOString().slice(0, 10);
  const sitemap =
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    pages
      .map(
        p =>
          `  <url><loc>${site.abs(p.path)}</loc><lastmod>${today}</lastmod><priority>${priority(p.path)}</priority></url>`
      )
      .join('\n') +
    '\n</urlset>\n';
  await write('sitemap.xml', sitemap);
  await write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${site.abs('/sitemap.xml')}\n`);
}

async function writeManifest({ name, url }) {
  await write(
    'manifest.webmanifest',
    JSON.stringify(
      {
        name: name,
        short_name: name,
        description: 'Gerador de currículo gratuito que roda todo no navegador.',
        lang: 'pt-BR',
        start_url: url('/criar-curriculo/'),
        scope: url('/'),
        display: 'standalone',
        background_color: '#fbf8f2',
        theme_color: '#0d6a55',
        icons: [
          { src: url('/icone-192.png'), sizes: '192x192', type: 'image/png' },
          { src: url('/icone-512.png'), sizes: '512x512', type: 'image/png' },
          { src: url('/icone-512.png'), sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      null,
      2
    )
  );
}

async function writeServerFiles(cfg) {
  if (cfg.adsenseClient) {
    const pub = String(cfg.adsenseClient).replace(/^ca-/, '');
    await write('ads.txt', `google.com, ${pub}, DIRECT, f08c47fec0942fa0\n`);
  }
  await write('.nojekyll', '');

  // _headers works on Cloudflare Pages and Netlify (GitHub Pages ignores it): see NOTES.md.
  await write('_headers', headersFile(cfg));
  const securityTxt = securityTxtFile(cfg);
  if (securityTxt) await write('.well-known/security.txt', securityTxt);
}

async function main() {
  const { cfg, notices } = await readConfig();
  const { content, templateTexts } = await readContent();
  const version = await computeVersion(cfg);
  await cleanOutput();

  const site = createSite(cfg, version);
  const { pages, notFound } = buildPages(site, content, templateTexts);
  await writeAssets(version);
  await writeData(content);
  await writePages({ pages, notFound });
  await writeSitemap(site, pages);
  await writeManifest(site);
  await writeServerFiles(cfg);

  const seconds = ((Date.now() - start) / 1000).toFixed(1);
  console.log(
    `Site generated in ${path.relative(root, dist) || '.'}/: ${pages.length} pages + 404 (${content.occupations.length} occupations, ${content.situations.length} situations, ${content.guides.length} guides). ` +
      `basePath "${cfg.basePath || '/'}", version ${version}, ${seconds}s.`
  );
  if (notices.length) {
    const bar = '='.repeat(100);
    console.warn(`\n${bar}\nWARNING (LGPD)\n${notices.map(a => `  - ${a}`).join('\n')}\n${bar}\n`);
  }
}

main().catch(error => {
  console.error(`\nBuild failed: ${error.message}`);
  process.exit(1);
});
