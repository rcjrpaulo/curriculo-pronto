// As telas dos geradores de carta e de mensagem para enviar o currículo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CHAVE } from '../src/js/armazenamento.js';
import { PAYLOADS } from './_apoio.mjs';
import { abrirPagina, paginasDe } from './_tela.mjs';

const paginas = paginasDe();
const carta = paginas.carta().html;
const email = paginas.email().html;

const abrir = async (t, html, o = {}) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: new Date(2026, 11, 30, 12) });
  const p = await abrirPagina(t, { html, scripts: ['ferramentas'], ...o });
  return Object.assign(p, { passar: ms => t.mock.timers.tick(ms), corpo: () => p.$('#saida-corpo').value });
};
const curriculoCom = pessoal => JSON.stringify({ ativo: 'c1', docs: { c1: { curriculo: { pessoal } } } });

test('carta: o texto muda enquanto a pessoa digita e os campos ficam guardados', async t => {
  const p = await abrir(t, carta);
  assert.match(p.corpo(), /30 de dezembro de 2026/);
  p.digitar('#f-vaga', 'caixa');
  p.digitar('#f-tom', 'direto', 'change');
  assert.match(p.corpo(), /Tenho interesse na vaga de caixa\./);
  assert.match(p.corpo(), /^Olá\.$/m);
  const guardado = p.guardado('curriculo-pronto:carta:v1');
  assert.deepEqual([guardado.vaga, guardado.tom], ['caixa', 'direto']);
  assert.ok(p.evento(p.$('form'), 'submit').defaultPrevented);
});

test('carta: volta com o que foi digitado e aproveita nome e contato do currículo', async t => {
  const p = await abrir(t, carta, {
    salvo: {
      'curriculo-pronto:carta:v1': JSON.stringify({
        nome: 'Ana',
        tom: 'direto',
        situacao: 'inventada',
        empresa: 'x'.repeat(3000),
        ponto1: 7,
      }),
      [CHAVE]: curriculoCom({
        nome: 'Outra',
        telefone: '(81) 90000-0000',
        email: 'ana@exemplo.com',
        cidade: 'Recife, PE (Boa Viagem)',
        cargo: 'Caixa',
      }),
    },
  });
  const v = id => p.$(`#f-${id}`).value;
  assert.deepEqual(['nome', 'telefone', 'email', 'cidade', 'vaga', 'tom', 'ponto1'].map(v), [
    'Ana',
    '(81) 90000-0000',
    'ana@exemplo.com',
    'Recife',
    'Caixa',
    'direto',
    '',
  ]);
  assert.equal(v('situacao'), 'experiente', 'opção que não existe é ignorada');
  assert.equal(v('empresa').length, 2000);
});

test('dados guardados adulterados ou quebrados não derrubam a tela nem viram HTML', async t => {
  const casos = ['{quebrado', '[]', '"texto"', 'null', '7', JSON.stringify({ nome: PAYLOADS[0], __proto__: { x: 1 } })];
  for (const guardado of casos) {
    const p = await abrir(t, carta, { salvo: { 'curriculo-pronto:carta:v1': guardado, [CHAVE]: guardado } });
    assert.match(p.corpo(), /Atenciosamente,/, guardado);
    assert.equal(p.$('img[onerror]'), null);
    t.mock.timers.reset();
  }
  for (const estado of [
    { ativo: 'x', docs: {} },
    { docs: { undefined: {} } },
    { ativo: 'c1', docs: { c1: { curriculo: {} } } },
    JSON.parse(curriculoCom({})),
  ]) {
    const p = await abrir(t, carta, { salvo: { [CHAVE]: JSON.stringify(estado) } });
    assert.equal(p.$('#f-nome').value, '');
    t.mock.timers.reset();
  }
});

test('sem acesso ao armazenamento o gerador funciona, só não lembra', async t => {
  const p = await abrir(t, carta, { semAcesso: true });
  p.digitar('#f-nome', 'Ana');
  assert.match(p.corpo(), /Ana$/);
  p.clicar('[data-limpar]');
  assert.equal(p.$('#f-nome').value, '');
});

