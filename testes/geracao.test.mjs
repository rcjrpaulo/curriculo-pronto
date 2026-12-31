// Geração e conferência do site, rodando os scripts como na linha de comando sobre cópias do projeto.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { criarServidor } from '../scripts/servir.mjs';
import { contarPaginas, lerPdf } from '../scripts/lib/pdf.mjs';
import { raiz } from './_apoio.mjs';
import { configCompleta, configPadrao } from './_tela.mjs';

const temporarias = [];
test.after(() => temporarias.forEach(p => rmSync(p, { recursive: true, force: true })));
const pastaNova = () => {
  const p = mkdtempSync(path.join(tmpdir(), 'cp-unidade-'));
  temporarias.push(p);
  return p;
};
/** Roda um script do projeto. */
function roda(script, env = {}, argumentos = []) {
  const r = spawnSync(process.execPath, [path.join(raiz, 'scripts', script), ...argumentos], {
    cwd: raiz,
    env: { ...process.env, ...env },
    encoding: 'utf8',
  });
  return { codigo: r.status, saida: r.stdout, erros: r.stderr };
}
/** Cópia do projeto (só o que o build lê), para estragar à vontade. */
function copia(cfg = configPadrao) {
  const pasta = pastaNova();
  for (const p of ['conteudo', 'src']) cpSync(path.join(raiz, p), path.join(pasta, p), { recursive: true });
  const escreve = (arq, texto) => {
    mkdirSync(path.dirname(path.join(pasta, arq)), { recursive: true });
    writeFileSync(path.join(pasta, arq), typeof texto === 'string' ? texto : JSON.stringify(texto));
  };
  const le = arq => readFileSync(path.join(pasta, arq), 'utf8');
  escreve('site.config.json', cfg);
  return {
    pasta,
    escreve,
    le,
    existe: arq => existsSync(path.join(pasta, arq)),
    roda: (script, env) => roda(script, { CP_RAIZ: pasta, ...env }),
  };
}

const padrao = copia();
const geradoPadrao = padrao.roda('build.mjs');

test('build com a configuração do repositório: site completo, aprovado pelo check e sem terceiros', () => {
  assert.equal(geradoPadrao.codigo, 0, geradoPadrao.erros);
  assert.match(geradoPadrao.saida, /Site gerado em dist\/: \d+ páginas \+ 404/);
  assert.match(geradoPadrao.erros, /ATENÇÃO \(LGPD\)[\s\S]*emailContato/);
  const conferido = padrao.roda('check-links.mjs');
  assert.equal(conferido.codigo, 0, conferido.erros);
  assert.match(conferido.saida, /0 problemas/);
  const home = padrao.le('dist/index.html');
  assert.ok(!/data-ads|data-ga|google|ad-slot/.test(home));
  assert.ok(
    !padrao.existe('dist/ads.txt') && !padrao.existe('dist/.well-known/security.txt') && !padrao.existe('dist/vendor')
  );
  assert.match(padrao.le('dist/assets/js/editor.js'), /from '\.\/modelo\.js\?v=[0-9a-f]{10}'/);
  assert.match(
    padrao.le('dist/sitemap.xml'),
    /<loc>https:\/\/[^<]+\/criar-curriculo\/<\/loc><lastmod>[\d-]{10}<\/lastmod><priority>0\.9</
  );
  assert.equal(JSON.parse(padrao.le('dist/manifest.webmanifest')).start_url, '/curriculo-pronto/criar-curriculo/');
  assert.ok(JSON.parse(padrao.le('dist/dados/sugestoes.json')).profissoes.length >= 40);
});

