// Pieces of the résumé in HTML (name, contact, experience...). Each template in render.js chooses which ones to
// use and in what order. Every text goes through esc().

import { lines, period } from './model.js';

export function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Only returns http(s) addresses. Any other scheme (javascript:, data:, vbscript:) becomes empty.
export function safeUrl(value) {
  const v = String(value || '').trim();
  if (!v) return '';
  const withProtocol = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  try {
    const u = new URL(withProtocol);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : '';
  } catch {
    return '';
  }
}

function withoutProtocol(value) {
  return String(value || '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/\/$/, '');
}

const EXTERNAL_REL = 'rel="noopener noreferrer"';

// Contact list already in HTML: [{ type, label, html }]
// Long e-mails and links get smaller type in the narrow columns, so they do not break in the middle (an e-mail
// split across two lines may be misread by applicant tracking systems).
function sizeClass(n) {
  if (!n || n <= 25) return '';
  return n <= 31 ? ' cv-val--long' : ' cv-val--long2';
}

function contacts(p) {
  const items = [];
  if (p.phone.trim()) items.push({ type: 'phone', label: 'Telefone', html: esc(p.phone.trim()) });
  if (p.email.trim()) {
    const e = p.email.trim();
    const ok = /^[^\s@]+@[^\s@]+$/.test(e);
    items.push({
      type: 'email',
      label: 'E-mail',
      n: e.length,
      html: ok ? `<a href="mailto:${esc(e)}">${esc(e)}</a>` : esc(e),
    });
  }
  if (p.city.trim()) items.push({ type: 'city', label: 'Cidade', html: esc(p.city.trim()) });
  if (p.linkedin.trim()) {
    const href = safeUrl(p.linkedin);
    const txt = esc(withoutProtocol(p.linkedin));
    items.push({
      type: 'linkedin',
      label: 'LinkedIn',
      n: withoutProtocol(p.linkedin).length,
      html: href ? `<a href="${esc(href)}" ${EXTERNAL_REL}>${txt}</a>` : txt,
    });
  }
  if (p.site.trim()) {
    const href = safeUrl(p.site);
    const txt = esc(withoutProtocol(p.site));
    items.push({
      type: 'site',
      label: 'Link',
      n: withoutProtocol(p.site).length,
      html: href ? `<a href="${esc(href)}" ${EXTERNAL_REL}>${txt}</a>` : txt,
    });
  }
  if (p.age.trim()) items.push({ type: 'age', label: 'Idade', html: esc(p.age.trim()) });
  return items;
}

function paragraphs(text) {
  return String(text || '')
    .split(/\r?\n\s*\r?\n|\r?\n/)
    .map(t => t.trim())
    .filter(Boolean)
    .map(t => `<p>${esc(t)}</p>`)
    .join('');
}

function linesList(text, className = 'cv-list') {
  const items = lines(text);
  if (!items.length) return '';
  return `<ul class="${className}">${items.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`;
}

/** Header: identification, photo and contact. ctx: { c, photo, draft, nameTag } */
function headerParts({ c, photo, draft, nameTag }) {
  return {
    name() {
      const name = c.personal.name.trim();
      if (!name && !draft) return '';
      return `<${nameTag} class="cv-name${name ? '' : ' cv-empty'}">${esc(name || 'Seu nome completo')}</${nameTag}>`;
    },
    jobTitle() {
      const jobTitle = c.personal.jobTitle.trim();
      return jobTitle ? `<p class="cv-job-title">${esc(jobTitle)}</p>` : '';
    },
    photo(className = '') {
      if (!photo) return '';
      const name = c.personal.name.trim();
      return `<img class="cv-photo ${className}" src="${esc(photo)}" alt="${esc(name ? `Foto de ${name}` : 'Foto')}" width="120" height="120">`;
    },
    contactLine(separator = ' · ') {
      const items = contacts(c.personal);
      if (!items.length) return draft ? '<p class="cv-contact cv-empty">Telefone · E-mail · Cidade, UF</p>' : '';
      return `<p class="cv-contact">${items.map(i => `<span class="cv-contact__item">${i.html}</span>`).join(`<span class="cv-sep" aria-hidden="true">${separator}</span>`)}</p>`;
    },
    contactList(withLabel = true) {
      const items = contacts(c.personal);
      if (!items.length) return '';
      return `<ul class="cv-contacts">${items
        .map(
          i =>
            `<li class="cv-contacts__item">${withLabel ? `<span class="cv-label">${i.label}</span> ` : ''}<span class="cv-val${sizeClass(i.n)}">${i.html}</span></li>`
        )
        .join('')}</ul>`;
    },
  };
}

/** Item with title, period, supporting line and body: the same layout for experience and education. */
function itemHtml(itemTag, { title, period, sub, body }) {
  return (
    '<div class="cv-item">' +
    `<div class="cv-item__head"><${itemTag} class="cv-item__title">${esc(title)}</${itemTag}>` +
    (period ? `<span class="cv-item__period">${esc(period)}</span>` : '') +
    '</div>' +
    (sub ? `<p class="cv-item__sub">${sub}</p>` : '') +
    body +
    '</div>'
  );
}

const join = (parts, separator) => parts.filter(Boolean).map(esc).join(separator);

/** Texts and history. ctx: { c, sec, itemTag } */
function historyParts({ c, sec, itemTag }) {
  return {
    objective(title = 'Objetivo') {
      return sec('objective', title, paragraphs(c.objective));
    },
    summary(title = 'Resumo profissional') {
      return sec('summary', title, paragraphs(c.summary));
    },
    experiences(title = 'Experiência profissional') {
      const items = c.experiences
        .filter(e => e.jobTitle.trim() || e.company.trim() || e.description.trim())
        .map(e =>
          itemHtml(itemTag, {
            title: e.jobTitle.trim() || e.company.trim(),
            period: period(e),
            sub: e.jobTitle.trim() ? join([e.company.trim(), e.location.trim()], ' · ') : '',
            body: linesList(e.description),
          })
        );
      return sec('experiences', title, items.join(''));
    },
    education(title = 'Formação') {
      const items = c.education
        .filter(f => f.course.trim() || f.institution.trim())
        .map(f => {
          const status = f.status !== 'Concluído' ? f.status : '';
          return itemHtml(itemTag, {
            title: f.course.trim() || f.institution.trim(),
            period: period(f),
            sub: f.course.trim() ? join([f.institution.trim(), status], ' · ') : '',
            body: f.detail.trim() ? `<div class="cv-item__detail">${paragraphs(f.detail)}</div>` : '',
          });
        });
      return sec('education', title, items.join(''));
    },
  };
}

/** Short lists. ctx: { c, sec } */
function listParts({ c, sec }) {
  return {
    courses(title = 'Cursos') {
      const items = c.courses
        .filter(k => k.name.trim())
        .map(k => {
          const extra = [k.institution.trim(), k.year.trim(), k.hours.trim()].filter(Boolean).map(esc).join(', ');
          return `<li><span class="cv-course__name">${esc(k.name.trim())}</span>${extra ? `<span class="cv-course__extra"> – ${extra}</span>` : ''}</li>`;
        })
        .join('');
      return sec('courses', title, items ? `<ul class="cv-list cv-courses">${items}</ul>` : '');
    },
    languages(title = 'Idiomas') {
      const items = c.languages
        .filter(k => k.language.trim())
        .map(
          k =>
            `<li><span class="cv-language__name">${esc(k.language.trim())}</span><span class="cv-language__level">: ${esc(k.level)}</span></li>`
        )
        .join('');
      return sec('languages', title, items ? `<ul class="cv-simple cv-languages">${items}</ul>` : '');
    },
    skills(title = 'Habilidades') {
      const items = c.skills.map(hab => `<li>${esc(hab)}</li>`).join('');
      return sec('skills', title, items ? `<ul class="cv-tags">${items}</ul>` : '');
    },
    additional(title = 'Informações adicionais') {
      return sec('additional', title, linesList(c.additional));
    },
  };
}

/** All the parts a template can use. ctx: { c, photo, draft, h } */
export function createParts({ c, photo, draft, h }) {
  const sectionTag = `h${h + 1}`;
  const section = (className, title, body) =>
    body
      ? `<section class="cv-sec cv-sec--${className}"><${sectionTag} class="cv-title">${esc(title)}</${sectionTag}>${body}</section>`
      : '';
  return {
    section,
    ...headerParts({ c, photo, draft, nameTag: `h${h}` }),
    ...historyParts({ c, sec: section, itemTag: `h${h + 2}` }),
    ...listParts({ c, sec: section }),
    emptyHint() {
      if (!draft) return '';
      const empty =
        !c.objective.trim() && !c.summary.trim() && !c.experiences.length && !c.education.length && !c.skills.length;
      return empty ? '<p class="cv-empty-hint">O seu currículo aparece aqui enquanto você preenche.</p>' : '';
    },
  };
}
