// Gera um .docx (Word) simples a partir do currículo: uma coluna, texto puro, títulos e marcadores.
// É de propósito o layout mais básico possível: abre no Word, no LibreOffice e no Google Docs e é o
// formato que os sistemas de triagem leem com menos erro. A foto e as colunas do modelo não entram.

import { corValida, linhas, normalizarCurriculo, periodo } from './modelo.js';
import { criarZip } from './zip.js';

function x(s) {
  return (
    String(s ?? '')
      // caracteres de controle não são aceitos em XML 1.0
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
  );
}

function r(texto, props = '') {
  return `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ''}<w:t xml:space="preserve">${x(texto)}</w:t></w:r>`;
}

function p(estilo, conteudo) {
  return `<w:p><w:pPr><w:pStyle w:val="${estilo}"/></w:pPr>${conteudo}</w:p>`;
}

const CINZA = '<w:color w:val="555F6B"/>';

function itemComPeriodo(titulo, per) {
  return p(
    'ItemTitulo',
    r(titulo, '<w:b/>') + (per ? `<w:r><w:tab/></w:r>${r(per, `${CINZA}<w:sz w:val="19"/>`)}` : '')
  );
}

export function documentoXml(documento) {
  const c = normalizarCurriculo(documento?.curriculo);
  const pes = c.pessoal;
  const partes = [];

  if (pes.nome.trim()) partes.push(p('Nome', r(pes.nome.trim())));
  if (pes.cargo.trim()) partes.push(p('Cargo', r(pes.cargo.trim())));
  const contato = [pes.telefone, pes.email, pes.cidade, pes.linkedin, pes.site, pes.idade]
    .map(v => v.trim())
    .filter(Boolean);
  if (contato.length) partes.push(p('Contato', r(contato.join('  |  '))));

  const secao = titulo => partes.push(p('Secao', r(titulo)));
  const paragrafos = texto =>
    String(texto)
      .split(/\r?\n/)
      .map(t => t.trim())
      .filter(Boolean)
      .forEach(t => partes.push(p('Normal', r(t))));
  const marcadores = texto => linhas(texto).forEach(l => partes.push(p('Marcador', r(l))));

  if (c.objetivo.trim()) {
    secao('Objetivo');
    paragrafos(c.objetivo);
  }
  if (c.resumo.trim()) {
    secao('Resumo profissional');
    paragrafos(c.resumo);
  }

  const exps = c.experiencias.filter(e => e.cargo.trim() || e.empresa.trim() || e.descricao.trim());
  if (exps.length) {
    secao('Experiência profissional');
    for (const e of exps) {
      partes.push(itemComPeriodo(e.cargo.trim() || e.empresa.trim(), periodo(e)));
      const sub = [e.cargo.trim() ? e.empresa.trim() : '', e.local.trim()].filter(Boolean).join(' · ');
      if (sub) partes.push(p('ItemSub', r(sub)));
      marcadores(e.descricao);
    }
  }

  const forms = c.formacao.filter(f => f.curso.trim() || f.instituicao.trim());
  if (forms.length) {
    secao('Formação');
    for (const f of forms) {
      partes.push(itemComPeriodo(f.curso.trim() || f.instituicao.trim(), periodo(f)));
      const situacao = f.situacao && f.situacao !== 'Concluído' ? f.situacao : '';
      const sub = [f.curso.trim() ? f.instituicao.trim() : '', situacao].filter(Boolean).join(' · ');
      if (sub) partes.push(p('ItemSub', r(sub)));
      if (f.detalhe.trim()) paragrafos(f.detalhe);
    }
  }

  const cursos = c.cursos.filter(k => k.nome.trim());
  if (cursos.length) {
    secao('Cursos e certificações');
    for (const k of cursos) {
      const extra = [k.instituicao.trim(), k.ano.trim(), k.carga.trim()].filter(Boolean).join(', ');
      partes.push(p('Marcador', r(k.nome.trim()) + (extra ? r(` – ${extra}`, CINZA) : '')));
    }
  }

  const idiomas = c.idiomas.filter(k => k.idioma.trim());
  if (idiomas.length) {
    secao('Idiomas');
    for (const k of idiomas) partes.push(p('Marcador', r(`${k.idioma.trim()}: ${k.nivel}`)));
  }

  if (c.habilidades.length) {
    secao('Habilidades');
    for (const h of c.habilidades) partes.push(p('Marcador', r(h)));
  }

  if (linhas(c.adicionais).length) {
    secao('Informações adicionais');
    marcadores(c.adicionais);
  }

  if (partes.length === 0) partes.push(p('Normal', r('')));

  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
    partes.join('') +
    '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1021" w:right="1134" w:bottom="1021" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr>' +
    '</w:body></w:document>'
  );
}