test('build com anúncios, estatísticas, afiliados, Pix e contato', () => {
  const p = copia({
    ...configCompleta,
    baseUrl: 'https://curriculo.exemplo.com',
    basePath: '',
    pixChave: 'pix@exemplo.com',
    afiliados: {
      livro: { rotulo: 'Livro <1>', url: 'https://loja.exemplo.com/?a=1&b=2', descricao: 'Sobre entrevistas' },
      curso: { rotulo: 'Curso', url: 'https://curso.exemplo.com/' },
    },
  });
  p.escreve('vendor/.oculto', 'x');
  p.escreve('src/css/extra/a-mais.css', 'a{}');
  p.escreve('vendor/lib.txt', 'x');
  const r = p.roda('build.mjs');
  assert.equal(r.codigo, 0, r.erros);
  assert.match(r.saida, /basePath "\/"/);
  assert.ok(!r.erros.includes('LGPD'));
  assert.equal(p.roda('check-links.mjs').erros, '');
  assert.equal(p.le('dist/ads.txt'), 'google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0\n');
  assert.match(p.le('dist/.well-known/security.txt'), /^Contact: mailto:contato@exemplo\.com/);
  assert.ok(p.existe('dist/vendor/lib.txt') && p.existe('dist/assets/css/a-mais.css'));
  assert.match(
    p.le('dist/index.html'),
    /<html lang="pt-BR" data-base="" data-v="\w+" data-ads="ca-pub-0000000000000000" data-ga="G-TESTE12345">/
  );
  assert.ok(p.le('dist/index.html').includes('/assets/js/inicio.js?v='));
  const carta = p.le('dist/gerador-de-carta-de-apresentacao/index.html');
  assert.match(carta, /class="ad-slot" data-ad-slot="ferramenta-meio"/);
  assert.match(
    carta,
    /<a href="https:\/\/loja\.exemplo\.com\/\?a=1&amp;b=2" rel="sponsored noopener noreferrer nofollow" target="_blank">Livro &lt;1&gt;<\/a> <small>\(link de afiliado\)<\/small><br><span>Sobre entrevistas/
  );
  assert.match(p.le('dist/sobre/index.html'), /<code id="chave-pix">pix@exemplo\.com<\/code>/);
  assert.match(p.le('dist/contato/index.html'), /mailto:contato@exemplo\.com/);
  const privacidade = p.le('dist/privacidade/index.html');
  assert.match(privacidade, /Google AdSense/);
  assert.match(privacidade, /Google Analytics 4/);
  assert.ok(!privacidade.includes('não usa cookies, não exibe anúncios'));
});

