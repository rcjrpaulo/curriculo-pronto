// Quem importa quem em src/js/, para a página avisar o navegador de todos os módulos de uma vez.
import { readFileSync } from 'node:fs';

const PASTA = new URL('../../src/js/', import.meta.url);

const importados = nome =>
  [...readFileSync(new URL(nome, PASTA), 'utf8').matchAll(/from\s+['"]\.\/([\w-]+\.js)['"]/g)].map(m => m[1]);

/**
 * Módulos que as entradas puxam, direta ou indiretamente, sem as próprias entradas. Entradas e saída no
 * endereço publicado ("/assets/js/editor.js"). O import() sob demanda (docx.js) fica de fora de propósito.
 */
export function dependenciasDe(entradas) {
  const nomes = entradas.map(caminho => caminho.split('/').pop());
  const vistos = new Set(nomes);
  for (const nome of vistos) for (const dependencia of importados(nome)) vistos.add(dependencia);
  return [...vistos].filter(nome => !nomes.includes(nome)).map(nome => `/assets/js/${nome}`);
}
