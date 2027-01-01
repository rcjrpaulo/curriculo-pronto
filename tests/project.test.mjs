// The repository itself: GitHub workflows, dependencies and what must not go into a public repository.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { validateConfig } from '../scripts/lib/config.mjs';
import { createSite } from '../scripts/lib/layout.mjs';
import { dependenciesOf } from '../scripts/lib/modules.mjs';
import { listFiles } from '../scripts/lib/files.mjs';
import { readJson, root } from './_support.mjs';
import { VERSION, defaultConfig, pagesFor } from './_screen.mjs';

test('every GitHub Actions workflow: minimal permission, pinned actions, time limit and no stored credential', () => {
  const dir = path.join(root, '.github/workflows');
  const workflows = readdirSync(dir);
  assert.ok(workflows.includes('ci.yml') && workflows.includes('deploy.yml'));
  for (const name of workflows) {
    const workflow = readFileSync(path.join(dir, name), 'utf8');
    assert.match(workflow, /^permissions:( \{\}|\n {2}contents: read)\n/m, name);
    assert.ok(!/^\s+(pull_request_target|workflow_run):/m.test(workflow), name);
    for (const [, usage] of workflow.matchAll(/uses:\s*(\S+)/g))
      assert.match(usage, /^actions\/[a-z-]+@[0-9a-f]{40}$/, `${name}: ${usage}`);
    const count = fragment => workflow.split(fragment).length - 1;
    assert.equal(count('timeout-minutes:'), count('runs-on:'), `${name}: every job has a time limit`);
    assert.equal(count('persist-credentials: false'), count('actions/checkout@'), name);
  }
});

test('the site has no runtime dependency', () => {
  assert.equal(readJson('package.json').dependencies, undefined);
});

test('no machine path and no access key in the code, in the content or in the documents', async () => {
  const dirs = ['content', 'docs', 'scripts', 'src', 'tests', '.github', '.claude', '.husky'];
  const files = [path.join(root, 'README.md'), path.join(root, 'NOTES.md'), path.join(root, 'AGENTS.md')];
  for (const dir of dirs) files.push(...(await listFiles(path.join(root, dir))));
  const forbidden = [/\/(Users|home)\/[a-z]+\//, /BEGIN [A-Z ]*PRIVATE KEY/, /\bgh[pousr]_[A-Za-z0-9]{30}/];
  for (const file of files.filter(a => !/\.png$/.test(a))) {
    const text = readFileSync(file, 'utf8');
    for (const re of forbidden) assert.ok(!re.test(text), `${path.relative(root, file)}: ${re}`);
  }
});

test('the editor preloads each module it imports, at the same address as the import, and leaves Word for later', () => {
  const { html } = pagesFor().editor();
  const pre = [...html.matchAll(/<link rel="modulepreload" href="([^"]+)">/g)].map(m => m[1]);
  assert.equal(new Set(pre).size, pre.length);
  const { asset } = createSite(defaultConfig, VERSION);
  for (const name of ['editor-core', 'editor-preview', 'render-parts', 'storage', 'model'])
    assert.ok(pre.includes(asset(`/assets/js/${name}.js`)), name);
  assert.ok(
    !pre.some(p => /\/(editor|docx|docx-templates|zip)\.js/.test(p)),
    'the entry and the on-demand module are left out'
  );
  for (const urlPath of dependenciesOf(['/assets/js/editor.js']))
    assert.ok(existsSync(path.join(root, 'src/js', path.basename(urlPath))), urlPath);
});

test('a text page preloads no module', () => {
  assert.ok(!pagesFor().objectives().html.includes('modulepreload'));
});

test('without a contact e-mail: only a notice with everything off; turning on ads or analytics, each on its own, blocks the build', () => {
  const base = { name: 'Site', baseUrl: 'https://exemplo.com', basePath: '', contactEmail: '' };
  const errorsOf = extra => validateConfig({ ...base, ...extra }).errors.length;
  assert.equal(errorsOf({}), 0);
  assert.equal(validateConfig(base).notices.length, 1);
  assert.equal(errorsOf({ adsenseClient: 'ca-pub-0000000000000000' }), 1);
  assert.equal(errorsOf({ ga4Id: 'G-TESTE12345' }), 1);
  assert.equal(errorsOf({ ga4Id: 'G-TESTE12345', contactEmail: 'contato@exemplo.com' }), 0);
});
