// Dados de apoio dos testes.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { novoDocumento } from '../src/js/modelo.js';

export const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const lerJson = (relativo) => JSON.parse(readFileSync(path.join(raiz, relativo), 'utf8'));

export function docVendedor(extra = {}) {
  const p = lerJson('conteudo/profissoes/vendedor.json');
  return novoDocumento({ ...p.exemplo, titulo: 'Teste', ...extra });
}

// Textos que não podem virar HTML nem JavaScript em lugar nenhum.
export const PAYLOADS = [
  '<img src=x onerror=alert(1)>',
  '<script>alert(1)</script>',
  '"><svg onload=alert(1)>',
  "' onmouseover='alert(1)",
  'javascript:alert(1)',
  '</article><iframe src="https://exemplo.invalid">',
  '&lt;b&gt; já escapado &amp; "aspas"',
];

// Armazenamento falso, com a mesma interface do localStorage.
export function armazemFalso(inicial = {}) {
  const dados = new Map(Object.entries(inicial));
  return {
    get length() {
      return dados.size;
    },
    key: (i) => [...dados.keys()][i] ?? null,
    getItem: (k) => (dados.has(k) ? dados.get(k) : null),
    setItem: (k, v) => dados.set(k, String(v)),
    removeItem: (k) => dados.delete(k),
    _dados: dados,
  };
}
