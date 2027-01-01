// Validates the example résumé embedded in an occupation file.

import { TEMPLATE_IDS, isValidColor, parseDate, normalizeResume } from '../../src/js/model.js';
import { check } from '../../src/js/checker.js';
import { FORBIDDEN, checkKeys } from './rules.mjs';

// The example is about a made-up person, and it must look made up: no phone or e-mail that could exist.
function checkPerson(errors, where, p) {
  if (p.name.trim().split(/\s+/).length < 2)
    errors.push(`${where}.personal.name: use a fictitious first and last name`);
  if (!/^\(\d{2}\) 9\d{4}-0000$/.test(p.phone))
    errors.push(`${where}.personal.phone: use a clearly fictitious number in the format "(DD) 9XXXX-0000"`);
  if (!/^[a-z0-9._-]+@exemplo\.com$/.test(p.email))
    errors.push(`${where}.personal.email: use a fictitious e-mail ending in @exemplo.com`);
  if (!p.city.trim()) errors.push(`${where}.personal.city: give the city and the state`);
  if (p.linkedin && !/^linkedin\.com\/in\/[a-z0-9-]+-exemplo$/.test(p.linkedin))
    errors.push(`${where}.personal.linkedin: leave it empty or use "linkedin.com/in/nome-exemplo"`);
  if (p.site && !/exemplo\.com/.test(p.site))
    errors.push(`${where}.personal.site: leave it empty or use an address at exemplo.com`);
}

function checkContent(errors, where, c) {
  if (!c.objective.trim()) errors.push(`${where}.objective: the example needs an objective`);
  if (c.education.length < 1) errors.push(`${where}.education: the example needs at least one education item`);
  if (c.skills.length < 6 || c.skills.length > 12)
    errors.push(`${where}.skills: use 6 to 12 skills (has ${c.skills.length})`);
  const everything = JSON.stringify(c);
  for (const re of FORBIDDEN) if (re.test(everything)) errors.push(`${where}: contains a forbidden fragment (${re})`);
}

function checkDates(errors, where, experiences) {
  for (const [i, e] of experiences.entries()) {
    if (e.start && !parseDate(e.start))
      errors.push(`${where}.experiences[${i}].start: invalid date "${e.start}" (use MM/YYYY or YYYY)`);
    if (e.end && !parseDate(e.end)) errors.push(`${where}.experiences[${i}].end: invalid date "${e.end}"`);
    if (e.current && e.end) errors.push(`${where}.experiences[${i}]: when "current" is true, leave "end" empty`);
  }
}

const TOLERATED = new Set(['gap', 'no-numbers', 'template-without-experience', 'skills-too-few']);

/** The example must pass our own checker with nothing to fix. */
function checkWithChecker(errors, where, example) {
  const notices = check(
    { template: example.template, resume: example.resume },
    { today: new Date('2026-12-30T12:00:00Z') }
  );
  for (const a of notices.filter(x => x.level === 'fix')) {
    errors.push(`${where}: the site checker reports "${a.title}" (${a.id})`);
  }
  for (const a of notices.filter(x => x.level === 'improve' && !TOLERATED.has(x.id))) {
    errors.push(`${where}: the site checker suggests "${a.title}" (${a.id}). The example must be clean.`);
  }
}

export function validateExample(example, path = 'example') {
  const errors = [];
  if (!checkKeys(errors, path, example, ['template', 'color', 'resume'])) return errors;
  if (!TEMPLATE_IDS.includes(example.template))
    errors.push(`${path}.template: "${example.template}" does not exist (use ${TEMPLATE_IDS.join(', ')})`);
  if (!isValidColor(example.color)) errors.push(`${path}.color: use a color in the format #rrggbb`);

  const c = example.resume;
  if (!c || typeof c !== 'object') {
    errors.push(`${path}.resume: must be an object`);
    return errors;
  }
  const normalized = normalizeResume(c);
  if (JSON.stringify(normalized) !== JSON.stringify(c)) {
    errors.push(
      `${path}.resume: is not in the canonical format. It must have exactly the fields, in the order and with the types of emptyResume() in src/js/model.js ` +
        '(every field present, even when empty; "status" and "level" with allowed values; skills without empty items).'
    );
    return errors;
  }
  const where = `${path}.resume`;
  checkPerson(errors, where, c.personal);
  checkContent(errors, where, c);
  checkDates(errors, where, c.experiences);
  checkWithChecker(errors, where, example);
  return errors;
}
