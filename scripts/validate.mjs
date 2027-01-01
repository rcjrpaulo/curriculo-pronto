// Validates the content files.
//   npm run validate                         -> validates everything (it is what the build and the CI use)
//   node scripts/validate.mjs content/occupations/vendedor.json [other.json ...]
//                                             -> validates only the given files (useful while writing)

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadContent, validateAll } from './lib/content.mjs';
import { validateOccupation } from './lib/validation.mjs';

const root = process.env.CP_ROOT
  ? path.resolve(process.env.CP_ROOT)
  : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); // CP_ROOT: for the tests only
const files = process.argv.slice(2).filter(a => !a.startsWith('--'));

async function main() {
  if (files.length > 0) {
    const areas = JSON.parse(await readFile(path.join(root, 'content/areas.json'), 'utf8'));
    let failures = 0;
    for (const file of files) {
      const fullPath = path.resolve(file);
      let obj;
      try {
        obj = JSON.parse(await readFile(fullPath, 'utf8'));
      } catch (e) {
        console.error(`✗ ${file}\n    invalid JSON: ${e.message}`);
        failures++;
        continue;
      }
      const errors = validateOccupation(obj, {
        fileSlug: path.basename(fullPath, '.json'),
        areas: new Set(areas.map(a => a.slug)),
        existingSlugs: null,
      });
      if (errors.length) {
        failures++;
        console.error(`✗ ${file}`);
        for (const e of errors) console.error(`    ${e}`);
      } else {
        console.log(`✓ ${file}`);
      }
    }
    if (failures) process.exit(1);
    console.log('\nValid files. Run "npm run validate" at the end to check the references between files.');
    return;
  }

  const content = await loadContent(root);
  const errors = validateAll(content);
  if (errors.length) {
    for (const e of errors) console.error(`✗ ${e}`);
    console.error(`\n${errors.length} content problem(s).`);
    process.exit(1);
  }
  console.log(
    `Valid content: ${content.occupations.length} occupations, ${content.situations.length} situations, ${content.guides.length} guides, ${content.areas.length} areas.`
  );
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
