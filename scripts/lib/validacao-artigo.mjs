// Valida um artigo em Markdown (guia, situação ou texto de página): cabeçalho, perguntas, fontes e corpo.

import { IDS_MODELOS } from '../../src/js/modelo.js';
import { contarPalavras, markdownParaHtml } from './markdown.mjs';
import { RE_SLUG, checarFontes } from './regras.mjs';

const CAMPOS_ARTIGO = ['titulo', 'tituloCurto', 'descricao', 'resumo', 'atualizadoEm'];
const CAMPOS_ARTIGO_OPCIONAIS = ['ordem', 'exemplo', 'modelo', 'perguntas', 'fontes', 'tituloSeo'];

// [campo, mínimo, máximo, mensagem]. Campo ausente já foi acusado em conferirCampos.
const TAMANHOS = [
  ['titulo', 20, 90, n => `"titulo" deve ter de 20 a 90 caracteres (tem ${n})`],
  ['tituloCurto', 0, 40, () => '"tituloCurto" deve ter até 40 caracteres'],
  ['descricao', 110, 165, n => `"descricao" deve ter de 110 a 165 caracteres (tem ${n})`],
  ['resumo', 60, 240, n => `"resumo" deve ter de 60 a 240 caracteres (tem ${n})`],
];

function conferirCampos(erro, m) {
  for (const k of CAMPOS_ARTIGO) if (typeof m[k] !== 'string' || !m[k].trim()) erro(`falta "${k}" no cabeçalho`);
  for (const k of Object.keys(m)) {
    if (!CAMPOS_ARTIGO.includes(k) && !CAMPOS_ARTIGO_OPCIONAIS.includes(k))
      erro(`campo desconhecido "${k}" no cabeçalho`);
  }
}

function conferirFormatos(erro, m, slugsProfissoes) {
  for (const [campo, min, max, mensagem] of TAMANHOS) {
    const v = m[campo];
    if (typeof v === 'string' && (v.length < min || v.length > max)) erro(mensagem(v.length));
  }
  if (typeof m.atualizadoEm === 'string' && !/^\d{4}-\d{2}-\d{2}$/.test(m.atualizadoEm))
    erro('"atualizadoEm" deve ser AAAA-MM-DD');
  if (m.exemplo !== undefined && !slugsProfissoes.has(m.exemplo))
    erro(`"exemplo" aponta para a profissão "${m.exemplo}", que não existe`);
  if (m.modelo !== undefined && !IDS_MODELOS.includes(m.modelo)) erro(`"modelo" inválido "${m.modelo}"`);
}

const perguntaValida = q =>
  q && typeof q.p === 'string' && typeof q.r === 'string' && q.p.trim().endsWith('?') && q.r.trim().length >= 60;

function conferirPerguntas(erro, perguntas) {
  if (perguntas === undefined) return;
  if (!Array.isArray(perguntas)) {
    erro('"perguntas" deve ser uma lista');
    return;
  }
  perguntas.forEach((q, i) => {
    if (!perguntaValida(q))
      erro(`perguntas[${i}] precisa de "p" (terminando em ?) e "r" (resposta com pelo menos 60 caracteres)`);
  });
}

function conferirCorpo(erro, { corpo, tipo }) {
  const minimo = tipo === 'pagina' ? 150 : 450;
  try {
    const { titulos } = markdownParaHtml(corpo);
    const palavras = contarPalavras(corpo);
    if (palavras < minimo) erro(`texto curto demais (${palavras} palavras, mínimo ${minimo})`);
    if (tipo !== 'pagina' && titulos.filter(t => t.nivel === 2).length < 3) erro('use pelo menos 3 subtítulos (##)');
  } catch (e) {
    erro(e.message);
  }
  if (/<\/?[a-z][^>]*>/i.test(corpo)) erro('não use HTML no texto, só o markdown documentado no README');
  if (/lorem ipsum/i.test(corpo) || /\b(TODO|FIXME)\b/.test(corpo)) erro('contém texto provisório');
}

// ctx: { slugsProfissoes: Set }
export function validarArtigo(artigo, ctx) {
  if (artigo.erroDeLeitura) return [`${artigo.arquivo}: ${artigo.erroDeLeitura}`];
  const erros = [];
  const erro = mensagem => erros.push(mensagem);
  const m = artigo.meta;
  conferirCampos(erro, m);
  if (!RE_SLUG.test(artigo.slug)) erro('o nome do arquivo deve ser minúsculo, com hífens e sem acento');
  conferirFormatos(erro, m, ctx.slugsProfissoes);
  conferirPerguntas(erro, m.perguntas);
  checarFontes(erros, 'fontes', m.fontes);
  conferirCorpo(erro, artigo);
  return erros.map(e => `${artigo.arquivo}: ${e}`);
}
