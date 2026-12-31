// Regras das listas curtas: cursos, idiomas e habilidades.

import { LIMITES } from './verificador-limites.js';

function verificarCursos(add, c) {
  if (c.cursos.length > LIMITES.cursosMax) {
    add(
      'melhorar',
      'cursos-demais',
      'cursos',
      'Muitos cursos listados',
      `São ${c.cursos.length}. Deixe os mais recentes e os que têm ligação com a vaga.`
    );
  }
  c.cursos.forEach((k, i) => {
    if (!k.nome.trim())
      add(
        'corrigir',
        'curso-sem-nome',
        'cursos',
        `Falta o nome do curso ${i + 1}`,
        'Preencha o nome ou remova o item.',
        { indice: i }
      );
  });
}

function verificarIdiomas(add, c) {
  c.idiomas.forEach((k, i) => {
    if (!k.idioma.trim())
      add(
        'corrigir',
        'idioma-sem-nome',
        'idiomas',
        `Falta o nome do idioma ${i + 1}`,
        'Preencha o idioma ou remova o item.',
        { indice: i }
      );
  });
}

function verificarHabilidades(add, c) {
  if (c.habilidades.length === 0) {
    add(
      'melhorar',
      'habilidades-faltando',
      'habilidades',
      'Nenhuma habilidade listada',
      'Liste de 5 a 10: ferramentas, sistemas e conhecimentos que a vaga pede e que você realmente tem.'
    );
  } else if (c.habilidades.length < LIMITES.habilidadesMin) {
    add(
      'melhorar',
      'habilidades-poucas',
      'habilidades',
      'Poucas habilidades',
      'Tente chegar a pelo menos 5. Releia o anúncio da vaga e veja o que você sabe fazer do que foi pedido.'
    );
  } else if (c.habilidades.length > LIMITES.habilidadesMax) {
    add(
      'melhorar',
      'habilidades-demais',
      'habilidades',
      'Habilidades demais',
      `São ${c.habilidades.length}. Com mais de ${LIMITES.habilidadesMax} a lista perde força: fique com as que a vaga pede.`
    );
  }
  if (c.habilidades.some(h => h.length > LIMITES.habilidadeMaxCaracteres)) {
    add(
      'melhorar',
      'habilidade-longa',
      'habilidades',
      'Há habilidade escrita como frase',
      'Cada habilidade deve ter poucas palavras, como "Pacote Office" ou "Atendimento ao cliente".'
    );
  }
}

export function verificarListas(add, c) {
  verificarCursos(add, c);
  verificarIdiomas(add, c);
  verificarHabilidades(add, c);
}
