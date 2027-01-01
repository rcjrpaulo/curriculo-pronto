// Validation rules for the content files. Pure functions, used by the CLI (scripts/validate.mjs), by the build
// (which refuses to generate the site with invalid content) and by the tests.

import { RE_SLUG, checkKeys, checkSources, checkList, checkText } from './rules.mjs';
import { validateExample } from './validation-example.mjs';

const OCCUPATION_FIELDS = [
  'slug',
  'occupation',
  'area',
  'description',
  'intro',
  'recruiter',
  'objectives',
  'summaries',
  'technicalSkills',
  'softSkills',
  'verbs',
  'achievements',
  'mistakes',
  'questions',
  'related',
  'example',
];
const OPTIONAL_OCCUPATION_FIELDS = ['synonyms', 'sources'];

function checkSlug(errors, slug, expected) {
  if (typeof slug !== 'string' || !RE_SLUG.test(slug))
    errors.push('slug: use lowercase letters, numbers and hyphens, without accents');
  if (expected && slug !== expected) errors.push(`slug: "${slug}" differs from the file name "${expected}.json"`);
}

function checkQuestions(errors, questions) {
  if (!Array.isArray(questions) || questions.length < 2 || questions.length > 5) {
    errors.push('questions: use 2 to 5 questions');
    return;
  }
  questions.forEach((q, i) => {
    if (!checkKeys(errors, `questions[${i}]`, q, ['question', 'answer'])) return;
    checkText(errors, `questions[${i}].question`, q.question, 15, 140);
    checkText(errors, `questions[${i}].answer`, q.answer, 80, 650);
    if (typeof q.question === 'string' && !q.question.endsWith('?'))
      errors.push(`questions[${i}].question: the question must end with "?"`);
  });
}

function checkRelated(errors, { slug, related }, existingSlugs) {
  if (!Array.isArray(related) || related.length < 2 || related.length > 5) {
    errors.push('related: give 2 to 5 slugs of other occupations');
    return;
  }
  for (const r of related) {
    if (typeof r !== 'string' || !RE_SLUG.test(r)) errors.push(`related: invalid slug "${r}"`);
    else if (r === slug) errors.push('related: do not point to the page itself');
    else if (existingSlugs && !existingSlugs.has(r))
      errors.push(`related: "${r}" does not exist in content/occupations/`);
  }
  if (new Set(related).size !== related.length) errors.push('related: there is a repeated slug');
}

// ctx: { fileSlug, areas: Set, existingSlugs: Set | null }
export function validateOccupation(obj, ctx = {}) {
  const errors = [];
  if (!checkKeys(errors, 'root', obj, OCCUPATION_FIELDS, OPTIONAL_OCCUPATION_FIELDS)) return errors;

  checkSlug(errors, obj.slug, ctx.fileSlug);
  checkText(errors, 'occupation', obj.occupation, 3, 60);
  if (ctx.areas && !ctx.areas.has(obj.area)) errors.push(`area: "${obj.area}" does not exist in content/areas.json`);
  checkText(errors, 'description', obj.description, 110, 165);
  checkText(errors, 'intro', obj.intro, 250, 750);
  checkList(errors, 'recruiter', obj.recruiter, 4, 7, 40, 240);
  checkList(errors, 'objectives', obj.objectives, 3, 5, 50, 260);
  checkList(errors, 'summaries', obj.summaries, 1, 3, 200, 650);
  checkList(errors, 'technicalSkills', obj.technicalSkills, 8, 14, 3, 70);
  checkList(errors, 'softSkills', obj.softSkills, 5, 9, 3, 60);
  checkList(errors, 'verbs', obj.verbs, 8, 14, 3, 30);
  checkList(errors, 'achievements', obj.achievements, 4, 7, 50, 240);
  checkList(errors, 'mistakes', obj.mistakes, 4, 7, 50, 260);
  if (obj.synonyms !== undefined) checkList(errors, 'synonyms', obj.synonyms, 1, 6, 3, 50);

  checkQuestions(errors, obj.questions);
  checkRelated(errors, obj, ctx.existingSlugs);
  checkSources(errors, 'sources', obj.sources);
  errors.push(...validateExample(obj.example));
  return errors;
}

// Checks across files: texts that must not be repeated from one occupation to another.
export function validateOccupationSet(occupations) {
  const errors = [];
  for (const field of ['objectives', 'summaries', 'achievements']) {
    const seen = new Map();
    for (const occupation of occupations) {
      for (const t of occupation[field] || []) {
        const key = String(t).toLowerCase().replace(/\s+/g, ' ');
        if (seen.has(key) && seen.get(key) !== occupation.slug) {
          errors.push(
            `${occupation.slug}: "${field}" repeats a text from ${seen.get(key)}: "${String(t).slice(0, 60)}..."`
          );
        }
        seen.set(key, occupation.slug);
      }
    }
  }
  const intros = new Map();
  for (const occupation of occupations) {
    if (intros.has(occupation.intro)) errors.push(`${occupation.slug}: same intro as ${intros.get(occupation.intro)}`);
    intros.set(occupation.intro, occupation.slug);
  }
  const exampleNames = new Map();
  for (const occupation of occupations) {
    const name = occupation.example?.resume?.personal?.name;
    if (!name) continue;
    if (exampleNames.has(name))
      errors.push(`${occupation.slug}: the fictitious name "${name}" is already used in ${exampleNames.get(name)}`);
    exampleNames.set(name, occupation.slug);
  }
  return errors;
}
