// Checks the site generated in dist/:
//   - every internal link, script, stylesheet and image points to a file that exists;
//   - every internal anchor (#id) exists on the target page;
//   - all the internal addresses respect the basePath;
//   - each page has title, description, canonical, <html lang>, CSP and no inline script or style;
//   - titles and descriptions are not repeated; the sitemap lists pages that exist.
//   npm run check
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { listFiles } from './lib/files.mjs';

const root = process.env.CP_ROOT
  ? path.resolve(process.env.CP_ROOT)
  : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); // CP_ROOT: for the tests only
const dist = path.join(root, 'dist');
const cfg = JSON.parse(await readFile(path.join(root, 'site.config.json'), 'utf8'));
const base = String(cfg.basePath || '').replace(/\/$/, '');
const origin = String(cfg.baseUrl || '').replace(/\/$/, '');

const exists = async p => Boolean(await stat(p).catch(() => null));
const errors = [];
const pages = (await listFiles(dist)).filter(f => f.endsWith('.html'));
const idsByFile = new Map();
const headings = new Map();
const descriptions = new Map();
let totalLinks = 0;
let totalExternal = 0;

const htmlOf = new Map();
for (const file of pages) {
  const html = await readFile(file, 'utf8');
  htmlOf.set(file, html);
  idsByFile.set(file, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1])));
}

async function resolvePath(internalUrl) {
  // "/curriculo-pronto/guias/x/" -> dist/guias/x/index.html
  let urlPath = decodeURIComponent(internalUrl.split('#')[0].split('?')[0]);
  if (base) {
    if (urlPath !== base && !urlPath.startsWith(`${base}/`)) return null;
    urlPath = urlPath.slice(base.length) || '/';
  }
  let target = path.join(dist, urlPath);
  if (urlPath.endsWith('/')) target = path.join(target, 'index.html');
  else if ((await stat(target).catch(() => null))?.isDirectory()) return 'no-slash';
  return (await exists(target)) ? target : null;
}

function checkRequirements({ html, rel, title, description }) {
  if (!/<html lang="pt-BR"/.test(html)) errors.push(`${rel}: missing <html lang="pt-BR">`);
  if (!title) errors.push(`${rel}: no <title>`);
  if (!description) errors.push(`${rel}: no meta description`);
  for (const mark of [
    'property="og:title"',
    'property="og:image"',
    'name="twitter:card"',
    'rel="manifest"',
    'rel="icon"',
  ]) {
    if (!html.includes(mark)) errors.push(`${rel}: missing ${mark}`);
  }
  if (!/<h1[\s>]/.test(html)) errors.push(`${rel}: no <h1>`);
  if ((html.match(/<h1[\s>]/g) || []).length > 1) errors.push(`${rel}: more than one <h1>`);
}

/** What must be unique across the site, or match the page address (the 404 is left out). */
function checkSearchEngines({ html, rel, title, description }) {
  if (headings.has(title)) errors.push(`${rel}: repeated title (same as ${headings.get(title)})`);
  headings.set(title, rel);
  if (descriptions.has(description))
    errors.push(`${rel}: repeated description (same as ${descriptions.get(description)})`);
  descriptions.set(description, rel);
  const canonical = /<link rel="canonical" href="([^"]*)"/.exec(html)?.[1] || '';
  const expected = `${origin}${rel.replace(/index\.html$/, '')}`;
  if (canonical !== expected) errors.push(`${rel}: canonical "${canonical}" differs from "${expected}"`);
  if (title.length > 90) errors.push(`${rel}: title with ${title.length} characters (max. 90)`);
  if (description.length < 70 || description.length > 170)
    errors.push(`${rel}: description with ${description.length} characters (70 to 170)`);
}

