// Loads and validates all the content in content/.

import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { splitFrontMatter } from './markdown.mjs';
import { validateArticle } from './validation-article.mjs';
import { validateOccupationSet, validateOccupation } from './validation.mjs';

async function listDir(dir, ext) {
  try {
    return (await readdir(dir)).filter(f => f.endsWith(ext) && !f.startsWith('_')).sort();
  } catch {
    return [];
  }
}

async function loadArticles(dir, type) {
  const articles = [];
  for (const file of await listDir(dir, '.md')) {
    const source = await readFile(path.join(dir, file), 'utf8');
    const slug = file.replace(/\.md$/, '');
    try {
      const { meta, body } = splitFrontMatter(source);
      articles.push({ type, slug, file: `${path.basename(dir)}/${file}`, meta, body });
    } catch (e) {
      articles.push({
        type,
        slug,
        file: `${path.basename(dir)}/${file}`,
        meta: {},
        body: '',
        readError: e.message,
      });
    }
  }
  articles.sort((a, b) => (a.meta.order ?? 999) - (b.meta.order ?? 999) || a.slug.localeCompare(b.slug));
  return articles;
}

export async function loadContent(root) {
  const dir = path.join(root, 'content');
  const areas = JSON.parse(await readFile(path.join(dir, 'areas.json'), 'utf8'));
  const occupations = [];
  const readErrors = [];
  for (const file of await listDir(path.join(dir, 'occupations'), '.json')) {
    try {
      const obj = JSON.parse(await readFile(path.join(dir, 'occupations', file), 'utf8'));
      obj.__file = file;
      occupations.push(obj);
    } catch (e) {
      readErrors.push(`occupations/${file}: invalid JSON: ${e.message}`);
    }
  }
  occupations.sort((a, b) => String(a.occupation).localeCompare(String(b.occupation), 'pt-BR'));
  const situations = await loadArticles(path.join(dir, 'situations'), 'situation');
  const guides = await loadArticles(path.join(dir, 'guides'), 'guide');
  const pages = await loadArticles(path.join(dir, 'pages'), 'page');
  return { areas, occupations, situations, guides, pages, readErrors };
}

export function validateAll(content) {
  const errors = [...content.readErrors];
  const areas = new Set(content.areas.map(a => a.slug));
  const occupationSlugs = new Set(content.occupations.map(p => p.slug));

  for (const a of content.areas) {
    for (const k of ['slug', 'name', 'shortName', 'intro']) {
      if (typeof a[k] !== 'string' || !a[k].trim()) errors.push(`areas.json: area without "${k}"`);
    }
  }
  for (const occupation of content.occupations) {
    const { __file, ...obj } = occupation;
    const list = validateOccupation(obj, {
      fileSlug: __file.replace(/\.json$/, ''),
      areas,
      existingSlugs: occupationSlugs,
    });
    errors.push(...list.map(e => `occupations/${__file}: ${e}`));
  }
  errors.push(...validateOccupationSet(content.occupations));
  for (const area of areas) {
    if (content.occupations.length >= 10 && !content.occupations.some(p => p.area === area)) {
      errors.push(`areas.json: the area "${area}" has no occupation`);
    }
  }

  const ctx = { occupationSlugs };
  for (const article of [...content.situations, ...content.guides, ...content.pages])
    errors.push(...validateArticle(article, ctx));

  const rootSlugs = new Map();
  for (const s of content.situations) rootSlugs.set(s.slug, s.file);
  for (const p of content.occupations) {
    const url = `curriculo-de-${p.slug}`;
    if (rootSlugs.has(url))
      errors.push(`occupations/${p.slug}.json: the URL /${url}/ collides with ${rootSlugs.get(url)}`);
  }
  return errors;
}
