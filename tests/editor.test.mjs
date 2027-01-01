// The editor screen, the way a person uses it: fill in, switch templates, download, store and recover.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RESUMES_KEY, exportFile } from '../src/js/storage.js';
import { SECTIONS } from '../src/js/editor-fields.js';
import { TEMPLATES, newDocument } from '../src/js/model.js';
import { DOCX_TYPE } from '../src/js/docx.js';
import { readZip } from '../src/js/zip.js';
import { PAYLOADS, salesDoc } from './_support.mjs';
import { openPage, blockedStorage, pagesFor } from './_screen.mjs';

const { html } = pagesFor().editor();
const OCCUPATION = 'curriculo-pronto:occupation';
const PNG = 'data:image/png;base64,iVBORw0KGgo=';

/** State stored with these documents; the first one is open. */
function saveDraft(...docs) {
  const ready = docs.map(d => newDocument({ ...d, updatedAt: '2026-12-30T12:00:00.000Z' }));
  return {
    [RESUMES_KEY]: JSON.stringify({
      version: 2,
      active: ready[0].id,
      order: ready.map(d => d.id),
      docs: Object.fromEntries(ready.map(d => [d.id, d])),
    }),
  };
}

async function editor(t, o = {}) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: new Date('2026-12-30T12:00:00Z') });
  const p = await openPage(t, { html, scripts: ['editor'], ...o });
  p.frame();
  const action = (name, rest = '') => p.click(`[data-action="${name}"]${rest}`);
  return Object.assign(p, {
    action,
    pass: ms => t.mock.timers.tick(ms),
    open: section => action('open-section', `[data-section="${section}"]`),
    state: () => p.saved(RESUMES_KEY),
    current() {
      const e = p.saved(RESUMES_KEY);
      return e.docs[e.active];
    },
    notice: () => p.text('#notice'),
    /** Repeats the last "Desfazer" (undo) choice of the notice. */
    undo: () => action('undo'),
  });
}

test('first visit: blank form, invitation to start and one résumé already stored', async t => {
  const p = await editor(t);
  assert.equal(p.document.documentElement.dataset.editorReady, '1');
  assert.ok(p.$('#start'));
  assert.deepEqual(
    p.$$('.sec').map(s => s.dataset.section),
    SECTIONS.map(s => s.id)
  );
  assert.equal(p.$('.sec--open').id, 'sec-personal');
  assert.equal(p.text('#save-status'), 'Salvo neste aparelho');
  assert.equal(p.state().order.length, 1);
  assert.match(p.text('#notice-summary'), /^Preencha o currículo e volte aqui/);
  assert.deepEqual(p.calls.fetches, [], 'nothing is fetched before the person asks for it');
});

test('typing shows up in the preview, counts in the section summary and is saved after a pause', async t => {
  const p = await editor(t);
  p.type('#c-personal-name', 'Maria Souza');
  assert.equal(p.text('#save-status'), 'Salvando...');
  assert.equal(p.$('#start'), null, 'the invitation goes away when there is content');
  assert.equal(p.text('[data-status="personal"]'), '1 de 4');
  p.frame();
  assert.match(p.text('#sheet'), /Maria Souza/);
  assert.match(p.text('#print-area'), /Maria Souza/);
  assert.equal(p.current().resume.personal.name, '');
  p.pass(350);
  assert.equal(p.current().resume.personal.name, 'Maria Souza');
  assert.equal(p.text('#save-status'), 'Salvo neste aparelho');
  p.type('#c-personal-phone', '11912345678');
  assert.equal(p.$('#c-personal-phone').value, '(11) 91234-5678');
  p.type('#c-personal-email', 'maria@exemplo.com');
  p.type('#c-personal-city', 'Recife, PE');
  assert.equal(p.text('[data-status="personal"]'), '✓');
});

test('the mask does not get in the way of someone fixing the middle of the number', async t => {
  const p = await editor(t);
  const field = p.$('#c-personal-phone');
  field.value = '11912345678';
  field.setSelectionRange(3, 3);
  p.fire(field, 'input');
  assert.equal(field.value, '11912345678');
  p.type('#c-personal-phone', '+55 11 91234-5678');
  assert.equal(field.value, '+55 11 91234-5678', 'outside the Brazilian pattern it is left as is');
});

test('closing the page or switching apps while typing loses nothing', async t => {
  const p = await editor(t);
  p.fire(p.win, 'pagehide');
  p.type('#c-personal-name', 'Ana');
  p.fire(p.win, 'pagehide');
  assert.equal(p.current().resume.personal.name, 'Ana');
  p.type('#c-personal-name', 'Ana Lima');
  p.fire(p.document, 'visibilitychange');
  assert.equal(p.current().resume.personal.name, 'Ana', 'the page is still visible');
  Object.defineProperty(p.document, 'visibilityState', { configurable: true, value: 'hidden' });
  p.fire(p.document, 'visibilitychange');
  assert.equal(p.current().resume.personal.name, 'Ana Lima');
});

