// Support data for the tests.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { newDocument } from '../src/js/model.js';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const readJson = relativePath => JSON.parse(readFileSync(path.join(root, relativePath), 'utf8'));

export function salesDoc(extra = {}) {
  const p = readJson('content/occupations/vendedor.json');
  return newDocument({ ...p.example, title: 'Teste', ...extra });
}

// Texts that must never become HTML or JavaScript anywhere.
export const PAYLOADS = [
  '<img src=x onerror=alert(1)>',
  '<script>alert(1)</script>',
  '"><svg onload=alert(1)>',
  "' onmouseover='alert(1)",
  'javascript:alert(1)',
  '</article><iframe src="https://exemplo.invalid">',
  '&lt;b&gt; já escapado &amp; "aspas"',
];

// Fake storage, with the same interface as localStorage.
export function fakeStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    get length() {
      return data.size;
    },
    key: i => [...data.keys()][i] ?? null,
    getItem: k => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: k => data.delete(k),
    _data: data,
  };
}
