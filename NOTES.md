# Project notes

Decisions made, sources consulted and what is still open or uncertain. Reference date: 2026-12-30.

## Decisions

- **No backend, no database, no login (security decision).** The site is only static files. There is no server to break into nor résumé database to leak; the attack surface is the browser of the person using it. No port or service was opened on any server.
- **PDF through the browser's print**, with A4 page CSS. The text comes out selectable and in reading order. No PDF library; the `vendor/` folder was not needed.
- **Word (.docx) made by hand**: minimal XML packed by our own zip, without compression. Simple one-column layout, the same for the 6 templates (the site says so when downloading). It opens in Word, LibreOffice and Google Docs in theory; only the structure of the file was checked here (intact zip and XML with the text), not its looks in each program.
- **Nothing from third parties by default**: system fonts, no CDN, no external script. The e2e intercepts the requests and fails if any leaves the origin.
- **Restrictive CSP through `<meta>`** on every page, without embedded script or style. The site configuration goes in `data-` attributes of `<html>`; résumé colors are applied by JavaScript (CSSOM), not by `style=""`.
- **Opt-in consent** (only exists with AdSense or GA4 configured): Consent Mode v2 with everything denied, separate unchecked boxes, refusing with the same prominence as accepting, permanent link in the footer. **Ads are always non-personalized**, because the audience includes teenagers (young apprentices); the policy says so.
- **Browser data with the `curriculo-pronto:` prefix** and treated as untrusted input (see "GitHub Pages" below).
- **Checker with fixed rules**, without a score and without AI. The rules are in `src/js/checker-*.js`, gathered by `checker.js`.
- **Letter and message from templates with fields**, without AI.
- **Occupation content in validated JSON**, so that other agents can extend it without touching the code (format in the README).
- **The e2e does not run in the GitHub workflow**: it depends on the machine's Chrome and fonts (the "fits on one page" measurement changes with the font). It runs locally before the push.
- **Authorship**: "Equipe Currículo Pronto" (the Currículo Pronto team). No testimonials, counters or badges.

## What GitHub Pages does not let us configure

GitHub Pages does not allow setting HTTP headers. Consequences:

- The CSP goes through `<meta http-equiv>`, which does not accept `frame-ancestors`, `report-uri` or `sandbox`. With meta alone there is no way to prevent another page from putting the site inside an `<iframe>` (clickjacking). The risk is low here (there is no login nor sensitive one-click action), but it exists.
- It is not possible to send our own `X-Frame-Options`, `X-Content-Type-Options`, `Permissions-Policy` or `Strict-Transport-Security`. GitHub Pages serves over HTTPS and redirects from HTTP when "Enforce HTTPS" is on in the repository settings: check that option when publishing.
- The build generates `dist/_headers` with all of that (CSP with `frame-ancestors 'none'`, HSTS etc.), ready for Cloudflare Pages or Netlify. On GitHub Pages this file is ignored.
- **Shared origin**: at `user.github.io/<repo>`, all the sites of the same account share the same origin, and therefore the same localStorage. Another site of the account could read or change the stored résumés. Mitigations applied: a single prefix in the keys, "delete" removes only the site's keys (never `clear()`), every value read is validated, no service worker is registered. **Only a custom domain really solves it.** The Privacy Policy explains this while the site is on `github.io`.
- `ads.txt` is only valid at the root of the domain: at `github.io/<repo>` AdSense does not find it.

## Sources consulted (2026-12-30)

Checked by me on the situation pages and in the guides:

- Law 9.029/1995, discriminatory practices in access to employment: https://www.planalto.gov.br/ccivil_03/leis/l9029.htm
- Law 11.788/2008, internships (arts. 10 to 13): https://www.planalto.gov.br/ccivil_03/_ato2007-2010/2008/lei/l11788.htm
- CLT (the Brazilian labor code), arts. 428, 429, 432 and 442-A: https://www.planalto.gov.br/ccivil_03/decreto-lei/del5452compilado.htm
- Bill PL 6.461/2019 (Estatuto do Aprendiz, the apprentice statute), progress in the Senate: https://www25.senado.leg.br/web/atividade/materias/-/materia/174061
- Law 8.213/1991, art. 93 (quotas for people with disabilities, PCD): https://www.planalto.gov.br/ccivil_03/leis/l8213cons.htm
- Law 13.146/2015, arts. 34 to 37: https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2015/lei/l13146.htm
- Law 10.741/2003, art. 27: https://www.planalto.gov.br/ccivil_03/leis/2003/l10.741.htm
- Law 14.611/2023 (equal pay and transparency report): https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2023/lei/l14611.htm
- Law 13.709/2018 (LGPD, the Brazilian data protection law), basis of the Privacy Policy: https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm

