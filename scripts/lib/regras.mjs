// Checagens básicas usadas pelos validadores de conteúdo: texto, lista, campos e fontes.
// Cada uma acrescenta em `erros` o caminho do campo e o motivo.

export const RE_SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const PROIBIDO = [/lorem ipsum/i, /\bTODO\b/, /\bXXX\b/, /<\/?[a-z][^>]*>/i];

function ehTexto(v) {
  return typeof v === 'string' && v.trim().length > 0 && v === v.trim();
}

export function checarTexto(erros, caminho, v, min, max) {
  if (!ehTexto(v)) {
    erros.push(`${caminho}: precisa ser um texto não vazio, sem espaço sobrando no começo ou no fim`);
    return;
  }
  if (v.length < min) erros.push(`${caminho}: curto demais (${v.length} caracteres, mínimo ${min})`);
  if (v.length > max) erros.push(`${caminho}: longo demais (${v.length} caracteres, máximo ${max})`);
  for (const re of PROIBIDO) if (re.test(v)) erros.push(`${caminho}: contém trecho proibido (${re})`);
  if (/\s{2,}/.test(v.replace(/\n/g, ' ')) && !v.includes('\n')) erros.push(`${caminho}: tem espaços duplos`);
}

export function checarLista(erros, caminho, v, minItens, maxItens, minChars, maxChars) {
  if (!Array.isArray(v)) {
    erros.push(`${caminho}: precisa ser uma lista`);
    return;
  }
  if (v.length < minItens) erros.push(`${caminho}: tem ${v.length} itens, mínimo ${minItens}`);
  if (v.length > maxItens) erros.push(`${caminho}: tem ${v.length} itens, máximo ${maxItens}`);
  v.forEach((item, i) => checarTexto(erros, `${caminho}[${i}]`, item, minChars, maxChars));
  const vistos = new Set();
  v.forEach((item, i) => {
    const chave = String(item).toLowerCase();
    if (vistos.has(chave)) erros.push(`${caminho}[${i}]: item repetido`);
    vistos.add(chave);
  });
}

export function checarChaves(erros, caminho, obj, obrigatorias, opcionais = []) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    erros.push(`${caminho}: precisa ser um objeto`);
    return false;
  }
  for (const k of obrigatorias) if (!(k in obj)) erros.push(`${caminho}: falta o campo "${k}"`);
  for (const k of Object.keys(obj)) {
    if (!obrigatorias.includes(k) && !opcionais.includes(k)) erros.push(`${caminho}: campo desconhecido "${k}"`);
  }
  return true;
}

export function checarFontes(erros, caminho, fontes) {
  if (fontes === undefined) return;
  if (!Array.isArray(fontes)) {
    erros.push(`${caminho}: precisa ser uma lista`);
    return;
  }
  fontes.forEach((f, i) => {
    if (!checarChaves(erros, `${caminho}[${i}]`, f, ['titulo', 'url'], ['consultadoEm'])) return;
    checarTexto(erros, `${caminho}[${i}].titulo`, f.titulo, 5, 200);
    if (typeof f.url !== 'string' || !/^https:\/\/[^\s]+$/.test(f.url))
      erros.push(`${caminho}[${i}].url: precisa ser um endereço https`);
    if (f.consultadoEm !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(f.consultadoEm))
      erros.push(`${caminho}[${i}].consultadoEm: use AAAA-MM-DD`);
  });
}
