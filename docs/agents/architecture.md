# Architecture

Four parts, with dependencies in a single direction:

```
content/  ->  scripts/lib (validate, assemble)  ->  scripts/build.mjs  ->  dist/
                                                                             |
src/js (browser)  <-  runs on the generated HTML and reads the JSON examples <+
```

The content validator uses the same `model.js` and `checker.js` as the browser: an example that the editor would criticize
does not pass the build. The pages also import from there what they show: `render.js` (ready-made examples), `model.js` (list
of templates) and `letter.js` (situations). The direction is a single one: `scripts/` imports from `src/js/`, never the
other way around.

## Generation (`scripts/`)

| File | Role |
| --- | --- |
| `build.mjs` | order of the steps and writing of the files; no content rule |
| `lib/content.mjs` | reading of `content/` |
| `lib/validation*.mjs`, `lib/rules.mjs` | occupation, example and article; `rules.mjs` has the basic checks |
| `lib/config.mjs`, `lib/security.mjs` | format of `site.config.json`; CSP, `_headers`, `security.txt` |
| `lib/layout.mjs` | the whole page; `createSite` joins the configuration with the pieces below |
| `lib/frame.mjs`, `lib/blocks.mjs`, `lib/structured-data.mjs` | header and footer; questions, sources and monetization; JSON-LD |
| `lib/modules.mjs` | which `src/js/` modules each page preloads |
| `lib/pages.mjs`, `lib/pages/*.mjs` | gathers the families; one family per file |

A page is a function that returns `{ path, html, ... }`; only the build writes to disk. That is why the tests assemble the
pages in memory. New page: a function in the right family and a line in `buildPages` (`build.mjs`). The build refuses two
equal addresses, and `check` refuses a repeated title or description.

## Browser (`src/js/`)

| Module | Role |
| --- | --- |
| `model.js` | résumé format, templates, colors and normalization. Imports nobody |
| `storage.js` | stored documents, export and import |
| `legacy-data.js` | converts data and files from the first version, which had keys and fields in Portuguese |
| `render.js`, `render-parts.js` | résumé in HTML, for the preview, the PDF and the example pages |
| `docx.js`, `docx-templates.js`, `zip.js` | Word file, loaded only when the person downloads it |
| `checker.js` and `checker-*.js` | notices about the text, one rule per function |
| `letter.js`, `tools.js` | letter and message texts; screen of the two pages |
| `site.js`, `privacy.js` | classic scripts of every page: menu and copy; consent and deleting data |
| `head.js` | classic script that only goes in with ads on: reserves their space |

The editor is a set of files around one session, the `ed` object created by `createEditor()`:

| File | Role |
| --- | --- |
| `editor.js` | opens the session and connects the parts |
| `editor-core.js` | session, saving, notices and confirmation |
| `editor-fields.js`, `editor-html.js`, `editor-form.js` | field definitions; form HTML; reading and editing |
| `editor-preview.js`, `editor-appearance.js` | sheet, scale and notices; template, color and photo |
| `editor-documents.js`, `editor-examples.js`, `editor-download.js` | several résumés and import; examples per occupation; PDF, Word and file |
| `editor-screen.js` | redraws everything when the document changes |
| `editor-actions.js` | table from the HTML `data-action` to a function |

Direction of the imports: `editor-actions` -> parts -> `editor-screen` -> `editor-form`/`editor-appearance` ->
`editor-preview` -> `editor-core`. New button: `data-action="name"` in the HTML and a line in the table, without
`addEventListener`. A rule that does not need a screen goes in `model.js`, `checker-*.js` or `letter.js`, with a direct test in
Node.

## Data from the first version

Until the code became English, keys and fields in the browser were in Portuguese (`curriculos:v1`, `pessoal.nome`…).
`storage.js`, `tools.js` and `editor-core.js` read them through `legacy-data.js`; `privacy.js` and `head.js`, which cannot
import modules, handle the old consent by themselves. The old key is only removed after the new one was written. If there is no
space for both copies (photos), the old key itself receives the new format until there is.

## Build precautions

- The build adds `?v=<version>` to the imports with a regular expression that only accepts `from './name.js'`. **Do not use a
  subfolder in `src/js/` nor `import './x.js'` without `from`** without changing `writeAssets` in `build.mjs`. The Word
  `import()` builds its own address with `ed.version`; if one of the two is left without a version, the browser loads the
  module twice.
- The version is the hash of the source files. When comparing two `dist/` folders, replace the version with a fixed value first.
- Without a bundler, each `import` is a request, and the browser only discovers the next one when it reads the previous one. The
  page declares all of them with `modulepreload`. Even so, prefer few modules with a clear role to many small files.

## References

- [Node.js: test runner](https://nodejs.org/docs/latest-v22.x/api/test.html): one process per file, pattern in quotes
- [c8](https://github.com/bcoe/c8): `all` also counts a file that no test loaded
- [ESLint: configuration files](https://eslint.org/docs/latest/use/configure/configuration-files): `defineConfig` and `globalIgnores`
- [GitHub Actions: secure use](https://docs.github.com/en/actions/reference/security/secure-use): full SHA and minimum permission
- [web.dev: strict CSP](https://web.dev/articles/strict-csp) and [modules and preloading](https://web.dev/articles/modulepreload)
- [web.dev: Core Web Vitals improvements](https://web.dev/articles/top-cwv) and [focus and accessibility](https://web.dev/learn/accessibility/focus)