test('build recusa configuração errada', () => {
  const p = copia({ ...configPadrao, basePath: '/x/' });
  assert.match(p.roda('build.mjs').erros, /"basePath" não deve terminar com \//);
  p.escreve('site.config.json', { ...configPadrao, adsenseClient: 'x"><script>' });
  const r = p.roda('build.mjs');
  assert.equal(r.codigo, 1);
  assert.match(r.erros, /"adsenseClient" precisa ter o formato/);
  assert.ok(!p.existe('dist'));
});

test('conteúdo com problema: validar lista tudo e o build se recusa a publicar', () => {
  const p = copia();
  assert.match(p.roda('validar.mjs').saida, /^Conteúdo válido: \d+ profissões/);
  p.escreve('conteudo/profissoes/quebrada.json', '{');
  p.escreve('conteudo/guias/sem-cabecalho.md', 'só texto');
  const v = p.roda('validar.mjs');
  assert.equal(v.codigo, 1);
  assert.match(v.erros, /profissoes\/quebrada\.json: JSON inválido/);
  assert.match(v.erros, /guias\/sem-cabecalho\.md: /);
  assert.match(v.erros, /2 problema\(s\) de conteúdo/);
  const b = p.roda('build.mjs');
  assert.equal(b.codigo, 1);
  assert.match(b.erros, /Conteúdo inválido \(2 problema\(s\)\)/);
  p.escreve('conteudo/areas.json', '{');
  assert.equal(p.roda('validar.mjs').codigo, 1);
});

test('build recusa modelo sem descrição e página de apoio que falta', () => {
  const p = copia();
  const modelos = JSON.parse(p.le('conteudo/modelos.json'));
  p.escreve('conteudo/modelos.json', { ...modelos, moderno: undefined });
  assert.match(p.roda('build.mjs').erros, /falta o modelo "moderno"/);
  p.escreve('conteudo/modelos.json', modelos);
  rmSync(path.join(p.pasta, 'conteudo/paginas/gerador-de-carta-de-apresentacao.md'));
  assert.match(p.roda('build.mjs').erros, /falta o arquivo conteudo\/paginas\/gerador-de-carta-de-apresentacao\.md/);
});

test('build recusa duas páginas com o mesmo endereço', () => {
  const p = copia();
  const situacao = readFileSync(path.join(raiz, 'conteudo/situacoes/curriculo-em-ingles.md'), 'utf8');
  p.escreve('conteudo/situacoes/sobre.md', situacao);
  assert.match(p.roda('build.mjs').erros, /duas páginas com o mesmo endereço: \/sobre\//);
});

test('CP_DIST: gera em outra pasta e nunca limpa uma pasta que não é do build', () => {
  const p = copia();
  const outra = path.join(p.pasta, 'saida');
  p.escreve('saida/importante.txt', 'não apagar');
  const cfg = path.join(p.pasta, 'site.config.json');
  assert.match(p.roda('build.mjs', { CP_DIST: outra, CP_CONFIG: cfg }).erros, /não é uma saída deste build/);
  assert.equal(p.le('saida/importante.txt'), 'não apagar');
  p.escreve('saida/.nojekyll', '');
  assert.equal(p.roda('build.mjs', { CP_DIST: outra, CP_CONFIG: cfg }).codigo, 0);
  assert.ok(!p.existe('saida/importante.txt') && p.existe('saida/index.html'));
  // pasta vazia também serve (aqui com o próprio projeto, sem CP_RAIZ)
  const vazia = pastaNova();
  assert.match(roda('build.mjs', { CP_DIST: vazia }).saida, /páginas \+ 404/);
});

test('validar arquivos avulsos: mostra o que está certo e o que falta', () => {
  const pasta = pastaNova();
  const quebrado = path.join(pasta, 'quebrado.json');
  const incompleto = path.join(pasta, 'incompleto.json');
  writeFileSync(quebrado, '{');
  writeFileSync(incompleto, '{"slug":"incompleto"}');
  const boa = 'conteudo/profissoes/vendedor.json';
  const r = roda('validar.mjs', {}, [boa, quebrado, incompleto]);
  assert.equal(r.codigo, 1);
  assert.match(r.saida, /✓ conteudo\/profissoes\/vendedor\.json/);
  assert.match(r.erros, /quebrado\.json\n {4}JSON inválido/);
  assert.match(r.erros, /falta o campo "profissao"/);
  const ok = roda('validar.mjs', {}, ['--qualquer', boa]);
  assert.equal(ok.codigo, 0);
  assert.match(ok.saida, /Arquivos válidos/);
});

// ----- check: um site mínimo certo, e cada defeito que ele precisa apontar -----

const ORIGEM = 'https://exemplo.invalid/s';
const pagina = ({
  caminho = '/',
  titulo = `Título ${caminho}`,
  descricao = `Descrição da página ${caminho} com tamanho suficiente para passar na conferência de setenta letras.`,
  corpo = '<h1>Oi</h1>',
  cabeca = '',
} = {}) =>
  `<!doctype html><html lang="pt-BR"><head><title>${titulo}</title><meta name="description" content="${descricao}">
<link rel="canonical" href="${ORIGEM}${caminho}"><meta http-equiv="Content-Security-Policy" content="default-src &#39;self&#39;">
<meta name="referrer" content="strict-origin-when-cross-origin"><meta property="og:title"><meta property="og:image"><meta name="twitter:card">
<link rel="manifest" href="/s/manifest.webmanifest"><link rel="icon" href="/s/favicon.svg">${cabeca}</head><body>${corpo}</body></html>`;
const bons = () => ({
  'index.html': pagina({
    corpo:
      '<h1 id="topo">Oi</h1><a href="#topo">a</a><a href="#">b</a><a href="/s/dois/#fim">c</a><a href="/s/dois/?x=1">d</a><a href="mailto:a@exemplo.com">e</a><a href="https://fora.invalid/" rel="noopener noreferrer">f</a><a href="/s/og.png#x">g</a><a href="/s">h</a>',
  }),
  'dois/index.html': pagina({ caminho: '/dois/', corpo: '<h1>Dois</h1><p id="fim"></p>' }),
  '404.html': pagina({ corpo: '<h1>404</h1>' }),
  'sitemap.xml': `<loc>${ORIGEM}/</loc><loc>${ORIGEM}/dois/</loc>`,
  'assets/site.css': 'a{background:url(/s/og.png)}',
  'assets/site.js': '',
  'robots.txt': '',
  'manifest.webmanifest': '{}',
  'favicon.svg': '',
  'og.png': '',
  _headers: '',
  '.nojekyll': '',
});
function confere(arquivos, cfg = { baseUrl: `${ORIGEM}/`, basePath: '/s/' }) {
  const pasta = pastaNova();
  for (const [arq, texto] of Object.entries({
    'site.config.json': JSON.stringify(cfg),
    ...Object.fromEntries(Object.entries(arquivos).map(([k, v]) => [`dist/${k}`, v])),
  })) {
    if (texto === null) continue;
    mkdirSync(path.dirname(path.join(pasta, arq)), { recursive: true });
    writeFileSync(path.join(pasta, arq), texto);
  }
  return roda('check-links.mjs', { CP_RAIZ: pasta });
}

test('check: o site mínimo passa', () => {
  const r = confere(bons());
  assert.equal(r.erros, '');
  assert.match(
    r.saida,
    /OK: 3 páginas HTML, \d+ links e recursos internos conferidos, 1 links externos com rel seguro, 2 endereços/
  );
});

test('check: aponta cada problema de link, SEO e segurança', () => {
  const ruim = pagina({
    corpo:
      '<h1>a</h1><h1>b</h1><a href="#nada">1</a><a href="relativo/">2</a><a href="/s/nao-existe/">3</a><a href="/fora/">4</a><a href="/s/dois">5</a><a href="/s/dois/#nada">6</a>' +
      '<a href="https://fora.invalid/">7</a><img src="//fora.invalid/x.png"><script>alert(1)</script><script type="application/ld+json">{}</script><style>a{}</style><p style="color:red" onclick="x()">',
  });
  const r = confere({ ...bons(), 'index.html': ruim, 'assets/site.css': '@import "x";' });
  assert.equal(r.codigo, 1);
  for (const trecho of [
    'mais de um <h1>',
    'âncora #nada não existe na página',
    'endereço relativo "relativo/"',
    'link quebrado ou fora do basePath: /s/nao-existe/',
    'link quebrado ou fora do basePath: /fora/',
    'link para pasta sem barra no fim: /s/dois',
    'âncora #nada não existe em /s/dois/',
    'link externo sem rel',
    'recurso carregado de outro site',
    'script em linha',
    '<style> em linha',
    'atributo style em linha',
    'manipulador de evento em linha',
    '/assets/site.css: carrega recurso de outro site',
  ])
    assert.ok(r.erros.includes(trecho), `faltou "${trecho}" em:\n${r.erros}`);
  assert.equal(r.erros.match(/script em linha/g).length, 1, 'dados estruturados não são script');
});

test('check: página sem o básico, repetida, com textos fora do tamanho e sitemap errado', () => {
  const r = confere({
    ...bons(),
    'dois/index.html': pagina({ corpo: '<h1>x</h1><p id="fim"></p>' }),
    'tres/index.html': pagina({ caminho: '/tres/', titulo: 't'.repeat(91), descricao: 'curta' }),
    'quatro/index.html': '<html></html>',
    'sitemap.xml': `<loc>${ORIGEM}/</loc><loc>https://outro.invalid/</loc><loc>${ORIGEM}/sumiu/</loc>`,
    'robots.txt': null,
  });
  for (const trecho of [
    'título repetido (igual a ',
    'descrição repetida (igual a ',
    `diferente de "${ORIGEM}/dois/"`,
    'título com 91 caracteres',
    'descrição com 5 caracteres',
    'falta <html lang="pt-BR">',
    '/quatro/index.html: sem <title>',
    'sem meta description',
    'falta rel="icon"',
    'sem <h1>',
    'sem Content-Security-Policy',
    'sem meta referrer',
    'https://outro.invalid/ fora do baseUrl',
    '/sumiu/ não existe em dist/',
    'sitemap: 3 endereços para 4 páginas',
    'falta robots.txt em dist/',
  ])
    assert.ok(r.erros.includes(trecho), `faltou "${trecho}" em:\n${r.erros}`);
});

test('check: muitos problemas são resumidos, e site na raiz do domínio também é conferido', () => {
  const muitos = confere({
    ...bons(),
    'index.html': pagina({ corpo: `<h1>a</h1>${'<a href="x">x</a>'.repeat(100)}` }),
  });
  assert.match(muitos.erros, /\.\.\. e mais \d+/);
  const naRaiz = Object.fromEntries(
    Object.entries(bons()).map(([k, v]) => [
      k,
      v.replaceAll(ORIGEM, 'https://exemplo.invalid').replaceAll(/"\/s\/?/g, '"/'),
    ])
  );
  assert.equal(confere(naRaiz, { baseUrl: 'https://exemplo.invalid' }).erros, '');
  assert.match(confere(bons(), {}).erros, /canonical/);
});

// ----- apoio do e2e -----

test('leitura de PDF: usa a ferramenta que existir na máquina', t => {
  const pasta = pastaNova();
  const pdf = path.join(pasta, 'x.pdf');
  writeFileSync(pdf, '/Type /Pages /Type /Page\n/Type/Page>>');
  assert.equal(contarPaginas(pdf), 2);
  const bin = path.join(pasta, 'bin');
  mkdirSync(bin);
  const comando = (nome, roteiro) => {
    writeFileSync(path.join(bin, nome), `#!/bin/sh\n${roteiro}\n`);
    chmodSync(path.join(bin, nome), 0o755);
  };
  const antes = { PATH: process.env.PATH, platform: Object.getOwnPropertyDescriptor(process, 'platform') };
  t.after(() => {
    process.env.PATH = antes.PATH;
    Object.defineProperty(process, 'platform', antes.platform);
  });
  process.env.PATH = bin;
  const sistema = value => Object.defineProperty(process, 'platform', { ...antes.platform, value });
  sistema('linux');
  assert.equal(lerPdf(pdf), null);
  sistema('darwin');
  assert.equal(lerPdf(pdf), null);
  comando('swift', "printf 'sem contagem'");
  assert.deepEqual(lerPdf(pdf), { texto: 'sem contagem', paginas: 2, ferramenta: 'PDFKit' });
  comando('arch', "printf 'PAGINAS=3\\nolá'");
  assert.deepEqual(lerPdf(pdf), { texto: 'olá', paginas: 3, ferramenta: 'PDFKit' });
  comando('pdftotext', "printf 'texto'");
  assert.deepEqual(lerPdf(pdf), { texto: 'texto', paginas: 2, ferramenta: 'pdftotext' });
});

test('servidor local: respeita o basePath e não entrega nada de fora da pasta', async t => {
  const pasta = pastaNova();
  for (const [arq, texto] of Object.entries({
    'segredo.txt': 'segredo',
    'dist/404.html': 'nada aqui',
    'dist/sobre/index.html': 'sobre',
    'dist-outra/x.txt': 'segredo',
  })) {
    mkdirSync(path.dirname(path.join(pasta, arq)), { recursive: true });
    writeFileSync(path.join(pasta, arq), texto);
  }
  const servidor = criarServidor({ dist: path.join(pasta, 'dist'), base: '/s' });
  await new Promise(ok => servidor.listen(0, '127.0.0.1', ok));
  t.after(() => servidor.close());
  const pede = caminho =>
    new Promise((ok, falha) => {
      request({ host: '127.0.0.1', port: servidor.address().port, path: caminho, agent: false }, res => {
        let corpo = '';
        res
          .on('data', x => (corpo += x))
          .on('end', () => ok({ codigo: res.statusCode, corpo, para: res.headers.location }));
      })
        .on('error', falha)
        .end();
    });
  assert.equal((await pede('/s/sobre/')).corpo, 'sobre');
  assert.equal((await pede('/')).para, '/s/');
  assert.equal((await pede('/s/sobre?a=1')).para, '/s/sobre/?a=1');
  assert.deepEqual([(await pede('/s/x')).codigo, (await pede('/s/x')).corpo], [404, 'nada aqui']);
  assert.equal((await pede('/outro/')).codigo, 404);
  for (const caminho of ['/s/..%2fsegredo.txt', '/s/%2e%2e%2fsegredo.txt', '/s/..%2fdist-outra%2fx.txt']) {
    const r = await pede(caminho);
    assert.ok(!r.corpo.includes('segredo') && r.codigo !== 200, caminho);
  }
});
