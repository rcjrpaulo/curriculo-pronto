// Regras de validação dos arquivos de conteúdo. Funções puras, usadas pelo CLI (scripts/validar.mjs),
// pelo build (que se recusa a gerar o site com conteúdo inválido) e pelos testes.

import { IDS_MODELOS, corValida, lerData, normalizarCurriculo } from '../../src/js/modelo.js';
import { verificar } from '../../src/js/verificador.js';

const RE_SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const PROIBIDO = [/lorem ipsum/i, /\bTODO\b/, /\bXXX\b/, /<\/?[a-z][^>]*>/i];

function ehTexto(v) {
  return typeof v === 'string' && v.trim().length > 0 && v === v.trim();
}

function checarTexto(erros, caminho, v, min, max) {
  if (!ehTexto(v)) {
    erros.push(`${caminho}: precisa ser um texto não vazio, sem espaço sobrando no começo ou no fim`);
    return;
  }
  if (v.length < min) erros.push(`${caminho}: curto demais (${v.length} caracteres, mínimo ${min})`);
  if (v.length > max) erros.push(`${caminho}: longo demais (${v.length} caracteres, máximo ${max})`);
  for (const re of PROIBIDO) if (re.test(v)) erros.push(`${caminho}: contém trecho proibido (${re})`);
  if (/\s{2,}/.test(v.replace(/\n/g, ' ')) && !v.includes('\n')) erros.push(`${caminho}: tem espaços duplos`);
}

function checarLista(erros, caminho, v, minItens, maxItens, minChars, maxChars) {
  if (!Array.isArray(v)) {
    erros.push(`${caminho}: precisa ser uma lista`);
    return;
  }
  if (v.length < minItens) erros.push(`${caminho}: tem ${v.length} itens, mínimo ${minItens}`);
  if (v.length > maxItens) erros.push(`${caminho}: tem ${v.length} itens, máximo ${maxItens}`);
  v.forEach((item, i) => checarTexto(erros, `${caminho}[${i}]`, item, minChars, maxChars));
  const vistos = new Set();
  v.forEach((item, i) => {
    const chave = String(item).toLowerCase();
    if (vistos.has(chave)) erros.push(`${caminho}[${i}]: item repetido`);
    vistos.add(chave);
  });
}

function checarChaves(erros, caminho, obj, obrigatorias, opcionais = []) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    erros.push(`${caminho}: precisa ser um objeto`);
    return false;
  }
  for (const k of obrigatorias) if (!(k in obj)) erros.push(`${caminho}: falta o campo "${k}"`);
  for (const k of Object.keys(obj)) {
    if (!obrigatorias.includes(k) && !opcionais.includes(k)) erros.push(`${caminho}: campo desconhecido "${k}"`);
  }
  return true;
}

export function checarFontes(erros, caminho, fontes) {
  if (fontes === undefined) return;
  if (!Array.isArray(fontes)) {
    erros.push(`${caminho}: precisa ser uma lista`);
    return;
  }
  fontes.forEach((f, i) => {
    if (!checarChaves(erros, `${caminho}[${i}]`, f, ['titulo', 'url'], ['consultadoEm'])) return;
    checarTexto(erros, `${caminho}[${i}].titulo`, f.titulo, 5, 200);
    if (typeof f.url !== 'string' || !/^https:\/\/[^\s]+$/.test(f.url))
      erros.push(`${caminho}[${i}].url: precisa ser um endereço https`);
    if (f.consultadoEm !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(f.consultadoEm))
      erros.push(`${caminho}[${i}].consultadoEm: use AAAA-MM-DD`);
  });
}