for (const [testCase, options] of [
  ['refuses to write', { storage: blockedStorage() }],
  ['denies even the access to localStorage', { noAccess: true }],
]) {
  test(`browser that ${testCase}: the editor works and warns that it did not save`, async t => {
    const p = await editor(t, options);
    assert.equal(p.document.documentElement.dataset.editorReady, '1');
    assert.equal(p.text('#save-status'), 'Não foi possível salvar');
    assert.match(p.$('#save-status').title, /Exporte o arquivo \.json/);
    p.type('#c-personal-name', 'Ana');
    p.frame();
    assert.match(p.text('#sheet'), /Ana/);
    p.action('open-ready-example');
    await p.settle();
    p.type('#examples-occupation', 'vendedor');
    assert.match(p.text('#examples-list'), /Vendedor/);
    p.action('open-resumes');
    p.action('delete-all');
    p.click('#confirm-yes');
    assert.equal(p.$('#c-personal-name').value, '');
  });
}

test('sections: open, close and move on to the next one with the focus on the first field', async t => {
  const p = await editor(t);
  p.open('personal');
  assert.equal(p.$('.sec--open'), null, 'tapping the open section closes it');
  p.open('personal');
  p.action('open-section', '[data-section="objective"][data-scroll]');
  assert.equal(p.$('.sec--open').id, 'sec-objective');
  assert.deepEqual(p.calls.scrolls, ['sec-objective']);
  assert.equal(p.document.activeElement.id, 'c-objective');
  p.open('additional');
  p.action('go-to-tab', '[data-tab="preview"]');
  assert.equal(p.$('#app-body').dataset.tab, 'preview');
});

test('on mobile, moving on to the next section does not open the keyboard by itself', async t => {
  const p = await editor(t, { width: 390 });
  p.action('open-section', '[data-section="objective"][data-scroll]');
  assert.equal(p.document.activeElement, p.document.body);
});

test('the character count warns when it goes over the recommended limit', async t => {
  const p = await editor(t);
  p.open('objective');
  assert.equal(p.text('[data-count="objective"]'), '');
  p.type('#c-objective', 'a'.repeat(300));
  assert.equal(p.text('[data-count="objective"]'), '300/300');
  assert.ok(!p.$('[data-count="objective"]').classList.contains('count--over'));
  p.type('#c-objective', 'a'.repeat(301));
  assert.ok(p.$('[data-count="objective"]').classList.contains('count--over'));
  assert.equal(p.text('[data-status="objective"]'), '✓');
});

test('experiences: add, automatic title, date with a slash and "trabalho aqui atualmente" (I currently work here)', async t => {
  const p = await editor(t);
  p.open('experiences');
  assert.match(p.text('[data-action="add"]'), /Adicionar uma experiência/);
  p.action('add', '[data-list="experiences"]');
  assert.equal(p.document.activeElement.id, 'c-experiences-0-jobTitle');
  assert.match(p.text('[data-action="add"]'), /Adicionar outra experiência/);
  const title = '[data-item-title="experiences.0"]';
  assert.equal(p.text(title), 'Nova experiência');
  p.type('#c-experiences-0-jobTitle', 'Caixa');
  assert.equal(p.text(title), 'Caixa');
  p.type('#c-experiences-0-jobTitle', '');
  assert.equal(p.text(title), 'Caixa', 'deleting everything keeps the last title');
  p.type('#c-experiences-0-end', '032024');
  assert.equal(p.$('#c-experiences-0-end').value, '03/2024');
  p.type('#c-experiences-0-current', true);
  assert.ok(p.$('#c-experiences-0-end').closest('.field').hidden);
  p.pass(350);
  assert.deepEqual([p.current().resume.experiences[0].current, p.current().resume.experiences[0].end], [true, '']);
  p.open('personal');
  p.open('experiences');
  assert.ok(p.$('#c-experiences-0-current').checked);
  assert.ok(p.$('#c-experiences-0-end').closest('.field').hidden, 'still hidden when reopened');
  p.type('#c-experiences-0-current', false);
  assert.ok(!p.$('#c-experiences-0-end').closest('.field').hidden);
  assert.equal(p.text('[data-status="experiences"]'), '1');
});

test('a new course and a new language use the masculine article', async t => {
  const p = await editor(t);
  for (const [section, newLabel, button] of [
    ['courses', 'Novo curso', 'um curso'],
    ['languages', 'Novo idioma', 'um idioma'],
    ['education', 'Nova formação', 'uma formação'],
  ]) {
    p.open(section);
    assert.ok(p.text('[data-action="add"]').endsWith(button), section);
    p.action('add');
    assert.equal(p.text(`[data-item-title="${section}.0"]`), newLabel);
  }
  p.open('languages');
  p.type('#c-languages-0-language', 'Inglês');
  p.type('#c-languages-0-level', 'Avançado');
  assert.equal(p.text('[data-item-title="languages.0"]'), 'Inglês · Avançado');
  p.pass(350);
  assert.deepEqual(p.current().resume.languages, [{ language: 'Inglês', level: 'Avançado' }]);
});

