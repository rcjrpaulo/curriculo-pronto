// Common base for the static sites. Any one-off exception lives in the file that needs it, with the reason next
// to it.
import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import prettier from 'eslint-config-prettier/flat';
import globals from 'globals';

const noNode = Object.fromEntries(Object.keys(globals.node).map(name => [name, 'off']));

export default defineConfig([
  globalIgnores(['**/dist*/**', '**/coverage/**', '**/node_modules/**'], 'site/ignored'),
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
    // The file reaches the browser as is: syntax newer than this would break old phones.
    // No Node globals: a forgotten "process" in browser code becomes an error.
    name: 'site/browser',
    files: ['src/js/**'],
    languageOptions: { ecmaVersion: 2021, globals: { ...noNode, ...globals.browser } },
    rules: { 'no-console': 'error' },
  },
  {
    // These run on every content page, old browsers included: ES5, no modules.
    name: 'site/classic-script',
    files: ['src/js/{head,site,privacy}.js'],
    languageOptions: { ecmaVersion: 5, sourceType: 'script' },
    rules: { 'no-var': 'off', 'no-unused-vars': ['error', { caughtErrors: 'none' }] },
  },
  {
    name: 'site/tests',
    files: ['tests/**'],
    rules: { 'max-lines': 'off', 'max-lines-per-function': 'off' },
  },
  {
    // The e2e is a test too, and the snippets inside page.evaluate run in the browser.
    name: 'site/e2e',
    files: ['scripts/e2e.mjs'],
    languageOptions: { globals: { ...globals.browser } },
    rules: { 'max-lines': 'off', 'max-lines-per-function': 'off' },
  },
  prettier,
]);
