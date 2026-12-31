// Carrega e valida todo o conteúdo de conteudo/.

import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { separarCabecalho } from './markdown.mjs';
import { validarArtigo } from './validacao-artigo.mjs';
import { validarConjuntoDeProfissoes, validarProfissao } from './validacao.mjs';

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