// Valida o currículo de exemplo embutido em um arquivo de profissão (ou de situação).
export function validarExemplo(exemplo, caminho = 'exemplo') {
  const erros = [];
  if (!checarChaves(erros, caminho, exemplo, ['modelo', 'cor', 'curriculo'])) return erros;
  if (!IDS_MODELOS.includes(exemplo.modelo))
    erros.push(`${caminho}.modelo: "${exemplo.modelo}" não existe (use ${IDS_MODELOS.join(', ')})`);
  if (!corValida(exemplo.cor)) erros.push(`${caminho}.cor: use uma cor no formato #rrggbb`);

  const c = exemplo.curriculo;
  if (!c || typeof c !== 'object') {
    erros.push(`${caminho}.curriculo: precisa ser um objeto`);
    return erros;
  }
  const normalizado = normalizarCurriculo(c);
  if (JSON.stringify(normalizado) !== JSON.stringify(c)) {
    erros.push(
      `${caminho}.curriculo: não está no formato canônico. Precisa ter exatamente os campos, na ordem e com os tipos de curriculoVazio() em src/js/modelo.js ` +
        '(todos os campos presentes, mesmo vazios; "situacao" e "nivel" com valores permitidos; habilidades sem itens vazios).'
    );
    return erros;
  }
  const p = c.pessoal;
  if (p.nome.trim().split(/\s+/).length < 2)
    erros.push(`${caminho}.curriculo.pessoal.nome: use nome e sobrenome fictícios`);
  if (!/^\(\d{2}\) 9\d{4}-0000$/.test(p.telefone))
    erros.push(`${caminho}.curriculo.pessoal.telefone: use um número claramente fictício no formato "(DD) 9XXXX-0000"`);
  if (!/^[a-z0-9._-]+@exemplo\.com$/.test(p.email))
    erros.push(`${caminho}.curriculo.pessoal.email: use um e-mail fictício terminado em @exemplo.com`);
  if (!p.cidade.trim()) erros.push(`${caminho}.curriculo.pessoal.cidade: informe cidade e UF`);
  if (p.linkedin && !/^linkedin\.com\/in\/[a-z0-9-]+-exemplo$/.test(p.linkedin))
    erros.push(`${caminho}.curriculo.pessoal.linkedin: deixe vazio ou use "linkedin.com/in/nome-exemplo"`);
  if (p.site && !/exemplo\.com/.test(p.site))
    erros.push(`${caminho}.curriculo.pessoal.site: deixe vazio ou use um endereço em exemplo.com`);
  if (!c.objetivo.trim()) erros.push(`${caminho}.curriculo.objetivo: o exemplo precisa de objetivo`);
  if (c.formacao.length < 1) erros.push(`${caminho}.curriculo.formacao: o exemplo precisa de pelo menos uma formação`);
  if (c.habilidades.length < 6 || c.habilidades.length > 12)
    erros.push(`${caminho}.curriculo.habilidades: use de 6 a 12 habilidades (tem ${c.habilidades.length})`);
  for (const [i, e] of c.experiencias.entries()) {
    if (e.inicio && !lerData(e.inicio))
      erros.push(`${caminho}.curriculo.experiencias[${i}].inicio: data inválida "${e.inicio}" (use MM/AAAA ou AAAA)`);
    if (e.fim && !lerData(e.fim)) erros.push(`${caminho}.curriculo.experiencias[${i}].fim: data inválida "${e.fim}"`);
    if (e.atual && e.fim) erros.push(`${caminho}.curriculo.experiencias[${i}]: se "atual" é true, deixe "fim" vazio`);
  }
  const tudo = JSON.stringify(c);
  for (const re of PROIBIDO) if (re.test(tudo)) erros.push(`${caminho}.curriculo: contém trecho proibido (${re})`);

  // O exemplo tem de passar no nosso próprio verificador sem nada a corrigir.
  const avisos = verificar({ modelo: exemplo.modelo, curriculo: c }, { hoje: new Date('2026-12-30T12:00:00Z') });
  for (const a of avisos.filter(x => x.nivel === 'corrigir')) {
    erros.push(`${caminho}.curriculo: o verificador do site acusa "${a.titulo}" (${a.id})`);
  }
  const tolerados = new Set(['intervalo', 'sem-numeros', 'modelo-sem-experiencia', 'habilidades-poucas']);
  for (const a of avisos.filter(x => x.nivel === 'melhorar' && !tolerados.has(x.id))) {
    erros.push(
      `${caminho}.curriculo: o verificador do site sugere "${a.titulo}" (${a.id}). O exemplo deve estar limpo.`
    );
  }
  return erros;
}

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

// ctx: { slugArquivo, areas: Set, slugsExistentes: Set | null }
export function validarProfissao(obj, ctx = {}) {
  const erros = [];
  if (!checarChaves(erros, 'raiz', obj, CAMPOS_PROFISSAO, CAMPOS_PROFISSAO_OPCIONAIS)) return erros;

  if (typeof obj.slug !== 'string' || !RE_SLUG.test(obj.slug))
    erros.push('slug: use minúsculas, números e hífen, sem acento');
  if (ctx.slugArquivo && obj.slug !== ctx.slugArquivo)
    erros.push(`slug: "${obj.slug}" é diferente do nome do arquivo "${ctx.slugArquivo}.json"`);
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

  if (!Array.isArray(obj.perguntas) || obj.perguntas.length < 2 || obj.perguntas.length > 5) {
    erros.push('perguntas: use de 2 a 5 perguntas');
  } else {
    obj.perguntas.forEach((q, i) => {
      if (!checarChaves(erros, `perguntas[${i}]`, q, ['p', 'r'])) return;
      checarTexto(erros, `perguntas[${i}].p`, q.p, 15, 140);
      checarTexto(erros, `perguntas[${i}].r`, q.r, 80, 650);
      if (typeof q.p === 'string' && !q.p.endsWith('?'))
        erros.push(`perguntas[${i}].p: a pergunta deve terminar com "?"`);
    });
  }

  if (!Array.isArray(obj.relacionadas) || obj.relacionadas.length < 2 || obj.relacionadas.length > 5) {
    erros.push('relacionadas: indique de 2 a 5 slugs de outras profissões');
  } else {
    for (const r of obj.relacionadas) {
      if (typeof r !== 'string' || !RE_SLUG.test(r)) erros.push(`relacionadas: slug inválido "${r}"`);
      else if (r === obj.slug) erros.push('relacionadas: não aponte para a própria página');
      else if (ctx.slugsExistentes && !ctx.slugsExistentes.has(r))
        erros.push(`relacionadas: "${r}" não existe em conteudo/profissoes/`);
    }
    if (new Set(obj.relacionadas).size !== obj.relacionadas.length) erros.push('relacionadas: há slug repetido');
  }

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