Cited on the occupation pages (researched by the writers; each file has its list in `sources`, and the page shows it): CTB (traffic code), Law 9.503/1997 (driver, delivery worker); Law 12.009/2009 and provisional measure MP 1.360/2026 (delivery worker); NR-10, NR-11 and NR-35 standards of the Ministry of Labor, MTE (electrician, stock clerk, logistics assistant, bricklayer); Law 7.498/1986 (nursing); Laws 3.820/1960 and 13.021/2014 (pharmacist); Law 8.234/1991 (nutritionist); Law 6.316/1975 (physiotherapist); Laws 5.194/1966 and 6.496/1977 (civil engineer); Law 14.967/2024 and Decree 13.012/2026 (security guard, doorman); Anvisa resolution RDC 216/2004 (kitchen assistant); Decree-Law 9.295/1946 (accountant); Law 8.906/1994 (lawyer, law intern); Law 9.394/1996 (teacher); Law 4.119/1962 (HR analyst); MTE apprenticeship manual (young apprentice); Ministry of Health practical guide for caregivers and Agência Senado news of 2026-11-04 (caregiver of the elderly).

## Open or uncertain

- **Apprentice statute**: PL 6.461/2019 was approved by Congress and was awaiting the president's signature on 2026-12-30. The young apprentice pages describe the CLT rule in force and warn about the change on its way. Update when it is signed.
- **Points that the writers marked as uncertain** and that deserve human review before promoting the pages much: current motorcycle freight rule after MP 1.360/2026 expired (delivery worker); use of the term "CNV" and requirements of Decree 13.012/2026 (security guard); vocabulary of NR-10, whose new text takes effect on 2027-06-01 (electrician); items of NR-10 and NR-11 cited from memory; wording about CREFITO (physiotherapist); call center working hours (telemarketing); status of the caregiver bill.
- **The occupation sources were not reopened one by one by me**; I checked the format and the presence, not each article of law cited.
- **Photo in the résumé**: we found no federal law that forbids or requires it; the guide says so and cites Law 9.029/1995. There is a bill on the subject; check from time to time.
- **Résumé in English**: the editor does not translate the section titles. The page about résumés in English says so and suggests adjusting the titles in the Word file.
- **CSP with ads**: the list of Google domains that goes into the CSP when `adsenseClient`/`ga4Id` are filled in was put together from the documentation, and the e2e only checks that the script is requested after the acceptance. It was not tested with real ads; AdSense usually requires `style-src 'unsafe-inline'` (already provided for) and may ask for new domains. Test when turning it on.
- **GitHub workflow**: written and reviewed, but never run (the repository does not exist yet). The actions are pinned by commit of versions checkout v7.0.1, setup-node v7.2.0, configure-pages v6.0.0, upload-pages-artifact v5.0.1 and deploy-pages v5.0.1, read from the official repositories on 2026-12-30.
- **Browsers**: tested only in Chrome (the machine's). In Safari/iOS and Firefox the PDF comes out through the browser's own print; a colored side column in a two-page résumé depends on `box-decoration-break` and on a fixed element when printing, which vary between browsers. A manual test on an iPhone is worthwhile.
- **Two-page résumé with a side column**: in Moderno, the two-page PDF was generated and looked at in Chrome (the colored column continues and the second page has a top margin). Criativo uses the same technique, but its two-page PDF was not looked at.
- **Sharing image**: a single one for the whole site (`og.png`).
- **Size of the examples**: all 40 fit on one page in this machine's Chrome (macOS, Arial). On a system without Arial the substitute font may change the line breaks.
- **`contactEmail` is empty**: the build warns about it. Fill it in with an e-mail of the site before turning on ads (the build stops without it) and so that the policy has a direct channel.
