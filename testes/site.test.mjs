// Script comum das páginas: copiar, menu, exemplos em escala, privacidade e consentimento (LGPD).
import test from 'node:test';
import assert from 'node:assert/strict';
import { abrirPagina, armazemBloqueado, configCompleta, configPadrao, paginasDe } from './_tela.mjs';

const semTerceiros = paginasDe().home().html;
const comTudo = paginasDe(configCompleta).carta().html;
const soAnuncios = paginasDe({ ...configCompleta, ga4Id: '' }).home().html;
const soEstatisticas = paginasDe({ ...configCompleta, adsenseClient: '' }).home().html;
const CHAVE = 'curriculo-pronto:consentimento';
const escolha = (anuncios, estatisticas, extra = {}) => ({
  [CHAVE]: JSON.stringify({ v: 1, anuncios, estatisticas, ...extra }),
});

const abrir = async (t, html, o = {}) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: new Date('2026-12-30T12:00:00Z') });
  const p = await abrirPagina(t, { html, scripts: ['inicio', 'site', 'privacidade'], ...o });
  return Object.assign(p, {
    passar: ms => t.mock.timers.tick(ms),
    faixa: () => p.$('.consentimento'),
    botao: texto => p.$$('.consentimento button, .pref button').findLast(b => b.textContent === texto),
    preferencias: () => p.clicar('[data-abrir-preferencias]'),
    /** Pedidos feitos ao Google, em ordem: [comando, ação, dados]. */
    google: () => (p.janela.dataLayer || []).map(x => [...x]),
    anunciosReservados: () => p.document.documentElement.dataset.anuncios === '1',
  });
};

test('configuração padrão: nada de terceiros, nem faixa, nem dataLayer', async t => {
  const p = await abrir(t, semTerceiros, { salvo: escolha(true, true) });
  assert.equal(p.faixa(), null);
  assert.deepEqual(p.terceiros(), []);
  assert.equal(p.janela.dataLayer, undefined);
  p.preferencias();
  assert.ok(p.$('.pref').open);
  assert.match(p.texto('.pref'), /não usa cookies, anúncios nem estatísticas/);
  assert.equal(p.$('.pref input'), null);
  p.clicar(p.botao('Fechar'));
  assert.ok(!p.$('.pref').open);
  p.preferencias();
  assert.equal(p.$$('.pref').length, 1, 'abrir de novo não duplica a janela');
});

