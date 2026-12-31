// Regras do conteúdo e textos em situações menos comuns: o que o validador acusa, e o que a pessoa lê
// quando só parte dos campos está preenchida.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { JSDOM } from 'jsdom';
import { carregarConteudo, validarTudo } from '../scripts/lib/conteudo.mjs';
import { criarSite } from '../scripts/lib/layout.mjs';
import { markdownParaHtml } from '../scripts/lib/markdown.mjs';
import { criarPaginasInstitucionais } from '../scripts/lib/paginas/institucionais.mjs';
import { criarPaginas } from '../scripts/lib/paginas.mjs';
import { validarConfig } from '../scripts/lib/config.mjs';
import { arquivoSecurityTxt } from '../scripts/lib/seguranca.mjs';
import { validarConjuntoDeProfissoes, validarProfissao } from '../scripts/lib/validacao.mjs';
import { validarArtigo } from '../scripts/lib/validacao-artigo.mjs';
import { validarExemplo } from '../scripts/lib/validacao-exemplo.mjs';
import { ativarDocumento, duplicarDocumento, normalizarEstado, removerDocumento } from '../src/js/armazenamento.js';
import { gerarCarta, gerarMensagem } from '../src/js/carta.js';
import { documentoXml, gerarDocx } from '../src/js/docx.js';
import { mascararData, mascararTelefone } from '../src/js/editor-campos.js';
import { gerarId, lerData, periodo } from '../src/js/modelo.js';
import { aplicarCores, renderCurriculo, urlSegura } from '../src/js/render.js';
import { verificar } from '../src/js/verificador.js';
import { criarZip, lerZip } from '../src/js/zip.js';
import { docVendedor, lerJson, raiz } from './_apoio.mjs';
import { configCompleta, configPadrao } from './_tela.mjs';

const conteudo = await carregarConteudo(raiz);
conteudo.dataConteudo = '2026-12-30';
const vendedor = () => lerJson('conteudo/profissoes/vendedor.json');

/** Muda uma cópia e confere que a regra acusa exatamente o trecho esperado. */
function acusa(validar, base, casos) {
  for (const [esperado, mudar] of casos) {
    const copia = structuredClone(base);
    const novo = mudar(copia) ?? copia;
    const erros = validar(novo);
    assert.ok(
      erros.some(e => e.includes(esperado)),
      `faltou "${esperado}" em ${JSON.stringify(erros)}`
    );
  }
}

test('validador de profissão: cada campo fora da regra é apontado', () => {
  const ctx = { slugArquivo: 'vendedor', slugsExistentes: new Set(conteudo.profissoes.map(p => p.slug)) };
  assert.deepEqual(validarProfissao(vendedor(), ctx), []);
  acusa(p => validarProfissao(p, ctx), vendedor(), [
    ['slug: use minúsculas', p => void (p.slug = 'Vendedor Ágil')],
    ['campo desconhecido "extra"', p => void (p.extra = 1)],
    ['profissao: longo demais (61', p => void (p.profissao = 'x'.repeat(61))],
    ['profissao: precisa ser um texto', p => void (p.profissao = ' Vendedor')],
    ['profissao: contém trecho proibido', p => void (p.profissao = '<b>Vendedor</b>')],
    ['profissao: tem espaços duplos', p => void (p.profissao = 'Vendedor  externo')],
    ['verbos: precisa ser uma lista', p => void (p.verbos = 'vender')],
    ['verbos: tem 15 itens, máximo 14', p => void (p.verbos = Array.from({ length: 15 }, (_, i) => `verbo ${i}`))],
    ['verbos[8]: item repetido', p => void (p.verbos = [...p.verbos.slice(0, 8), p.verbos[0].toUpperCase()])],
    ['fontes: precisa ser uma lista', p => void (p.fontes = {})],
    ['fontes[0]: precisa ser um objeto', p => void (p.fontes = ['x'])],
    [
      'fontes[0].url: precisa ser um endereço https',
      p => void (p.fontes = [{ titulo: 'Fonte', url: 'javascript:alert(1)' }]),
    ],
    [
      'fontes[0].consultadoEm: use AAAA-MM-DD',
      p => void (p.fontes = [{ titulo: 'Fonte', url: 'https://exemplo.com', consultadoEm: '30/12/2026' }]),
    ],
    ['perguntas: use de 2 a 5', p => void (p.perguntas = [])],
    ['perguntas[0]: precisa ser um objeto', p => void (p.perguntas[0] = 'x')],
    ['a pergunta deve terminar com "?"', p => void (p.perguntas[0].p = 'Isto não é uma pergunta.')],
    ['relacionadas: indique de 2 a 5', p => void (p.relacionadas = ['x'])],
    ['relacionadas: slug inválido', p => void (p.relacionadas[0] = '../x')],
    ['relacionadas: não aponte para a própria página', p => void (p.relacionadas[0] = 'vendedor')],
    ['relacionadas: há slug repetido', p => void (p.relacionadas[1] = p.relacionadas[0])],
  ]);
});

