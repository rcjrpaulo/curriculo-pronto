// Experience and education rules: dates, descriptions and gaps.

import { parseDate, lines } from './model.js';
import { LIMITS } from './checker-limits.js';

function monthsSinceZero(d) {
  return d.year * 12 + (d.month ? d.month - 1 : 0);
}

function checkStart(add, e, label, extra) {
  const start = parseDate(e.start);
  if (!e.start.trim()) {
    add(
      'fix',
      'exp-no-start',
      'experiences',
      `Falta a data de início em "${label}"`,
      'Use mês e ano, como 03/2021. Se não lembrar o mês, só o ano já ajuda.',
      extra
    );
  } else if (!start) {
    add(
      'fix',
      'exp-invalid-date',
      'experiences',
      `Data de início estranha em "${label}"`,
      'Use o formato mês/ano (03/2021) ou só o ano (2021).',
      extra
    );
  }
}

function checkEnd(add, e, label, extra) {
  if (e.current) return;
  if (!e.end.trim()) {
    add(
      'fix',
      'exp-no-end',
      'experiences',
      `Falta a data de saída em "${label}"`,
      'Preencha a saída ou marque "Trabalho aqui atualmente".',
      extra
    );
  } else if (!parseDate(e.end)) {
    add(
      'fix',
      'exp-invalid-date',
      'experiences',
      `Data de saída estranha em "${label}"`,
      'Use o formato mês/ano (08/2023) ou só o ano (2023).',
      extra
    );
  }
}

function checkDateOrder(add, e, label, extra) {
  const start = parseDate(e.start);
  const end = e.current ? null : parseDate(e.end);
  if (start && end && monthsSinceZero(end) < monthsSinceZero(start)) {
    add(
      'fix',
      'exp-end-before-start',
      'experiences',
      `A saída vem antes da entrada em "${label}"`,
      'Confira as duas datas: parecem trocadas.',
      extra
    );
  }
}

/** Period worked, in calendar months. An end date with only the year counts until December. */
function periodInMonths(e, now) {
  const start = parseDate(e.start);
  if (!start) return null;
  const end = e.current ? null : parseDate(e.end);
  return {
    start: monthsSinceZero(start),
    end: end ? monthsSinceZero(end) + (end.month ? 0 : 11) : now.getFullYear() * 12 + now.getMonth(),
  };
}

function checkDescription(add, e, label, extra) {
  const items = lines(e.description);
  if (items.length === 0) {
    add(
      'improve',
      'exp-no-description',
      'experiences',
      `Conte o que você fazia em "${label}"`,
      'Duas a quatro linhas com as principais atividades e, se tiver, um resultado.',
      extra
    );
    return;
  }
  if (items.length > LIMITS.descriptionMaxLines || e.description.length > LIMITS.descriptionMaxChars) {
    add(
      'improve',
      'exp-long-description',
      'experiences',
      `Descrição longa em "${label}"`,
      `Fique em até ${LIMITS.descriptionMaxLines} linhas curtas. Deixe o que tem mais a ver com a vaga.`,
      extra
    );
  }
  if (items.some(l => l.length > LIMITS.lineMax)) {
    add(
      'improve',
      'exp-long-line',
      'experiences',
      `Linha comprida demais em "${label}"`,
      'Quebre em duas linhas. Cada linha deve dizer uma coisa só.',
      extra
    );
  }
}

function checkExperience(add, e, i) {
  const label = e.jobTitle.trim() || e.company.trim() || `Experiência ${i + 1}`;
  const extra = { index: i };
  if (!e.jobTitle.trim())
    add(
      'fix',
      'exp-no-job-title',
      'experiences',
      `Falta o cargo em "${label}"`,
      'Escreva o nome do cargo ou da função que você exerceu.',
      extra
    );
  if (!e.company.trim())
    add(
      'fix',
      'exp-no-company',
      'experiences',
      `Falta a empresa em "${label}"`,
      'Se foi trabalho por conta própria, escreva "Autônomo" ou "Trabalho informal".',
      extra
    );

  checkStart(add, e, label, extra);
  checkEnd(add, e, label, extra);
  checkDateOrder(add, e, label, extra);
  checkDescription(add, e, label, extra);
}

function checkNumbers(add, experiences) {
  const described = experiences.filter(e => lines(e.description).length > 0);
  if (described.length > 0 && !described.some(e => /\d/.test(e.description))) {
    add(
      'improve',
      'no-numbers',
      'experiences',
      'Nenhuma experiência tem números',
      'Quantidades tornam o texto concreto: clientes atendidos por dia, tamanho da equipe, prazo, valor de caixa, redução de erros. Use só números verdadeiros.'
    );
  }
}

/** Long gaps between experiences (informative, not an error). */
function checkGaps(add, periods) {
  const sorted = periods.slice().sort((a, b) => a.start - b.start);
  let previousEnd = null;
  for (const period of sorted) {
    if (previousEnd !== null && period.start - previousEnd > LIMITS.gapMonths) {
      add(
        'improve',
        'gap',
        'experiences',
        'Há um intervalo de mais de um ano entre experiências',
        'Não é defeito, mas o recrutador vai perguntar. Se fez curso, trabalho informal ou cuidou da família nesse tempo, vale registrar em uma linha.'
      );
      break;
    }
    previousEnd = previousEnd === null ? period.end : Math.max(previousEnd, period.end);
  }
}

export function checkExperiences(add, c, now) {
  if (c.experiences.length === 0 && c.education.length === 0) {
    add(
      'fix',
      'no-content',
      'education',
      'Falta formação ou experiência',
      'O currículo precisa de pelo menos a sua escolaridade. Se nunca trabalhou, inclua cursos, trabalhos escolares e atividades voluntárias.'
    );
  }

  c.experiences.forEach((e, i) => checkExperience(add, e, i));
  checkNumbers(add, c.experiences);
  checkGaps(add, c.experiences.map(e => periodInMonths(e, now)).filter(Boolean));
}

function checkEducationItem(add, f, i) {
  const label = f.course.trim() || f.institution.trim() || `Formação ${i + 1}`;
  const extra = { index: i };
  if (!f.course.trim())
    add(
      'fix',
      'edu-no-course',
      'education',
      `Falta o nome do curso em "${label}"`,
      'Exemplo: Ensino Médio completo, Técnico em Administração, Pedagogia.',
      extra
    );
  if (!f.institution.trim())
    add(
      'improve',
      'edu-no-institution',
      'education',
      `Falta a instituição em "${label}"`,
      'Escreva o nome da escola ou faculdade.',
      extra
    );
  if (!f.end.trim() && !f.start.trim()) {
    add(
      'improve',
      'edu-no-year',
      'education',
      `Falta o ano em "${label}"`,
      'Informe o ano de conclusão ou a previsão de término.',
      extra
    );
  } else if ((f.start.trim() && !parseDate(f.start)) || (f.end.trim() && !parseDate(f.end))) {
    add(
      'fix',
      'edu-invalid-date',
      'education',
      `Data estranha em "${label}"`,
      'Use só o ano (2022) ou mês/ano (12/2022).',
      extra
    );
  }
}

export function checkEducation(add, c) {
  if (c.education.length === 0 && c.experiences.length > 0) {
    add(
      'fix',
      'education-missing',
      'education',
      'Falta a formação',
      'Informe pelo menos a escolaridade mais alta (ensino médio, técnico ou superior).'
    );
  }
  c.education.forEach((f, i) => checkEducationItem(add, f, i));
}
