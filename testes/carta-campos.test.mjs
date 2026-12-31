import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SITUACOES_CARTA,
  TIPOS_MENSAGEM,
  dataPorExtenso,
  frase,
  gerarCarta,
  gerarMensagem,
  linkMailto,
  linkWhatsApp,
  trecho,
} from '../src/js/carta.js';
import { SECOES, estimarPaginas, mascararData, mascararTelefone } from '../src/js/editor-campos.js';
import { curriculoVazio, itemVazio } from '../src/js/modelo.js';

test('frase e trecho', () => {
  assert.equal(frase('  tenho 3 anos de experiência '), 'Tenho 3 anos de experiência.');
  assert.equal(frase('Pronto!'), 'Pronto!');
  assert.equal(frase(''), '');
  assert.equal(trecho('Sou cliente da loja.'), 'sou cliente da loja');
  assert.equal(trecho('RH e pessoas'), 'RH e pessoas');
});

test('dataPorExtenso', () => {
  assert.equal(dataPorExtenso(new Date(2026, 11, 30)), '30 de dezembro de 2026');
  assert.equal(dataPorExtenso(new Date(2027, 2, 1)), '1 de março de 2027');
});

test('gerarCarta: estrutura completa com os campos preenchidos', () => {
  const carta = gerarCarta(
    {
      nome: 'Ana Paula Ferreira',
      telefone: '(81) 90000-0000',
      email: 'ana@exemplo.com',
      cidade: 'Recife',
      vaga: 'auxiliar administrativo',
      empresa: 'Transportes Boa Viagem',
      destinatario: '',
      ondeViu: 'no site de vagas',
      situacao: 'experiente',
      apresentacao: 'sou auxiliar administrativo há 3 anos',
      ponto1: 'organizei o arquivo de notas fiscais',
      motivo: 'moro no bairro',
      disponibilidade: 'início imediato',
    },
    new Date(2026, 11, 30)
  );
  for (const t of [
    'Recife, 30 de dezembro de 2026',
    'auxiliar administrativo',
    'Transportes Boa Viagem',
    'Ana Paula Ferreira',
    '(81) 90000-0000',
    'Prezada equipe de seleção,',
  ]) {
    assert.ok(carta.includes(t), t);
  }
  assert.equal(/undefined|null|\[object/.test(carta), false);
  assert.equal(/\n{3,}/.test(carta), false, 'sem linhas em branco sobrando');
});

test('gerarCarta: todas as situações e campos vazios produzem texto limpo', () => {
  for (const s of SITUACOES_CARTA) {
    for (const campos of [{}, { situacao: s.id }, { situacao: s.id, nome: 'João', vaga: 'atendente', tom: 'direto' }]) {
      const carta = gerarCarta(campos, new Date(2026, 11, 30));
      assert.ok(carta.length > 40, s.id);
      assert.equal(/undefined|null|\[object|  +/.test(carta), false, `${s.id}: ${carta}`);
      assert.equal(/ [.,]/.test(carta), false, `${s.id}: espaço antes de pontuação`);
    }
  }
});

test('gerarMensagem: e-mail tem assunto; WhatsApp não', () => {
  for (const t of TIPOS_MENSAGEM) {
    const email = gerarMensagem({
      tipo: t.id,
      canal: 'email',
      nome: 'Rafael Prado',
      vaga: 'vendedor',
      empresa: 'Passo Certo',
      telefone: '(31) 90000-0000',
    });
    assert.ok(email.assunto.length > 5, t.id);
    assert.ok(email.corpo.includes('Rafael Prado'), t.id);
    assert.equal(/undefined|null|\[object/.test(email.assunto + email.corpo), false, t.id);
    const zap = gerarMensagem({ tipo: t.id, canal: 'whatsapp', nome: 'Rafael Prado', vaga: 'vendedor' });
    assert.equal(zap.assunto, '', t.id);
    assert.ok(zap.corpo.length > 20, t.id);
    const vazio = gerarMensagem({ tipo: t.id });
    assert.equal(/undefined|null|  +| [.,]/.test(vazio.corpo), false, `${t.id}: ${vazio.corpo}`);
  }
  assert.match(
    gerarMensagem({ tipo: 'resposta', vaga: 'vendedor', nome: 'Rafael Prado' }).assunto,
    /^Currículo - vendedor - Rafael Prado$/
  );
});

test('gerarMensagem: indicação sem o nome de quem indicou não usa palavra com gênero', () => {
  const { corpo } = gerarMensagem({ tipo: 'indicacao', nome: 'Ana', vaga: 'recepcionista' });
  assert.ok(corpo.includes('Recebi uma indicação'));
  assert.equal(/indicad[oa]\b/.test(corpo), false);
});

test('tipo de mensagem desconhecido cai no padrão', () => {
  assert.deepEqual(gerarMensagem({ tipo: '__proto__', vaga: 'x' }), gerarMensagem({ tipo: 'resposta', vaga: 'x' }));
});

test('linkMailto e linkWhatsApp', () => {
  assert.equal(
    linkMailto('rh@exemplo.com', 'Currículo - Vendedor', 'Olá.\n\nSegue.'),
    'mailto:rh@exemplo.com?subject=Curr%C3%ADculo%20-%20Vendedor&body=Ol%C3%A1.%0A%0ASegue.'
  );
  assert.equal(linkMailto('', 'a', 'b'), 'mailto:?subject=a&body=b');
  assert.equal(linkWhatsApp('Olá, tudo bem?'), 'https://wa.me/?text=Ol%C3%A1%2C%20tudo%20bem%3F');
  assert.equal(linkWhatsApp('oi', '(31) 91234-5678'), 'https://wa.me/5531912345678?text=oi');
  assert.equal(linkWhatsApp('oi', '+55 31 91234-5678'), 'https://wa.me/5531912345678?text=oi');
});

test('mascararData', () => {
  assert.equal(mascararData('032021'), '03/2021');
  assert.equal(mascararData('03/2021'), '03/2021');
  assert.equal(mascararData('0320'), '03/20');
  assert.equal(mascararData('2021'), '2021');
  assert.equal(mascararData('1'), '1');
  assert.equal(mascararData('03/'), '03/');
  assert.equal(mascararData('abc'), '');
  assert.equal(mascararData('0320219999'), '03/2021');
});

test('mascararTelefone', () => {
  assert.equal(mascararTelefone('11912345678'), '(11) 91234-5678');
  assert.equal(mascararTelefone('1132345678'), '(11) 3234-5678');
  assert.equal(mascararTelefone('(11) 91234-5678'), '(11) 91234-5678');
  assert.equal(mascararTelefone('119'), '(11) 9');
  assert.equal(mascararTelefone('+55 11 91234-5678'), '+55 11 91234-5678');
  assert.equal(mascararTelefone('11 91234-5678 ramal 2'), '11 91234-5678 ramal 2');
  assert.equal(mascararTelefone(''), '');
});

test('estimarPaginas', () => {
  const A4 = 1123;
  const margens = 106;
  assert.equal(estimarPaginas(900, A4, margens), 1);
  assert.equal(estimarPaginas(A4, A4, margens), 1);
  assert.ok(estimarPaginas(A4 + 80, A4, margens) > 1 && estimarPaginas(A4 + 80, A4, margens) < 1.15);
  assert.ok(estimarPaginas(A4 * 2, A4, margens) > 2);
  assert.equal(estimarPaginas(0, A4, margens), 1);
  assert.equal(estimarPaginas(NaN, A4, margens), 1);
  assert.equal(estimarPaginas(2000, 100, 100), 1);
});

test('o formulário cobre todos os campos do currículo, sem campo órfão', () => {
  const vazio = curriculoVazio();
  const idsSecoes = SECOES.map(s => s.id);
  assert.deepEqual(idsSecoes, [
    'pessoal',
    'objetivo',
    'resumo',
    'experiencias',
    'formacao',
    'cursos',
    'idiomas',
    'habilidades',
    'adicionais',
  ]);
  const pessoal = SECOES.find(s => s.id === 'pessoal');
  assert.deepEqual(pessoal.campos.map(c => c.id).sort(), Object.keys(vazio.pessoal).sort());
  for (const lista of ['experiencias', 'formacao', 'cursos', 'idiomas']) {
    const secao = SECOES.find(s => s.id === lista);
    assert.deepEqual(secao.campos.map(c => c.id).sort(), Object.keys(itemVazio[lista]()).sort(), lista);
  }
});
