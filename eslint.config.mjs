// Base comum dos sites estáticos. A folga pontual fica no arquivo que precisa, com o motivo ao lado.
import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import prettier from 'eslint-config-prettier/flat';
import globals from 'globals';

const semNode = Object.fromEntries(Object.keys(globals.node).map(nome => [nome, 'off']));

export default defineConfig([
  globalIgnores(['**/dist*/**', '**/coverage/**', '**/node_modules/**'], 'site/ignorados'),
  {
    name: 'site/base',
    files: ['**/*.{js,mjs}'],
    extends: [js.configs.recommended],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: { ...globals.node } },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: {
      'no-var': 'error',
      'prefer-const': 'error',
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_', ignoreRestSiblings: true },
      ],
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      complexity: ['error', 15],
      'max-depth': ['error', 4],
      'max-lines': ['error', { max: 400, skipBlankLines: true, skipComments: true }],
      'max-lines-per-function': ['error', { max: 80, skipBlankLines: true, skipComments: true }],
    },
  },
  {
    // O arquivo vai para o navegador como está: sintaxe mais nova que esta quebraria celular antigo.
    // Sem as globais do Node: um "process" esquecido no código do navegador vira erro.
    name: 'site/navegador',
    files: ['src/js/**'],
    languageOptions: { ecmaVersion: 2021, globals: { ...semNode, ...globals.browser } },
    rules: { 'no-console': 'error' },
  },
  {
    // Rodam em todas as páginas de conteúdo, também em navegador antigo: ES5, sem módulos.
    name: 'site/script-classico',
    files: ['src/js/{inicio,site,privacidade}.js'],
    languageOptions: { ecmaVersion: 5, sourceType: 'script' },
    rules: { 'no-var': 'off', 'no-unused-vars': ['error', { caughtErrors: 'none' }] },
  },
  {
    name: 'site/testes',
    files: ['testes/**'],
    rules: { 'max-lines': 'off', 'max-lines-per-function': 'off' },
  },
  {
    // O e2e também é teste, e os trechos dentro de page.evaluate rodam no navegador.
    name: 'site/e2e',
    files: ['scripts/e2e.mjs'],
    languageOptions: { globals: { ...globals.browser } },
    rules: { 'max-lines': 'off', 'max-lines-per-function': 'off' },
  },
  prettier,
]);