test('LGPD: antes de aceitar, nenhum terceiro é carregado e tudo começa negado', async t => {
  const p = await abrir(t, comTudo);
  assert.ok(p.faixa());
  assert.match(p.texto('.consentimento'), /anúncios e estatísticas de acesso/);
  assert.deepEqual(p.terceiros(), []);
  assert.deepEqual(p.google(), [
    [
      'consent',
      'default',
      { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' },
    ],
  ]);
  assert.ok(!p.anunciosReservados());
});

test('recusar: guarda a escolha, some a faixa e nada é carregado', async t => {
  const p = await abrir(t, comTudo);
  p.clicar(p.botao('Recusar'));
  assert.equal(p.faixa(), null);
  assert.deepEqual(p.guardado(CHAVE), { v: 1, anuncios: false, estatisticas: false, em: '2026-12-30T12:00:00.000Z' });
  assert.deepEqual(p.terceiros(), []);
  assert.equal(p.google().at(-1)[2].analytics_storage, 'denied');
  assert.equal(p.chamadas.recargas, 0);
});

test('aceitar: carrega os dois serviços, com anúncios sempre não personalizados', async t => {
  const p = await abrir(t, comTudo);
  p.clicar(p.botao('Aceitar'));
  assert.deepEqual(p.terceiros(), [
    'https://www.googletagmanager.com/gtag/js?id=G-TESTE12345',
    'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-0000000000000000',
  ]);
  const atualizacao = p.google().find(x => x[1] === 'update')[2];
  assert.deepEqual(atualizacao, {
    ad_storage: 'granted',
    ad_user_data: 'granted',
    ad_personalization: 'denied',
    analytics_storage: 'granted',
  });
  assert.equal(p.janela.adsbygoogle.requestNonPersonalizedAds, 1);
  assert.equal(p.$$('.ad-slot ins.adsbygoogle').length, p.$$('.ad-slot').length);
  assert.ok(p.$$('.ad-slot').length > 0 && p.anunciosReservados());
  const config = p.google().find(x => x[0] === 'config');
  assert.deepEqual(config[2], {
    anonymize_ip: true,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  // aceitar de novo não carrega em dobro
  p.preferencias();
  p.clicar(p.botao('Aceitar tudo'));
  assert.equal(p.terceiros().length, 2);
});

test('escolher só um dos serviços', async t => {
  const p = await abrir(t, comTudo);
  p.clicar(p.botao('Escolher'));
  assert.deepEqual(
    p.$$('.pref input').map(x => x.checked),
    [false, false],
    'nada vem marcado'
  );
  p.$('#pref-estatisticas').checked = true;
  p.clicar(p.botao('Salvar escolha'));
  assert.deepEqual(p.terceiros(), ['https://www.googletagmanager.com/gtag/js?id=G-TESTE12345']);
  assert.ok(!p.anunciosReservados());
  p.preferencias();
  assert.deepEqual(
    p.$$('.pref input').map(x => x.checked),
    [false, true],
    'mostra a escolha atual'
  );
});

test('site só com anúncios ou só com estatísticas pergunta só sobre o que existe', async t => {
  const a = await abrir(t, soAnuncios);
  assert.match(a.texto('.consentimento'), /do Google para anúncios\?/);
  a.clicar(a.botao('Escolher'));
  assert.deepEqual(
    a.$$('.pref input').map(x => x.id),
    ['pref-anuncios']
  );
  a.clicar(a.botao('Aceitar tudo'));
  assert.equal(a.terceiros().length, 1);
  assert.equal(a.guardado(CHAVE).estatisticas, false);
  t.mock.timers.reset();
  const e = await abrir(t, soEstatisticas);
  assert.match(e.texto('.consentimento'), /para estatísticas de acesso\?/);
  e.clicar(e.botao('Escolher'));
  assert.deepEqual(
    e.$$('.pref input').map(x => x.id),
    ['pref-estatisticas']
  );
  e.$('#pref-estatisticas').checked = true;
  e.clicar(e.botao('Salvar escolha'));
  assert.equal(e.terceiros().length, 1);
});

test('volta ao site: a escolha guardada vale, sem perguntar de novo', async t => {
  const p = await abrir(t, comTudo, { salvo: escolha(true, false) });
  assert.equal(p.faixa(), null);
  assert.equal(p.terceiros().length, 1);
  assert.ok(p.anunciosReservados());
});

test('retirar a autorização recarrega a página, para os scripts pararem', async t => {
  for (const botao of ['Recusar tudo', 'Salvar escolha']) {
    const p = await abrir(t, comTudo, { salvo: escolha(true, true) });
    p.preferencias();
    p.$('#pref-estatisticas').checked = false;
    p.clicar(p.botao(botao));
    assert.equal(p.chamadas.recargas, 1, botao);
    assert.equal(p.guardado(CHAVE).estatisticas, false);
    t.mock.timers.reset();
  }
});

for (const [caso, opcoes] of [
  ['recusa gravar', { armazem: armazemBloqueado() }],
  ['nega o acesso', { semAcesso: true }],
]) {
  test(`armazenamento que ${caso}: aceitar e depois recusar ainda desliga tudo`, async t => {
    const p = await abrir(t, comTudo, opcoes);
    assert.ok(p.faixa());
    p.clicar(p.botao('Aceitar'));
    assert.equal(p.terceiros().length, 2);
    p.preferencias();
    p.clicar(p.botao('Recusar tudo'));
    assert.equal(p.chamadas.recargas, 1);
    p.clicar(p.botao('Apagar meus dados deste aparelho'));
    assert.match(p.texto('.pref__saida'), /Dados apagados/);
  });
}

test('consentimento adulterado ou de versão antiga vale como "não escolheu"', async t => {
  for (const valor of ['{quebrado', '7', 'null', '{"v":0,"anuncios":true}', '[]']) {
    const p = await abrir(t, comTudo, { salvo: { [CHAVE]: valor } });
    assert.ok(p.faixa(), valor);
    assert.deepEqual(p.terceiros(), [], valor);
    assert.ok(!p.anunciosReservados(), valor);
    t.mock.timers.reset();
  }
  const p = await abrir(t, comTudo, { salvo: escolha('sim', 1) });
  assert.deepEqual(p.terceiros(), [], 'só o valor true autoriza');
});

test('identificadores adulterados no <html> desligam os serviços', async t => {
  const p = await abrir(t, comTudo, {
    salvo: escolha(true, true),
    antes: d =>
      Object.assign(d.documentElement.dataset, { ads: 'ca-pub-1"><script>', ga: 'G-x&y', base: '//mau.invalid' }),
  });
  assert.deepEqual(p.terceiros(), []);
  p.preferencias();
  assert.equal(p.$('.pref__fim a').getAttribute('href'), '/privacidade/');
});

test('apagar os dados deste aparelho: só com confirmação e só as chaves do site', async t => {
  const salvo = { ...escolha(true, true), 'curriculo-pronto:carta:v1': '{}', 'outro-site:x': '1' };
  const nao = await abrir(t, semTerceiros, { salvo, confirma: false });
  nao.preferencias();
  nao.clicar(nao.botao('Apagar meus dados deste aparelho'));
  assert.equal(nao.janela.localStorage.length, 3);
  assert.equal(nao.texto('.pref__saida'), '');
  t.mock.timers.reset();
  const sim = await abrir(t, semTerceiros, { salvo });
  sim.janela.sessionStorage.setItem('curriculo-pronto:x', '1');
  sim.preferencias();
  sim.clicar(sim.botao('Apagar meus dados deste aparelho'));
  assert.match(sim.chamadas.perguntas[0], /Não dá para desfazer/);
  assert.deepEqual(
    [sim.janela.localStorage.length, sim.janela.localStorage.key(0), sim.janela.sessionStorage.length],
    [1, 'outro-site:x', 0]
  );
  assert.match(sim.texto('.pref__saida'), /Dados apagados deste aparelho/);
  assert.equal(sim.chamadas.recargas, 0);
});

test('apagar pelo botão da política de privacidade, e na página de um gerador, que recarrega', async t => {
  const p = await abrir(
    t,
    '<div data-ferramenta="carta"></div><button data-apagar-dados aria-controls="saiu">x</button><p id="saiu"></p><button id="sem" data-apagar-dados>y</button>'
  );
  p.clicar('[aria-controls]');
  assert.equal(p.texto('#saiu'), 'Dados apagados deste aparelho.');
  p.clicar('#sem');
  assert.equal(p.chamadas.recargas, 2);
});

test('navegador sem <dialog>: as preferências aparecem do mesmo jeito', async t => {
  const p = await abrir(t, semTerceiros, { semDialogo: true });
  p.preferencias();
  assert.ok(p.$('.pref').hasAttribute('open'));
});

test('copiar frase pronta: vai para a área de transferência e o botão responde', async t => {
  const p = await abrir(t, paginasDe().objetivos().html, { clipboard: 'ok' });
  const botao = p.$('.btn-copiar[data-copiar-anterior]');
  const antes = botao.textContent;
  p.clicar(botao);
  await p.esperar();
  assert.deepEqual(p.chamadas.copiados, [botao.previousElementSibling.textContent.trim()]);
  assert.ok(botao.textContent === 'Copiado' && botao.disabled);
  p.passar(1600);
  assert.ok(botao.textContent === antes && !botao.disabled);
});

test('copiar pelo #id, inclusive de campo de texto, e sem área de transferência', async t => {
  const html =
    '<input id="campo" value=" valor "><button class="btn-copiar" data-copiar="#campo">c</button><button class="btn-copiar" data-copiar="body *">d</button><button class="btn-copiar">e</button><button class="btn-copiar" data-copiar="#vazio">f</button><p id="vazio"></p>';
  for (const o of [{}, { clipboard: 'recusa' }, { semCopiar: true }]) {
    const p = await abrir(t, html, o);
    const [um, seletorSolto, semAlvo, vazio] = p.$$('.btn-copiar');
    p.clicar(um);
    await p.esperar();
    assert.deepEqual(p.chamadas.comandos, [['copy', 'valor']]);
    assert.equal(um.textContent, 'Copiado');
    assert.equal(p.$('textarea'), null, 'o campo de apoio é removido');
    p.clicar(seletorSolto);
    p.clicar(semAlvo);
    assert.equal(p.chamadas.comandos.length, 1, 'seletor que não é #id é ignorado');
    p.clicar(vazio);
    await p.esperar();
    assert.deepEqual(p.chamadas.comandos[1], ['copy', '']);
    t.mock.timers.reset();
  }
});

test('menu do celular fecha ao tocar fora ou com Esc', async t => {
  const p = await abrir(t, semTerceiros);
  const menu = p.$('.menu');
  menu.open = true;
  p.clicar('.menu summary + nav');
  assert.ok(menu.open, 'tocar dentro não fecha');
  p.clicar('main');
  assert.ok(!menu.open);
  p.evento(p.document, 'keydown', { key: 'Escape' });
  menu.open = true;
  p.evento(p.document, 'keydown', { key: 'a' });
  assert.ok(menu.open);
  p.evento(p.document, 'keydown', { key: 'Escape' });
  assert.ok(!menu.open);
  assert.equal(p.document.activeElement.tagName, 'SUMMARY');
});

test('exemplos: escala pela largura, altura inteira quando pedida e cor só em formato válido', async t => {
  const folha = (tipo, cor) =>
    `<div class="folha" data-folha="${tipo}"><article class="cv" data-cor="${cor}"></article></div>`;
  const largura = (210 * 96) / 25.4 / 2;
  const p = await abrir(
    t,
    folha('inteira', '#123abc') + folha('capa', 'red;x') + '<div class="folha" data-folha="capa"></div>',
    { medidas: { largura, altura: 1001 } }
  );
  const [inteira, capa, vazia] = p.$$('.folha');
  assert.equal(inteira.style.getPropertyValue('--escala'), '0.5');
  assert.equal(inteira.style.height, '501px');
  assert.equal(capa.style.height, '');
  assert.equal(vazia.style.getPropertyValue('--escala'), '');
  assert.deepEqual(
    p.$$('.cv').map(c => c.style.getPropertyValue('--cor')),
    ['#123abc', '']
  );
  p.medidas.largura = largura * 2;
  p.redimensionar();
  assert.equal(capa.style.getPropertyValue('--escala'), '1');
});

test('clique que não veio de um elemento é ignorado', async t => {
  const p = await abrir(t, semTerceiros);
  p.evento(p.document, 'click');
  assert.equal(p.$('.pref'), null);
  assert.equal(configPadrao.adsenseClient, '');
});

test('retirar a autorização ou apagar os dados remove os cookies do Google, e só eles', async t => {
  for (const passo of ['Recusar tudo', 'Apagar meus dados deste aparelho']) {
    const p = await abrir(t, comTudo, { salvo: escolha(true, true) });
    for (const c of ['_ga=1', '_ga_ABC=2', '__gads=3', 'de-outro-site=4']) p.document.cookie = `${c}; path=/`;
    p.preferencias();
    p.clicar(p.botao(passo));
    assert.equal(p.document.cookie, 'de-outro-site=4', passo);
    t.mock.timers.reset();
  }
});