test('reorder and remove items, with "Desfazer" (undo)', async t => {
  const courses = ['A', 'B', 'C'].map(name => ({ name }));
  const p = await editor(t, { saved: saveDraft({ resume: { courses } }) });
  const order = () =>
    p
      .$$('.item__title')
      .map(x => x.textContent)
      .join('');
  p.open('courses');
  p.action('move-down', '[data-i="0"]');
  assert.equal(order(), 'BAC');
  assert.equal(p.document.activeElement.dataset.i, '1', 'the focus follows the item');
  p.action('move-down', '[data-i="1"]');
  assert.equal(order(), 'BCA');
  assert.equal(
    p.document.activeElement.dataset.action,
    'move-up',
    'at the end of the list, the focus goes to the button that still works'
  );
  p.action('move-up', '[data-i="2"]');
  assert.equal(order(), 'BAC');
  const first = p.$('[data-action="move-up"][data-i="0"]');
  first.disabled = false;
  p.click(first);
  assert.equal(order(), 'BAC', 'the first one does not move up any further');
  p.action('remove', '[data-i="1"]');
  assert.equal(order(), 'BC');
  assert.match(p.notice(), /Item removido\./);
  p.undo();
  p.open('personal');
  p.open('courses');
  assert.equal(order(), 'BAC');
  assert.ok(p.$('#notice').hidden);
  // after 8 seconds the notice goes away and so does the chance to undo
  p.action('remove', '[data-i="0"]');
  p.pass(8000);
  assert.ok(p.$('#notice').hidden);
  p.undo();
  assert.equal(order(), 'AC');
});

test('skills: by button, Enter, comma and suggestion, without repeating and up to 40', async t => {
  const p = await editor(t);
  const skills = () => p.$$('.tags li span').map(x => x.textContent);
  p.open('skills');
  p.$('#new-skill').value = ' Excel ; Word,excel\n ';
  p.action('skill-add');
  assert.deepEqual(skills(), ['Excel', 'Word']);
  assert.equal(p.document.activeElement.id, 'new-skill');
  assert.ok(!p.$('.chip[data-text="Excel"]'), 'what is already in leaves the suggestions');
  p.$('#new-skill').value = 'Caixa';
  assert.ok(p.fire(p.$('#new-skill'), 'keydown', { key: 'Enter' }).defaultPrevented);
  p.$('#new-skill').value = 'Vendas';
  p.fire(p.$('#new-skill'), 'keydown', { key: 'a' });
  assert.deepEqual(skills(), ['Excel', 'Word', 'Caixa']);
  p.fire(p.$('#new-skill'), 'keydown', { key: ',' });
  p.$('#new-skill').value = ' , ';
  p.action('skill-add');
  p.action('skill-suggestion', '[data-text="Digitação"]');
  assert.deepEqual(skills(), ['Excel', 'Word', 'Caixa', 'Vendas', 'Digitação']);
  p.action('skill-left', '[data-i="1"]');
  assert.deepEqual(skills().slice(0, 2), ['Word', 'Excel']);
  p.action('skill-remove', '[data-i="0"]');
  assert.equal(skills()[0], 'Excel');
  assert.match(p.notice(), /Habilidade removida/);
  p.$('#new-skill').value = Array.from({ length: 60 }, (_, i) => `h${i}`).join(',');
  p.action('skill-add');
  assert.equal(skills().length, 40);
  p.$('#new-skill').value = 'x'.repeat(200);
  p.action('skill-remove', '[data-i="0"]');
  p.$('#new-skill').value = 'x'.repeat(200);
  p.action('skill-add');
  assert.equal(skills().at(-1).length, 80);
});

test('with all the suggestions used, the suggestion box goes away', async t => {
  const { COMMON_SKILLS } = await import('../src/js/editor-fields.js');
  const p = await editor(t, { saved: saveDraft({ resume: { skills: COMMON_SKILLS } }) });
  p.open('skills');
  assert.equal(p.$('.quick'), null);
});

test('additional information: inserting a ready-made line keeps what was already written', async t => {
  const p = await editor(t);
  p.open('additional');
  p.action('insert-line', '[data-text="CNH categoria B"]');
  assert.equal(p.$('#c-additional').value, 'CNH categoria B');
  p.action('insert-line', '[data-text="Trabalho voluntário em "]');
  assert.equal(p.$('#c-additional').value, 'CNH categoria B\nTrabalho voluntário em ');
  assert.equal(p.document.activeElement.id, 'c-additional');
  assert.equal(p.$('#c-additional').selectionStart, p.$('#c-additional').value.length);
});

test('template and color: the preview changes, the choice is saved and a tampered value is ignored', async t => {
  const p = await editor(t, { saved: saveDraft(salesDoc({ template: 'classico', color: '#123abc' })) });
  assert.ok(p.$('.color-option--custom').classList.contains('color-option--active'), 'color outside the palette');
  assert.equal(p.$('.color-option--custom').style.getPropertyValue('--swatch'), '#123abc');
  for (const m of TEMPLATES) {
    p.action('template', `[data-template="${m.id}"]`);
    p.frame();
    assert.ok(p.$(`#sheet .cv--${m.id}`), m.id);
  }
  p.$('[data-action="template"]').dataset.template = 'made-up';
  p.action('template', '[data-template="made-up"]');
  p.$('[data-action="color"]').dataset.color = 'red;background:url(//mau.invalid)';
  p.click('[data-action="color"]');
  const color = p.$$('[data-action="color"]')[2].dataset.color;
  p.action('color', `[data-color="${color}"]`);
  p.pass(350);
  assert.deepEqual([p.current().template, p.current().color], [TEMPLATES.at(-1).id, color]);
  p.type('#custom-color', '#00ff00');
  assert.ok(p.$('.color-option--custom').classList.contains('color-option--active'));
  assert.equal(p.$$('.color-option--active').length, 1);
  p.pass(350);
  assert.equal(p.current().color, '#00ff00');
});