test('carta: copiar, baixar .txt, imprimir e limpar', async t => {
  const p = await abrir(t, carta, { clipboard: 'ok' });
  p.digitar('#f-nome', 'Ana');
  p.digitar('#f-tom', 'direto');
  p.clicar('[data-copiar-saida]');
  await p.esperar();
  assert.deepEqual(p.chamadas.copiados, [p.corpo()]);
  assert.equal(p.texto('[data-copiar-saida]'), 'Copiado');
  p.passar(1600);
  assert.equal(p.texto('[data-copiar-saida]'), 'Copiar carta');
  p.clicar('[data-baixar-txt]');
  const [{ nome, blob }] = p.chamadas.downloads;
  assert.equal(nome, 'carta-de-apresentacao.txt');
  assert.equal(await blob.text(), p.corpo());
  p.passar(2000);
  assert.equal(p.chamadas.liberadas.length, 1);
  p.$('#saida-corpo').value = '<b>editada</b>';
  p.clicar('[data-imprimir]');
  p.clicar('[data-imprimir]');
  assert.equal(p.chamadas.impressoes, 2);
  assert.equal(p.$$('#carta-impressao').length, 1);
  assert.equal(p.$('#carta-impressao').textContent, '<b>editada</b>');
  p.clicar('[data-limpar]');
  assert.deepEqual([p.$('#f-nome').value, p.$('#f-tom').value], ['', 'formal']);
  assert.equal(p.guardado('curriculo-pronto:carta:v1'), null);
  p.clicar('h1');
});

test('copiar em navegador sem área de transferência usa o jeito antigo', async t => {
  const p = await abrir(t, carta);
  p.clicar('[data-copiar-saida]');
  await p.esperar();
  assert.deepEqual(p.chamadas.comandos, [['copy', p.corpo()]]);
  assert.equal(p.texto('[data-copiar-saida]'), 'Copiado');
});

test('mensagem: cada tipo mostra só os campos que usa', async t => {
  const p = await abrir(t, email);
  const visiveis = () =>
    ['indicadoPor', 'dataEnvio', 'apresentacao', 'codigo'].filter(g => !p.$(`[data-grupo="${g}"]`).hidden);
  assert.deepEqual(visiveis(), ['apresentacao', 'codigo']);
  p.digitar('#f-tipo', 'indicacao', 'change');
  assert.deepEqual(visiveis(), ['indicadoPor', 'apresentacao']);
  p.digitar('#f-tipo', 'retorno', 'change');
  assert.deepEqual(visiveis(), ['dataEnvio']);
});

test('mensagem: links de e-mail e WhatsApp com o destino certo, que não é guardado', async t => {
  const p = await abrir(t, email);
  const link = qual => p.$(`[data-abrir-${qual}]`);
  p.digitar('#f-vaga', 'caixa');
  p.digitar('#f-paraQuem', 'vagas@exemplo.com');
  assert.match(link('email').href, /^mailto:vagas@exemplo\.com\?subject=Curr/);
  assert.match(link('whatsapp').href, /^https:\/\/wa\.me\/\?text=/);
  assert.ok(link('whatsapp').hidden && !link('email').hidden);
  p.digitar('#f-canal', 'whatsapp', 'change');
  p.digitar('#f-paraQuem', '(81) 90000-0000');
  assert.match(link('whatsapp').href, /^https:\/\/wa\.me\/5581900000000\?text=/);
  assert.match(link('email').href, /^mailto:\?/);
  assert.ok(!link('whatsapp').hidden && link('email').hidden && p.$('[data-bloco-assunto]').hidden);
  assert.ok(!('paraQuem' in p.guardado('curriculo-pronto:mensagem:v1')));
});

test('mensagem: o que a pessoa edita à mão vai para os links', async t => {
  const p = await abrir(t, email);
  p.digitar('#saida-assunto', 'Meu assunto');
  p.digitar('#saida-corpo', 'a&b=c\n<script>');
  assert.ok(p.$('[data-abrir-email]').href.endsWith('?subject=Meu%20assunto&body=a%26b%3Dc%0A%3Cscript%3E'));
  p.evento(p.$('form'), 'input');
  p.evento(p.$('form'), 'change');
  assert.equal(p.corpo(), 'a&b=c\n<script>', 'evento de fora dos campos não refaz o texto');
});

test('página mais simples: gerador sem os botões e sem assunto continua montando o texto', async t => {
  const p = await abrir(
    t,
    '<form data-ferramenta="mensagem"><select data-campo="tipo"><option value="resposta">r</option></select><input data-campo="vaga"></form><textarea id="saida-corpo"></textarea><a data-abrir-email></a>'
  );
  p.digitar('[data-campo="vaga"]', 'caixa');
  assert.match(p.corpo(), /a vaga de caixa/);
  assert.match(p.$('[data-abrir-email]').href, /^mailto:\?subject=&body=/);
  assert.ok(p.evento(p.$('form'), 'submit').defaultPrevented);
});

test('página sem gerador: o script não faz nada', async t => {
  const p = await abrir(t, '<main></main>');
  assert.equal(p.document.documentElement.dataset.ferramentaPronta, undefined);
});
