// Data written by the first version of the site, whose keys and fields were in Portuguese.
// The only place, together with head.js and privacy.js (consent), that knows the old names: everything else
// works with the current format. People's résumés exist only in their browser, so nothing here may lose one:
//   - the old key is only removed after the new one was written;
//   - what cannot be understood is ignored and left where it is;
//   - converting data that is already in the current format changes nothing.
// Everything is a pure function, or receives the storage from outside. The values are validated later, by
// whoever uses them (normalizeState, normalizeResume, the fields on the screen).

export const LEGACY_KEYS = {
  resumes: 'curriculo-pronto:curriculos:v1',
  occupation: 'curriculo-pronto:profissao',
  letter: 'curriculo-pronto:carta:v1',
  message: 'curriculo-pronto:mensagem:v1',
};

// Current name -> old name. A field that is not here had the same name.
const PERSONAL = { name: 'nome', jobTitle: 'cargo', phone: 'telefone', city: 'cidade', age: 'idade' };
const EXPERIENCE = {
  jobTitle: 'cargo',
  company: 'empresa',
  location: 'local',
  start: 'inicio',
  end: 'fim',
  current: 'atual',
  description: 'descricao',
};
const EDUCATION = {
  course: 'curso',
  institution: 'instituicao',
  start: 'inicio',
  end: 'fim',
  status: 'situacao',
  detail: 'detalhe',
};
const COURSE = { name: 'nome', institution: 'instituicao', year: 'ano', hours: 'carga' };
const LANGUAGE = { language: 'idioma', level: 'nivel' };
const RESUME = {
  personal: 'pessoal',
  objective: 'objetivo',
  summary: 'resumo',
  experiences: 'experiencias',
  education: 'formacao',
  courses: 'cursos',
  languages: 'idiomas',
  skills: 'habilidades',
  additional: 'adicionais',
};
const DOCUMENT = {
  title: 'titulo',
  template: 'modelo',
  color: 'cor',
  photo: 'foto',
  createdAt: 'criadoEm',
  updatedAt: 'atualizadoEm',
  resume: 'curriculo',
};
const STATE = { version: 'versao', active: 'ativo', order: 'ordem' };
const FILE = { format: 'formato', version: 'versao', exportedAt: 'exportadoEm', resumes: 'curriculos' };
const DRAFT = {
  name: 'nome',
  phone: 'telefone',
  city: 'cidade',
  position: 'vaga',
  company: 'empresa',
  recipient: 'destinatario',
  foundAt: 'ondeViu',
  situation: 'situacao',
  introduction: 'apresentacao',
  strength1: 'ponto1',
  strength2: 'ponto2',
  reason: 'motivo',
  availability: 'disponibilidade',
  tone: 'tom',
  type: 'tipo',
  channel: 'canal',
  code: 'codigo',
  referredBy: 'indicadoPor',
  sentDate: 'dataEnvio',
};
// Options of the draft selects: old value -> current value.
const DRAFT_VALUES = {
  situation: {
    experiente: 'experienced',
    'primeiro-emprego': 'first-job',
    estagio: 'internship',
    'mudanca-de-area': 'career-change',
    retorno: 'returning',
  },
  type: { resposta: 'reply', espontanea: 'unsolicited', indicacao: 'referral', retorno: 'follow-up' },
  tone: { direto: 'direct' },
};

const isObject = v => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

/** Copy with the old names replaced by the current ones. What is not an object goes back as it came. */
function rename(source, names) {
  if (!isObject(source)) return source;
  const output = { ...source };
  for (const [name, oldName] of Object.entries(names)) {
    if (!Object.hasOwn(source, oldName)) continue;
    if (!Object.hasOwn(source, name)) output[name] = source[oldName];
    delete output[oldName];
  }
  return output;
}

const renameAll = (list, names) => (Array.isArray(list) ? list.map(item => rename(item, names)) : list);

export function convertResume(raw) {
  if (!isObject(raw)) return raw;
  const resume = rename(raw, RESUME);
  return {
    ...resume,
    personal: rename(resume.personal, PERSONAL),
    experiences: renameAll(resume.experiences, EXPERIENCE),
    education: renameAll(resume.education, EDUCATION),
    courses: renameAll(resume.courses, COURSE),
    languages: renameAll(resume.languages, LANGUAGE),
  };
}

export function convertDocument(raw) {
  if (!isObject(raw)) return raw;
  const doc = rename(raw, DOCUMENT);
  return { ...doc, resume: convertResume(doc.resume) };
}

/** All the stored résumés. null when it is not a state with résumés inside. */
export function convertState(raw) {
  if (!isObject(raw) || !isObject(raw.docs) || Object.keys(raw.docs).length === 0) return null;
  const docs = Object.create(null); // a key like "__proto__" becomes just an ignored key
  for (const id of Object.keys(raw.docs)) docs[id] = convertDocument(raw.docs[id]);
  return { ...rename(raw, STATE), docs };
}

/** Exported .json file: with the list of résumés or a single one. */
export function convertFile(raw) {
  const file = convertDocument(rename(raw, FILE));
  return Array.isArray(file.resumes) ? { ...file, resumes: file.resumes.map(convertDocument) } : file;
}

/** Draft of the letter or of the message, from text to text. null when it is not a draft. */
export function convertDraft(text) {
  const raw = parse(text);
  if (!isObject(raw)) return null;
  const draft = rename(raw, DRAFT);
  for (const [field, values] of Object.entries(DRAFT_VALUES)) {
    const value = draft[field];
    if (typeof value === 'string' && Object.hasOwn(values, value)) draft[field] = values[value];
  }
  return JSON.stringify(draft);
}

function parse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Résumés still under the old key: { text, state }, or null when there is nothing there that can be used. */
export function readLegacyResumes(storage) {
  const text = storage.getItem(LEGACY_KEYS.resumes);
  const state = text ? convertState(parse(text)) : null;
  return state && { text, state };
}

/**
 * Both keys have résumés (an old tab was still open, for example): keeps all of them. Of the ones in both, the
 * most recently changed stays.
 */
export function mergeStates(current, legacy) {
  const docs = Object.assign(Object.create(null), current.docs);
  const added = [];
  for (const id of Object.keys(legacy.docs)) {
    const isMissing = !Object.hasOwn(docs, id);
    if (isMissing) added.push(id);
    if (isMissing || String(legacy.docs[id]?.updatedAt) > String(docs[id].updatedAt)) docs[id] = legacy.docs[id];
  }
  return { ...current, order: [...(Array.isArray(current.order) ? current.order : []), ...added], docs };
}

/**
 * Value of a simple key (one text), moving it from the old key to the current one. `convert` returns the text in
 * the current format, or null when it is not valid. Without space to write, it still returns the value.
 */
export function readMigrated(storage, key, legacyKey, convert = text => text) {
  const current = storage.getItem(key);
  const legacy = storage.getItem(legacyKey);
  if (legacy === null) return current;
  const value = current ?? convert(legacy);
  if (value === null) return null;
  try {
    if (current === null) storage.setItem(key, value);
    storage.removeItem(legacyKey);
  } catch {
    /* no space: the old key stays, and the next visit tries again */
  }
  return value;
}