function estilosXml(cor) {
  const fonte = '<w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial" w:eastAsia="Arial"/>';
  const estilo = (id, nome, pPr, rPr, base = 'Normal') =>
    `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${nome}"/>${base ? `<w:basedOn w:val="${base}"/>` : ''}<w:qFormat/><w:pPr>${pPr}</w:pPr><w:rPr>${rPr}</w:rPr></w:style>`;
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    `<w:docDefaults><w:rPrDefault><w:rPr>${fonte}<w:sz w:val="21"/><w:szCs w:val="21"/><w:lang w:val="pt-BR"/></w:rPr></w:rPrDefault>` +
    '<w:pPrDefault><w:pPr><w:spacing w:after="60" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
    '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>' +
    estilo('Nome', 'Nome', '<w:spacing w:after="20"/>', '<w:b/><w:sz w:val="44"/><w:szCs w:val="44"/>') +
    estilo('Cargo', 'Cargo', '<w:spacing w:after="40"/>', '<w:b/><w:sz w:val="24"/><w:szCs w:val="24"/>') +
    estilo(
      'Contato',
      'Contato',
      `<w:pBdr><w:bottom w:val="single" w:sz="12" w:space="6" w:color="${cor}"/></w:pBdr><w:spacing w:after="80"/>`,
      '<w:color w:val="555F6B"/><w:sz w:val="19"/><w:szCs w:val="19"/>'
    ) +
    estilo(
      'Secao',
      'Seção',
      '<w:keepNext/><w:pBdr><w:bottom w:val="single" w:sz="4" w:space="2" w:color="D5DADF"/></w:pBdr><w:spacing w:before="260" w:after="90"/>',
      `<w:b/><w:caps/><w:color w:val="${cor}"/><w:spacing w:val="14"/><w:sz w:val="21"/><w:szCs w:val="21"/>`
    ) +
    estilo(
      'ItemTitulo',
      'Item',
      '<w:keepNext/><w:tabs><w:tab w:val="right" w:pos="9638"/></w:tabs><w:spacing w:before="110" w:after="0"/>',
      ''
    ) +
    estilo('ItemSub', 'Item (empresa)', '<w:keepNext/><w:spacing w:after="30"/>', '<w:color w:val="555F6B"/>') +
    estilo(
      'Marcador',
      'Marcador',
      '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr><w:spacing w:after="20"/><w:ind w:left="340" w:hanging="227"/>',
      ''
    ) +
    '</w:styles>'
  );
}

const NUMERACAO =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
  '<w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/>' +
  '<w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/>' +
  '<w:pPr><w:ind w:left="340" w:hanging="227"/></w:pPr><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/></w:rPr></w:lvl>' +
  '</w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>';

const TIPOS =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
  '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
  '<Default Extension="xml" ContentType="application/xml"/>' +
  '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
  '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
  '<Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>' +
  '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
  '</Types>';

const RELS =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
  '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
  '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
  '</Relationships>';

const RELS_DOCUMENTO =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
  '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
  '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/>' +
  '</Relationships>';

function propriedadesXml(documento, quando) {
  const nome = normalizarCurriculo(documento?.curriculo).pessoal.nome.trim();
  const iso = quando.toISOString().replace(/\.\d+Z$/, 'Z');
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" ' +
    'xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
    `<dc:title>${x(nome ? `Currículo de ${nome}` : 'Currículo')}</dc:title>` +
    `<dc:creator>${x(nome)}</dc:creator>` +
    `<dcterms:created xsi:type="dcterms:W3CDTF">${iso}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${iso}</dcterms:modified>` +
    '</cp:coreProperties>'
  );
}

export const TIPO_DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

// Devolve os bytes (Uint8Array) do arquivo .docx.
export function gerarDocx(documento, quando = new Date()) {
  const cor = corValida(documento?.cor) ? documento.cor.slice(1).toUpperCase() : '1F4E79';
  return criarZip(
    [
      { nome: '[Content_Types].xml', dados: TIPOS },
      { nome: '_rels/.rels', dados: RELS },
      { nome: 'word/document.xml', dados: documentoXml(documento) },
      { nome: 'word/styles.xml', dados: estilosXml(cor) },
      { nome: 'word/numbering.xml', dados: NUMERACAO },
      { nome: 'word/_rels/document.xml.rels', dados: RELS_DOCUMENTO },
      { nome: 'docProps/core.xml', dados: propriedadesXml(documento, quando) },
    ],
    quando
  );
}
