// Pré-visualização: desenha o currículo, estima as páginas, mostra o verificador e troca de aba no celular.

import { curriculoEstaVazio } from './modelo.js';
import { aplicarCores, esc, renderCurriculo } from './render.js';
import { resumoDaVerificacao, verificar } from './verificador.js';
import { estimarPaginas } from './editor-campos.js';
import { $, $$, agendarSalvar, doc } from './editor-nucleo.js';

const PX_POR_MM = 96 / 25.4;
const ALTURA_A4 = 297 * PX_POR_MM;
const LARGURA_A4 = 210 * PX_POR_MM;

/** Todo ajuste no currículo passa por aqui: marca a data, agenda o salvamento e redesenha. */
export function tocar(ed) {
  doc(ed).atualizadoEm = new Date().toISOString();
  agendarSalvar(ed);
  atualizarPrevia(ed);
}

function medirPaginas(cv) {
  const estilo = getComputedStyle(cv);
  let margem = parseFloat(estilo.paddingTop) + parseFloat(estilo.paddingBottom);
  if (!margem) {
    const corpo = $('.cv-corpo', cv);
    if (corpo) {
      const e2 = getComputedStyle(corpo);
      margem = parseFloat(e2.paddingTop) + parseFloat(e2.paddingBottom);
    }
  }
  return { paginas: estimarPaginas(cv.scrollHeight, ALTURA_A4, margem || 0), margem: margem || 0 };
}

export function ajustarEscala(ed) {
  const cv = $('.cv', ed.el.folha);
  if (!cv) return;
  const largura = ed.el.folha.clientWidth;
  if (!largura) return;
  const escala = largura / LARGURA_A4;
  ed.el.folha.style.setProperty('--escala', String(escala));
  ed.el.folha.style.aspectRatio = 'auto';
  ed.el.folha.style.height = `${Math.max(cv.scrollHeight, ALTURA_A4) * escala}px`;

  const { paginas, margem } = medirPaginas(cv);
  ed.paginasEstimadas = paginas;
  ed.el.folha.dataset.paginas = String(paginas);
  // marcas de quebra de página (aproximadas)
  $$('.quebra', ed.el.folha).forEach(q => q.remove());
  const total = Math.ceil(paginas - 0.001);
  const util = ALTURA_A4 - margem;
  for (let n = 1; n < total; n++) {
    const y = (margem / 2 + util * n) * escala;
    const marca = document.createElement('div');
    marca.className = 'quebra';
    marca.style.top = `${y}px`;
    marca.innerHTML = `<span>página ${n + 1}</span>`;
    ed.el.folha.appendChild(marca);
  }
  ed.el.paginas.textContent = total > 1 ? `Cerca de ${total} páginas` : '1 página';
  ed.el.paginas.classList.toggle('alerta', total > 2);
}

export function atualizarPrevia(ed) {
  if (ed.quadroPendente) return;
  ed.quadroPendente = requestAnimationFrame(() => {
    ed.quadroPendente = 0;
    const d = doc(ed);
    const marcas = $$('.quebra', ed.el.folha);
    ed.el.folha.innerHTML = renderCurriculo(d, { h: 2, rascunho: true });
    marcas.forEach(m => ed.el.folha.appendChild(m));
    ed.el.impressao.innerHTML = renderCurriculo(d, { h: 1 });
    aplicarCores(ed.el.folha);
    aplicarCores(ed.el.impressao);
    ajustarEscala(ed);
    renderVerificador(ed);
  });
}

export function ligarPrevia(ed) {
  if ('ResizeObserver' in window) {
    new ResizeObserver(() => ajustarEscala(ed)).observe($('#moldura-folha'));
  } else {
    window.addEventListener('resize', () => ajustarEscala(ed));
  }
}

// ----- verificador -----

const ROTULOS_NIVEL = { corrigir: 'Corrigir', melhorar: 'Pode melhorar' };

function renderVerificador(ed) {
  const d = doc(ed);
  const vazio = curriculoEstaVazio(d.curriculo);
  const avisos = vazio ? [] : verificar(d, { paginas: ed.paginasEstimadas });
  const r = resumoDaVerificacao(avisos);
  ed.el.contador.forEach(c => {
    c.textContent = r.total ? String(r.total) : '';
    c.hidden = r.total === 0;
  });

  if (vazio) {
    ed.el.resumoAvisos.textContent =
      'Preencha o currículo e volte aqui: o verificador aponta o que falta e o que pode melhorar.';
    ed.el.avisos.innerHTML = '';
    return;
  }
  if (r.total === 0) {
    ed.el.resumoAvisos.innerHTML =
      '<strong>Nenhum problema encontrado pelas regras do verificador.</strong> Releia uma última vez em voz alta e peça para alguém conferir a ortografia.';
    ed.el.avisos.innerHTML = '';
    return;
  }
  const partes = [];
  if (r.corrigir) partes.push(`${r.corrigir} para corrigir`);
  if (r.melhorar) partes.push(`${r.melhorar} que ${r.melhorar === 1 ? 'pode' : 'podem'} melhorar`);
  ed.el.resumoAvisos.innerHTML = `<strong>${partes.join(' e ')}.</strong> São regras fixas, iguais para todo mundo. Você decide o que faz sentido mudar.`;
  const ordenados = [...avisos].sort((a, b) => (a.nivel === b.nivel ? 0 : a.nivel === 'corrigir' ? -1 : 1));
  ed.el.avisos.innerHTML = ordenados
    .map(
      a =>
        `<li class="aviso-item aviso-item--${a.nivel}"><span class="aviso-item__nivel">${ROTULOS_NIVEL[a.nivel]}</span>` +
        `<strong>${esc(a.titulo)}</strong><p>${esc(a.detalhe)}</p>` +
        (a.secao === 'modelo'
          ? '<button type="button" class="link" data-acao="ir-aba" data-aba="previa">Ver modelos</button>'
          : `<button type="button" class="link" data-acao="ir-campo" data-secao="${a.secao}" data-indice="${a.indice ?? ''}">Ir para o campo</button>`) +
        '</li>'
    )
    .join('');
}

// ----- abas (no celular) -----

export function irParaAba(ed, aba) {
  ed.el.corpo.dataset.aba = aba;
  $$('[data-aba-botao]').forEach(b => {
    const ativa = b.dataset.abaBotao === aba;
    b.setAttribute('aria-selected', String(ativa));
    b.tabIndex = ativa ? 0 : -1;
  });
  if (aba === 'previa') requestAnimationFrame(() => ajustarEscala(ed));
  window.scrollTo({ top: 0 });
}

export function ligarAbas(ed) {
  $$('[data-aba-botao]').forEach(b => {
    b.addEventListener('click', () => irParaAba(ed, b.dataset.abaBotao));
    b.addEventListener('keydown', ev => {
      if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft') return;
      const grupo = $$('[data-aba-botao]', b.parentElement);
      const prox = grupo[(grupo.indexOf(b) + (ev.key === 'ArrowRight' ? 1 : grupo.length - 1)) % grupo.length];
      prox.focus();
      irParaAba(ed, prox.dataset.abaBotao);
    });
  });
}
