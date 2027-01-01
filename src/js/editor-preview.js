// Preview: draws the résumé, estimates the pages, shows the checker and switches tabs on mobile.

import { isResumeEmpty } from './model.js';
import { applyColors, esc, renderResume } from './render.js';
import { summarizeCheck, check } from './checker.js';
import { estimatePages } from './editor-fields.js';
import { $, $$, scheduleSave, doc } from './editor-core.js';

const PX_PER_MM = 96 / 25.4;
const A4_HEIGHT = 297 * PX_PER_MM;
const A4_WIDTH = 210 * PX_PER_MM;

/** Every change to the résumé goes through here: updates the date, schedules the save and redraws. */
export function touch(ed) {
  doc(ed).updatedAt = new Date().toISOString();
  scheduleSave(ed);
  updatePreview(ed);
}

function measurePages(cv) {
  const style = getComputedStyle(cv);
  let margin = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
  if (!margin) {
    const body = $('.cv-body', cv);
    if (body) {
      const e2 = getComputedStyle(body);
      margin = parseFloat(e2.paddingTop) + parseFloat(e2.paddingBottom);
    }
  }
  return { pages: estimatePages(cv.scrollHeight, A4_HEIGHT, margin || 0), margin: margin || 0 };
}

export function fitScale(ed) {
  const cv = $('.cv', ed.el.sheet);
  if (!cv) return;
  const width = ed.el.sheet.clientWidth;
  if (!width) return;
  const scale = width / A4_WIDTH;
  ed.el.sheet.style.setProperty('--scale', String(scale));
  ed.el.sheet.style.aspectRatio = 'auto';
  ed.el.sheet.style.height = `${Math.max(cv.scrollHeight, A4_HEIGHT) * scale}px`;

  const { pages, margin } = measurePages(cv);
  ed.estimatedPages = pages;
  ed.el.sheet.dataset.pages = String(pages);
  // page break marks (approximate)
  $$('.page-break', ed.el.sheet).forEach(q => q.remove());
  const total = Math.ceil(pages - 0.001);
  const usable = A4_HEIGHT - margin;
  for (let n = 1; n < total; n++) {
    const y = (margin / 2 + usable * n) * scale;
    const mark = document.createElement('div');
    mark.className = 'page-break';
    mark.style.top = `${y}px`;
    mark.innerHTML = `<span>página ${n + 1}</span>`;
    ed.el.sheet.appendChild(mark);
  }
  ed.el.pages.textContent = total > 1 ? `Cerca de ${total} páginas` : '1 página';
  ed.el.pages.classList.toggle('alert', total > 2);
}

export function updatePreview(ed) {
  if (ed.pendingFrame) return;
  ed.pendingFrame = requestAnimationFrame(() => {
    ed.pendingFrame = 0;
    const d = doc(ed);
    const marks = $$('.page-break', ed.el.sheet);
    ed.el.sheet.innerHTML = renderResume(d, { h: 2, draft: true });
    marks.forEach(m => ed.el.sheet.appendChild(m));
    ed.el.print.innerHTML = renderResume(d, { h: 1 });
    applyColors(ed.el.sheet);
    applyColors(ed.el.print);
    fitScale(ed);
    renderChecker(ed);
  });
}

export function setupPreview(ed) {
  if ('ResizeObserver' in window) {
    new ResizeObserver(() => fitScale(ed)).observe($('#sheet-frame'));
  } else {
    window.addEventListener('resize', () => fitScale(ed));
  }
}

// ----- checker -----

const LEVEL_LABELS = { fix: 'Corrigir', improve: 'Pode melhorar' };

function renderChecker(ed) {
  const d = doc(ed);
  const empty = isResumeEmpty(d.resume);
  const notices = empty ? [] : check(d, { pages: ed.estimatedPages });
  const r = summarizeCheck(notices);
  ed.el.counter.forEach(c => {
    c.textContent = r.total ? String(r.total) : '';
    c.hidden = r.total === 0;
  });

  if (empty) {
    ed.el.noticesSummary.textContent =
      'Preencha o currículo e volte aqui: o verificador aponta o que falta e o que pode melhorar.';
    ed.el.notices.innerHTML = '';
    return;
  }
  if (r.total === 0) {
    ed.el.noticesSummary.innerHTML =
      '<strong>Nenhum problema encontrado pelas regras do verificador.</strong> Releia uma última vez em voz alta e peça para alguém conferir a ortografia.';
    ed.el.notices.innerHTML = '';
    return;
  }
  const parts = [];
  if (r.fix) parts.push(`${r.fix} para corrigir`);
  if (r.improve) parts.push(`${r.improve} que ${r.improve === 1 ? 'pode' : 'podem'} melhorar`);
  ed.el.noticesSummary.innerHTML = `<strong>${parts.join(' e ')}.</strong> São regras fixas, iguais para todo mundo. Você decide o que faz sentido mudar.`;
  const sorted = [...notices].sort((a, b) => (a.level === b.level ? 0 : a.level === 'fix' ? -1 : 1));
  ed.el.notices.innerHTML = sorted
    .map(
      a =>
        `<li class="notice-item notice-item--${a.level}"><span class="notice-item__level">${LEVEL_LABELS[a.level]}</span>` +
        `<strong>${esc(a.title)}</strong><p>${esc(a.detail)}</p>` +
        (a.section === 'template'
          ? '<button type="button" class="link" data-action="go-to-tab" data-tab="preview">Ver modelos</button>'
          : `<button type="button" class="link" data-action="go-to-field" data-section="${a.section}" data-index="${a.index ?? ''}">Ir para o campo</button>`) +
        '</li>'
    )
    .join('');
}

// ----- tabs (on mobile) -----

export function goToTab(ed, tab) {
  ed.el.body.dataset.tab = tab;
  $$('[data-tab-button]').forEach(b => {
    const active = b.dataset.tabButton === tab;
    b.setAttribute('aria-selected', String(active));
    b.tabIndex = active ? 0 : -1;
  });
  if (tab === 'preview') requestAnimationFrame(() => fitScale(ed));
  window.scrollTo({ top: 0 });
}

export function setupTabs(ed) {
  $$('[data-tab-button]').forEach(b => {
    b.addEventListener('click', () => goToTab(ed, b.dataset.tabButton));
    b.addEventListener('keydown', ev => {
      if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft') return;
      const group = $$('[data-tab-button]', b.parentElement);
      const next = group[(group.indexOf(b) + (ev.key === 'ArrowRight' ? 1 : group.length - 1)) % group.length];
      next.focus();
      goToTab(ed, next.dataset.tabButton);
    });
  });
}
