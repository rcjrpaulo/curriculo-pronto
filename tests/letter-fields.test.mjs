import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LETTER_SITUATIONS,
  MESSAGE_TYPES,
  longDate,
  sentence,
  buildLetter,
  buildMessage,
  linkMailto,
  linkWhatsApp,
  fragment,
} from '../src/js/letter.js';
import { SECTIONS, estimatePages, maskDate, maskPhone } from '../src/js/editor-fields.js';
import { emptyResume, emptyItem } from '../src/js/model.js';

test('sentence and fragment', () => {
  assert.equal(sentence('  tenho 3 anos de experiência '), 'Tenho 3 anos de experiência.');
  assert.equal(sentence('Pronto!'), 'Pronto!');
  assert.equal(sentence(''), '');
  assert.equal(fragment('Sou cliente da loja.'), 'sou cliente da loja');
  assert.equal(fragment('RH e pessoas'), 'RH e pessoas');
});

test('longDate', () => {
  assert.equal(longDate(new Date(2026, 11, 30)), '30 de dezembro de 2026');
  assert.equal(longDate(new Date(2027, 2, 1)), '1 de março de 2027');
});

test('buildLetter: complete structure with the fields filled in', () => {
  const letter = buildLetter(
    {
      name: 'Ana Paula Ferreira',
      phone: '(81) 90000-0000',
      email: 'ana@exemplo.com',
      city: 'Recife',
      position: 'auxiliar administrativo',
      company: 'Transportes Boa Viagem',
      recipient: '',
      foundAt: 'no site de vagas',
      situation: 'experienced',
      introduction: 'sou auxiliar administrativo há 3 anos',
      strength1: 'organizei o arquivo de notas fiscais',
      reason: 'moro no bairro',
      availability: 'início imediato',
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
    assert.ok(letter.includes(t), t);
  }
  assert.equal(/undefined|null|\[object/.test(letter), false);
  assert.equal(/\n{3,}/.test(letter), false, 'no leftover blank lines');
});

test('buildLetter: every situation and empty fields produce clean text', () => {
  for (const s of LETTER_SITUATIONS) {
    for (const fields of [
      {},
      { situation: s.id },
      { situation: s.id, name: 'João', position: 'atendente', tone: 'direct' },
    ]) {
      const letter = buildLetter(fields, new Date(2026, 11, 30));
      assert.ok(letter.length > 40, s.id);
      assert.equal(/undefined|null|\[object|  +/.test(letter), false, `${s.id}: ${letter}`);
      assert.equal(/ [.,]/.test(letter), false, `${s.id}: space before punctuation`);
    }
  }
});

test('buildMessage: e-mail has a subject; WhatsApp does not', () => {
  for (const t of MESSAGE_TYPES) {
    const email = buildMessage({
      type: t.id,
      channel: 'email',
      name: 'Rafael Prado',
      position: 'vendedor',
      company: 'Passo Certo',
      phone: '(31) 90000-0000',
    });
    assert.ok(email.subject.length > 5, t.id);
    assert.ok(email.body.includes('Rafael Prado'), t.id);
    assert.equal(/undefined|null|\[object/.test(email.subject + email.body), false, t.id);
    const whatsapp = buildMessage({ type: t.id, channel: 'whatsapp', name: 'Rafael Prado', position: 'vendedor' });
    assert.equal(whatsapp.subject, '', t.id);
    assert.ok(whatsapp.body.length > 20, t.id);
    const empty = buildMessage({ type: t.id });
    assert.equal(/undefined|null|  +| [.,]/.test(empty.body), false, `${t.id}: ${empty.body}`);
  }
  assert.match(
    buildMessage({ type: 'reply', position: 'vendedor', name: 'Rafael Prado' }).subject,
    /^Currículo - vendedor - Rafael Prado$/
  );
});

test('buildMessage: a referral without the name of who referred does not use a gendered word', () => {
  const { body } = buildMessage({ type: 'referral', name: 'Ana', position: 'recepcionista' });
  assert.ok(body.includes('Recebi uma indicação'));
  assert.equal(/indicad[oa]\b/.test(body), false);
});

test('an unknown message type falls back to the default', () => {
  assert.deepEqual(buildMessage({ type: '__proto__', position: 'x' }), buildMessage({ type: 'reply', position: 'x' }));
});

test('linkMailto and linkWhatsApp', () => {
  assert.equal(
    linkMailto('rh@exemplo.com', 'Currículo - Vendedor', 'Olá.\n\nSegue.'),
    'mailto:rh@exemplo.com?subject=Curr%C3%ADculo%20-%20Vendedor&body=Ol%C3%A1.%0A%0ASegue.'
  );
  assert.equal(linkMailto('', 'a', 'b'), 'mailto:?subject=a&body=b');
  assert.equal(linkWhatsApp('Olá, tudo bem?'), 'https://wa.me/?text=Ol%C3%A1%2C%20tudo%20bem%3F');
  assert.equal(linkWhatsApp('oi', '(31) 91234-5678'), 'https://wa.me/5531912345678?text=oi');
  assert.equal(linkWhatsApp('oi', '+55 31 91234-5678'), 'https://wa.me/5531912345678?text=oi');
});

test('maskDate', () => {
  assert.equal(maskDate('032021'), '03/2021');
  assert.equal(maskDate('03/2021'), '03/2021');
  assert.equal(maskDate('0320'), '03/20');
  assert.equal(maskDate('2021'), '2021');
  assert.equal(maskDate('1'), '1');
  assert.equal(maskDate('03/'), '03/');
  assert.equal(maskDate('abc'), '');
  assert.equal(maskDate('0320219999'), '03/2021');
});

test('maskPhone', () => {
  assert.equal(maskPhone('11912345678'), '(11) 91234-5678');
  assert.equal(maskPhone('1132345678'), '(11) 3234-5678');
  assert.equal(maskPhone('(11) 91234-5678'), '(11) 91234-5678');
  assert.equal(maskPhone('119'), '(11) 9');
  assert.equal(maskPhone('+55 11 91234-5678'), '+55 11 91234-5678');
  assert.equal(maskPhone('11 91234-5678 ramal 2'), '11 91234-5678 ramal 2');
  assert.equal(maskPhone(''), '');
});

test('estimatePages', () => {
  const A4 = 1123;
  const margins = 106;
  assert.equal(estimatePages(900, A4, margins), 1);
  assert.equal(estimatePages(A4, A4, margins), 1);
  assert.ok(estimatePages(A4 + 80, A4, margins) > 1 && estimatePages(A4 + 80, A4, margins) < 1.15);
  assert.ok(estimatePages(A4 * 2, A4, margins) > 2);
  assert.equal(estimatePages(0, A4, margins), 1);
  assert.equal(estimatePages(NaN, A4, margins), 1);
  assert.equal(estimatePages(2000, 100, 100), 1);
});

test('the form covers every field of the résumé, with no orphan field', () => {
  const empty = emptyResume();
  const sectionIds = SECTIONS.map(s => s.id);
  assert.deepEqual(sectionIds, [
    'personal',
    'objective',
    'summary',
    'experiences',
    'education',
    'courses',
    'languages',
    'skills',
    'additional',
  ]);
  const personal = SECTIONS.find(s => s.id === 'personal');
  assert.deepEqual(personal.fields.map(c => c.id).sort(), Object.keys(empty.personal).sort());
  for (const list of ['experiences', 'education', 'courses', 'languages']) {
    const section = SECTIONS.find(s => s.id === list);
    assert.deepEqual(section.fields.map(c => c.id).sort(), Object.keys(emptyItem[list]()).sort(), list);
  }
});
