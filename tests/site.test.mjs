// Script shared by the pages: copy, menu, scaled examples, privacy and consent (LGPD, the Brazilian data
// protection law).
import test from 'node:test';
import assert from 'node:assert/strict';
import { openPage, blockedStorage, fullConfig, defaultConfig, pagesFor } from './_screen.mjs';

const noThirdParties = pagesFor().home().html;
const withEverything = pagesFor(fullConfig).letter().html;
const onlyAds = pagesFor({ ...fullConfig, ga4Id: '' }).home().html;
const onlyAnalytics = pagesFor({ ...fullConfig, adsenseClient: '' }).home().html;
const CONSENT_KEY = 'curriculo-pronto:consent';
const choice = (ads, analytics, extra = {}) => ({
  [CONSENT_KEY]: JSON.stringify({ v: 1, ads, analytics, ...extra }),
});

const open = async (t, html, o = {}) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: new Date('2026-12-30T12:00:00Z') });
  const p = await openPage(t, { html, scripts: ['head', 'site', 'privacy'], ...o });
  return Object.assign(p, {
    pass: ms => t.mock.timers.tick(ms),
    banner: () => p.$('.consent'),
    button: text => p.$$('.consent button, .pref button').findLast(b => b.textContent === text),
    preferences: () => p.click('[data-open-preferences]'),
    /** Requests made to Google, in order: [command, action, data]. */
    google: () => (p.win.dataLayer || []).map(x => [...x]),
    adsReserved: () => p.document.documentElement.dataset.adSpace === '1',
  });
};

test('default configuration: no third parties, no banner, no dataLayer', async t => {
  const p = await open(t, noThirdParties, { saved: choice(true, true) });
  assert.equal(p.banner(), null);
  assert.deepEqual(p.thirdParties(), []);
  assert.equal(p.win.dataLayer, undefined);
  p.preferences();
  assert.ok(p.$('.pref').open);
  assert.match(p.text('.pref'), /não usa cookies, anúncios nem estatísticas/);
  assert.equal(p.$('.pref input'), null);
  p.click(p.button('Fechar'));
  assert.ok(!p.$('.pref').open);
  p.preferences();
  assert.equal(p.$$('.pref').length, 1, 'opening again does not duplicate the dialog');
});

