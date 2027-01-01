// Rules for the free texts: objective, summary and uppercase text.

import { LIMITS } from './checker-limits.js';

const GENERIC_OBJECTIVES = [
  /crescer (junto )?com a empresa/i,
  /qualquer (vaga|área|area|cargo|função|funcao)/i,
  /dispon[ií]vel para qualquer/i,
  /em busca de (uma )?(nova )?oportunidade\.?$/i,
  /busco (uma )?(nova )?oportunidade\.?$/i,
  /oportunidade de (trabalho|emprego)\.?$/i,
  /colocar em pr[aá]tica (os )?meus conhecimentos/i,
  /crescimento pessoal e profissional/i,
  /empresa s[oó]lida/i,
  /onde (eu )?possa (crescer|me desenvolver)/i,
  /contribuir para o crescimento da empresa/i,
  /^(a|à) disposi[cç][aã]o da empresa\.?$/i,
];

function isMostlyUppercase(v) {
  const letters = String(v || '').replace(/[^A-Za-zÀ-ÿ]/g, '');
  if (letters.length < 30) return false;
  const uppercase = letters.replace(/[^A-ZÀ-Þ]/g, '').length;
  return uppercase / letters.length > 0.7;
}

function checkObjective(add, c) {
  const objective = c.objective.trim();
  if (!objective && !c.personal.jobTitle.trim()) {
    add(
      'improve',
      'objective-missing',
      'objective',
      'Diga qual vaga você procura',
      'Uma linha de objetivo (ou o cargo desejado logo abaixo do nome) mostra na hora para qual vaga é o currículo.'
    );
  }
  if (objective) {
    if (objective.length > LIMITS.objectiveMax) {
      add(
        'improve',
        'objective-too-long',
        'objective',
        'O objetivo está longo',
        `Tem ${objective.length} caracteres. Uma ou duas linhas (até ${LIMITS.objectiveMax}) funcionam melhor: cargo ou área e, no máximo, um diferencial.`
      );
    }
    if (GENERIC_OBJECTIVES.some(re => re.test(objective))) {
      add(
        'improve',
        'objective-generic',
        'objective',
        'O objetivo está genérico',
        'Frases como "crescer com a empresa" ou "qualquer vaga" não dizem nada. Escreva o cargo ou a área que você quer.'
      );
    }
  }
}

function checkSummary(add, c) {
  const summary = c.summary.trim();
  if (summary) {
    if (summary.length > LIMITS.summaryMax) {
      add(
        'improve',
        'summary-too-long',
        'summary',
        'O resumo está longo',
        `Tem ${summary.length} caracteres. Tente ficar em 3 a 5 linhas (até ${LIMITS.summaryMax}).`
      );
    } else if (summary.length < LIMITS.summaryMin) {
      add(
        'improve',
        'summary-too-short',
        'summary',
        'O resumo está curto demais',
        'Conte em 2 ou 3 frases o que você faz, há quanto tempo e um resultado ou ponto forte.'
      );
    }
  }
}

export function checkTexts(add, c) {
  checkObjective(add, c);
  checkSummary(add, c);
}

export function checkUppercase(add, c) {
  if ([c.objective, c.summary, c.additional, ...c.experiences.map(e => e.description)].some(isMostlyUppercase)) {
    add(
      'improve',
      'uppercase',
      'summary',
      'Texto todo em maiúsculas',
      'Parágrafos em CAIXA ALTA cansam a leitura. Use maiúscula só no começo das frases e em nomes.'
    );
  }
}
