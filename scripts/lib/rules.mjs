// Basic checks used by the content validators: text, list, fields and sources.
// Each one adds to `errors` the path of the field and the reason.

export const RE_SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const FORBIDDEN = [/lorem ipsum/i, /\bTODO\b/, /\bXXX\b/, /<\/?[a-z][^>]*>/i];

function isText(v) {
  return typeof v === 'string' && v.trim().length > 0 && v === v.trim();
}

export function checkText(errors, path, v, min, max) {
  if (!isText(v)) {
    errors.push(`${path}: must be a non-empty text, without extra spaces at the start or at the end`);
    return;
  }
  if (v.length < min) errors.push(`${path}: too short (${v.length} characters, minimum ${min})`);
  if (v.length > max) errors.push(`${path}: too long (${v.length} characters, maximum ${max})`);
  for (const re of FORBIDDEN) if (re.test(v)) errors.push(`${path}: contains a forbidden fragment (${re})`);
  if (/\s{2,}/.test(v.replace(/\n/g, ' ')) && !v.includes('\n')) errors.push(`${path}: has double spaces`);
}

export function checkList(errors, path, v, minItems, maxItems, minChars, maxChars) {
  if (!Array.isArray(v)) {
    errors.push(`${path}: must be a list`);
    return;
  }
  if (v.length < minItems) errors.push(`${path}: has ${v.length} items, minimum ${minItems}`);
  if (v.length > maxItems) errors.push(`${path}: has ${v.length} items, maximum ${maxItems}`);
  v.forEach((item, i) => checkText(errors, `${path}[${i}]`, item, minChars, maxChars));
  const seen = new Set();
  v.forEach((item, i) => {
    const key = String(item).toLowerCase();
    if (seen.has(key)) errors.push(`${path}[${i}]: repeated item`);
    seen.add(key);
  });
}

export function checkKeys(errors, path, obj, required, optional = []) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    errors.push(`${path}: must be an object`);
    return false;
  }
  for (const k of required) if (!(k in obj)) errors.push(`${path}: missing field "${k}"`);
  for (const k of Object.keys(obj)) {
    if (!required.includes(k) && !optional.includes(k)) errors.push(`${path}: unknown field "${k}"`);
  }
  return true;
}

export function checkSources(errors, path, sources) {
  if (sources === undefined) return;
  if (!Array.isArray(sources)) {
    errors.push(`${path}: must be a list`);
    return;
  }
  sources.forEach((f, i) => {
    if (!checkKeys(errors, `${path}[${i}]`, f, ['title', 'url'], ['accessedOn'])) return;
    checkText(errors, `${path}[${i}].title`, f.title, 5, 200);
    if (typeof f.url !== 'string' || !/^https:\/\/[^\s]+$/.test(f.url))
      errors.push(`${path}[${i}].url: must be an https address`);
    if (f.accessedOn !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(f.accessedOn))
      errors.push(`${path}[${i}].accessedOn: use YYYY-MM-DD`);
  });
}
