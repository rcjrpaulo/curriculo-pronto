// Résumé checker: fixed rules that can be explained. No made-up "score".
// Each rule returns a notice with what is wrong and how to fix it. The rules live in checker-*.js, split by
// part of the résumé; only the order in which they run is here.
// Pure function: takes the document and, when known, the number of pages measured on the screen.

import { normalizeResume } from './model.js';
import { checkExperiences, checkEducation } from './checker-history.js';
import { LIMITS, createCollector } from './checker-limits.js';
import { checkLists } from './checker-lists.js';
import { checkPersonal } from './checker-personal.js';
import { checkUppercase, checkTexts } from './checker-texts.js';

function checkTemplate(add, c, template) {
  if (c.experiences.length === 0 && (template === 'executivo' || template === 'compacto')) {
    add(
      'improve',
      'template-without-experience',
      'template',
      'Este modelo destaca a experiência',
      'Como você ainda não listou experiência, o modelo "Primeiro Emprego" valoriza melhor a formação e os cursos.'
    );
  }
}

function checkPageCount(add, metrics) {
  const pages = Number(metrics);
  if (Number.isFinite(pages) && pages > 0) {
    if (pages > LIMITS.pagesMax) {
      add(
        'improve',
        'pages-too-many',
        'template',
        `O currículo está com ${Math.ceil(pages)} páginas`,
        'O ideal é uma página, no máximo duas. Corte experiências antigas, cursos sem relação com a vaga e descrições longas, ou use o modelo Compacto.'
      );
    } else if (pages > 1 && pages <= 1.15) {
      add(
        'improve',
        'page-almost-empty',
        'template',
        'Falta pouco para caber em uma página',
        'Só algumas linhas passaram para a segunda página. Enxugue um pouco o texto ou troque para o modelo Compacto.'
      );
    }
  }
}

export function check(resumeDoc, options = {}) {
  const doc = resumeDoc || {};
  const c = normalizeResume(doc.resume);
  const { notices, add } = createCollector();
  checkPersonal(add, c);
  checkTexts(add, c);
  checkExperiences(add, c, options.today instanceof Date ? options.today : new Date());
  checkEducation(add, c);
  checkLists(add, c);
  checkUppercase(add, c);
  checkTemplate(add, c, doc.template);
  checkPageCount(add, options.pages);
  return notices;
}

export function summarizeCheck(notices) {
  const fix = notices.filter(a => a.level === 'fix').length;
  const improve = notices.filter(a => a.level === 'improve').length;
  return { fix, improve, total: notices.length };
}