test('photo: cropped to a square on the device itself, replaced and removed', async t => {
  const p = await editor(t, {
    saved: saveDraft(salesDoc({ template: 'moderno' })),
    image: { width: 800, height: 1000 },
  });
  let opened = 0;
  p.$('#photo-file').click = () => opened++;
  p.action('photo-choose');
  assert.equal(opened, 1);
  await p.chooseFile('#photo-file', null);
  assert.equal(p.calls.urls.length, 0, 'canceling does nothing');
  await p.chooseFile('#photo-file', new File(['x'], 'eu.jpg', { type: 'image/jpeg' }));
  // 800x1000: an 800 square, starting at 30% of the leftover (200 x 0.3 = 60), reduced to 400
  assert.deepEqual(p.calls.crops, [[0, 60, 800, 800, 0, 0, 400, 400]]);
  assert.deepEqual(p.calls.revoked, [p.calls.urls[0].url]);
  assert.match(p.notice(), /Foto adicionada\. Ela fica só neste aparelho\./);
  p.pass(350);
  assert.match(p.current().photo, /^data:image\/jpeg;base64,/);
  p.action('template', '[data-template="classico"]');
  assert.match(p.text('#photo-area'), /O modelo .+ não mostra foto\./);
  await p.chooseFile('#photo-file', new File(['x'], 'eu.jpg', { type: 'image/jpeg' }));
  assert.match(p.notice(), /Foto guardada, mas o modelo .+ não mostra foto/);
  p.action('photo-remove');
  p.pass(350);
  assert.equal(p.current().photo, '');
  assert.match(p.text('#photo-area'), /Adicionar foto/);
});

test('photo: a file that is not an image or is corrupted gives a clear notice', async t => {
  const p = await editor(t, { image: { broken: true } });
  await p.chooseFile('#photo-file', new File(['x'], 'x.html', { type: 'text/html' }));
  assert.match(p.notice(), /Escolha um arquivo de imagem/);
  await p.chooseFile('#photo-file', new File(['x'], 'x.png', { type: 'image/png' }));
  assert.match(p.notice(), /Não consegui abrir essa imagem/);
  assert.equal(p.calls.revoked.length, 1);
  assert.equal(p.current().photo, '');
});

test('preview: scales to the width, marks the breaks and warns when it goes over two pages', async t => {
  const px = mm => (mm * 96) / 25.4;
  // 20 px margin at the top and at the bottom; content of 2.5 usable pages
  const height = 40 + (px(297) - 40) * 2.5;
  const p = await editor(t, {
    saved: saveDraft(salesDoc()),
    metrics: { width: px(210) / 2, height, margin: { cv: '20px' } },
  });
  assert.equal(p.$('#sheet').style.getPropertyValue('--scale'), '0.5');
  assert.equal(p.$('#sheet').dataset.pages, '2.5');
  assert.equal(p.text('#page-info'), 'Cerca de 3 páginas');
  assert.ok(p.$('#page-info').classList.contains('alert'));
  assert.deepEqual(
    p.$$('.page-break').map(q => q.textContent),
    ['página 2', 'página 3']
  );
  p.open('objective');
  p.type('#c-objective', 'Vendas');
  p.frame();
  assert.equal(p.$$('.page-break').length, 2, 'the marks do not pile up');
  assert.deepEqual(p.observed(), ['sheet-frame']);
  p.metrics.height = 500;
  p.resize();
  assert.equal(p.text('#page-info'), '1 página');
  assert.equal(p.$$('.page-break').length, 0);
});

test('preview: margin on the template body and a browser without ResizeObserver', async t => {
  const p = await editor(t, {
    noResizeObserver: true,
    saved: saveDraft(salesDoc({ template: 'moderno' })),
    metrics: { width: 400, height: 3000, margin: { 'cv-body': '20px' } },
  });
  // (3000 − 40) ÷ (1122.52 − 40) = 2.73
  assert.equal(p.$('#sheet').dataset.pages, '2.73');
  p.metrics.height = 100;
  p.resize();
  assert.equal(p.$('#sheet').dataset.pages, '1');
  p.$('#sheet').innerHTML = '';
  p.resize();
  assert.equal(p.$('#sheet').dataset.pages, '1', 'without a résumé on the sheet there is nothing to measure');
});