test('LGPD: before accepting, no third party is loaded and everything starts denied', async t => {
  const p = await open(t, withEverything);
  assert.ok(p.banner());
  assert.match(p.text('.consent'), /anúncios e estatísticas de acesso/);
  assert.deepEqual(p.thirdParties(), []);
  assert.deepEqual(p.google(), [
    [
      'consent',
      'default',
      { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' },
    ],
  ]);
  assert.ok(!p.adsReserved());
});

test('refuse: stores the choice, the banner goes away and nothing is loaded', async t => {
  const p = await open(t, withEverything);
  p.click(p.button('Recusar'));
  assert.equal(p.banner(), null);
  assert.deepEqual(p.saved(CONSENT_KEY), { v: 1, ads: false, analytics: false, at: '2026-12-30T12:00:00.000Z' });
  assert.deepEqual(p.thirdParties(), []);
  assert.equal(p.google().at(-1)[2].analytics_storage, 'denied');
  assert.equal(p.calls.reloads, 0);
});

test('accept: loads both services, with ads always non-personalized', async t => {
  const p = await open(t, withEverything);
  p.click(p.button('Aceitar'));
  assert.deepEqual(p.thirdParties(), [
    'https://www.googletagmanager.com/gtag/js?id=G-TESTE12345',
    'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-0000000000000000',
  ]);
  const update = p.google().find(x => x[1] === 'update')[2];
  assert.deepEqual(update, {
    ad_storage: 'granted',
    ad_user_data: 'granted',
    ad_personalization: 'denied',
    analytics_storage: 'granted',
  });
  assert.equal(p.win.adsbygoogle.requestNonPersonalizedAds, 1);
  assert.equal(p.$$('.ad-slot ins.adsbygoogle').length, p.$$('.ad-slot').length);
  assert.ok(p.$$('.ad-slot').length > 0 && p.adsReserved());
  const config = p.google().find(x => x[0] === 'config');
  assert.deepEqual(config[2], {
    anonymize_ip: true,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  // accepting again does not load twice
  p.preferences();
  p.click(p.button('Aceitar tudo'));
  assert.equal(p.thirdParties().length, 2);
});

test('choosing only one of the services', async t => {
  const p = await open(t, withEverything);
  p.click(p.button('Escolher'));
  assert.deepEqual(
    p.$$('.pref input').map(x => x.checked),
    [false, false],
    'nothing comes checked'
  );
  p.$('#pref-analytics').checked = true;
  p.click(p.button('Salvar escolha'));
  assert.deepEqual(p.thirdParties(), ['https://www.googletagmanager.com/gtag/js?id=G-TESTE12345']);
  assert.ok(!p.adsReserved());
  p.preferences();
  assert.deepEqual(
    p.$$('.pref input').map(x => x.checked),
    [false, true],
    'shows the current choice'
  );
});

test('a site with only ads or only analytics asks only about what exists', async t => {
  const a = await open(t, onlyAds);
  assert.match(a.text('.consent'), /do Google para anúncios\?/);
  a.click(a.button('Escolher'));
  assert.deepEqual(
    a.$$('.pref input').map(x => x.id),
    ['pref-ads']
  );
  a.click(a.button('Aceitar tudo'));
  assert.equal(a.thirdParties().length, 1);
  assert.equal(a.saved(CONSENT_KEY).analytics, false);
  t.mock.timers.reset();
  const e = await open(t, onlyAnalytics);
  assert.match(e.text('.consent'), /para estatísticas de acesso\?/);
  e.click(e.button('Escolher'));
  assert.deepEqual(
    e.$$('.pref input').map(x => x.id),
    ['pref-analytics']
  );
  e.$('#pref-analytics').checked = true;
  e.click(e.button('Salvar escolha'));
  assert.equal(e.thirdParties().length, 1);
});

test('back to the site: the stored choice holds, without asking again', async t => {
  const p = await open(t, withEverything, { saved: choice(true, false) });
  assert.equal(p.banner(), null);
  assert.equal(p.thirdParties().length, 1);
  assert.ok(p.adsReserved());
});

test('withdrawing the consent reloads the page, so that the scripts stop', async t => {
  for (const button of ['Recusar tudo', 'Salvar escolha']) {
    const p = await open(t, withEverything, { saved: choice(true, true) });
    p.preferences();
    p.$('#pref-analytics').checked = false;
    p.click(p.button(button));
    assert.equal(p.calls.reloads, 1, button);
    assert.equal(p.saved(CONSENT_KEY).analytics, false);
    t.mock.timers.reset();
  }
});

for (const [testCase, options] of [
  ['refuses to write', { storage: blockedStorage() }],
  ['denies the access', { noAccess: true }],
]) {
  test(`storage that ${testCase}: accepting and then refusing still turns everything off`, async t => {
    const p = await open(t, withEverything, options);
    assert.ok(p.banner());
    p.click(p.button('Aceitar'));
    assert.equal(p.thirdParties().length, 2);
    p.preferences();
    p.click(p.button('Recusar tudo'));
    assert.equal(p.calls.reloads, 1);
    p.click(p.button('Apagar meus dados deste aparelho'));
    assert.match(p.text('.pref__output'), /Dados apagados/);
  });
}

test('tampered or old-version consent counts as "did not choose"', async t => {
  for (const value of ['{quebrado', '7', 'null', '{"v":0,"ads":true}', '[]']) {
    const p = await open(t, withEverything, { saved: { [CONSENT_KEY]: value } });
    assert.ok(p.banner(), value);
    assert.deepEqual(p.thirdParties(), [], value);
    assert.ok(!p.adsReserved(), value);
    t.mock.timers.reset();
  }
  const p = await open(t, withEverything, { saved: choice('sim', 1) });
  assert.deepEqual(p.thirdParties(), [], 'only the value true allows');
});

test('tampered identifiers on <html> turn the services off', async t => {
  const p = await open(t, withEverything, {
    saved: choice(true, true),
    before: d =>
      Object.assign(d.documentElement.dataset, { ads: 'ca-pub-1"><script>', ga: 'G-x&y', base: '//mau.invalid' }),
  });
  assert.deepEqual(p.thirdParties(), []);
  p.preferences();
  assert.equal(p.$('.pref__end a').getAttribute('href'), '/privacidade/');
});

test('deleting the data on this device: only with confirmation and only the site keys', async t => {
  const saved = { ...choice(true, true), 'curriculo-pronto:letter:v2': '{}', 'other-site:x': '1' };
  const no = await open(t, noThirdParties, { saved, confirm: false });
  no.preferences();
  no.click(no.button('Apagar meus dados deste aparelho'));
  assert.equal(no.win.localStorage.length, 3);
  assert.equal(no.text('.pref__output'), '');
  t.mock.timers.reset();
  const yes = await open(t, noThirdParties, { saved });
  yes.win.sessionStorage.setItem('curriculo-pronto:x', '1');
  yes.preferences();
  yes.click(yes.button('Apagar meus dados deste aparelho'));
  assert.match(yes.calls.questions[0], /Não dá para desfazer/);
  assert.deepEqual(
    [yes.win.localStorage.length, yes.win.localStorage.key(0), yes.win.sessionStorage.length],
    [1, 'other-site:x', 0]
  );
  assert.match(yes.text('.pref__output'), /Dados apagados deste aparelho/);
  assert.equal(yes.calls.reloads, 0);
});

test('deleting from the privacy policy button, and on a generator page, which reloads', async t => {
  const p = await open(
    t,
    '<div data-tool="letter"></div><button data-delete-data aria-controls="gone">x</button><p id="gone"></p><button id="without" data-delete-data>y</button>'
  );
  p.click('[aria-controls]');
  assert.equal(p.text('#gone'), 'Dados apagados deste aparelho.');
  p.click('#without');
  assert.equal(p.calls.reloads, 2);
});

test('browser without <dialog>: the preferences show up all the same', async t => {
  const p = await open(t, noThirdParties, { noDialog: true });
  p.preferences();
  assert.ok(p.$('.pref').hasAttribute('open'));
});

test('copying a ready-made sentence: goes to the clipboard and the button responds', async t => {
  const p = await open(t, pagesFor().objectives().html, { clipboard: 'ok' });
  const button = p.$('.btn-copy[data-copy-previous]');
  const before = button.textContent;
  p.click(button);
  await p.settle();
  assert.deepEqual(p.calls.copied, [button.previousElementSibling.textContent.trim()]);
  assert.ok(button.textContent === 'Copiado' && button.disabled);
  p.pass(1600);
  assert.ok(button.textContent === before && !button.disabled);
});

test('copying by #id, from a text field too, and without a clipboard', async t => {
  const html =
    '<input id="field" value=" valor "><button class="btn-copy" data-copy="#field">c</button><button class="btn-copy" data-copy="body *">d</button><button class="btn-copy">e</button><button class="btn-copy" data-copy="#empty">f</button><p id="empty"></p>';
  for (const o of [{}, { clipboard: 'deny' }, { noCopy: true }]) {
    const p = await open(t, html, o);
    const [one, looseSelector, noTarget, empty] = p.$$('.btn-copy');
    p.click(one);
    await p.settle();
    assert.deepEqual(p.calls.commands, [['copy', 'valor']]);
    assert.equal(one.textContent, 'Copiado');
    assert.equal(p.$('textarea'), null, 'the support field is removed');
    p.click(looseSelector);
    p.click(noTarget);
    assert.equal(p.calls.commands.length, 1, 'a selector that is not #id is ignored');
    p.click(empty);
    await p.settle();
    assert.deepEqual(p.calls.commands[1], ['copy', '']);
    t.mock.timers.reset();
  }
});

test('the mobile menu closes on a tap outside or with Esc', async t => {
  const p = await open(t, noThirdParties);
  const menu = p.$('.menu');
  menu.open = true;
  p.click('.menu summary + nav');
  assert.ok(menu.open, 'tapping inside does not close it');
  p.click('main');
  assert.ok(!menu.open);
  p.fire(p.document, 'keydown', { key: 'Escape' });
  menu.open = true;
  p.fire(p.document, 'keydown', { key: 'a' });
  assert.ok(menu.open);
  p.fire(p.document, 'keydown', { key: 'Escape' });
  assert.ok(!menu.open);
  assert.equal(p.document.activeElement.tagName, 'SUMMARY');
});

test('examples: scale to the width, full height when requested and color only in a valid format', async t => {
  const sheet = (type, color) =>
    `<div class="sheet" data-sheet="${type}"><article class="cv" data-color="${color}"></article></div>`;
  const width = (210 * 96) / 25.4 / 2;
  const p = await open(
    t,
    sheet('full', '#123abc') + sheet('cover', 'red;x') + '<div class="sheet" data-sheet="cover"></div>',
    { metrics: { width, height: 1001 } }
  );
  const [full, cover, blank] = p.$$('.sheet');
  assert.equal(full.style.getPropertyValue('--scale'), '0.5');
  assert.equal(full.style.height, '501px');
  assert.equal(cover.style.height, '');
  assert.equal(blank.style.getPropertyValue('--scale'), '');
  assert.deepEqual(
    p.$$('.cv').map(c => c.style.getPropertyValue('--color')),
    ['#123abc', '']
  );
  p.metrics.width = width * 2;
  p.resize();
  assert.equal(cover.style.getPropertyValue('--scale'), '1');
});

test('a click that did not come from an element is ignored', async t => {
  const p = await open(t, noThirdParties);
  p.fire(p.document, 'click');
  assert.equal(p.$('.pref'), null);
  assert.equal(defaultConfig.adsenseClient, '');
});

test('withdrawing the consent or deleting the data removes the Google cookies, and only them', async t => {
  for (const step of ['Recusar tudo', 'Apagar meus dados deste aparelho']) {
    const p = await open(t, withEverything, { saved: choice(true, true) });
    for (const c of ['_ga=1', '_ga_ABC=2', '__gads=3', 'de-outro-site=4']) p.document.cookie = `${c}; path=/`;
    p.preferences();
    p.click(p.button(step));
    assert.equal(p.document.cookie, 'de-outro-site=4', step);
    t.mock.timers.reset();
  }
});
