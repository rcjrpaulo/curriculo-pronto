// Rules for the short lists: courses, languages and skills.

import { LIMITS } from './checker-limits.js';

function checkCourses(add, c) {
  if (c.courses.length > LIMITS.coursesMax) {
    add(
      'improve',
      'courses-too-many',
      'courses',
      'Muitos cursos listados',
      `São ${c.courses.length}. Deixe os mais recentes e os que têm ligação com a vaga.`
    );
  }
  c.courses.forEach((k, i) => {
    if (!k.name.trim())
      add('fix', 'course-no-name', 'courses', `Falta o nome do curso ${i + 1}`, 'Preencha o nome ou remova o item.', {
        index: i,
      });
  });
}

function checkLanguages(add, c) {
  c.languages.forEach((k, i) => {
    if (!k.language.trim())
      add(
        'fix',
        'language-no-name',
        'languages',
        `Falta o nome do idioma ${i + 1}`,
        'Preencha o idioma ou remova o item.',
        { index: i }
      );
  });
}

function checkSkills(add, c) {
  if (c.skills.length === 0) {
    add(
      'improve',
      'skills-missing',
      'skills',
      'Nenhuma habilidade listada',
      'Liste de 5 a 10: ferramentas, sistemas e conhecimentos que a vaga pede e que você realmente tem.'
    );
  } else if (c.skills.length < LIMITS.skillsMin) {
    add(
      'improve',
      'skills-too-few',
      'skills',
      'Poucas habilidades',
      'Tente chegar a pelo menos 5. Releia o anúncio da vaga e veja o que você sabe fazer do que foi pedido.'
    );
  } else if (c.skills.length > LIMITS.skillsMax) {
    add(
      'improve',
      'skills-too-many',
      'skills',
      'Habilidades demais',
      `São ${c.skills.length}. Com mais de ${LIMITS.skillsMax} a lista perde força: fique com as que a vaga pede.`
    );
  }
  if (c.skills.some(h => h.length > LIMITS.skillMaxChars)) {
    add(
      'improve',
      'skill-too-long',
      'skills',
      'Há habilidade escrita como frase',
      'Cada habilidade deve ter poucas palavras, como "Pacote Office" ou "Atendimento ao cliente".'
    );
  }
}

export function checkLists(add, c) {
  checkCourses(add, c);
  checkLanguages(add, c);
  checkSkills(add, c);
}