test('validador de exemplo: só passa currículo fictício, completo e limpo', () => {
  const c = mudar => e => mudar(e.curriculo);
  acusa(validarExemplo, vendedor().exemplo, [
    ['exemplo.modelo: "x" não existe', e => void (e.modelo = 'x')],
    ['exemplo.cor: use uma cor', e => void (e.cor = 'red')],
    ['curriculo: precisa ser um objeto', e => void (e.curriculo = null)],
    ['não está no formato canônico', e => void delete e.curriculo.objetivo],
    ['use nome e sobrenome', c(x => void (x.pessoal.nome = 'Rafael'))],
    ['claramente fictício', c(x => void (x.pessoal.telefone = '(11) 91234-5678'))],
    ['informe cidade e UF', c(x => void (x.pessoal.cidade = ''))],
    ['linkedin.com/in/nome-exemplo', c(x => void (x.pessoal.linkedin = 'linkedin.com/in/alguem'))],
    ['pessoal.site: deixe vazio', c(x => void (x.pessoal.site = 'https://real.com'))],
    ['precisa de objetivo', c(x => void (x.objetivo = ''))],
    ['pelo menos uma formação', c(x => void (x.formacao = []))],
    ['use de 6 a 12 habilidades (tem 1)', c(x => void (x.habilidades = ['Excel']))],
    ['inicio: data inválida "13/2020"', c(x => void (x.experiencias[0].inicio = '13/2020'))],
    ['fim: data inválida "ontem"', c(x => void Object.assign(x.experiencias[0], { atual: false, fim: 'ontem' }))],
    ['deixe "fim" vazio', c(x => void Object.assign(x.experiencias[0], { atual: true, fim: '01/2024' }))],
    ['contém trecho proibido', c(x => void (x.objetivo = 'Lorem ipsum'))],
    [
      'o verificador do site acusa "Falta a data de saída',
      c(x => void Object.assign(x.experiencias[0], { atual: false, fim: '' })),
    ],
    ['O exemplo deve estar limpo', c(x => void (x.experiencias[0].descricao = ''))],
  ]);
});

test('profissões não podem repetir intro nem nome fictício, e aceitam arquivo incompleto', () => {
  const [a, b] = [vendedor(), { ...vendedor(), slug: 'outra' }];
  const erros = validarConjuntoDeProfissoes([a, b, { slug: 'vazia', intro: 'x' }]);
  assert.ok(erros.some(e => e === 'outra: intro igual à de vendedor'));
  assert.ok(erros.some(e => e.startsWith('outra: o nome fictício')));
  assert.ok(!erros.some(e => e.startsWith('vazia')));
});

