// Transforma os dados do currículo em HTML. É o mesmo código no editor (navegador) e no build (Node),
// então o exemplo que aparece nas páginas é idêntico ao que o editor produz.
// O texto sai como texto de verdade (nada de imagem), para o PDF ficar selecionável e legível por ATS.

import { IDS_MODELOS, corValida, fotoValida, linhas, normalizarCurriculo, periodo } from './modelo.js';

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

function criarContexto(documento, opcoes) {
  const h = Math.min(Math.max(Number(opcoes.h) || 2, 1), 4);
  const c = normalizarCurriculo(documento.curriculo);
  const modelo = IDS_MODELOS.includes(documento.modelo) ? documento.modelo : 'classico';
  const cor = corValida(documento.cor) ? documento.cor : '#1f4e79';
  const foto = fotoValida(documento.foto) ? documento.foto : '';
  const rascunho = opcoes.rascunho === true;
  const tagNome = `h${h}`;
  const tagSecao = `h${h + 1}`;
  const tagItem = `h${h + 2}`;

  const sec = (classe, titulo, corpo) =>
    corpo
      ? `<section class="cv-sec cv-sec--${classe}"><${tagSecao} class="cv-tit">${esc(titulo)}</${tagSecao}>${corpo}</section>`
      : '';

  const blocos = {
    secao: sec,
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
    objetivo(titulo = 'Objetivo') {
      return sec('objetivo', titulo, paragrafos(c.objetivo));
    },
    resumo(titulo = 'Resumo profissional') {
      return sec('resumo', titulo, paragrafos(c.resumo));
    },
    experiencias(titulo = 'Experiência profissional') {
      const itens = c.experiencias
        .filter(e => e.cargo.trim() || e.empresa.trim() || e.descricao.trim())
        .map(e => {
          const per = periodo(e);
          const sub = [e.empresa.trim(), e.local.trim()].filter(Boolean).map(esc).join(' · ');
          return (
            '<div class="cv-item">' +
            `<div class="cv-item__cab"><${tagItem} class="cv-item__tit">${esc(e.cargo.trim() || e.empresa.trim())}</${tagItem}>` +
            (per ? `<span class="cv-item__per">${esc(per)}</span>` : '') +
            '</div>' +
            (sub && e.cargo.trim() ? `<p class="cv-item__sub">${sub}</p>` : '') +
            listaDeLinhas(e.descricao) +
            '</div>'
          );
        })
        .join('');
      return sec('experiencias', titulo, itens);
    },
    formacao(titulo = 'Formação') {
      const itens = c.formacao
        .filter(f => f.curso.trim() || f.instituicao.trim())
        .map(f => {
          const per = periodo(f);
          const situacao = f.situacao && f.situacao !== 'Concluído' ? f.situacao : '';
          const sub = [f.instituicao.trim(), situacao].filter(Boolean).map(esc).join(' · ');
          return (
            '<div class="cv-item">' +
            `<div class="cv-item__cab"><${tagItem} class="cv-item__tit">${esc(f.curso.trim() || f.instituicao.trim())}</${tagItem}>` +
            (per ? `<span class="cv-item__per">${esc(per)}</span>` : '') +
            '</div>' +
            (sub && f.curso.trim() ? `<p class="cv-item__sub">${sub}</p>` : '') +
            (f.detalhe.trim() ? `<div class="cv-item__det">${paragrafos(f.detalhe)}</div>` : '') +
            '</div>'
          );
        })
        .join('');
      return sec('formacao', titulo, itens);
    },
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
    dicaVazio() {
      if (!rascunho) return '';
      const vazio =
        !c.objetivo.trim() && !c.resumo.trim() && !c.experiencias.length && !c.formacao.length && !c.habilidades.length;
      return vazio ? '<p class="cv-dica-vazio">O seu currículo aparece aqui enquanto você preenche.</p>' : '';
    },
  };
  return { c, modelo, cor, blocos };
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
