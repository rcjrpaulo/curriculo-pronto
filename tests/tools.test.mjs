// The screens of the letter and message generators.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RESUMES_KEY } from '../src/js/storage.js';
import { PAYLOADS } from './_support.mjs';
import { openPage, pagesFor } from './_screen.mjs';

const pages = pagesFor();
const letter = pages.letter().html;
const email = pages.email().html;

const open = async (t, html, o = {}) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: new Date(2026, 11, 30, 12) });
  const p = await openPage(t, { html, scripts: ['tools'], ...o });
  return Object.assign(p, { pass: ms => t.mock.timers.tick(ms), body: () => p.$('#output-body').value });
};
const resumeWith = personal => JSON.stringify({ active: 'c1', docs: { c1: { resume: { personal } } } });

test('letter: the text changes while the person types and the fields are stored', async t => {
  const p = await open(t, letter);
  assert.match(p.body(), /30 de dezembro de 2026/);
  p.type('#f-position', 'caixa');
  p.type('#f-tone', 'direct', 'change');
  assert.match(p.body(), /Tenho interesse na vaga de caixa\./);
  assert.match(p.body(), /^Olá\.$/m);
  const saved = p.saved('curriculo-pronto:letter:v2');
  assert.deepEqual([saved.position, saved.tone], ['caixa', 'direct']);
  assert.ok(p.fire(p.$('form'), 'submit').defaultPrevented);
});

test('letter: comes back with what was typed and reuses name and contact from the résumé', async t => {
  const p = await open(t, letter, {
    saved: {
      'curriculo-pronto:letter:v2': JSON.stringify({
        name: 'Ana',
        tone: 'direct',
        situation: 'made-up',
        company: 'x'.repeat(3000),
        strength1: 7,
      }),
      [RESUMES_KEY]: resumeWith({
        name: 'Outra',
        phone: '(81) 90000-0000',
        email: 'ana@exemplo.com',
        city: 'Recife, PE (Boa Viagem)',
        jobTitle: 'Caixa',
      }),
    },
  });
  const v = id => p.$(`#f-${id}`).value;
  assert.deepEqual(['name', 'phone', 'email', 'city', 'position', 'tone', 'strength1'].map(v), [
    'Ana',
    '(81) 90000-0000',
    'ana@exemplo.com',
    'Recife',
    'Caixa',
    'direct',
    '',
  ]);
  assert.equal(v('situation'), 'experienced', 'an option that does not exist is ignored');
  assert.equal(v('company').length, 2000);
});

test('tampered or broken stored data does not bring the screen down nor become HTML', async t => {
  const cases = ['{quebrado', '[]', '"texto"', 'null', '7', JSON.stringify({ name: PAYLOADS[0], __proto__: { x: 1 } })];
  for (const saved of cases) {
    const p = await open(t, letter, { saved: { 'curriculo-pronto:letter:v2': saved, [RESUMES_KEY]: saved } });
    assert.match(p.body(), /Atenciosamente,/, saved);
    assert.equal(p.$('img[onerror]'), null);
    t.mock.timers.reset();
  }
  for (const state of [
    { active: 'x', docs: {} },
    { docs: { undefined: {} } },
    { active: 'c1', docs: { c1: { resume: {} } } },
    JSON.parse(resumeWith({})),
  ]) {
    const p = await open(t, letter, { saved: { [RESUMES_KEY]: JSON.stringify(state) } });
    assert.equal(p.$('#f-name').value, '');
    t.mock.timers.reset();
  }
});

test('without access to the storage the generator works, it just does not remember', async t => {
  const p = await open(t, letter, { noAccess: true });
  p.type('#f-name', 'Ana');
  assert.match(p.body(), /Ana$/);
  p.click('[data-clear]');
  assert.equal(p.$('#f-name').value, '');
});

