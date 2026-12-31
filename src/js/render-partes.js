// Pedaços do currículo em HTML (nome, contato, experiência...). Cada modelo de render.js escolhe quais usar e em
// que ordem. Todo texto passa por esc().

import { linhas, periodo } from './modelo.js';

export function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Só devolve endereços http(s). Qualquer outro esquema (javascript:, data:, vbscript:) vira vazio.
export function urlSegura(valor) {
  const v = String(valor || '').trim();
  if (!v) return '';
  const comProtocolo = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  try {
    const u = new URL(comProtocolo);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : '';
  } catch {
    return '';
  }
}

function semProtocolo(valor) {
  return String(valor || '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/\/$/, '');
}

const REL_EXTERNO = 'rel="noopener noreferrer"';

// Lista de contatos já em HTML: [{ tipo, rotulo, html }]
// E-mail e links compridos ganham letra menor nas colunas estreitas, para não quebrar no meio
// (um e-mail partido em duas linhas pode ser lido errado por sistemas de triagem).
function classeDeTamanho(n) {
  if (!n || n <= 25) return '';
  return n <= 31 ? ' cv-val--longo' : ' cv-val--longo2';
}

function contatos(p) {
  const itens = [];
  if (p.telefone.trim()) itens.push({ tipo: 'telefone', rotulo: 'Telefone', html: esc(p.telefone.trim()) });
  if (p.email.trim()) {
    const e = p.email.trim();
    const ok = /^[^\s@]+@[^\s@]+$/.test(e);
    itens.push({
      tipo: 'email',
      rotulo: 'E-mail',
      n: e.length,
      html: ok ? `<a href="mailto:${esc(e)}">${esc(e)}</a>` : esc(e),
    });
  }
  if (p.cidade.trim()) itens.push({ tipo: 'cidade', rotulo: 'Cidade', html: esc(p.cidade.trim()) });
  if (p.linkedin.trim()) {
    const href = urlSegura(p.linkedin);
    const txt = esc(semProtocolo(p.linkedin));
    itens.push({
      tipo: 'linkedin',
      rotulo: 'LinkedIn',
      n: semProtocolo(p.linkedin).length,
      html: href ? `<a href="${esc(href)}" ${REL_EXTERNO}>${txt}</a>` : txt,
    });
  }
  if (p.site.trim()) {
    const href = urlSegura(p.site);
    const txt = esc(semProtocolo(p.site));
    itens.push({
      tipo: 'site',
      rotulo: 'Link',
      n: semProtocolo(p.site).length,
      html: href ? `<a href="${esc(href)}" ${REL_EXTERNO}>${txt}</a>` : txt,
    });
  }
  if (p.idade.trim()) itens.push({ tipo: 'idade', rotulo: 'Idade', html: esc(p.idade.trim()) });
  return itens;
}

function paragrafos(texto) {
  return String(texto || '')
    .split(/\r?\n\s*\r?\n|\r?\n/)
    .map(t => t.trim())
    .filter(Boolean)
    .map(t => `<p>${esc(t)}</p>`)
    .join('');
}

function listaDeLinhas(texto, classe = 'cv-lista') {
  const itens = linhas(texto);
  if (!itens.length) return '';
  return `<ul class="${classe}">${itens.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`;
}

/** Cabeçalho: identificação, foto e contato. ctx: { c, foto, rascunho, tagNome } */
function partesDoTopo({ c, foto, rascunho, tagNome }) {
  return {
    nome() {
      const nome = c.pessoal.nome.trim();
      if (!nome && !rascunho) return '';
      return `<${tagNome} class="cv-nome${nome ? '' : ' cv-vazio'}">${esc(nome || 'Seu nome completo')}</${tagNome}>`;
    },
    cargo() {
      const cargo = c.pessoal.cargo.trim();
      return cargo ? `<p class="cv-cargo">${esc(cargo)}</p>` : '';
    },
    foto(classe = '') {
      if (!foto) return '';
      const nome = c.pessoal.nome.trim();
      return `<img class="cv-foto ${classe}" src="${esc(foto)}" alt="${esc(nome ? `Foto de ${nome}` : 'Foto')}" width="120" height="120">`;
    },
    contatoLinha(separador = ' · ') {
      const itens = contatos(c.pessoal);
      if (!itens.length) return rascunho ? '<p class="cv-contato cv-vazio">Telefone · E-mail · Cidade, UF</p>' : '';
      return `<p class="cv-contato">${itens.map(i => `<span class="cv-contato__item">${i.html}</span>`).join(`<span class="cv-sep" aria-hidden="true">${separador}</span>`)}</p>`;
    },
    contatoLista(comRotulo = true) {
      const itens = contatos(c.pessoal);
      if (!itens.length) return '';
      return `<ul class="cv-contatos">${itens
        .map(
          i =>
            `<li class="cv-contatos__item">${comRotulo ? `<span class="cv-rot">${i.rotulo}</span> ` : ''}<span class="cv-val${classeDeTamanho(i.n)}">${i.html}</span></li>`
        )
        .join('')}</ul>`;
    },
  };
}

/** Item com título, período, linha de apoio e corpo: o mesmo desenho em experiência e formação. */
function htmlItem(tagItem, { titulo, per, sub, corpo }) {
  return (
    '<div class="cv-item">' +
    `<div class="cv-item__cab"><${tagItem} class="cv-item__tit">${esc(titulo)}</${tagItem}>` +
    (per ? `<span class="cv-item__per">${esc(per)}</span>` : '') +
    '</div>' +
    (sub ? `<p class="cv-item__sub">${sub}</p>` : '') +
    corpo +
    '</div>'
  );
}

const juntar = (partes, separador) => partes.filter(Boolean).map(esc).join(separador);

/** Textos e histórico. ctx: { c, sec, tagItem } */
function partesDoHistorico({ c, sec, tagItem }) {
  return {
    objetivo(titulo = 'Objetivo') {
      return sec('objetivo', titulo, paragrafos(c.objetivo));
    },
    resumo(titulo = 'Resumo profissional') {
      return sec('resumo', titulo, paragrafos(c.resumo));
    },
    experiencias(titulo = 'Experiência profissional') {
      const itens = c.experiencias
        .filter(e => e.cargo.trim() || e.empresa.trim() || e.descricao.trim())
        .map(e =>
          htmlItem(tagItem, {
            titulo: e.cargo.trim() || e.empresa.trim(),
            per: periodo(e),
            sub: e.cargo.trim() ? juntar([e.empresa.trim(), e.local.trim()], ' · ') : '',
            corpo: listaDeLinhas(e.descricao),
          })
        );
      return sec('experiencias', titulo, itens.join(''));
    },
    formacao(titulo = 'Formação') {
      const itens = c.formacao
        .filter(f => f.curso.trim() || f.instituicao.trim())
        .map(f => {
          const situacao = f.situacao !== 'Concluído' ? f.situacao : '';
          return htmlItem(tagItem, {
            titulo: f.curso.trim() || f.instituicao.trim(),
            per: periodo(f),
            sub: f.curso.trim() ? juntar([f.instituicao.trim(), situacao], ' · ') : '',
            corpo: f.detalhe.trim() ? `<div class="cv-item__det">${paragrafos(f.detalhe)}</div>` : '',
          });
        });
      return sec('formacao', titulo, itens.join(''));
    },
  };
}

/** Listas curtas. ctx: { c, sec } */
function partesDasListas({ c, sec }) {
  return {
    cursos(titulo = 'Cursos') {
      const itens = c.cursos
        .filter(k => k.nome.trim())
        .map(k => {
          const extra = [k.instituicao.trim(), k.ano.trim(), k.carga.trim()].filter(Boolean).map(esc).join(', ');
          return `<li><span class="cv-curso__nome">${esc(k.nome.trim())}</span>${extra ? `<span class="cv-curso__extra"> – ${extra}</span>` : ''}</li>`;
        })
        .join('');
      return sec('cursos', titulo, itens ? `<ul class="cv-lista cv-cursos">${itens}</ul>` : '');
    },
    idiomas(titulo = 'Idiomas') {
      const itens = c.idiomas
        .filter(k => k.idioma.trim())
        .map(
          k =>
            `<li><span class="cv-idioma__nome">${esc(k.idioma.trim())}</span><span class="cv-idioma__nivel">: ${esc(k.nivel)}</span></li>`
        )
        .join('');
      return sec('idiomas', titulo, itens ? `<ul class="cv-simples cv-idiomas">${itens}</ul>` : '');
    },
    habilidades(titulo = 'Habilidades') {
      const itens = c.habilidades.map(hab => `<li>${esc(hab)}</li>`).join('');
      return sec('habilidades', titulo, itens ? `<ul class="cv-tags">${itens}</ul>` : '');
    },
    adicionais(titulo = 'Informações adicionais') {
      return sec('adicionais', titulo, listaDeLinhas(c.adicionais));
    },
  };
}

/** Todas as partes que um modelo pode usar. ctx: { c, foto, rascunho, h } */
export function criarPartes({ c, foto, rascunho, h }) {
  const tagSecao = `h${h + 1}`;
  const secao = (classe, titulo, corpo) =>
    corpo
      ? `<section class="cv-sec cv-sec--${classe}"><${tagSecao} class="cv-tit">${esc(titulo)}</${tagSecao}>${corpo}</section>`
      : '';
  return {
    secao,
    ...partesDoTopo({ c, foto, rascunho, tagNome: `h${h}` }),
    ...partesDoHistorico({ c, sec: secao, tagItem: `h${h + 2}` }),
    ...partesDasListas({ c, sec: secao }),
    dicaVazio() {
      if (!rascunho) return '';
      const vazio =
        !c.objetivo.trim() && !c.resumo.trim() && !c.experiencias.length && !c.formacao.length && !c.habilidades.length;
      return vazio ? '<p class="cv-dica-vazio">O seu currículo aparece aqui enquanto você preenche.</p>' : '';
    },
  };
}