test('validador de artigo: cabeçalho, perguntas, tamanho e marcação', () => {
  const ctx = { slugsProfissoes: new Set(['vendedor']) };
  const bom = structuredClone(conteudo.guias[0]);
  bom.meta.exemplo = 'vendedor';
  assert.deepEqual(validarArtigo(bom, ctx), []);
  const m = (campo, valor) => a => void (a.meta[campo] = valor);
  acusa(a => validarArtigo(a, ctx), bom, [
    ['falta "titulo"', m('titulo', ' ')],
    ['campo desconhecido "autor"', m('autor', 'x')],
    ['deve ser minúsculo, com hífens', a => void (a.slug = 'Título')],
    ['"titulo" deve ter de 20 a 90 caracteres (tem 5)', m('titulo', 'curto')],
    ['"tituloCurto" deve ter até 40', m('tituloCurto', 'x'.repeat(41))],
    ['"descricao" deve ter de 110 a 165 caracteres (tem 1)', m('descricao', 'x')],
    ['"resumo" deve ter de 60 a 240 caracteres (tem 1)', m('resumo', 'x')],
    ['"atualizadoEm" deve ser', m('atualizadoEm', '30/12/2026')],
    ['aponta para a profissão "astronauta"', m('exemplo', 'astronauta')],
    ['"modelo" inválido "x"', m('modelo', 'x')],
    ['"perguntas" deve ser uma lista', m('perguntas', 'x')],
    ['perguntas[0] precisa de "p"', m('perguntas', [{ p: 'Sem interrogação', r: 'curta' }])],
    ['texto curto demais (2 palavras, mínimo 450)', a => void (a.corpo = 'Duas palavras')],
    ['pelo menos 3 subtítulos', a => void (a.corpo = 'palavra '.repeat(500))],
    ['bloco :::exemplo sem fechamento', a => void (a.corpo += '\n\n:::exemplo\nx')],
    ['não use HTML no texto', a => void (a.corpo += '\n\n<script>alert(1)</script>')],
    ['contém texto provisório', a => void (a.corpo += '\n\nTODO')],
  ]);
});

test('validação do conjunto: área incompleta ou sem profissão e endereço que colide', () => {
  acusa(validarTudo, conteudo, [
    ['área sem "nome"', c => void (c.areas[0].nome = '')],
    [
      'a área "nova" não tem nenhuma profissão',
      c => void c.areas.push({ slug: 'nova', nome: 'N', nomeCurto: 'N', intro: 'x' }),
    ],
    ['a URL /curriculo-de-vendedor/ colide com', c => void (c.situacoes[0].slug = 'curriculo-de-vendedor')],
  ]);
});

test('pastas de conteúdo que faltam contam como vazias', async t => {
  const pasta = mkdtempSync(path.join(tmpdir(), 'cp-unidade-'));
  t.after(() => rmSync(pasta, { recursive: true, force: true }));
  mkdirSync(path.join(pasta, 'conteudo'));
  writeFileSync(path.join(pasta, 'conteudo/areas.json'), '[]');
  assert.deepEqual(await carregarConteudo(pasta), {
    areas: [],
    profissoes: [],
    situacoes: [],
    guias: [],
    paginas: [],
    errosDeLeitura: [],
  });
});

test('configuração: campos obrigatórios e security.txt sem baseUrl', () => {
  assert.deepEqual(validarConfig(null).erros, ['site.config.json inválido']);
  const { erros } = validarConfig({ emailContato: 'a@exemplo.com', afiliados: { x: { rotulo: 'X' } } });
  assert.deepEqual(
    erros.map(e => e.split(' ')[0]),
    ['"nome"', '"baseUrl"', 'afiliados.x:']
  );
  assert.match(arquivoSecurityTxt({ emailContato: 'a@exemplo.com' }), /^Canonical: \/\.well-known\/security\.txt$/m);
});

test('markdown: título só com símbolos, blocos sem título, item em duas linhas e marcador desconhecido', () => {
  const { html } = markdownParaHtml(
    '## ???\n\n:::exemplo\na\n:::\n\n:::nota\nb\n:::\n\n:::ruim\nc\n:::\n\n- um\n  continua\n- dois\n\n:::outro <b>'
  );
  assert.ok(html.includes('<h2 id="secao">'));
  assert.ok(html.includes('<figcaption>Exemplo</figcaption>'));
  assert.ok(html.includes('<aside class="nota"><p>b</p></aside>'));
  assert.ok(html.includes('<span class="compara__rotulo">Evite</span>'));
  assert.ok(html.includes('<ul><li>um continua</li><li>dois</li></ul>'));
  assert.ok(html.includes('<p>:::outro &lt;b&gt;</p>'));
});