test('checker: reports, leads to the field and recognizes a clean résumé', async t => {
  const p = await editor(t, { saved: saveDraft(salesDoc()) });
  assert.match(p.text('#notice-summary'), /^Nenhum problema encontrado/);
  assert.ok(p.$('[data-notice-counter]').hidden);
  p.type('#c-personal-email', 'errado');
  p.frame();
  assert.equal(p.text('#notice-summary').split('.')[0], '1 para corrigir');
  assert.equal(p.text('[data-notice-counter]'), '1');
  p.open('experiences');
  p.type('#c-experiences-0-start', '');
  p.type('#c-experiences-0-description', '');
  p.frame();
  const levels = p.$$('.notice-item__level').map(x => x.textContent);
  assert.deepEqual(levels, [...levels].sort(), 'what must be fixed comes first');
  assert.ok(levels.includes('Corrigir') && levels.includes('Pode melhorar'), levels.join());
  assert.match(p.text('#notice-summary'), /para corrigir e \d+ que pode/);
  p.action('go-to-field', '[data-section="personal"]');
  assert.equal(p.$('.sec--open').id, 'sec-personal');
  assert.equal(p.document.activeElement.id, 'c-personal-name');
  p.action('go-to-field', '[data-section="experiences"][data-index="0"]');
  assert.equal(p.document.activeElement.id, 'c-experiences-0-jobTitle');
  assert.equal(p.$('#app-body').dataset.tab, 'form');
});

test('checker: one or several points to improve, and a shortcut to switch templates', async t => {
  const doc = salesDoc({ template: 'executivo' });
  doc.resume.experiences = [];
  const p = await editor(t, { saved: saveDraft(doc) });
  assert.match(p.text('#notice-summary'), /^1 que pode melhorar\./);
  p.open('summary');
  p.type(
    '#c-summary',
    'TRABALHEI EM LOJAS E ESCRITÓRIOS DE VÁRIAS CIDADES, SEMPRE COM ATENDIMENTO AO PÚBLICO E VENDAS'
  );
  p.frame();
  assert.match(p.text('#notice-summary'), /^[2-9] que podem melhorar\./);
  p.click('.notice-item [data-tab="preview"]');
  assert.equal(p.$('#app-body').dataset.tab, 'preview');
});

test('the mobile tabs work with touch and with the arrow keys', async t => {
  const p = await editor(t, { metrics: { width: 400, height: 500 } });
  const tab = () => p.$('[aria-selected="true"]').id;
  p.click('#tab-preview');
  p.frame();
  assert.equal(tab(), 'tab-preview');
  assert.equal(p.$('#tab-form').tabIndex, -1);
  p.fire(p.$('#tab-preview'), 'keydown', { key: 'ArrowRight' });
  assert.equal(tab(), 'tab-check');
  assert.equal(p.document.activeElement.id, 'tab-check');
  p.fire(p.$('#tab-check'), 'keydown', { key: 'ArrowRight' });
  assert.equal(tab(), 'tab-form');
  p.fire(p.$('#tab-form'), 'keydown', { key: 'ArrowLeft' });
  assert.equal(tab(), 'tab-check');
  p.fire(p.$('#tab-check'), 'keydown', { key: 'Home' });
  assert.equal(tab(), 'tab-check');
});

test("download PDF: saves first, uses the person's name in the file and restores the page title", async t => {
  const p = await editor(t, { saved: saveDraft(salesDoc()) });
  const title = p.document.title;
  p.type('#c-personal-name', 'Ana Lima');
  p.action('download-pdf');
  assert.equal(p.current().resume.personal.name, 'Ana Lima');
  assert.equal(p.calls.prints, 0);
  p.pass(60);
  assert.equal(p.calls.prints, 1);
  assert.match(p.document.title, /Ana.Lima/);
  assert.match(p.text('#print-area'), /Ana Lima/);
  assert.ok(!p.$('#pdf-help').hidden);
  p.fire(p.win, 'afterprint');
  assert.equal(p.document.title, title);
  p.action('download-pdf');
  p.fire(p.win, 'afterprint');
  // Ctrl+P comes out right too
  p.$('#print-area').innerHTML = '';
  p.fire(p.win, 'beforeprint');
  assert.match(p.document.title, /Ana.Lima/);
  assert.match(p.text('#print-area'), /Ana Lima/);
});

test('download Word: the file has the résumé text; if it fails, gives a notice', async t => {
  const p = await editor(t, { saved: saveDraft(salesDoc()) });
  p.action('download-docx');
  await p.settle();
  const [{ name, blob }] = p.calls.downloads;
  assert.match(name, /\.docx$/);
  assert.equal(blob.type, DOCX_TYPE);
  const parts = readZip(new Uint8Array(await blob.arrayBuffer()));
  const xml = new TextDecoder().decode(parts.find(x => x.name === 'word/document.xml').data);
  assert.ok(xml.includes(salesDoc().resume.personal.name));
  assert.match(p.notice(), /Arquivo Word baixado/);
  p.pass(2000);
  assert.equal(p.calls.revoked.length, 1, 'the temporary address is released');
  t.mock.method(URL, 'createObjectURL', () => {
    throw new Error('out of memory');
  });
  p.action('download-docx');
  await p.settle();
  assert.match(p.notice(), /Não foi possível gerar o arquivo Word/);
});

