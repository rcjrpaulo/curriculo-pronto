# Tests

| Level | Where | What it proves |
| --- | --- | --- |
| Pure rule | `model`, `storage`, `legacy-data`, `checker`, `letter-fields`, `render-files`, `rules` | format, data from the first version, notices, texts, résumé HTML, `.docx` and validators |
| Content and generation | `content.test.mjs`, `build.test.mjs` | every example passes the checker; build and link check in a temporary folder |
| Security and project | `security.test.mjs`, `project.test.mjs` | malicious input, CSP, GitHub workflows, dependencies |
| Screens | `editor.test.mjs`, `tools.test.mjs`, `site.test.mjs` | scripts from `src/js/` running in jsdom on the real page |
| End to end | `scripts/e2e.mjs` | real Chrome: PDF, Word, mobile; fails if any request leaves the site |

`npm test` runs everything except the end to end one. A single file: `node --test tests/model.test.mjs`.

Screens are opened with `openPage` (`tests/_screen.mjs`), which assembles the page with the same code as the build and
replaces with doubles what jsdom does not have: `<dialog>`, printing, canvas and downloads. `fullConfig` turns on test ads
and analytics; `blockedStorage` imitates a browser that refuses `localStorage`.

## Conventions

- Test name in English, stating the behavior. Visible text in the assertions stays in Portuguese, as on the screen.
- Compare with a value written by hand, never with the same calculation made by the code.
- A rule with a limit tests both sides.
- Changed what is stored: test by opening an old state, written by hand. `tests/fixtures/first-version.json` was captured
  from the first version of the site and does not change.
- The e2e measures whether each example fits on one A4 page. The result depends on the fonts of the machine, which is why it
  does not run on GitHub.

## Coverage

Minimum of 99% of lines, functions, branches and statements (`.c8rc.json`). Only the scripts that depend on Chrome or are run
by hand are left out. Coverage does not prove the test: break the rule and watch it fail.
