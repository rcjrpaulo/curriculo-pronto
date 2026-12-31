// Transforma os dados do currículo em HTML. É o mesmo código no editor (navegador) e no build (Node),
// então o exemplo que aparece nas páginas é idêntico ao que o editor produz.
// O texto sai como texto de verdade (nada de imagem), para o PDF ficar selecionável e legível por ATS.

import { IDS_MODELOS, corValida, fotoValida, normalizarCurriculo } from './modelo.js';
import { criarPartes, esc, urlSegura } from './render-partes.js';

export { esc, urlSegura };

function criarContexto(documento, opcoes) {
  const h = Math.min(Math.max(Number(opcoes.h) || 2, 1), 4);
  return {
    modelo: IDS_MODELOS.includes(documento.modelo) ? documento.modelo : 'classico',
    cor: corValida(documento.cor) ? documento.cor : '#1f4e79',
    blocos: criarPartes({
      c: normalizarCurriculo(documento.curriculo),
      foto: fotoValida(documento.foto) ? documento.foto : '',
      rascunho: opcoes.rascunho === true,
      h,
    }),
  };
}

const MONTAGEM = {
  classico(b) {
    return (
      `<header class="cv-topo">${b.nome()}${b.cargo()}${b.contatoLinha(' | ')}</header>` +
      b.dicaVazio() +
      b.objetivo() +
      b.resumo() +
      b.experiencias() +
      b.formacao() +
      b.cursos('Cursos e certificações') +
      b.idiomas() +
      b.habilidades() +
      b.adicionais()
    );
  },
  moderno(b) {
    return (
      // O corpo vem antes no HTML para o nome ser a primeira coisa do PDF; a grade põe a coluna à esquerda.
      `<div class="cv-corpo"><header class="cv-topo">${b.nome()}${b.cargo()}</header>` +
      b.dicaVazio() +
      b.objetivo() +
      b.resumo('Perfil') +
      b.experiencias('Experiência') +
      b.formacao() +
      b.cursos() +
      b.adicionais() +
      '</div>' +
      `<div class="cv-lado">${b.foto()}${b.secao('contato', 'Contato', b.contatoLista(true))}${b.habilidades()}${b.idiomas()}</div>`
    );
  },
  compacto(b) {
    return (
      `<header class="cv-topo"><div class="cv-topo__id">${b.nome()}${b.cargo()}</div>${b.contatoLista(false)}</header>` +
      b.dicaVazio() +
      b.objetivo() +
      b.resumo('Resumo') +
      b.experiencias('Experiência') +
      b.formacao() +
      b.cursos() +
      b.habilidades() +
      b.idiomas() +
      b.adicionais('Adicionais')
    );
  },
  'primeiro-emprego'(b) {
    return (
      `<header class="cv-topo">${b.foto()}<div class="cv-topo__id">${b.nome()}${b.cargo()}${b.contatoLinha(' · ')}</div></header>` +
      b.dicaVazio() +
      b.objetivo() +
      b.resumo('Sobre mim') +
      b.formacao('Formação escolar') +
      b.cursos('Cursos e certificados') +
      b.habilidades('O que eu sei fazer') +
      b.idiomas() +
      b.experiencias('Experiências e atividades') +
      b.adicionais()
    );
  },
  executivo(b) {
    return (
      `<header class="cv-topo">${b.nome()}${b.cargo()}${b.contatoLinha(' • ')}</header>` +
      b.dicaVazio() +
      b.resumo('Perfil profissional') +
      b.objetivo() +
      b.experiencias('Experiência profissional') +
      b.formacao('Formação acadêmica') +
      b.cursos('Formação complementar') +
      b.habilidades('Competências') +
      b.idiomas() +
      b.adicionais()
    );
  },
  criativo(b) {
    return (
      `<header class="cv-topo">${b.foto()}<div class="cv-topo__id">${b.nome()}${b.cargo()}${b.contatoLinha(' · ')}</div></header>` +
      '<div class="cv-colunas">' +
      `<div class="cv-corpo">${b.dicaVazio()}${b.resumo('Sobre mim')}${b.experiencias('Experiência')}${b.formacao()}</div>` +
      `<div class="cv-lado">${b.objetivo()}${b.habilidades()}${b.idiomas()}${b.cursos()}${b.adicionais('Mais informações')}</div>` +
      '</div>'
    );
  },
};

// documento: { modelo, cor, foto, curriculo }
// opcoes: { h: nível do título do nome (padrão 2), rascunho: mostra textos de apoio quando vazio }
export function renderCurriculo(documento, opcoes = {}) {
  const ctx = criarContexto(documento || {}, opcoes);
  const miolo = MONTAGEM[ctx.modelo](ctx.blocos);
  // A cor vai em data-cor (e não em style="") para a página funcionar com uma política de
  // segurança (CSP) que proíbe estilo em linha. Quem insere o HTML chama aplicarCores().
  return `<article class="cv cv--${ctx.modelo}" data-cor="${ctx.cor}" lang="pt-BR">${miolo}</article>`;
}

// Nome de arquivo sugerido: "Curriculo-Maria-Souza"
export function nomeDeArquivo(documento, prefixo = 'Curriculo') {
  const nome = String(documento?.curriculo?.pessoal?.nome || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9 ]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 4)
    .join('-');
  return nome ? `${prefixo}-${nome}` : prefixo;
}

// Aplica a cor de destaque de cada currículo dentro de "raiz" (no navegador).
export function aplicarCores(raiz) {
  const alvos =
    raiz.matches && raiz.matches('.cv[data-cor]') ? [raiz] : Array.from(raiz.querySelectorAll('.cv[data-cor]'));
  for (const cv of alvos) {
    const cor = cv.getAttribute('data-cor');
    if (corValida(cor)) cv.style.setProperty('--cor', cor);
  }
}
