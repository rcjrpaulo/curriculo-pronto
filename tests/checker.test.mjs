import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeCheck, check } from '../src/js/checker.js';
import { isUnprofessionalEmail } from '../src/js/checker-personal.js';
import { newDocument } from '../src/js/model.js';
import { salesDoc } from './_support.mjs';

const ids = (doc, options) => check(doc, { today: new Date('2026-12-30T12:00:00'), ...options }).map(a => a.id);
const withChange = change => {
  const d = salesDoc();
  change(d.resume, d);
  return d;
};

test('a complete example has nothing to fix', () => {
  const notices = check(salesDoc(), { pages: 1, today: new Date('2026-12-30T12:00:00') });
  assert.deepEqual(
    notices.filter(a => a.level === 'fix'),
    []
  );
});

test('every notice has level, id, section, title and detail', () => {
  const notices = check(
    newDocument({
      resume: {
        personal: { name: 'ana' },
        experiences: [{ jobTitle: '', company: '' }],
        education: [{}],
        courses: [{}],
        languages: [{}],
      },
    }),
    { pages: 3 }
  );
  assert.ok(notices.length > 5);
  for (const a of notices) {
    assert.ok(['fix', 'improve'].includes(a.level), a.id);
    assert.ok(a.id && a.section && a.title && a.detail, a.id);
  }
  const r = summarizeCheck(notices);
  assert.equal(r.total, notices.length);
  assert.equal(r.fix + r.improve, r.total);
});

test('contact data', () => {
  assert.ok(ids(withChange(c => (c.personal.phone = ''))).includes('phone-missing'));
  assert.ok(ids(withChange(c => (c.personal.phone = '9123'))).includes('phone-invalid'));
  assert.ok(ids(withChange(c => (c.personal.email = ''))).includes('email-missing'));
  assert.ok(ids(withChange(c => (c.personal.email = 'ana arroba exemplo'))).includes('email-invalid'));
  assert.ok(ids(withChange(c => (c.personal.email = 'gatinha_manhosa@exemplo.com'))).includes('email-informal'));
  assert.ok(ids(withChange(c => (c.personal.name = ''))).includes('name-missing'));
  assert.ok(ids(withChange(c => (c.personal.name = 'Rafael'))).includes('name-incomplete'));
  assert.ok(ids(withChange(c => (c.personal.city = ''))).includes('city-missing'));
  const ok = ids(salesDoc());
  for (const id of [
    'phone-missing',
    'phone-invalid',
    'email-missing',
    'email-invalid',
    'email-informal',
    'name-missing',
    'name-incomplete',
  ])
    assert.equal(ok.includes(id), false, id);
});

test('unprofessional e-mail: reports nicknames and long numbers, without false positives on last names', () => {
  for (const e of ['gatinha.linda@exemplo.com', 'joao123456@exemplo.com', 'princesa_ana@exemplo.com'])
    assert.equal(isUnprofessionalEmail(e), true, e);
  for (const e of [
    'ana.amorim@exemplo.com',
    'carlos.gatto@exemplo.com',
    'rafael.prado@exemplo.com',
    'maria.souza92@exemplo.com',
    '',
  ])
    assert.equal(isUnprofessionalEmail(e), false, e);
});

test('ID documents and marital status in the résumé', () => {
  assert.ok(ids(withChange(c => (c.additional = 'CPF: 123.456.789-09\nRG 12.345.678-9'))).includes('id-documents'));
  assert.ok(ids(withChange(c => (c.additional = 'Estado civil: casado, 2 filhos'))).includes('marital-status'));
});

test('objective and summary', () => {
  assert.ok(
    ids(withChange(c => Object.assign(c, { objective: '' }) && (c.personal.jobTitle = ''))).includes(
      'objective-missing'
    )
  );
  assert.equal(
    ids(withChange(c => (c.objective = ''))).includes('objective-missing'),
    false,
    'the job title under the name already says the position'
  );
  assert.ok(
    ids(
      withChange(
        c => (c.objective = 'Busco uma oportunidade em uma empresa sólida onde eu possa crescer profissionalmente.')
      )
    ).includes('objective-generic')
  );
  assert.ok(
    ids(withChange(c => (c.objective = 'Vendedor em loja de calçados. '.repeat(20)))).includes('objective-too-long')
  );
  assert.ok(
    ids(withChange(c => (c.summary = 'Vendedor com experiência em lojas de rua e de shopping. '.repeat(30)))).includes(
      'summary-too-long'
    )
  );
  assert.ok(ids(withChange(c => (c.summary = 'Vendedor.'))).includes('summary-too-short'));
});

