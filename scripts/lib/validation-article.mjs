// Validates a Markdown article (guide, situation or page text): front matter, questions, sources and body.

import { TEMPLATE_IDS } from '../../src/js/model.js';
import { countWords, markdownToHtml } from './markdown.mjs';
import { RE_SLUG, checkSources } from './rules.mjs';

const ARTICLE_FIELDS = ['title', 'shortTitle', 'description', 'summary', 'updatedAt'];
const OPTIONAL_ARTICLE_FIELDS = ['order', 'example', 'template', 'questions', 'sources', 'seoTitle'];

// [field, minimum, maximum, message]. A missing field was already reported in checkFields.
const LENGTHS = [
  ['title', 20, 90, n => `"title" must have 20 to 90 characters (has ${n})`],
  ['shortTitle', 0, 40, () => '"shortTitle" must have up to 40 characters'],
  ['description', 110, 165, n => `"description" must have 110 to 165 characters (has ${n})`],
  ['summary', 60, 240, n => `"summary" must have 60 to 240 characters (has ${n})`],
];

function checkFields(error, m) {
  for (const k of ARTICLE_FIELDS)
    if (typeof m[k] !== 'string' || !m[k].trim()) error(`missing "${k}" in the front matter`);
  for (const k of Object.keys(m)) {
    if (!ARTICLE_FIELDS.includes(k) && !OPTIONAL_ARTICLE_FIELDS.includes(k))
      error(`unknown field "${k}" in the front matter`);
  }
}

function checkFormats(error, m, occupationSlugs) {
  for (const [field, min, max, message] of LENGTHS) {
    const v = m[field];
    if (typeof v === 'string' && (v.length < min || v.length > max)) error(message(v.length));
  }
  if (typeof m.updatedAt === 'string' && !/^\d{4}-\d{2}-\d{2}$/.test(m.updatedAt))
    error('"updatedAt" must be YYYY-MM-DD');
  if (m.example !== undefined && !occupationSlugs.has(m.example))
    error(`"example" points to the occupation "${m.example}", which does not exist`);
  if (m.template !== undefined && !TEMPLATE_IDS.includes(m.template)) error(`invalid "template" "${m.template}"`);
}

const isValidQuestion = q =>
  q &&
  typeof q.question === 'string' &&
  typeof q.answer === 'string' &&
  q.question.trim().endsWith('?') &&
  q.answer.trim().length >= 60;

function checkQuestions(error, questions) {
  if (questions === undefined) return;
  if (!Array.isArray(questions)) {
    error('"questions" must be a list');
    return;
  }
  questions.forEach((q, i) => {
    if (!isValidQuestion(q))
      error(`questions[${i}] needs "question" (ending in ?) and "answer" (with at least 60 characters)`);
  });
}

function checkBody(error, { body, type }) {
  const minimum = type === 'page' ? 150 : 450;
  try {
    const { headings } = markdownToHtml(body);
    const words = countWords(body);
    if (words < minimum) error(`text too short (${words} words, minimum ${minimum})`);
    if (type !== 'page' && headings.filter(t => t.level === 2).length < 3) error('use at least 3 subheadings (##)');
  } catch (e) {
    error(e.message);
  }
  if (/<\/?[a-z][^>]*>/i.test(body)) error('do not use HTML in the text, only the markdown documented in the README');
  if (/lorem ipsum/i.test(body) || /\b(TODO|FIXME)\b/.test(body)) error('contains placeholder text');
}

// ctx: { occupationSlugs: Set }
export function validateArticle(article, ctx) {
  if (article.readError) return [`${article.file}: ${article.readError}`];
  const errors = [];
  const error = message => errors.push(message);
  const m = article.meta;
  checkFields(error, m);
  if (!RE_SLUG.test(article.slug)) error('the file name must be lowercase, with hyphens and without accents');
  checkFormats(error, m, ctx.occupationSlugs);
  checkQuestions(error, m.questions);
  checkSources(errors, 'sources', m.sources);
  checkBody(error, article);
  return errors.map(e => `${article.file}: ${e}`);
}
