// Résumé data model. Used in the browser (editor) and in Node (build, validator and tests).
// Everything here is a pure function: no DOM and no localStorage.

export const DATA_VERSION = 2;

export const TEMPLATES = [
  {
    id: 'classico',
    name: 'Clássico',
    summary: 'Uma coluna, sem enfeite. O mais seguro para sistemas de triagem (ATS).',
    photo: false,
  },
  {
    id: 'moderno',
    name: 'Moderno',
    summary: 'Coluna lateral colorida com contato e habilidades.',
    photo: true,
  },
  {
    id: 'compacto',
    name: 'Compacto',
    summary: 'Letra menor e espaços justos para caber em uma página.',
    photo: false,
  },
  {
    id: 'primeiro-emprego',
    name: 'Primeiro Emprego',
    summary: 'Formação e cursos no topo, para quem ainda não tem experiência.',
    photo: true,
  },
  {
    id: 'executivo',
    name: 'Executivo',
    summary: 'Sóbrio, com letra serifada, para cargos de gestão e áreas tradicionais.',
    photo: false,
  },
  {
    id: 'criativo',
    name: 'Criativo',
    summary: 'Faixa de cor no topo e coluna de apoio, sem exagero.',
    photo: true,
  },
];

export const TEMPLATE_IDS = TEMPLATES.map(m => m.id);

export const COLORS = [
  { id: 'graphite', name: 'Grafite', hex: '#2b3440' },
  { id: 'blue', name: 'Azul-marinho', hex: '#1f4e79' },
  { id: 'green', name: 'Verde', hex: '#1f6f54' },
  { id: 'wine', name: 'Vinho', hex: '#7a2e3b' },
  { id: 'purple', name: 'Roxo', hex: '#4b3f8f' },
  { id: 'terracotta', name: 'Terracota', hex: '#a4502b' },
  { id: 'petrol', name: 'Azul-petróleo', hex: '#17616e' },
];

export const LANGUAGE_LEVELS = ['Básico', 'Intermediário', 'Avançado', 'Fluente', 'Nativo'];

export const EDUCATION_STATUSES = ['Concluído', 'Cursando', 'Incompleto', 'Trancado'];

// Accepts only text, cuts at the limit and removes control characters (except line breaks and tabs).
// eslint-disable-next-line no-control-regex -- the rule exists to remove these characters
const CONTROL_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;
const text = (v, max = 4000) => (typeof v === 'string' ? v.replace(CONTROL_CHARS, '').slice(0, max) : '');

// Limits for what comes from outside (localStorage, imported file).
export const MAX_PHOTO_SIZE = 700_000; // characters of the data URL (the photo is reduced to 400 px before being stored)
const ALLOWED_PHOTO = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

// The photo is only accepted as a data URL of a base64 JPEG, PNG or WebP image. No SVG and no external URL.
export function isValidPhoto(value) {
  return typeof value === 'string' && value.length <= MAX_PHOTO_SIZE && ALLOWED_PHOTO.test(value);
}

const ALLOWED_ID = /^c[a-z0-9]{8,30}$/;
const FORBIDDEN_IDS = new Set(['constructor']);
export function isValidId(value) {
  return typeof value === 'string' && ALLOWED_ID.test(value) && !FORBIDDEN_IDS.has(value);
}

function isoDate(value, fallback) {
  if (typeof value !== 'string' || value.length > 40) return fallback;
  return Number.isNaN(new Date(value).getTime()) ? fallback : value;
}

export function emptyResume() {
  return {
    personal: {
      name: '',
      jobTitle: '',
      phone: '',
      email: '',
      city: '',
      linkedin: '',
      site: '',
      age: '',
    },
    objective: '',
    summary: '',
    experiences: [],
    education: [],
    courses: [],
    languages: [],
    skills: [],
    additional: '',
  };
}

export const emptyItem = {
  experiences: () => ({ jobTitle: '', company: '', location: '', start: '', end: '', current: false, description: '' }),
  education: () => ({ course: '', institution: '', start: '', end: '', status: 'Concluído', detail: '' }),
  courses: () => ({ name: '', institution: '', year: '', hours: '' }),
  languages: () => ({ language: '', level: 'Básico' }),
};

function list(v, max, fn) {
  return Array.isArray(v) ? v.slice(0, max).map(fn) : [];
}

