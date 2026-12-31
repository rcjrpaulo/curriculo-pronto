// Regras de experiência e formação: datas, descrições e intervalos.

import { lerData, linhas } from './modelo.js';
import { LIMITES } from './verificador-limites.js';

function mesesDesdeZero(d) {
  return d.ano * 12 + (d.mes ? d.mes - 1 : 0);
}

function verificarInicio(add, e, rotulo, extra) {
  const ini = lerData(e.inicio);
  if (!e.inicio.trim()) {
    add(
      'corrigir',
      'exp-sem-inicio',
      'experiencias',
      `Falta a data de início em "${rotulo}"`,
      'Use mês e ano, como 03/2021. Se não lembrar o mês, só o ano já ajuda.',
      extra
    );
  } else if (!ini) {
    add(
      'corrigir',
      'exp-data-invalida',
      'experiencias',
      `Data de início estranha em "${rotulo}"`,
      'Use o formato mês/ano (03/2021) ou só o ano (2021).',
      extra
    );
  }
}

function verificarFim(add, e, rotulo, extra) {
  if (e.atual) return;
  if (!e.fim.trim()) {
    add(
      'corrigir',
      'exp-sem-fim',
      'experiencias',
      `Falta a data de saída em "${rotulo}"`,
      'Preencha a saída ou marque "Trabalho aqui atualmente".',
      extra
    );
  } else if (!lerData(e.fim)) {
    add(
      'corrigir',
      'exp-data-invalida',
      'experiencias',
      `Data de saída estranha em "${rotulo}"`,
      'Use o formato mês/ano (08/2023) ou só o ano (2023).',
      extra
    );
  }
}

function verificarOrdemDasDatas(add, e, rotulo, extra) {
  const ini = lerData(e.inicio);
  const fim = e.atual ? null : lerData(e.fim);
  if (ini && fim && mesesDesdeZero(fim) < mesesDesdeZero(ini)) {
    add(
      'corrigir',
      'exp-fim-antes',
      'experiencias',
      `A saída vem antes da entrada em "${rotulo}"`,
      'Confira as duas datas: parecem trocadas.',
      extra
    );
  }
}

/** Período trabalhado, em meses corridos. Só o ano na saída conta até dezembro. */
function periodoEmMeses(e, agora) {
  const ini = lerData(e.inicio);
  if (!ini) return null;
  const fim = e.atual ? null : lerData(e.fim);
  return {
    inicio: mesesDesdeZero(ini),
    fim: fim ? mesesDesdeZero(fim) + (fim.mes ? 0 : 11) : agora.getFullYear() * 12 + agora.getMonth(),
  };
}

function verificarDescricao(add, e, rotulo, extra) {
  const itens = linhas(e.descricao);
  if (itens.length === 0) {
    add(
      'melhorar',
      'exp-sem-descricao',
      'experiencias',
      `Conte o que você fazia em "${rotulo}"`,
      'Duas a quatro linhas com as principais atividades e, se tiver, um resultado.',
      extra
    );
    return;
  }
  if (itens.length > LIMITES.descricaoMaxLinhas || e.descricao.length > LIMITES.descricaoMaxCaracteres) {
    add(
      'melhorar',
      'exp-descricao-longa',
      'experiencias',
      `Descrição longa em "${rotulo}"`,
      `Fique em até ${LIMITES.descricaoMaxLinhas} linhas curtas. Deixe o que tem mais a ver com a vaga.`,
      extra
    );
  }
  if (itens.some(l => l.length > LIMITES.linhaMax)) {
    add(
      'melhorar',
      'exp-linha-longa',
      'experiencias',
      `Linha comprida demais em "${rotulo}"`,
      'Quebre em duas linhas. Cada linha deve dizer uma coisa só.',
      extra
    );
  }
}

