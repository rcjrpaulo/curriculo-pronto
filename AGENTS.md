# AGENTS.md: Currículo Pronto

Guide for coding agents and for anyone who is going to change the project. `CLAUDE.md` is a link to this file.

## Project context

Free résumé builder that runs entirely in the browser, with supporting pages per occupation. Static site in plain
JavaScript: a Node script reads `content/`, validates it and writes the HTML to `dist/`, which GitHub Pages publishes.
There is no server, database or sign-up.

A person's résumé exists only in the `localStorage` of that device. There is no copy: a mistake when reading or writing
erases the person's work.

## Language

Code, comments, file names, docs and commits are in **English**, except `README.md`, which stays in Portuguese.
Everything the site's visitor reads is in **Brazilian Portuguese**: page text, labels, `aria-label`, messages, titles,
downloaded files and their names. So are the public URLs (`/curriculo-de-vendedor/`, `#perguntas-frequentes`,
`?exemplo=`, `?modelo=`), and therefore the content file names and the template ids (`classico`, `primeiro-emprego`…)
that become part of them.

## Where things are

| File | When to read it |
| --- | --- |
| `docs/agents/architecture.md` | before creating a file, moving code or changing who imports whom |
| `docs/agents/testing.md` | before writing or running tests |
| `docs/agents/content.md` | before touching occupations, guides, situations or templates |
| `NOTES.md` | decisions, legal sources and open points |
| `README.md` (in Portuguese) | configuration, publishing and the complete content format |
| `docs/agents/skills/*.md` | guides to plan, implement, test, review and simplify (`/plan`, `/implement`, `/test`, `/review`, `/simplify`) |

## Absolute restrictions

1. **Do not change the `curriculo-pronto:` keys nor the format of what is stored** (`resumes:v2`, `occupation`,
   `letter:v2`, `message:v2`, `consent`). The format is in `normalizeState` and `normalizeResume`. The exported `.json`
   follows the same one. The first version used keys and fields in Portuguese: **never remove `src/js/legacy-data.js`**,
   which converts that data and those files, nor the fixture that tests it.
2. **All outside data is validated before use** (`localStorage`, imported file, URL) and all text goes through `esc()`
   before becoming HTML.
3. **"Delete" only removes the site's own keys.** Never `localStorage.clear()`: the origin is shared with other sites of
   the account.
4. **PDF and Word do not change by accident.** Text in reading order, without `position`, `transform` or text in images.
5. **No script, style or event embedded in the HTML.** The CSP blocks it and `npm run check` rejects it.
6. **No third-party request without consent.** Google scripts are only loaded in `src/js/privacy.js`.
7. **Nothing in `dependencies`.** There is a test for it.
8. **People and companies in the examples are fictional and marked as such.** E-mail only `@exemplo.com`.
9. **Published URLs do not change** (`/curriculo-de-<slug>/`, `/guias/<slug>/`): they are on Google and in the sitemap.
10. **No secrets, personal e-mail or path from your machine** in a versioned file.

## Stack

Node 22 (`.nvmrc`), native ES modules in Node and in the browser, without a bundler. Tests with `node:test`, `jsdom` and
`c8`; end to end with `puppeteer-core` on the installed Chrome. ESLint, Prettier, Husky and lint-staged.

## Folder structure

```
content/               occupations, areas, situations, guides, page texts and template texts
src/js/                browser code (a single folder, without subfolders: see architecture.md)
src/css/               site, editor, tools and résumé (screen and print)
src/static/            icons and sharing image
scripts/build.mjs      generates dist/; the other scripts are the package.json commands
scripts/lib/           content reading, validation, page frame, Markdown, security
scripts/lib/pages/     one file per family of pages
tests/                 node --test; _screen.mjs is the make-believe browser
```

## Commands

```
npm ci --ignore-scripts   # installs; afterwards "npm run prepare" turns the hooks on
npm run lint              # ESLint (lint:fix corrects)
npm run format:check      # Prettier (format corrects)
npm run validate          # content
npm test                  # tests
npm run coverage          # tests with a minimum of 99% of lines, functions and branches
npm run build             # generates dist/
npm run check             # links, basic SEO and security of what was generated
npm run e2e               # real browser; needs the build and port 8103 free
```

## Lint, formatting and hooks

- Limits: 400 lines per file, 80 per function, complexity 15. Tests and e2e are exempt from the size limit.
- `eslint-disable` only on the line and with the reason after `--`.
- `src/js/` only accepts syntax up to ES2021: the file reaches the phone the way it was written. `head.js`, `site.js` and
  `privacy.js` are classic ES5 scripts, because they run on every page.
- Prettier does not touch `content/`, `docs/`, `src/static/`, Markdown or HTML.
- `commit-msg` requires Conventional Commits; `pre-commit` runs ESLint and Prettier on what changed; `pre-push` runs lint and coverage.

## Git and publishing

- A push to `main` publishes the site (`.github/workflows/deploy.yml`). Work on a branch; `ci.yml` checks the pull request.
- Messages in English: `fix(editor): keep the focus when moving an experience`.
- `dist/`, `coverage/` and `screenshots/` (at the root) are never versioned.
- Automatic formatting goes in its own commit, listed in `.git-blame-ignore-revs`.

## Security

- Every page carries a CSP with `default-src 'self'`. A Google domain only goes in when the service is on (`cspDirectives`).
- An empty `contactEmail` prevents turning on ads or analytics: the privacy policy needs a channel.
- The Privacy Policy is assembled from the configuration. If what the site stores or sends changes, change the text with it.
- Actions are official and pinned by SHA; each job declares only the permission it uses.

## Definition of Done

- [ ] `lint`, `format:check`, `validate`, `coverage`, `build` and `check` pass
- [ ] Changed a screen, CSS or browser code: `npm run e2e` passes and the page was opened
- [ ] Changed `scripts/lib/`: the `dist/` before and after were compared, and every difference has an explanation
- [ ] New behavior has a test that fails without it
- [ ] `README.md` and `docs/agents/` follow the change
