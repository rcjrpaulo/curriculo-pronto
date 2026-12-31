// Carrega e valida todo o conteúdo de conteudo/.

import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { IDS_MODELOS } from '../../src/js/modelo.js';
import { contarPalavras, markdownParaHtml, separarCabecalho } from './markdown.mjs';
import { checarFontes, validarConjuntoDeProfissoes, validarProfissao } from './validacao.mjs';

async function listar(dir, ext) {
  try {
    return (await readdir(dir)).filter(f => f.endsWith(ext) && !f.startsWith('_')).sort();
  } catch {
    return [];
  }
}

async function carregarArtigos(dir, tipo) {
  const artigos = [];
  for (const arq of await listar(dir, '.md')) {
    const fonte = await readFile(path.join(dir, arq), 'utf8');
    const slug = arq.replace(/\.md$/, '');
    try {
      const { meta, corpo } = separarCabecalho(fonte);
      artigos.push({ tipo, slug, arquivo: `${path.basename(dir)}/${arq}`, meta, corpo });
    } catch (e) {
      artigos.push({
        tipo,
        slug,
        arquivo: `${path.basename(dir)}/${arq}`,
        meta: {},
        corpo: '',
        erroDeLeitura: e.message,
      });
    }
  }
  artigos.sort((a, b) => (a.meta.ordem ?? 999) - (b.meta.ordem ?? 999) || a.slug.localeCompare(b.slug));
  return artigos;
}

export async function carregarConteudo(raiz) {
  const dir = path.join(raiz, 'conteudo');
  const areas = JSON.parse(await readFile(path.join(dir, 'areas.json'), 'utf8'));
  const profissoes = [];
  const errosDeLeitura = [];
  for (const arq of await listar(path.join(dir, 'profissoes'), '.json')) {
    try {
      const obj = JSON.parse(await readFile(path.join(dir, 'profissoes', arq), 'utf8'));
      obj.__arquivo = arq;
      profissoes.push(obj);
    } catch (e) {
      errosDeLeitura.push(`profissoes/${arq}: JSON inválido: ${e.message}`);
    }
  }
  profissoes.sort((a, b) => String(a.profissao).localeCompare(String(b.profissao), 'pt-BR'));
  const situacoes = await carregarArtigos(path.join(dir, 'situacoes'), 'situacao');
  const guias = await carregarArtigos(path.join(dir, 'guias'), 'guia');
  const paginas = await carregarArtigos(path.join(dir, 'paginas'), 'pagina');
  return { areas, profissoes, situacoes, guias, paginas, errosDeLeitura };
}

const CAMPOS_ARTIGO = ['titulo', 'tituloCurto', 'descricao', 'resumo', 'atualizadoEm'];
const CAMPOS_ARTIGO_OPCIONAIS = ['ordem', 'exemplo', 'modelo', 'perguntas', 'fontes', 'tituloSeo'];