test('experiences: fields and dates', () => {
  assert.ok(ids(withChange(c => (c.experiences[0].jobTitle = ''))).includes('exp-no-job-title'));
  assert.ok(ids(withChange(c => (c.experiences[0].company = ''))).includes('exp-no-company'));
  assert.ok(ids(withChange(c => (c.experiences[0].start = ''))).includes('exp-no-start'));
  assert.ok(ids(withChange(c => (c.experiences[0].start = '13/2023'))).includes('exp-invalid-date'));
  assert.ok(ids(withChange(c => Object.assign(c.experiences[0], { current: false, end: '' }))).includes('exp-no-end'));
  assert.ok(
    ids(withChange(c => Object.assign(c.experiences[1], { start: '02/2023', end: '02/2021' }))).includes(
      'exp-end-before-start'
    )
  );
  assert.ok(ids(withChange(c => (c.experiences[0].description = ''))).includes('exp-no-description'));
  assert.ok(
    ids(
      withChange(
        c =>
          (c.experiences[0].description = Array.from(
            { length: 12 },
            (_, i) => `Linha ${i} of the experience description`
          ).join('\n'))
      )
    ).includes('exp-long-description')
  );
  const notice = check(withChange(c => (c.experiences[1].jobTitle = ''))).find(a => a.id === 'exp-no-job-title');
  assert.equal(notice.index, 1);
  assert.equal(notice.section, 'experiences');
});

test('a gap between jobs longer than a year gives an improvement notice, not an error', () => {
  const notices = check(
    withChange(c => Object.assign(c.experiences[1], { start: '01/2015', end: '01/2017' })),
    { today: new Date('2026-12-30T12:00:00') }
  );
  const gap = notices.find(a => a.id === 'gap');
  assert.ok(gap);
  assert.equal(gap.level, 'improve');
});

test('education, courses, languages and skills', () => {
  assert.ok(ids(withChange(c => (c.education = []))).includes('education-missing'));
  assert.ok(ids(withChange(c => (c.education[0].course = ''))).includes('edu-no-course'));
  assert.ok(ids(withChange(c => (c.education[0].institution = ''))).includes('edu-no-institution'));
  assert.ok(ids(withChange(c => (c.skills = []))).includes('skills-missing'));
  assert.ok(ids(withChange(c => (c.skills = ['Excel', 'Vendas']))).includes('skills-too-few'));
  assert.ok(
    ids(withChange(c => (c.skills = Array.from({ length: 20 }, (_, i) => `Habilidade ${i}`)))).includes(
      'skills-too-many'
    )
  );
  assert.ok(
    ids(
      withChange(
        c =>
          (c.skills = [
            ...c.skills.slice(0, 5),
            'Tenho muita facilidade para aprender coisas novas e trabalhar em equipe com todos',
          ])
      )
    ).includes('skill-too-long')
  );
  assert.ok(
    ids(withChange(c => c.courses.push({ name: '', institution: 'X', year: '2024', hours: '' }))).includes(
      'course-no-name'
    )
  );
  assert.ok(ids(withChange(c => c.languages.push({ language: '', level: 'Básico' }))).includes('language-no-name'));
});

test('text all in uppercase', () => {
  assert.ok(
    ids(
      withChange(
        c =>
          (c.summary =
            'VENDEDOR COM QUATRO ANOS DE EXPERIÊNCIA EM LOJAS DE CALÇADOS E MODA, ACOSTUMADO A ATENDER MUITOS CLIENTES POR DIA.')
      )
    ).includes('uppercase')
  );
});

test('pages: more than two must be fixed; slightly over one is a suggestion', () => {
  assert.ok(ids(salesDoc(), { pages: 2.4 }).includes('pages-too-many'));
  assert.ok(ids(salesDoc(), { pages: 1.08 }).includes('page-almost-empty'));
  const one = ids(salesDoc(), { pages: 1 });
  assert.equal(one.includes('pages-too-many') || one.includes('page-almost-empty'), false);
});

test('template for people with experience used without experience', () => {
  const d = withChange(c => (c.experiences = []));
  d.template = 'executivo';
  assert.ok(ids(d).includes('template-without-experience'));
  d.template = 'primeiro-emprego';
  assert.equal(ids(d).includes('template-without-experience'), false);
});

test('an empty résumé reports the essentials and does not break', () => {
  const list = ids(newDocument());
  for (const id of ['name-missing', 'phone-missing', 'email-missing']) assert.ok(list.includes(id), id);
});

test('checker limits: the last accepted value gives no notice, the next one does', () => {
  const experience = (start, end) => ({ jobTitle: 'Caixa', company: 'Mercado', start, end, description: 'Atendi 30' });
  const names = n => Array.from({ length: n }, (_, i) => `Item ${i + 1}`);
  const cases = [
    ['summary-too-short', c => (c.summary = 'a'.repeat(80)), c => (c.summary = 'a'.repeat(79))],
    ['summary-too-long', c => (c.summary = 'a'.repeat(700)), c => (c.summary = 'a'.repeat(701))],
    ['skills-too-many', c => (c.skills = names(14)), c => (c.skills = names(15))],
    [
      'courses-too-many',
      c => (c.courses = names(8).map(name => ({ name, institution: '', year: '2020', hours: '' }))),
      c => (c.courses = names(9).map(name => ({ name, institution: '', year: '2020', hours: '' }))),
    ],
    [
      'gap',
      c => (c.experiences = [experience('12/2021', '06/2022'), experience('01/2020', '12/2020')]),
      c => (c.experiences = [experience('01/2022', '06/2022'), experience('01/2020', '12/2020')]),
    ],
  ];
  for (const [id, accepted, exceeded] of cases) {
    assert.ok(!ids(withChange(accepted)).includes(id), `${id}: within the limit`);
    assert.ok(ids(withChange(exceeded)).includes(id), `${id}: over the limit`);
  }
});
