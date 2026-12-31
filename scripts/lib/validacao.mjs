// Regras de validação dos arquivos de conteúdo. Funções puras, usadas pelo CLI (scripts/validar.mjs),
// pelo build (que se recusa a gerar o site com conteúdo inválido) e pelos testes.

import { RE_SLUG, checarChaves, checarFontes, checarLista, checarTexto } from './regras.mjs';
import { validarExemplo } from './validacao-exemplo.mjs';

const CAMPOS_PROFISSAO = [
  'slug',
  'profissao',
  'area',
  'descricao',
  'intro',
  'recrutador',
  'objetivos',
  'resumos',
  'habilidadesTecnicas',
  'habilidadesComportamentais',
  'verbos',
  'realizacoes',
  'erros',
  'perguntas',
  'relacionadas',
  'exemplo',
];
const CAMPOS_PROFISSAO_OPCIONAIS = ['sinonimos', 'fontes'];

function conferirSlug(erros, slug, esperado) {
  if (typeof slug !== 'string' || !RE_SLUG.test(slug)) erros.push('slug: use minúsculas, números e hífen, sem acento');
  if (esperado && slug !== esperado) erros.push(`slug: "${slug}" é diferente do nome do arquivo "${esperado}.json"`);
}

function conferirPerguntas(erros, perguntas) {
  if (!Array.isArray(perguntas) || perguntas.length < 2 || perguntas.length > 5) {
    erros.push('perguntas: use de 2 a 5 perguntas');
    return;
  }
  perguntas.forEach((q, i) => {
    if (!checarChaves(erros, `perguntas[${i}]`, q, ['p', 'r'])) return;
    checarTexto(erros, `perguntas[${i}].p`, q.p, 15, 140);
    checarTexto(erros, `perguntas[${i}].r`, q.r, 80, 650);
    if (typeof q.p === 'string' && !q.p.endsWith('?'))
      erros.push(`perguntas[${i}].p: a pergunta deve terminar com "?"`);
  });
}

function conferirRelacionadas(erros, { slug, relacionadas }, slugsExistentes) {
  if (!Array.isArray(relacionadas) || relacionadas.length < 2 || relacionadas.length > 5) {
    erros.push('relacionadas: indique de 2 a 5 slugs de outras profissões');
    return;
  }
  for (const r of relacionadas) {
    if (typeof r !== 'string' || !RE_SLUG.test(r)) erros.push(`relacionadas: slug inválido "${r}"`);
    else if (r === slug) erros.push('relacionadas: não aponte para a própria página');
    else if (slugsExistentes && !slugsExistentes.has(r))
      erros.push(`relacionadas: "${r}" não existe em conteudo/profissoes/`);
  }
  if (new Set(relacionadas).size !== relacionadas.length) erros.push('relacionadas: há slug repetido');
}

// ctx: { slugArquivo, areas: Set, slugsExistentes: Set | null }
export function validarProfissao(obj, ctx = {}) {
  const erros = [];
  if (!checarChaves(erros, 'raiz', obj, CAMPOS_PROFISSAO, CAMPOS_PROFISSAO_OPCIONAIS)) return erros;

  conferirSlug(erros, obj.slug, ctx.slugArquivo);
  checarTexto(erros, 'profissao', obj.profissao, 3, 60);
  if (ctx.areas && !ctx.areas.has(obj.area)) erros.push(`area: "${obj.area}" não existe em conteudo/areas.json`);
  checarTexto(erros, 'descricao', obj.descricao, 110, 165);
  checarTexto(erros, 'intro', obj.intro, 250, 750);
  checarLista(erros, 'recrutador', obj.recrutador, 4, 7, 40, 240);
  checarLista(erros, 'objetivos', obj.objetivos, 3, 5, 50, 260);
  checarLista(erros, 'resumos', obj.resumos, 1, 3, 200, 650);
  checarLista(erros, 'habilidadesTecnicas', obj.habilidadesTecnicas, 8, 14, 3, 70);
  checarLista(erros, 'habilidadesComportamentais', obj.habilidadesComportamentais, 5, 9, 3, 60);
  checarLista(erros, 'verbos', obj.verbos, 8, 14, 3, 30);
  checarLista(erros, 'realizacoes', obj.realizacoes, 4, 7, 50, 240);
  checarLista(erros, 'erros', obj.erros, 4, 7, 50, 260);
  if (obj.sinonimos !== undefined) checarLista(erros, 'sinonimos', obj.sinonimos, 1, 6, 3, 50);

  conferirPerguntas(erros, obj.perguntas);
  conferirRelacionadas(erros, obj, ctx.slugsExistentes);
  checarFontes(erros, 'fontes', obj.fontes);
  erros.push(...validarExemplo(obj.exemplo));
  return erros;
}

// Checagens entre arquivos: textos que não podem se repetir de uma profissão para outra.
export function validarConjuntoDeProfissoes(profissoes) {
  const erros = [];
  for (const campo of ['objetivos', 'resumos', 'realizacoes']) {
    const vistos = new Map();
    for (const prof of profissoes) {
      for (const t of prof[campo] || []) {
        const chave = String(t).toLowerCase().replace(/\s+/g, ' ');
        if (vistos.has(chave) && vistos.get(chave) !== prof.slug) {
          erros.push(
            `${prof.slug}: "${campo}" repete um texto de ${vistos.get(chave)}: "${String(t).slice(0, 60)}..."`
          );
        }
        vistos.set(chave, prof.slug);
      }
    }
  }
  const intros = new Map();
  for (const prof of profissoes) {
    if (intros.has(prof.intro)) erros.push(`${prof.slug}: intro igual à de ${intros.get(prof.intro)}`);
    intros.set(prof.intro, prof.slug);
  }
  const nomesExemplo = new Map();
  for (const prof of profissoes) {
    const nome = prof.exemplo?.curriculo?.pessoal?.nome;
    if (!nome) continue;
    if (nomesExemplo.has(nome))
      erros.push(`${prof.slug}: o nome fictício "${nome}" já é usado em ${nomesExemplo.get(nome)}`);
    nomesExemplo.set(nome, prof.slug);
  }
  return erros;
}
