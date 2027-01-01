// Who imports whom in src/js/, so that the page can announce all the modules to the browser at once.
import { readFileSync } from 'node:fs';

const DIR = new URL('../../src/js/', import.meta.url);

const importsOf = name =>
  [...readFileSync(new URL(name, DIR), 'utf8').matchAll(/from\s+['"]\.\/([\w-]+\.js)['"]/g)].map(m => m[1]);

/**
 * Modules the entries pull in, directly or indirectly, without the entries themselves. Entries and output use
 * the published address ("/assets/js/editor.js"). The on-demand import() (docx.js) is left out on purpose.
 */
export function dependenciesOf(entries) {
  const names = entries.map(path => path.split('/').pop());
  const seen = new Set(names);
  for (const name of seen) for (const dependency of importsOf(name)) seen.add(dependency);
  return [...seen].filter(name => !names.includes(name)).map(name => `/assets/js/${name}`);
}
