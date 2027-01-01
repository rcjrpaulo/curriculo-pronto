// Builds a simple .docx (Word) from the résumé: one column, plain text, headings and bullets.
// The layout is the most basic one possible on purpose: it opens in Word, LibreOffice and Google Docs and is
// the format that applicant tracking systems read with the fewest errors. The photo and the template columns
// are left out.

import { NUMBERING, RELS, DOCUMENT_RELS, TYPES, stylesXml } from './docx-templates.js';
import { isValidColor, lines, normalizeResume, period } from './model.js';
import { createZip } from './zip.js';

function x(s) {
  return (
    String(s ?? '')
      // control characters are not allowed in XML 1.0: removing them is precisely the point of this line
      // eslint-disable-next-line no-control-regex -- the rule exists to remove these characters
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
  );
}

function r(text, props = '') {
  return `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ''}<w:t xml:space="preserve">${x(text)}</w:t></w:r>`;
}

function p(style, content) {
  return `<w:p><w:pPr><w:pStyle w:val="${style}"/></w:pPr>${content}</w:p>`;
}

const GRAY = '<w:color w:val="555F6B"/>';

function itemWithPeriod(title, period) {
  return p(
    'ItemTitulo',
    r(title, '<w:b/>') + (period ? `<w:r><w:tab/></w:r>${r(period, `${GRAY}<w:sz w:val="19"/>`)}` : '')
  );
}

const section = title => p('Secao', r(title));
const bullets = text => lines(text).map(l => p('Marcador', r(l)));
const paragraphs = text =>
  String(text)
    .split(/\r?\n/)
    .map(t => t.trim())
    .filter(Boolean)
    .map(t => p('Normal', r(t)));

/** Section with a heading; disappears entirely when there is nothing to show. */
const withHeading = (title, parts) => (parts.length ? [section(title), ...parts] : []);
const join = (items, separator) => items.filter(Boolean).join(separator);
const support = text => (text ? [p('ItemSub', r(text))] : []);

function header(personal) {
  const contact = [personal.phone, personal.email, personal.city, personal.linkedin, personal.site, personal.age].map(
    v => v.trim()
  );
  return [
    ['Nome', personal.name.trim()],
    ['Cargo', personal.jobTitle.trim()],
    ['Contato', join(contact, '  |  ')],
  ]
    .filter(([, text]) => text)
    .map(([style, text]) => p(style, r(text)));
}

const experiences = list =>
  list
    .filter(e => e.jobTitle.trim() || e.company.trim() || e.description.trim())
    .flatMap(e => [
      itemWithPeriod(e.jobTitle.trim() || e.company.trim(), period(e)),
      ...support(join([e.jobTitle.trim() ? e.company.trim() : '', e.location.trim()], ' · ')),
      ...bullets(e.description),
    ]);

const education = list =>
  list
    .filter(f => f.course.trim() || f.institution.trim())
    .flatMap(f => {
      const status = f.status !== 'Concluído' ? f.status : '';
      return [
        itemWithPeriod(f.course.trim() || f.institution.trim(), period(f)),
        ...support(join([f.course.trim() ? f.institution.trim() : '', status], ' · ')),
        ...paragraphs(f.detail),
      ];
    });

const courses = list =>
  list
    .filter(k => k.name.trim())
    .map(k => {
      const extra = join([k.institution.trim(), k.year.trim(), k.hours.trim()], ', ');
      return p('Marcador', r(k.name.trim()) + (extra ? r(` – ${extra}`, GRAY) : ''));
    });

const languages = list =>
  list.filter(k => k.language.trim()).map(k => p('Marcador', r(`${k.language.trim()}: ${k.level}`)));

export function documentXml(resumeDoc) {
  const c = normalizeResume(resumeDoc?.resume);
  const parts = [
    ...header(c.personal),
    ...withHeading('Objetivo', paragraphs(c.objective)),
    ...withHeading('Resumo profissional', paragraphs(c.summary)),
    ...withHeading('Experiência profissional', experiences(c.experiences)),
    ...withHeading('Formação', education(c.education)),
    ...withHeading('Cursos e certificações', courses(c.courses)),
    ...withHeading('Idiomas', languages(c.languages)),
    ...withHeading(
      'Habilidades',
      c.skills.map(h => p('Marcador', r(h)))
    ),
    ...withHeading('Informações adicionais', bullets(c.additional)),
  ];
  if (parts.length === 0) parts.push(p('Normal', r('')));

  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
    parts.join('') +
    '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1021" w:right="1134" w:bottom="1021" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr>' +
    '</w:body></w:document>'
  );
}

function propertiesXml(resumeDoc, when) {
  const name = normalizeResume(resumeDoc?.resume).personal.name.trim();
  const iso = when.toISOString().replace(/\.\d+Z$/, 'Z');
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" ' +
    'xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
    `<dc:title>${x(name ? `Currículo de ${name}` : 'Currículo')}</dc:title>` +
    `<dc:creator>${x(name)}</dc:creator>` +
    `<dcterms:created xsi:type="dcterms:W3CDTF">${iso}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${iso}</dcterms:modified>` +
    '</cp:coreProperties>'
  );
}

export const DOCX_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

// Returns the bytes (Uint8Array) of the .docx file.
export function buildDocx(resumeDoc, when = new Date()) {
  const color = isValidColor(resumeDoc?.color) ? resumeDoc.color.slice(1).toUpperCase() : '1F4E79';
  return createZip(
    [
      { name: '[Content_Types].xml', data: TYPES },
      { name: '_rels/.rels', data: RELS },
      { name: 'word/document.xml', data: documentXml(resumeDoc) },
      { name: 'word/styles.xml', data: stylesXml(color) },
      { name: 'word/numbering.xml', data: NUMBERING },
      { name: 'word/_rels/document.xml.rels', data: DOCUMENT_RELS },
      { name: 'docProps/core.xml', data: propertiesXml(resumeDoc, when) },
    ],
    when
  );
}