function verificarExperiencia(add, e, i) {
  const rotulo = e.cargo.trim() || e.empresa.trim() || `Experiência ${i + 1}`;
  const extra = { indice: i };
  if (!e.cargo.trim())
    add(
      'corrigir',
      'exp-sem-cargo',
      'experiencias',
      `Falta o cargo em "${rotulo}"`,
      'Escreva o nome do cargo ou da função que você exerceu.',
      extra
    );
  if (!e.empresa.trim())
    add(
      'corrigir',
      'exp-sem-empresa',
      'experiencias',
      `Falta a empresa em "${rotulo}"`,
      'Se foi trabalho por conta própria, escreva "Autônomo" ou "Trabalho informal".',
      extra
    );

  verificarInicio(add, e, rotulo, extra);
  verificarFim(add, e, rotulo, extra);
  verificarOrdemDasDatas(add, e, rotulo, extra);
  verificarDescricao(add, e, rotulo, extra);
}

function verificarNumeros(add, experiencias) {
  const descritas = experiencias.filter(e => linhas(e.descricao).length > 0);
  if (descritas.length > 0 && !descritas.some(e => /\d/.test(e.descricao))) {
    add(
      'melhorar',
      'sem-numeros',
      'experiencias',
      'Nenhuma experiência tem números',
      'Quantidades tornam o texto concreto: clientes atendidos por dia, tamanho da equipe, prazo, valor de caixa, redução de erros. Use só números verdadeiros.'
    );
  }
}

/** Intervalos longos entre experiências (informativo, não é erro). */
function verificarIntervalos(add, periodos) {
  const ordenados = periodos.slice().sort((a, b) => a.inicio - b.inicio);
  let fimAnterior = null;
  for (const per of ordenados) {
    if (fimAnterior !== null && per.inicio - fimAnterior > LIMITES.intervaloMeses) {
      add(
        'melhorar',
        'intervalo',
        'experiencias',
        'Há um intervalo de mais de um ano entre experiências',
        'Não é defeito, mas o recrutador vai perguntar. Se fez curso, trabalho informal ou cuidou da família nesse tempo, vale registrar em uma linha.'
      );
      break;
    }
    fimAnterior = fimAnterior === null ? per.fim : Math.max(fimAnterior, per.fim);
  }
}

export function verificarExperiencias(add, c, agora) {
  if (c.experiencias.length === 0 && c.formacao.length === 0) {
    add(
      'corrigir',
      'sem-conteudo',
      'formacao',
      'Falta formação ou experiência',
      'O currículo precisa de pelo menos a sua escolaridade. Se nunca trabalhou, inclua cursos, trabalhos escolares e atividades voluntárias.'
    );
  }

  c.experiencias.forEach((e, i) => verificarExperiencia(add, e, i));
  verificarNumeros(add, c.experiencias);
  verificarIntervalos(add, c.experiencias.map(e => periodoEmMeses(e, agora)).filter(Boolean));
}

function verificarCurso(add, f, i) {
  const rotulo = f.curso.trim() || f.instituicao.trim() || `Formação ${i + 1}`;
  const extra = { indice: i };
  if (!f.curso.trim())
    add(
      'corrigir',
      'form-sem-curso',
      'formacao',
      `Falta o nome do curso em "${rotulo}"`,
      'Exemplo: Ensino Médio completo, Técnico em Administração, Pedagogia.',
      extra
    );
  if (!f.instituicao.trim())
    add(
      'melhorar',
      'form-sem-instituicao',
      'formacao',
      `Falta a instituição em "${rotulo}"`,
      'Escreva o nome da escola ou faculdade.',
      extra
    );
  if (!f.fim.trim() && !f.inicio.trim()) {
    add(
      'melhorar',
      'form-sem-ano',
      'formacao',
      `Falta o ano em "${rotulo}"`,
      'Informe o ano de conclusão ou a previsão de término.',
      extra
    );
  } else if ((f.inicio.trim() && !lerData(f.inicio)) || (f.fim.trim() && !lerData(f.fim))) {
    add(
      'corrigir',
      'form-data-invalida',
      'formacao',
      `Data estranha em "${rotulo}"`,
      'Use só o ano (2022) ou mês/ano (12/2022).',
      extra
    );
  }
}

export function verificarFormacao(add, c) {
  if (c.formacao.length === 0 && c.experiencias.length > 0) {
    add(
      'corrigir',
      'formacao-faltando',
      'formacao',
      'Falta a formação',
      'Informe pelo menos a escolaridade mais alta (ensino médio, técnico ou superior).'
    );
  }
  c.formacao.forEach((f, i) => verificarCurso(add, f, i));
}
