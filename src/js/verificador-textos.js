// Regras dos textos livres: objetivo, resumo e texto em maiúsculas.

import { LIMITES } from './verificador-limites.js';

const OBJETIVOS_GENERICOS = [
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

function muitoMaiusculo(v) {
  const letras = String(v || '').replace(/[^A-Za-zÀ-ÿ]/g, '');
  if (letras.length < 30) return false;
  const maiusculas = letras.replace(/[^A-ZÀ-Þ]/g, '').length;
  return maiusculas / letras.length > 0.7;
}

function verificarObjetivo(add, c) {
  const objetivo = c.objetivo.trim();
  if (!objetivo && !c.pessoal.cargo.trim()) {
    add(
      'melhorar',
      'objetivo-faltando',
      'objetivo',
      'Diga qual vaga você procura',
      'Uma linha de objetivo (ou o cargo desejado logo abaixo do nome) mostra na hora para qual vaga é o currículo.'
    );
  }
  if (objetivo) {
    if (objetivo.length > LIMITES.objetivoMax) {
      add(
        'melhorar',
        'objetivo-longo',
        'objetivo',
        'O objetivo está longo',
        `Tem ${objetivo.length} caracteres. Uma ou duas linhas (até ${LIMITES.objetivoMax}) funcionam melhor: cargo ou área e, no máximo, um diferencial.`
      );
    }
    if (OBJETIVOS_GENERICOS.some(re => re.test(objetivo))) {
      add(
        'melhorar',
        'objetivo-generico',
        'objetivo',
        'O objetivo está genérico',
        'Frases como "crescer com a empresa" ou "qualquer vaga" não dizem nada. Escreva o cargo ou a área que você quer.'
      );
    }
  }
}

function verificarResumo(add, c) {
  const resumo = c.resumo.trim();
  if (resumo) {
    if (resumo.length > LIMITES.resumoMax) {
      add(
        'melhorar',
        'resumo-longo',
        'resumo',
        'O resumo está longo',
        `Tem ${resumo.length} caracteres. Tente ficar em 3 a 5 linhas (até ${LIMITES.resumoMax}).`
      );
    } else if (resumo.length < LIMITES.resumoMin) {
      add(
        'melhorar',
        'resumo-curto',
        'resumo',
        'O resumo está curto demais',
        'Conte em 2 ou 3 frases o que você faz, há quanto tempo e um resultado ou ponto forte.'
      );
    }
  }
}

export function verificarTextos(add, c) {
  verificarObjetivo(add, c);
  verificarResumo(add, c);
}

export function verificarMaiusculas(add, c) {
  if ([c.objetivo, c.resumo, c.adicionais, ...c.experiencias.map(e => e.descricao)].some(muitoMaiusculo)) {
    add(
      'melhorar',
      'caixa-alta',
      'resumo',
      'Texto todo em maiúsculas',
      'Parágrafos em CAIXA ALTA cansam a leitura. Use maiúscula só no começo das frases e em nomes.'
    );
  }
}