// Accepts anything (imported file, old localStorage data) and returns a résumé in the current format, without
// unknown fields. Never throws.
export function normalizeResume(raw) {
  const b = raw && typeof raw === 'object' ? raw : {};
  const p = b.personal && typeof b.personal === 'object' ? b.personal : {};
  return {
    personal: {
      name: text(p.name, 120),
      jobTitle: text(p.jobTitle, 120),
      phone: text(p.phone, 40),
      email: text(p.email, 120),
      city: text(p.city, 120),
      linkedin: text(p.linkedin, 200),
      site: text(p.site, 200),
      age: text(p.age, 30),
    },
    objective: text(b.objective, 1000),
    summary: text(b.summary, 3000),
    experiences: list(b.experiences, 30, e => {
      const x = e && typeof e === 'object' ? e : {};
      return {
        jobTitle: text(x.jobTitle, 120),
        company: text(x.company, 120),
        location: text(x.location, 120),
        start: text(x.start, 10),
        end: text(x.end, 10),
        current: x.current === true,
        description: text(x.description, 3000),
      };
    }),
    education: list(b.education, 20, e => {
      const x = e && typeof e === 'object' ? e : {};
      return {
        course: text(x.course, 160),
        institution: text(x.institution, 160),
        start: text(x.start, 10),
        end: text(x.end, 10),
        status: EDUCATION_STATUSES.includes(x.status) ? x.status : 'Concluído',
        detail: text(x.detail, 600),
      };
    }),
    courses: list(b.courses, 40, e => {
      const x = e && typeof e === 'object' ? e : {};
      return {
        name: text(x.name, 160),
        institution: text(x.institution, 160),
        year: text(x.year, 10),
        hours: text(x.hours, 20),
      };
    }),
    languages: list(b.languages, 12, e => {
      const x = e && typeof e === 'object' ? e : {};
      return {
        language: text(x.language, 60),
        level: LANGUAGE_LEVELS.includes(x.level) ? x.level : 'Básico',
      };
    }),
    skills: list(b.skills, 40, h => text(h, 80).trim()).filter(Boolean),
    additional: text(b.additional, 2000),
  };
}

export function isValidColor(color) {
  return typeof color === 'string' && /^#[0-9a-fA-F]{6}$/.test(color);
}

// A "document" is the résumé plus the appearance choices. That is what goes to localStorage and to the exported
// .json file.
export function newDocument(entry = {}) {
  const partial = entry && typeof entry === 'object' ? entry : {};
  const now = new Date().toISOString();
  return {
    id: isValidId(partial.id) ? partial.id : generateId(),
    title: text(partial.title, 80) || 'Meu currículo',
    template: TEMPLATE_IDS.includes(partial.template) ? partial.template : 'classico',
    color: isValidColor(partial.color) ? partial.color.toLowerCase() : COLORS[1].hex,
    photo: isValidPhoto(partial.photo) ? partial.photo : '',
    createdAt: isoDate(partial.createdAt, now),
    updatedAt: isoDate(partial.updatedAt, now),
    resume: normalizeResume(partial.resume),
  };
}

export function generateId() {
  const random = Math.random().toString(36).slice(2, 8);
  return `c${Date.now().toString(36)}${random}`;
}

// Splits a multi-line text into items (one per line), removing bullets the person may have typed ("- ", "• ",
// "* ").
export function lines(freeText) {
  return String(freeText || '')
    .split(/\r?\n/)
    .map(l => l.replace(/^\s*[-•*·–]\s+/, '').trim())
    .filter(Boolean);
}

export function isResumeEmpty(c) {
  const n = normalizeResume(c);
  const p = n.personal;
  return (
    !Object.values(p).some(v => v.trim()) &&
    !n.objective.trim() &&
    !n.summary.trim() &&
    !n.additional.trim() &&
    n.experiences.length === 0 &&
    n.education.length === 0 &&
    n.courses.length === 0 &&
    n.languages.length === 0 &&
    n.skills.length === 0
  );
}

// "03/2021" -> { month: 3, year: 2021 }; "2021" -> { month: null, year: 2021 }; invalid -> null
export function parseDate(value) {
  const v = String(value || '').trim();
  let m = /^(\d{1,2})\/(\d{4})$/.exec(v);
  if (m) {
    const month = Number(m[1]);
    const year = Number(m[2]);
    if (month < 1 || month > 12 || year < 1940 || year > 2100) return null;
    return { month, year };
  }
  m = /^(\d{4})$/.exec(v);
  if (m) {
    const year = Number(m[1]);
    if (year < 1940 || year > 2100) return null;
    return { month: null, year };
  }
  return null;
}

// Text for the period of an experience or education: "03/2021 – atual", "2019 – 2022", "2020".
export function period(item) {
  const start = String(item.start || '').trim();
  const end = item.current ? 'atual' : String(item.end || '').trim();
  if (start && end) return `${start} – ${end}`;
  return start || end || '';
}