test('my résumés: new, rename, duplicate, open, delete and undo', async t => {
  const p = await editor(t, { saved: saveDraft(salesDoc({ title: 'Loja' })) });
  const list = () => p.$$('#resume-list .doc strong').map(x => x.textContent);
  p.action('open-resumes');
  assert.ok(p.$('#dlg-resumes').open);
  assert.deepEqual(list(), ['Loja']);
  assert.match(p.text('#resume-list .doc span'), /alterado em 30\/12\/2026 · aberto agora/);
  p.action('doc-new');
  assert.ok(!p.$('#dlg-resumes').open);
  assert.equal(p.text('#doc-title'), 'Currículo 2');
  p.action('open-resumes');
  assert.match(p.text('#resume-list .doc span'), /^Sem nome ainda/);
  p.type('#doc-rename', 'Banco');
  assert.equal(p.text('#doc-title'), 'Banco');
  p.type('#doc-rename', '');
  assert.equal(p.text('#doc-title'), 'Meu currículo');
  p.type('#doc-rename', 'Banco');
  p.pass(350);
  assert.equal(p.current().title, 'Banco');
  p.action('doc-duplicate');
  assert.deepEqual(list(), ['Banco (cópia)', 'Banco', 'Loja']);
  assert.match(p.notice(), /Você já está editando a cópia/);
  p.click(p.$$('[data-action="doc-open"]')[1]);
  assert.equal(p.text('#doc-title'), 'Loja');
  p.action('open-resumes');
  p.click(p.$$('[data-action="doc-remove"]')[2]);
  assert.match(p.text('#confirm-text'), /"Loja" será apagado/);
  p.action('close-dialog', '.btn--light');
  assert.equal(list().length, 3, 'canceling does not delete');
  p.click(p.$$('[data-action="doc-remove"]')[2]);
  p.click('#confirm-yes');
  assert.deepEqual(list(), ['Banco (cópia)', 'Banco']);
  assert.equal(p.state().order.length, 2);
  p.undo();
  assert.equal(p.current().title, 'Loja');
});

test('export one or all and import back', async t => {
  const p = await editor(t, { saved: saveDraft(salesDoc({ title: 'Loja' }), { title: 'Outro' }) });
  p.action('doc-export');
  p.action('doc-export-all');
  const [one, all] = p.calls.downloads;
  assert.match(one.name, /^[a-z0-9-]+\.json$/);
  assert.equal(JSON.parse(await one.blob.text()).resumes.length, 1);
  assert.equal(all.name, 'meus-curriculos.json');
  let opened = 0;
  p.$('#import-file').click = () => opened++;
  p.action('doc-import');
  assert.equal(opened, 1);
  await p.chooseFile('#import-file', null);
  assert.equal(p.state().order.length, 2);
  await p.chooseFile('#import-file', new File([all.blob], 'x.json'));
  assert.match(p.notice(), /2 currículos importados/);
  assert.deepEqual(
    p.state().order.map(id => p.state().docs[id].title),
    ['Loja', 'Outro', 'Loja', 'Outro']
  );
  await p.chooseFile('#import-file', new File([one.blob], 'x.json'));
  assert.match(p.notice(), /Currículo importado\./);
});

test('import: a hostile file becomes text, a large or broken file is refused', async t => {
  const p = await editor(t);
  const bad = newDocument({
    title: PAYLOADS[0],
    resume: {
      personal: { name: PAYLOADS[1], jobTitle: PAYLOADS[2] },
      courses: PAYLOADS.map(name => ({ name })),
      skills: PAYLOADS,
    },
  });
  await p.chooseFile('#import-file', new File([exportFile({ ...bad, photo: 'javascript:alert(1)' })], 'mau.json'));
  p.frame();
  p.action('open-resumes');
  p.open('courses');
  p.open('skills');
  p.frame();
  assert.equal(p.$('img[onerror], svg[onload], iframe, #sheet script, #form script, [onmouseover]'), null);
  assert.ok(p.text('#sheet').includes('<script>alert(1)</script>'));
  const before = p.state().order.length;
  await p.chooseFile('#import-file', { size: 8_000_001, text: async () => assert.fail('does not even read it') });
  assert.match(p.notice(), /grande demais/);
  await p.chooseFile('#import-file', new File(['{'], 'x.json'));
  assert.match(p.notice(), /não é um \.json válido/);
  assert.equal(p.state().order.length, before);
});

test('delete all: asks for confirmation and removes only what belongs to this site', async t => {
  const p = await editor(t, {
    saved: { ...saveDraft(salesDoc()), 'curriculo-pronto:letter:v2': '{}', 'other-site:x': '1' },
  });
  p.action('open-resumes');
  p.action('delete-all');
  assert.ok(p.win.localStorage.getItem('curriculo-pronto:letter:v2'));
  p.click('#confirm-yes');
  assert.equal(p.win.localStorage.getItem('curriculo-pronto:letter:v2'), null);
  assert.equal(p.win.localStorage.getItem('other-site:x'), '1');
  assert.equal(p.current().resume.personal.name, '');
  assert.match(p.notice(), /Tudo apagado/);
});

test('ready-made sentences: chooses the occupation, uses the text and can undo the change', async t => {
  const p = await editor(t);
  p.open('objective');
  p.action('examples');
  await p.settle();
  assert.equal(p.text('#examples-title'), 'Objetivos prontos');
  assert.match(p.text('#examples-list'), /Escolha uma profissão acima/);
  p.type('#examples-occupation', 'vendedor');
  assert.equal(p.win.localStorage.getItem(OCCUPATION), 'vendedor');
  const [first, second] = p.$$('[data-action="use-example"]');
  p.click(first);
  assert.equal(p.$('#c-objective').value, first.dataset.text);
  assert.match(p.notice(), /Texto inserido/);
  assert.equal(p.$('#notice button'), null);
  p.action('examples');
  await p.settle();
  assert.equal(p.$('#examples-occupation').value, 'vendedor', 'remembers the occupation');
  p.click(`[data-action="use-example"][data-text="${second.dataset.text}"]`);
  assert.match(p.notice(), /Texto substituído/);
  p.undo();
  assert.equal(p.current().resume.objective, first.dataset.text);
  assert.equal(p.calls.fetches.length, 1, 'the examples are downloaded only once');
});

