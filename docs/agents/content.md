# Content

The format of each file is in `README.md`, section "Content: how to extend it". Here is what usually goes wrong. Keys are in
English; the text is in Portuguese, because that is what the visitor reads.

- **Occupation** (`content/occupations/<slug>.json`): copy a similar one. All the fields of the example résumé are present,
  even when empty. Objectives, summaries, achievements and `intro` cannot repeat those of another occupation.
- **Example:** invented person and company, phone `(DD) 9XXXX-0000`, e-mail `@exemplo.com`, company with "(empresa
  fictícia)". It must pass the site's checker cleanly and fit on one A4 page, which only `npm run e2e` measures.
- **Law, standard or professional council:** cite it in `sources`, with the date it was accessed, and check the text on the
  official site. What has been checked and what is still in doubt is in `NOTES.md`.
- **Guides and situations** (Markdown): at least 450 words and 3 `##` subheadings. HTML is rejected. An internal link starts
  from the root, without the basePath: `/guias/foto-no-curriculo/`.
- **Résumé template:** list in `src/js/model.js`, assembly in `src/js/render.js`, looks in `src/css/resume.css` and text in
  `content/templates.json`. Check the PDF too.
- **Date:** when reviewing a text, update `updatedAt`. It appears on the page; the sitemap uses the build date.
- **Promise:** the site does not guarantee a job nor make up numbers. No testimonials or badges.

After editing: `npm run validate && npm test && npm run build && npm run check`.
