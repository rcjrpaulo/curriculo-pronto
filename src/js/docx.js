// Gera um .docx (Word) simples a partir do currículo: uma coluna, texto puro, títulos e marcadores.
// É de propósito o layout mais básico possível: abre no Word, no LibreOffice e no Google Docs e é o
// formato que os sistemas de triagem leem com menos erro. A foto e as colunas do modelo não entram.

import { NUMERACAO, RELS, RELS_DOCUMENTO, TIPOS, estilosXml } from './docx-moldes.js';
import { corValida, linhas, normalizarCurriculo, periodo } from './modelo.js';
import { criarZip } from './zip.js';

function x(s) {
  return (
    String(s ?? '')
      // caracteres de controle não são aceitos em XML 1.0: tirá-los é justamente o objetivo desta linha
      // eslint-disable-next-line no-control-regex -- a regra existe para tirar esses caracteres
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

const secao = titulo => p('Secao', r(titulo));
const marcadores = texto => linhas(texto).map(l => p('Marcador', r(l)));
const paragrafos = texto =>
  String(texto)
    .split(/\r?\n/)
    .map(t => t.trim())
    .filter(Boolean)
    .map(t => p('Normal', r(t)));

/** Seção com título, que some inteira quando não há o que mostrar. */
const comTitulo = (titulo, partes) => (partes.length ? [secao(titulo), ...partes] : []);
const juntar = (itens, separador) => itens.filter(Boolean).join(separador);
const apoio = texto => (texto ? [p('ItemSub', r(texto))] : []);

function cabecalho(pes) {
  const contato = [pes.telefone, pes.email, pes.cidade, pes.linkedin, pes.site, pes.idade].map(v => v.trim());
  return [
    ['Nome', pes.nome.trim()],
    ['Cargo', pes.cargo.trim()],
    ['Contato', juntar(contato, '  |  ')],
  ]
    .filter(([, texto]) => texto)
    .map(([estilo, texto]) => p(estilo, r(texto)));
}

const experiencias = lista =>
  lista
    .filter(e => e.cargo.trim() || e.empresa.trim() || e.descricao.trim())
    .flatMap(e => [
      itemComPeriodo(e.cargo.trim() || e.empresa.trim(), periodo(e)),
      ...apoio(juntar([e.cargo.trim() ? e.empresa.trim() : '', e.local.trim()], ' · ')),
      ...marcadores(e.descricao),
    ]);

const formacao = lista =>
  lista
    .filter(f => f.curso.trim() || f.instituicao.trim())
    .flatMap(f => {
      const situacao = f.situacao !== 'Concluído' ? f.situacao : '';
      return [
        itemComPeriodo(f.curso.trim() || f.instituicao.trim(), periodo(f)),
        ...apoio(juntar([f.curso.trim() ? f.instituicao.trim() : '', situacao], ' · ')),
        ...paragrafos(f.detalhe),
      ];
    });

const cursos = lista =>
  lista
    .filter(k => k.nome.trim())
    .map(k => {
      const extra = juntar([k.instituicao.trim(), k.ano.trim(), k.carga.trim()], ', ');
      return p('Marcador', r(k.nome.trim()) + (extra ? r(` – ${extra}`, CINZA) : ''));
    });

const idiomas = lista =>
  lista.filter(k => k.idioma.trim()).map(k => p('Marcador', r(`${k.idioma.trim()}: ${k.nivel}`)));

export function documentoXml(documento) {
  const c = normalizarCurriculo(documento?.curriculo);
  const partes = [
    ...cabecalho(c.pessoal),
    ...comTitulo('Objetivo', paragrafos(c.objetivo)),
    ...comTitulo('Resumo profissional', paragrafos(c.resumo)),
    ...comTitulo('Experiência profissional', experiencias(c.experiencias)),
    ...comTitulo('Formação', formacao(c.formacao)),
    ...comTitulo('Cursos e certificações', cursos(c.cursos)),
    ...comTitulo('Idiomas', idiomas(c.idiomas)),
    ...comTitulo(
      'Habilidades',
      c.habilidades.map(h => p('Marcador', r(h)))
    ),
    ...comTitulo('Informações adicionais', marcadores(c.adicionais)),
  ];
  if (partes.length === 0) partes.push(p('Normal', r('')));

  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
    partes.join('') +
    '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1021" w:right="1134" w:bottom="1021" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr>' +
    '</w:body></w:document>'
  );
}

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