test('ready-made sentences in experiences and skills', async t => {
  const p = await editor(t, { saved: { [OCCUPATION]: 'vendedor' } });
  p.open('experiences');
  p.action('add');
  p.action('examples');
  await p.settle();
  assert.match(p.text('#examples-list'), /troque pelos seus, e só use o que for verdade/);
  const [a, b] = p.$$('[data-action="use-example"]').map(x => x.dataset.text);
  p.click(p.$$('[data-action="use-example"]')[0]);
  p.click(p.$$('[data-action="use-example"]')[1]);
  assert.equal(p.$('#c-experiences-0-description').value, `${a}\n${b}`);
  p.action('remove');
  p.click(p.$$('[data-action="use-example"]')[0]);
  p.pass(350);
  assert.deepEqual(p.current().resume.experiences, [], 'the item no longer exists: nothing is inserted');
  p.open('skills');
  assert.match(p.text('.quick__label'), /Sugestões para Vendedor/);
  p.action('examples');
  await p.settle();
  p.action('use-example');
  assert.equal(p.$$('.tags li').length, 1);
  assert.match(p.notice(), /Habilidade adicionada/);
});

test('examples: gives a notice without connection, and a tampered stored occupation is ignored', async t => {
  const p = await editor(t, { saved: { [OCCUPATION]: '"><img src=x>' }, fetch: async () => ({ ok: false }) });
  p.action('open-ready-example');
  await p.settle();
  assert.match(p.text('#examples-list'), /Não consegui carregar os exemplos/);
});

test('examples: an occupation without sentences of that kind shows the empty list, without errors', async t => {
  const p = await editor(t, {
    fetch: async () => ({
      ok: true,
      json: async () => ({ occupations: [{ slug: 'nova', name: 'Nova <b>', skills: [] }] }),
    }),
  });
  p.open('summary');
  p.action('examples');
  await p.settle();
  p.type('#examples-occupation', 'nova');
  assert.equal(p.$$('#examples-list li').length, 0);
  assert.equal(p.$('#examples-occupation b'), null);
});

test('ready-made example: opens in place of the blank résumé and does not delete one already filled in', async t => {
  const p = await editor(t);
  p.action('open-ready-example');
  await p.settle();
  p.type('#examples-occupation', 'vendedor');
  p.action('load-example-resume');
  await p.settle();
  assert.equal(p.state().order.length, 1, 'the blank one leaves the list');
  assert.equal(p.current().title, 'Exemplo: Vendedor');
  assert.ok(!p.$('#dlg-examples').open);
  p.$('#examples-list').innerHTML = '<button data-action="load-example-resume" data-slug="contador"></button>';
  p.action('load-example-resume');
  await p.settle();
  assert.equal(p.state().order.length, 2);
  p.$('#examples-list').innerHTML = '<button data-action="load-example-resume" data-slug="../../x"></button>';
  p.action('load-example-resume');
  await p.settle();
  assert.match(p.notice(), /Não consegui abrir esse exemplo/);
  assert.equal(p.calls.fetches.length, 3, 'an invalid address is not even fetched');
});

test('an example without an occupation name uses the address as the title', async t => {
  const p = await editor(t, {
    search: '?exemplo=vendedor',
    fetch: async () => ({ ok: true, json: async () => ({ occupation: { x: 1 }, resume: {} }) }),
  });
  assert.equal(p.current().title, 'Exemplo: vendedor');
});

test('address with ?modelo and ?exemplo: opens ready and cleans the address', async t => {
  const p = await editor(t, { search: '?modelo=executivo&exemplo=vendedor', width: 390 });
  assert.equal(p.$('#app-body').dataset.tab, 'preview', 'on mobile it already shows the result');
  p.pass(350);
  assert.deepEqual([p.current().template, p.current().title], ['executivo', 'Exemplo: Vendedor']);
  assert.equal(p.document.location.search, '');
});

test('address with ?modelo alone and on desktop', async t => {
  const p = await editor(t, { search: '?modelo=criativo' });
  assert.equal(p.current().template, 'criativo');
  assert.equal(p.$('#app-body').dataset.tab, 'form');
});

test("hostile address or example that does not exist: carries on with the person's résumé", async t => {
  for (const search of ['?modelo=<script>&exemplo=../../x', `?exemplo=${'a'.repeat(81)}`]) {
    const p = await editor(t, { search });
    assert.deepEqual(p.calls.fetches, []);
    assert.equal(p.current().template, 'classico');
    t.mock.timers.reset();
  }
  const p = await editor(t, { search: '?exemplo=nao-existe&modelo=criativo', width: 390 });
  assert.match(p.notice(), /Não consegui abrir esse exemplo/);
  assert.equal(p.$('#app-body').dataset.tab, 'form');
});