test('moldura: configuração mínima, caminho sem barra e página sem dados de rodapé', () => {
  const site = criarSite({ nome: 'X & Y' }, 'v1');
  assert.equal(site.url('sobre/'), '/sobre/');
  assert.equal(site.abs('sobre/'), '/sobre/');
  const html = site.pagina({ caminho: '/x/', titulo: 'T', descricao: 'D', conteudo: '<h1>T</h1>' });
  assert.ok(html.includes('X &amp; Y') && !html.includes('migalhas'));
  assert.match(html, /Todas as situações/);
  assert.equal(site.fontesHtml([]), '');
  assert.equal(site.faqHtml([]), '');
  assert.ok(!site.fontesHtml([{ titulo: 'Lei', url: 'https://exemplo.com' }]).includes('consulta em'));
});

test('páginas de conteúdo com campos opcionais ausentes e sem as profissões da vitrine', () => {
  const pouco = structuredClone(conteudo);
  pouco.profissoes = [pouco.profissoes.find(p => p.slug === 'vendedor')];
  delete pouco.profissoes[0].sinonimos;
  for (const p of pouco.paginas) delete p.meta.perguntas;
  Object.assign(pouco.guias[0].meta, { exemplo: 'vendedor', modelo: undefined });
  Object.assign(pouco.guias[1].meta, { exemplo: undefined });
  pouco.guias[1].corpo = '[fora](https://exemplo.com)';
  const paginas = criarPaginas(criarSite(configPadrao, 'v1'), pouco, lerJson('conteudo/modelos.json'));
  const nome = pouco.profissoes[0].exemplo.curriculo.pessoal.nome;
  assert.ok(
    paginas.paginaModelo({ id: 'executivo', nome: 'Executivo', resumo: 'x' }).html.includes(nome),
    'usa a profissão que existe'
  );
  const indice = paginas.indiceModelos().html;
  assert.ok(!indice.includes('FAQPage'));
  assert.match(indice, /Exemplo exibido: Vendedor/);
  assert.ok(!paginas.paginaProfissao(pouco.profissoes[0]).html.includes('Também serve para'));
  assert.match(paginas.paginaArtigo(pouco.guias[0]).html, /\?exemplo=vendedor"/);
  const sem = paginas.paginaArtigo(pouco.guias[1]).html;
  assert.ok(!sem.includes('id="exemplo-de-curriculo"'));
  assert.ok(sem.includes('href="https://exemplo.com"'));
});

test('contato e privacidade acompanham o que está ligado na configuração', () => {
  const de = cfg => {
    const site = criarSite(cfg, 'v1');
    return criarPaginasInstitucionais(site, criarPaginas(site, conteudo, {}), '2026-12-30');
  };
  const proprio = { ...configPadrao, baseUrl: 'https://curriculo.exemplo.com' };
  assert.match(de(proprio).contato().html, /canal de contato está sendo configurado/);
  assert.ok(!de(proprio).privacidade().html.includes('dividem a mesma área de armazenamento'));
  assert.match(de({ nome: 'X' }).contato().html, /canal de contato está sendo configurado/);
  const soAnuncios = de({ ...configCompleta, ga4Id: '' }).privacidade().html;
  assert.ok(
    soAnuncios.includes('Anúncios (Google AdSense).') && !soAnuncios.includes('Estatísticas (Google Analytics 4).')
  );
  const soEstatisticas = de({ ...configCompleta, adsenseClient: '' }).privacidade().html;
  assert.ok(
    !soEstatisticas.includes('Anúncios (Google AdSense).') &&
      soEstatisticas.includes('Estatísticas (Google Analytics 4).')
  );
});

test('estado guardado: no máximo 30 currículos, e id que não existe não muda nada', () => {
  const docs = Object.fromEntries(
    Array.from({ length: 40 }, (_, i) => [`cabcdefg${String(i).padStart(2, '0')}`, { titulo: `n${i}` }])
  );
  const estado = normalizarEstado({ docs: { cvazio12345: null, ...docs }, ordem: 'x' });
  assert.equal(estado.ordem.length, 30);
  assert.ok(!('cvazio12345' in estado.docs));
  for (const operacao of [duplicarDocumento, removerDocumento, ativarDocumento])
    assert.equal(operacao(estado, gerarId()), estado);
});

test('carta: destinatário nos dois tons, onde viu a vaga e situação adulterada', () => {
  const hoje = new Date(2026, 11, 30);
  assert.match(gerarCarta({ destinatario: 'Sra. Paula' }, hoje), /^Prezado\(a\) Sra\. Paula,$/m);
  assert.match(gerarCarta({ destinatario: 'Paula', tom: 'direto' }, hoje), /^Olá, Paula\.$/m);
  assert.match(
    gerarCarta({ vaga: 'caixa', ondeViu: 'Instagram da loja' }, hoje),
    /que encontrei em instagram da loja\./
  );
  assert.equal(gerarCarta(null, hoje), gerarCarta({}, hoje));
  for (const situacao of ['constructor', '__proto__', 'toString'])
    assert.equal(gerarCarta({ situacao }, hoje), gerarCarta({}, hoje), situacao);
});

test('mensagem: código da vaga, apresentação, indicação e data de envio', () => {
  const dados = {
    nome: 'Ana',
    vaga: 'caixa',
    destinatario: 'Paula',
    codigo: 'CX-1',
    apresentacao: 'tenho 2 anos de caixa',
    indicadoPor: 'João',
    dataEnvio: '10/01',
  };
  const resposta = gerarMensagem({ ...dados, tipo: 'resposta' });
  assert.equal(resposta.assunto, 'Currículo - caixa - Ana (vaga CX-1)');
  assert.match(
    resposta.corpo,
    /^Olá, Paula\.\n\nMeu nome é Ana e estou enviando meu currículo para a vaga de caixa \(código CX-1\)\.\n\nTenho 2 anos de caixa\./
  );
  assert.match(gerarMensagem({ ...dados, tipo: 'espontanea' }).corpo, /Tenho 2 anos de caixa\./);
  const indicacao = gerarMensagem({ ...dados, tipo: 'indicacao' });
  assert.equal(indicacao.assunto, 'Currículo - caixa - Ana (indicação de João)');
  assert.match(indicacao.corpo, /João me indicou para a vaga de caixa e me passou este contato\.\n\nTenho 2 anos/);
  assert.match(gerarMensagem({ ...dados, tipo: 'retorno' }).corpo, /para a vaga de caixa em 10\/01 e continuo/);
  assert.match(
    gerarMensagem({ ...dados, tipo: 'retorno', dataEnvio: 'no dia 10/01' }).corpo,
    /de caixa no dia 10\/01 e continuo/
  );
  assert.equal(gerarMensagem(null).assunto, 'Currículo');
});

test('máscaras: números incompletos ou longos demais', () => {
  assert.equal(mascararData('03'), '03');
  assert.equal(mascararData('03/'), '03/');
  assert.equal(mascararTelefone('119123456789'), '119123456789', 'mais de 11 dígitos fica como está');
  assert.equal(mascararTelefone('(1'), '(1');
  assert.equal(mascararTelefone('11'), '11');
  assert.equal(mascararTelefone('119123'), '(11) 9123');
  assert.equal(mascararTelefone('1191234'), '(11) 9123-4');
  assert.equal(mascararTelefone(null), '');
});

/** Currículo em que faltam os campos principais de cada item. */
const incompleto = {
  experiencias: [{ empresa: 'Loja Azul', local: 'Recife' }, { descricao: 'Vendas' }, { cargo: 'Caixa' }, {}, 'lixo'],
  formacao: [{ instituicao: 'Escola Sol' }, { curso: 'Médio', situacao: 'Cursando', detalhe: 'Noturno' }, {}, null],
  cursos: [{ nome: 'Excel' }, { nome: 'Word', ano: '2025' }, 7],
  idiomas: [{ idioma: 'Inglês' }, null],
};

test('currículo incompleto: a empresa ou a escola vira o título, sem linhas vazias', () => {
  const html = renderCurriculo({ modelo: 'classico', curriculo: incompleto });
  const itens = [...new JSDOM(html).window.document.querySelectorAll('.cv-item')].map(i => [
    i.querySelector('.cv-item__tit').textContent,
    i.querySelector('.cv-item__sub')?.textContent ?? '',
  ]);
  assert.deepEqual(itens, [
    ['Loja Azul', ''],
    ['', ''],
    ['Caixa', ''],
    ['Escola Sol', ''],
    ['Médio', 'Cursando'],
  ]);
  assert.ok(!/undefined|null/.test(html));
  assert.match(renderCurriculo(undefined), /^<article class="cv cv--classico"/);
  const comFoto = renderCurriculo({ modelo: 'moderno', foto: 'data:image/png;base64,iVBORw0KGgo=' });
  assert.match(comFoto, /alt="Foto"/);
  assert.equal(urlSegura(undefined), '');
});

test('Word de um currículo incompleto: mesmos títulos, sem linhas de apoio vazias', () => {
  const xml = documentoXml({ curriculo: incompleto });
  const textos = [...xml.matchAll(/w:val="(ItemTitulo|ItemSub|Marcador)"\/><\/w:pPr>(.*?)<\/w:p>/g)].map(
    m => `${m[1]}:${m[2].replace(/<[^>]+>/g, '')}`
  );
  assert.deepEqual(textos.filter(x => x.startsWith('Item')).slice(0, 4), [
    'ItemTitulo:Loja Azul',
    'ItemSub:Recife',
    'ItemTitulo:',
    'ItemTitulo:Caixa',
  ]);
  assert.ok(
    textos.includes('ItemTitulo:Escola Sol') &&
      textos.includes('Marcador:Excel') &&
      textos.includes('Marcador:Word – 2025')
  );
  const partes = Object.fromEntries(lerZip(gerarDocx({})).map(a => [a.nome, new TextDecoder().decode(a.dados)]));
  assert.match(partes['word/styles.xml'], /1F4E79/, 'sem cor escolhida usa o azul padrão');
  assert.match(partes['docProps/core.xml'], /<dc:title>Currículo<\/dc:title>/);
});

test('cor aplicada também quando o próprio elemento é o currículo', () => {
  const cv = new JSDOM(renderCurriculo(docVendedor({ cor: '#123abc' }))).window.document.querySelector('.cv');
  aplicarCores(cv);
  assert.equal(cv.style.getPropertyValue('--cor'), '#123abc');
});

test('período e verificador com datas parciais', () => {
  assert.equal(periodo({}), '');
  for (const ano of ['1939', '2101', '05/1939']) assert.equal(lerData(ano), null, ano);
  assert.equal(periodo({ fim: '2020' }), '2020');
  const ids = (mudar, opcoes) => {
    const d = docVendedor();
    mudar(d.curriculo);
    return verificar(d, { hoje: new Date(2026, 11, 30), ...opcoes }).map(a => a.id);
  };
  assert.ok(!ids(c => void (c.pessoal.telefone = '+55 (81) 90000-0000')).includes('telefone-invalido'));
  assert.ok(ids(c => void (c.pessoal.telefone = '55 1234')).includes('telefone-invalido'));
  assert.ok(ids(c => void (c.pessoal.email = 'ana@gmail.con')).includes('email-dominio'));
  assert.ok(ids(c => void (c.experiencias[0].descricao = `- ${'x'.repeat(400)}`)).includes('exp-linha-longa'));
  assert.ok(
    ids(c => void (c.cursos = Array.from({ length: 30 }, (_, i) => ({ nome: `Curso ${i}` })))).includes('cursos-demais')
  );
  // só o ano na saída conta até dezembro: de 2020 a 01/2021 não há intervalo
  const seguidas = c =>
    void (c.experiencias = [
      { ...c.experiencias[0], inicio: '01/2021', fim: '', atual: true },
      { ...c.experiencias[0], inicio: '2019', fim: '2020', atual: false },
    ]);
  assert.ok(!ids(seguidas).includes('intervalo'));
});

test('ZIP: arquivo que não é ZIP ou tem o índice corrompido é recusado', () => {
  assert.throws(() => lerZip(new Uint8Array(40)), /fim do ZIP não encontrado/);
  const zip = criarZip([{ nome: 'a.txt', dados: 'oi' }], new Date(2026, 11, 30));
  const indice = new DataView(zip.buffer, zip.byteOffset).getUint32(zip.length - 6, true);
  zip[indice] = 0;
  assert.throws(() => lerZip(zip), /diretório central corrompido/);
});