test('letter: copy, download .txt, print and clear', async t => {
  const p = await open(t, letter, { clipboard: 'ok' });
  p.type('#f-name', 'Ana');
  p.type('#f-tone', 'direct');
  p.click('[data-copy-output]');
  await p.settle();
  assert.deepEqual(p.calls.copied, [p.body()]);
  assert.equal(p.text('[data-copy-output]'), 'Copiado');
  p.pass(1600);
  assert.equal(p.text('[data-copy-output]'), 'Copiar carta');
  p.click('[data-download-txt]');
  const [{ name, blob }] = p.calls.downloads;
  assert.equal(name, 'carta-de-apresentacao.txt');
  assert.equal(await blob.text(), p.body());
  p.pass(2000);
  assert.equal(p.calls.revoked.length, 1);
  p.$('#output-body').value = '<b>editada</b>';
  p.click('[data-print]');
  p.click('[data-print]');
  assert.equal(p.calls.prints, 2);
  assert.equal(p.$$('#letter-print').length, 1);
  assert.equal(p.$('#letter-print').textContent, '<b>editada</b>');
  p.click('[data-clear]');
  assert.deepEqual([p.$('#f-name').value, p.$('#f-tone').value], ['', 'formal']);
  assert.equal(p.saved('curriculo-pronto:letter:v2'), null);
  p.click('h1');
});

test('copying in a browser without a clipboard uses the old way', async t => {
  const p = await open(t, letter);
  p.click('[data-copy-output]');
  await p.settle();
  assert.deepEqual(p.calls.commands, [['copy', p.body()]]);
  assert.equal(p.text('[data-copy-output]'), 'Copiado');
});

test('message: each type shows only the fields it uses', async t => {
  const p = await open(t, email);
  const visible = () =>
    ['referredBy', 'sentDate', 'introduction', 'code'].filter(g => !p.$(`[data-group="${g}"]`).hidden);
  assert.deepEqual(visible(), ['introduction', 'code']);
  p.type('#f-type', 'referral', 'change');
  assert.deepEqual(visible(), ['referredBy', 'introduction']);
  p.type('#f-type', 'follow-up', 'change');
  assert.deepEqual(visible(), ['sentDate']);
});

test('message: e-mail and WhatsApp links with the right destination, which is not stored', async t => {
  const p = await open(t, email);
  const link = which => p.$(`[data-open-${which}]`);
  p.type('#f-position', 'caixa');
  p.type('#f-recipientContact', 'vagas@exemplo.com');
  assert.match(link('email').href, /^mailto:vagas@exemplo\.com\?subject=Curr/);
  assert.match(link('whatsapp').href, /^https:\/\/wa\.me\/\?text=/);
  assert.ok(link('whatsapp').hidden && !link('email').hidden);
  p.type('#f-channel', 'whatsapp', 'change');
  p.type('#f-recipientContact', '(81) 90000-0000');
  assert.match(link('whatsapp').href, /^https:\/\/wa\.me\/5581900000000\?text=/);
  assert.match(link('email').href, /^mailto:\?/);
  assert.ok(!link('whatsapp').hidden && link('email').hidden && p.$('[data-subject-block]').hidden);
  assert.ok(!('recipientContact' in p.saved('curriculo-pronto:message:v2')));
});

test('message: what the person edits by hand goes to the links', async t => {
  const p = await open(t, email);
  p.type('#output-subject', 'Meu assunto');
  p.type('#output-body', 'a&b=c\n<script>');
  assert.ok(p.$('[data-open-email]').href.endsWith('?subject=Meu%20assunto&body=a%26b%3Dc%0A%3Cscript%3E'));
  p.fire(p.$('form'), 'input');
  p.fire(p.$('form'), 'change');
  assert.equal(p.body(), 'a&b=c\n<script>', 'an event from outside the fields does not rebuild the text');
});

test('simplest page: a generator without the buttons and without a subject still builds the text', async t => {
  const p = await open(
    t,
    '<form data-tool="message"><select data-field="type"><option value="reply">r</option></select><input data-field="position"></form><textarea id="output-body"></textarea><a data-open-email></a>'
  );
  p.type('[data-field="position"]', 'caixa');
  assert.match(p.body(), /a vaga de caixa/);
  assert.match(p.$('[data-open-email]').href, /^mailto:\?subject=&body=/);
  assert.ok(p.fire(p.$('form'), 'submit').defaultPrevented);
});

test('page without a generator: the script does nothing', async t => {
  const p = await open(t, '<main></main>');
  assert.equal(p.document.documentElement.dataset.toolReady, undefined);
});