function checkSecurity({ html, rel }) {
  if (!/<meta http-equiv="Content-Security-Policy" content="[^"]*default-src &#39;self&#39;/.test(html))
    errors.push(`${rel}: no Content-Security-Policy`);
  if (!html.includes('<meta name="referrer" content="strict-origin-when-cross-origin">'))
    errors.push(`${rel}: no meta referrer`);
  for (const m of html.matchAll(/<script\b([^>]*)>/g)) {
    if (!/\ssrc=/.test(m[1]) && !/type="application\/ld\+json"/.test(m[1])) errors.push(`${rel}: inline script`);
  }
  if (/<style[\s>]/.test(html)) errors.push(`${rel}: inline <style>`);
  if (/\sstyle="/.test(html)) errors.push(`${rel}: inline style attribute`);
  if (/\son[a-z]+="/.test(html)) errors.push(`${rel}: inline event handler (on...=)`);
  for (const m of html.matchAll(/<a\b[^>]*href="https?:\/\/[^"]*"[^>]*>/g)) {
    totalExternal++;
    if (!/rel="[^"]*noopener[^"]*noreferrer|rel="[^"]*noreferrer[^"]*noopener/.test(m[0]))
      errors.push(`${rel}: external link without rel="noopener noreferrer": ${m[0].slice(0, 90)}`);
  }
  for (const m of html.matchAll(/<(?:script|link|img|iframe)\b[^>]*(?:src|href)="(https?:)?\/\/[^"]*"/g)) {
    if (/rel="canonical"/.test(m[0])) continue;
    errors.push(`${rel}: asset loaded from another site: ${m[0].slice(0, 100)}`);
  }
}

async function checkTarget({ file, rel }, target) {
  if (/^(https?:|mailto:|tel:|data:)/.test(target)) return;
  totalLinks++;
  if (target === '#') return;
  if (target.startsWith('#')) {
    if (!idsByFile.get(file).has(target.slice(1))) errors.push(`${rel}: anchor ${target} does not exist on the page`);
    return;
  }
  if (!target.startsWith('/')) {
    errors.push(`${rel}: relative address "${target}" (use a path with the basePath)`);
    return;
  }
  const destination = await resolvePath(target);
  if (destination === 'no-slash') errors.push(`${rel}: link to a folder without the trailing slash: ${target}`);
  else if (!destination) errors.push(`${rel}: broken link or outside the basePath: ${target}`);
  else if (target.includes('#') && destination.endsWith('.html')) {
    const anchor = target.split('#')[1];
    if (anchor && !idsByFile.get(destination)?.has(anchor))
      errors.push(`${rel}: anchor #${anchor} does not exist in ${target.split('#')[0]}`);
  }
}

async function checkPage(file) {
  const html = htmlOf.get(file);
  const rel = `/${path.relative(dist, file)}`;
  const page = {
    file,
    html,
    rel,
    title: /<title>([^<]*)<\/title>/.exec(html)?.[1] || '',
    description: /<meta name="description" content="([^"]*)"/.exec(html)?.[1] || '',
  };
  checkRequirements(page);
  if (rel !== '/404.html') checkSearchEngines(page);
  checkSecurity(page);
  for (const m of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) await checkTarget(page, m[1].replace(/&amp;/g, '&'));
}

async function checkSitemap() {
  const sitemap = await readFile(path.join(dist, 'sitemap.xml'), 'utf8');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  for (const loc of locs) {
    if (!loc.startsWith(`${origin}/`)) {
      errors.push(`sitemap: ${loc} outside the baseUrl`);
      continue;
    }
    const destination = path.join(dist, loc.slice(origin.length), 'index.html');
    if (!(await exists(destination))) errors.push(`sitemap: ${loc} does not exist in dist/`);
  }
  if (locs.length !== pages.length - 1)
    errors.push(`sitemap: ${locs.length} addresses for ${pages.length - 1} pages (not counting the 404)`);
  return locs.length;
}

async function checkRequiredFiles() {
  for (const required of [
    'robots.txt',
    'manifest.webmanifest',
    'favicon.svg',
    'og.png',
    '404.html',
    '_headers',
    '.nojekyll',
  ]) {
    if (!(await exists(path.join(dist, required)))) errors.push(`missing ${required} in dist/`);
  }
}

/** CSS: no external addresses. */
async function checkCss() {
  for (const file of (await listFiles(path.join(dist, 'assets'))).filter(f => /\.css$/.test(f))) {
    const css = await readFile(file, 'utf8');
    if (/url\(\s*["']?(https?:)?\/\//.test(css) || /@import/.test(css))
      errors.push(`/${path.relative(dist, file)}: loads an asset from another site`);
  }
}

for (const file of pages) await checkPage(file);
const sitemapAddresses = await checkSitemap();
await checkRequiredFiles();
await checkCss();

if (errors.length) {
  for (const error of errors.slice(0, 80)) console.error(`✗ ${error}`);
  if (errors.length > 80) console.error(`... and ${errors.length - 80} more`);
  console.error(`\n${errors.length} problem(s) in ${pages.length} pages.`);
  process.exit(1);
}
console.log(
  `OK: ${pages.length} HTML pages, ${totalLinks} internal links and assets checked, ${totalExternal} external links with a safe rel, ${sitemapAddresses} addresses in the sitemap, 0 problems.`
);