export function validarArtigo(artigo, ctx) {
  const erros = [];
  const onde = artigo.arquivo;
  if (artigo.erroDeLeitura) return [`${onde}: ${artigo.erroDeLeitura}`];
  const m = artigo.meta;
  for (const k of CAMPOS_ARTIGO)
    if (typeof m[k] !== 'string' || !m[k].trim()) erros.push(`${onde}: falta "${k}" no cabeçalho`);
  for (const k of Object.keys(m)) {
    if (!CAMPOS_ARTIGO.includes(k) && !CAMPOS_ARTIGO_OPCIONAIS.includes(k))
      erros.push(`${onde}: campo desconhecido "${k}" no cabeçalho`);
  }
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(artigo.slug))
    erros.push(`${onde}: o nome do arquivo deve ser minúsculo, com hífens e sem acento`);
  if (typeof m.titulo === 'string' && (m.titulo.length < 20 || m.titulo.length > 90))
    erros.push(`${onde}: "titulo" deve ter de 20 a 90 caracteres (tem ${m.titulo.length})`);
  if (typeof m.tituloCurto === 'string' && m.tituloCurto.length > 40)
    erros.push(`${onde}: "tituloCurto" deve ter até 40 caracteres`);
  if (typeof m.descricao === 'string' && (m.descricao.length < 110 || m.descricao.length > 165))
    erros.push(`${onde}: "descricao" deve ter de 110 a 165 caracteres (tem ${m.descricao.length})`);
  if (typeof m.resumo === 'string' && (m.resumo.length < 60 || m.resumo.length > 240))
    erros.push(`${onde}: "resumo" deve ter de 60 a 240 caracteres (tem ${m.resumo.length})`);
  if (typeof m.atualizadoEm === 'string' && !/^\d{4}-\d{2}-\d{2}$/.test(m.atualizadoEm))
    erros.push(`${onde}: "atualizadoEm" deve ser AAAA-MM-DD`);
  if (m.exemplo !== undefined && !ctx.slugsProfissoes.has(m.exemplo))
    erros.push(`${onde}: "exemplo" aponta para a profissão "${m.exemplo}", que não existe`);
  if (m.modelo !== undefined && !IDS_MODELOS.includes(m.modelo)) erros.push(`${onde}: "modelo" inválido "${m.modelo}"`);
  if (m.perguntas !== undefined) {
    if (!Array.isArray(m.perguntas)) erros.push(`${onde}: "perguntas" deve ser uma lista`);
    else {
      m.perguntas.forEach((q, i) => {
        if (
          !q ||
          typeof q.p !== 'string' ||
          typeof q.r !== 'string' ||
          !q.p.trim().endsWith('?') ||
          q.r.trim().length < 60
        ) {
          erros.push(
            `${onde}: perguntas[${i}] precisa de "p" (terminando em ?) e "r" (resposta com pelo menos 60 caracteres)`
          );
        }
      });
    }
  }
  const errosFontes = [];
  checarFontes(errosFontes, 'fontes', m.fontes);
  erros.push(...errosFontes.map(e => `${onde}: ${e}`));

  try {
    const { titulos } = markdownParaHtml(artigo.corpo);
    const palavras = contarPalavras(artigo.corpo);
    const minimo = artigo.tipo === 'pagina' ? 150 : 450;
    if (palavras < minimo) erros.push(`${onde}: texto curto demais (${palavras} palavras, mínimo ${minimo})`);
    if (artigo.tipo !== 'pagina' && titulos.filter(t => t.nivel === 2).length < 3)
      erros.push(`${onde}: use pelo menos 3 subtítulos (##)`);
  } catch (e) {
    erros.push(`${onde}: ${e.message}`);
  }
  if (/<\/?[a-z][^>]*>/i.test(artigo.corpo))
    erros.push(`${onde}: não use HTML no texto, só o markdown documentado no README`);
  if (/lorem ipsum/i.test(artigo.corpo) || /\b(TODO|FIXME)\b/.test(artigo.corpo))
    erros.push(`${onde}: contém texto provisório`);
  return erros;
}

export function validarTudo(conteudo) {
  const erros = [...conteudo.errosDeLeitura];
  const areas = new Set(conteudo.areas.map(a => a.slug));
  const slugsProfissoes = new Set(conteudo.profissoes.map(p => p.slug));

  for (const a of conteudo.areas) {
    for (const k of ['slug', 'nome', 'nomeCurto', 'intro']) {
      if (typeof a[k] !== 'string' || !a[k].trim()) erros.push(`areas.json: área sem "${k}"`);
    }
  }
  for (const prof of conteudo.profissoes) {
    const { __arquivo, ...obj } = prof;
    const lista = validarProfissao(obj, {
      slugArquivo: __arquivo.replace(/\.json$/, ''),
      areas,
      slugsExistentes: slugsProfissoes,
    });
    erros.push(...lista.map(e => `profissoes/${__arquivo}: ${e}`));
  }
  erros.push(...validarConjuntoDeProfissoes(conteudo.profissoes));
  for (const area of areas) {
    if (conteudo.profissoes.length >= 10 && !conteudo.profissoes.some(p => p.area === area)) {
      erros.push(`areas.json: a área "${area}" não tem nenhuma profissão`);
    }
  }

  const ctx = { slugsProfissoes };
  for (const artigo of [...conteudo.situacoes, ...conteudo.guias, ...conteudo.paginas])
    erros.push(...validarArtigo(artigo, ctx));

  const slugsRaiz = new Map();
  for (const s of conteudo.situacoes) slugsRaiz.set(s.slug, s.arquivo);
  for (const p of conteudo.profissoes) {
    const url = `curriculo-de-${p.slug}`;
    if (slugsRaiz.has(url)) erros.push(`profissoes/${p.slug}.json: a URL /${url}/ colide com ${slugsRaiz.get(url)}`);
  }
  return erros;
}