test('a tampered <html> configuration does not change where the editor fetches data from', async t => {
  const p = await editor(t, {
    before: d => Object.assign(d.documentElement.dataset, { base: '//mau.invalid', v: '<x>' }),
    fetch: async () => ({ ok: false }),
  });
  p.action('open-ready-example');
  await p.settle();
  assert.deepEqual(p.calls.fetches, ['/data/suggestions.json?v=']);
});

test('site published at the domain root, without base or version', async t => {
  const p = await editor(t, {
    before: d => ['data-base', 'data-v'].forEach(a => d.documentElement.removeAttribute(a)),
    fetch: async () => ({ ok: false }),
  });
  p.action('open-ready-example');
  await p.settle();
  assert.deepEqual(p.calls.fetches, ['/data/suggestions.json?v=']);
});

test('another tab changed the data: the screen follows, without running over what is being typed', async t => {
  const p = await editor(t);
  const fromOutside = name =>
    p.win.localStorage.setItem(RESUMES_KEY, saveDraft({ resume: { personal: { name } } })[RESUMES_KEY]);
  fromOutside('Veio da outra aba');
  for (const key of [null, 'other-site:x']) p.fire(p.win, 'storage', { key });
  assert.equal(p.$('#c-personal-name').value, '');
  p.fire(p.win, 'storage', { key: RESUMES_KEY });
  assert.equal(p.$('#c-personal-name').value, 'Veio da outra aba');
  p.type('#c-personal-name', 'Digitando');
  fromOutside('Outra vez');
  p.fire(p.win, 'storage', { key: RESUMES_KEY });
  assert.equal(p.$('#c-personal-name').value, 'Digitando');
});

test('a field with a tampered path changes nothing and does not pollute prototypes', async t => {
  const p = await editor(t);
  const before = JSON.stringify(p.current().resume);
  for (const path of [
    '__proto__.polluted',
    'constructor.prototype.polluted',
    'experiences.9.jobTitle',
    'personal.name.length.x',
    'personal.invented',
    '',
  ]) {
    p.$('#c-personal-jobTitle').dataset.path = path;
    p.type('#c-personal-jobTitle', 'x');
  }
  p.pass(350);
  assert.equal(JSON.stringify(p.current().resume), before);
  assert.equal({}.polluted, undefined);
});

test('the form is not submitted and a click outside the buttons does nothing', async t => {
  const p = await editor(t);
  assert.ok(p.fire(p.$('#form'), 'submit').defaultPrevented);
  p.click('h1');
  p.$('h1').dataset.action = 'made-up';
  p.click('h1');
  assert.equal(p.state().order.length, 1);
  assert.ok(p.$('#notice').hidden);
});

test('a résumé with a photo stored as PNG still has it when reopened', async t => {
  const p = await editor(t, { saved: saveDraft(salesDoc({ photo: PNG, template: 'moderno' })) });
  assert.equal(p.$('#photo-area img').getAttribute('src'), PNG);
  assert.ok(p.$(`#sheet img[src="${PNG}"]`));
});

/** N filled-in résumés, named "Pessoa 1", "Pessoa 2"… */
const full = n => Array.from({ length: n }, (_, i) => ({ ...salesDoc(), id: undefined, title: `Pessoa ${i + 1}` }));

test('full list: creating, duplicating, importing and opening an example give a notice and delete no résumé', async t => {
  const p = await editor(t, { saved: saveDraft(...full(30)) });
  const before = p.state().order;
  assert.equal(before.length, 30);
  p.action('open-resumes');
  p.action('doc-new');
  assert.match(p.notice(), /já tem 30 currículos/);
  p.action('doc-duplicate', `[data-id="${before[0]}"]`);
  assert.match(p.notice(), /Apague um/);
  await p.chooseFile('#import-file', new File([exportFile(newDocument(salesDoc()))], 'x.json'));
  assert.match(p.notice(), /já tem 30 currículos/);
  p.$('#examples-list').innerHTML = '<button data-action="load-example-resume" data-slug="vendedor"></button>';
  p.action('load-example-resume');
  await p.settle();
  assert.match(p.notice(), /já tem 30 currículos/);
  assert.deepEqual(p.state().order, before);
});

test('full list with the open résumé blank: the example takes its place', async t => {
  const p = await editor(t, { saved: saveDraft({}, ...full(29)) });
  const [blank, ...others] = p.state().order;
  p.$('#examples-list').innerHTML = '<button data-action="load-example-resume" data-slug="vendedor"></button>';
  p.action('load-example-resume');
  await p.settle();
  assert.match(p.current().title, /^Exemplo: /);
  assert.ok(!p.state().order.includes(blank));
  assert.deepEqual(p.state().order.slice(1), others);
});

test('importing more than fits: what fits goes in and the notice says how many were left out', async t => {
  const p = await editor(t, { saved: saveDraft(...full(29)) });
  const before = p.state().order;
  await p.chooseFile(
    '#import-file',
    new File([exportFile(['A', 'B', 'C'].map(title => newDocument({ ...salesDoc(), title })))], 'x.json')
  );
  assert.match(p.notice(), /Importei 1 de 3 currículos/);
  assert.equal(p.current().title, 'A');
  assert.deepEqual(p.state().order.slice(1), before);
});
