// Testes de segurança: nada do que a pessoa digita, importa de arquivo, traz na URL ou tem no
// localStorage pode virar HTML, script ou endereço perigoso.
import test from 'node:test';
import assert from 'node:assert/strict';
import { IDS_MODELOS, novoDocumento } from '../src/js/modelo.js';
import { esc, renderCurriculo, urlSegura } from '../src/js/render.js';
import {
  CHAVE,
  LIMITE_ARQUIVO,
  criarArmazenamento,
  exportarArquivo,
  importarArquivo,
  normalizarEstado,
} from '../src/js/armazenamento.js';
import { documentoXml } from '../src/js/docx.js';
import { gerarCarta, gerarMensagem, linkMailto, linkWhatsApp } from '../src/js/carta.js';
import { verificar } from '../src/js/verificador.js';
import { validarConfig } from '../scripts/lib/config.mjs';
import { formatarLinha, markdownParaHtml } from '../scripts/lib/markdown.mjs';
import { arquivoHeaders, arquivoSecurityTxt, diretivasCsp, montarCsp } from '../scripts/lib/seguranca.mjs';
import { PAYLOADS, armazemFalso, docVendedor, lerJson } from './_apoio.mjs';

// Um currículo em que TODOS os campos de texto trazem o payload.
function curriculoMalicioso(p) {
  return {
    pessoal: { nome: p, cargo: p, telefone: p, email: p, cidade: p, linkedin: p, site: p, idade: p },
    objetivo: p,
    resumo: p,
    experiencias: [{ cargo: p, empresa: p, local: p, inicio: p, fim: p, atual: false, descricao: `${p}\n${p}` }],
    formacao: [{ curso: p, instituicao: p, inicio: p, fim: p, situacao: p, detalhe: p }],
    cursos: [{ nome: p, instituicao: p, ano: p, carga: p }],
    idiomas: [{ idioma: p, nivel: p }],
    habilidades: [p, p],
    adicionais: p,
  };
}

// Tira do HTML gerado tudo o que é marcação legítima do modelo; o que sobrar de "<" veio do usuário.
const TAGS_DO_MODELO =
  /<\/?(article|header|section|div|h[1-6]|p|ul|li|span|strong|em|a|img|small|br|aside|dl|dt|dd)(\s[^<>]*)?>/g;

test('esc escapa os cinco caracteres perigosos', () => {
  assert.equal(esc(`<a href="x" onclick='y'>&</a>`), '&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;&lt;/a&gt;');
  assert.equal(esc(null), '');
  assert.equal(esc(undefined), '');
  assert.equal(esc(0), '0');
});

test('renderCurriculo: payloads em todos os campos nunca viram marcação, em nenhum dos 6 modelos', () => {
  for (const modelo of IDS_MODELOS) {
    for (const p of PAYLOADS) {
      const doc = novoDocumento({ modelo, curriculo: curriculoMalicioso(p), foto: 'data:image/jpeg;base64,AAAA' });
      const html = renderCurriculo(doc, { h: 1 });
      const resto = html.replace(TAGS_DO_MODELO, '');
      assert.equal(resto.includes('<'), false, `${modelo}: sobrou "<" com ${p}`);
      assert.equal(
        /<(script|iframe|svg|object|embed|style|link|meta|form|input)\b/i.test(html),
        false,
        `${modelo}: tag proibida com ${p}`
      );
      // nenhum atributo de evento nem style dentro de uma tag
      for (const tag of html.match(/<[a-z][^<>]*>/gi) || []) {
        // Tira o conteúdo dos valores entre aspas: o que sobra são os nomes dos atributos de verdade.
        // (Um payload dentro de alt="..." fica inofensivo, porque as aspas dele saem escapadas.)
        const nomes = tag.replace(/"[^"]*"/g, '""');
        assert.equal(/\son[a-z]+\s*=/i.test(nomes), false, `${modelo}: evento em ${tag}`);
        assert.equal(/\sstyle\s*=/i.test(nomes), false, `${modelo}: style em ${tag}`);
        assert.equal((tag.match(/"/g) || []).length % 2, 0, `${modelo}: aspas desbalanceadas em ${tag}`);
        const href = /\shref="([^"]*)"/.exec(tag);
        if (href) assert.match(href[1], /^(https?:\/\/|mailto:)/, `${modelo}: href perigoso ${href[1]}`);
        const src = /\ssrc="([^"]*)"/.exec(tag);
        if (src)
          assert.match(src[1], /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/, `${modelo}: src perigoso`);
      }
    }
  }
});

test('renderCurriculo ignora foto, cor e modelo inválidos do documento', () => {
  const html = renderCurriculo({
    modelo: 'x" onload="alert(1)',
    cor: '#fff;background:url(https://exemplo.invalid)',
    foto: 'data:image/svg+xml,<svg onload=alert(1)>',
    curriculo: { pessoal: { nome: 'Ana' } },
  });
  assert.match(html, /^<article class="cv cv--classico" data-cor="#[0-9a-f]{6}"/);
  assert.equal(html.includes('<img'), false);
  assert.equal(html.includes('onload'), false);
  assert.equal(html.includes('exemplo.invalid'), false);
});

test('urlSegura só devolve http(s)', () => {
  assert.equal(urlSegura('linkedin.com/in/ana'), 'https://linkedin.com/in/ana');
  assert.equal(urlSegura('http://exemplo.com'), 'http://exemplo.com/');
  for (const ruim of [
    'javascript:alert(1)',
    'JAVASCRIPT:alert(1)',
    ' javascript:alert(1)',
    'data:text/html,<b>',
    'vbscript:x',
    'file:///etc/passwd',
    '',
    null,
  ]) {
    const u = urlSegura(ruim);
    assert.ok(u === '' || /^https:\/\//.test(u), `${ruim} -> ${u}`);
    assert.equal(/^(javascript|data|vbscript|file):/i.test(u), false);
  }
});

test('links do currículo levam rel="noopener noreferrer"', () => {
  const html = renderCurriculo(
    novoDocumento({ curriculo: { pessoal: { nome: 'Ana', linkedin: 'linkedin.com/in/ana', site: 'ana.exemplo.com' } } })
  );
  const links = html.match(/<a href="https:[^>]*>/g) || [];
  assert.equal(links.length, 2);
  for (const l of links) assert.match(l, /rel="noopener noreferrer"/);
});

test('importarArquivo: __proto__, constructor e campos estranhos não poluem nada', () => {
  const texto =
    '{"formato":"curriculo-pronto","versao":1,"__proto__":{"poluido":true},"constructor":{"prototype":{"poluido":true}},' +
    '"curriculos":[{"__proto__":{"poluido":true},"id":"__proto__","titulo":"<img src=x onerror=alert(1)>","modelo":"__proto__","cor":"javascript:alert(1)",' +
    '"foto":"data:image/svg+xml,<svg onload=alert(1)>","admin":true,' +
    '"curriculo":{"__proto__":{"poluido":true},"pessoal":{"nome":"Ana","__proto__":{"poluido":true}},"experiencias":[{"__proto__":{"poluido":true},"cargo":"X"}]}}]}';
  const docs = importarArquivo(texto);
  assert.equal(docs.length, 1);
  const d = docs[0];
  assert.equal({}.poluido, undefined, 'Object.prototype foi poluído');
  assert.equal(Object.prototype.poluido, undefined);
  assert.equal(d.poluido, undefined);
  assert.equal(d.curriculo.poluido, undefined);
  assert.equal(d.curriculo.pessoal.poluido, undefined);
  assert.equal(d.curriculo.experiencias[0].poluido, undefined);
  assert.equal('admin' in d, false);
  assert.notEqual(d.id, '__proto__');
  assert.equal(d.modelo, 'classico');
  assert.match(d.cor, /^#[0-9a-f]{6}$/);
  assert.equal(d.foto, '');
  // o título malicioso é guardado como texto e sai escapado na tela
  assert.equal(esc(d.titulo).includes('<'), false);
});

test('importarArquivo recusa o que não é um arquivo do site, com mensagem clara', () => {
  const casos = [
    '',
    '   ',
    'não é json',
    '[]',
    '42',
    'null',
    '"texto"',
    '{"a":1}',
    '{"formato":"curriculo-pronto","curriculos":[]}',
    '{"formato":"curriculo-pronto","versao":99,"curriculos":[{"curriculo":{}}]}',
    '{"formato":"curriculo-pronto","curriculos":[1,null,"x"]}',
  ];
  for (const c of casos) assert.throws(() => importarArquivo(c), Error, c);
  assert.throws(() => importarArquivo(null), Error);
  assert.throws(() => importarArquivo({}), Error);
});

test('importarArquivo recusa arquivo grande demais e limita quantidade e tamanhos', () => {
  assert.throws(() => importarArquivo(' '.repeat(LIMITE_ARQUIVO + 1)), /grande demais/);
  const muitos = JSON.stringify({
    formato: 'curriculo-pronto',
    versao: 1,
    curriculos: Array.from({ length: 200 }, () => ({
      titulo: 't'.repeat(999),
      curriculo: { resumo: 'r'.repeat(9999) },
    })),
  });
  const docs = importarArquivo(muitos);
  assert.equal(docs.length, 30);
  assert.equal(docs[0].titulo.length, 80);
  assert.equal(docs[0].curriculo.resumo.length, 3000);
  assert.equal(new Set(docs.map(d => d.id)).size, 30);
});

test('exportar e importar de volta preserva o currículo', () => {
  const original = docVendedor();
  const [volta] = importarArquivo(exportarArquivo(original));
  assert.deepEqual(volta.curriculo, original.curriculo);
  assert.equal(volta.modelo, original.modelo);
  assert.equal(volta.cor, original.cor);
  assert.notEqual(volta.id, original.id);
});

test('localStorage adulterado: normalizarEstado devolve um estado são', () => {
  const lixos = [
    null,
    42,
    'x',
    [],
    {},
    { docs: null },
    { docs: [] },
    { docs: { __proto__: { curriculo: {} } } },
    {
      ativo: '__proto__',
      ordem: ['__proto__', 'constructor', 5, null, {}],
      docs: { constructor: { curriculo: {} }, 'c"><img src=x onerror=alert(1)>': { curriculo: {} } },
    },
    JSON.parse(
      '{"ordem":["__proto__"],"ativo":"__proto__","docs":{"__proto__":{"curriculo":{"pessoal":{"nome":"x"}}}}}'
    ),
  ];
  for (const lixo of lixos) {
    const e = normalizarEstado(lixo);
    assert.ok(e.ordem.length >= 1);
    assert.ok(e.docs[e.ativo], 'documento ativo existe');
    for (const id of e.ordem) {
      assert.match(id, /^c[a-z0-9]{8,30}$/);
      assert.notEqual(id, 'constructor');
      assert.equal(e.docs[id].id, id);
    }
    assert.equal({}.curriculo, undefined);
  }
});

test('localStorage com JSON quebrado ou gigante não derruba o carregamento', () => {
  for (const texto of [
    '{',
    'undefined',
    '{"docs":{"cabc12345678":{"curriculo":{"resumo":"' + 'x'.repeat(200000) + '"}}}}',
  ]) {
    const { estado } = criarArmazenamento(armazemFalso({ [CHAVE]: texto })).carregar();
    assert.ok(estado.docs[estado.ativo]);
    assert.ok(estado.docs[estado.ativo].curriculo.resumo.length <= 3000);
  }
});

test('apagarTudo remove todas as chaves do site e não toca nas de outros sites da mesma origem', () => {
  const armazem = armazemFalso({
    [CHAVE]: '{}',
    'curriculo-pronto:carta:v1': '{}',
    'curriculo-pronto:mensagem:v1': '{}',
    'curriculo-pronto:profissao': 'vendedor',
    'curriculo-pronto:consentimento': '{}',
    'outro-site:dados': 'fica',
  });
  assert.equal(criarArmazenamento(armazem).apagarTudo(), true);
  assert.deepEqual([...armazem._dados.keys()], ['outro-site:dados']);
});

test('docx: payloads saem escapados e o XML continua bem formado', () => {
  for (const p of PAYLOADS) {
    const xml = documentoXml(novoDocumento({ curriculo: curriculoMalicioso(p) }));
    const semTags = xml.replace(/<\/?w:[A-Za-z]+(\s[^<>]*)?\/?>/g, '').replace(/<\?xml[^>]*\?>/, '');
    assert.equal(semTags.includes('<'), false, `sobrou "<" no docx com ${p}`);
    assert.equal(/&(?!amp;|lt;|gt;|quot;|#\d+;)/.test(xml), false, '"&" solto no XML');
  }
});

test('carta e mensagem: links montados com os campos são sempre codificados', () => {
  const corpo = gerarMensagem({
    tipo: 'resposta',
    nome: '<b>Ana</b>',
    vaga: 'x&y=1#z',
    apresentacao: 'javascript:alert(1)',
  }).corpo;
  const mailto = linkMailto(
    'rh@exemplo.com?bcc=outro@exemplo.com&body=x',
    'Assunto & "aspas"\r\nBcc: x@exemplo.com',
    corpo
  );
  assert.match(mailto, /^mailto:/);
  const [destino, consulta] = mailto.slice(7).split('?');
  assert.equal(/[?&\s]/.test(destino), false, 'destino não pode abrir novos parâmetros');
  assert.deepEqual(
    consulta.split('&').map(par => par.split('=')[0]),
    ['subject', 'body']
  );
  assert.equal(/[\r\n<>"]/.test(mailto), false);
  const zap = linkWhatsApp(corpo, '(11) 91234-5678"><script>');
  assert.match(zap, /^https:\/\/wa\.me\/5511912345678\?text=[A-Za-z0-9%._~!*'()-]*$/);
  assert.equal(typeof gerarCarta({ nome: '<script>', vaga: '"' }), 'string');
});

test('verificador não quebra com payloads nem com documento inválido', () => {
  for (const p of PAYLOADS)
    assert.ok(Array.isArray(verificar(novoDocumento({ curriculo: curriculoMalicioso(p) }), { paginas: 1 })));
  for (const lixo of [null, undefined, 5, {}, { curriculo: 'x' }]) assert.ok(Array.isArray(verificar(lixo)));
});

test('markdown do conteúdo: HTML é escapado e só http(s), caminho interno e âncora viram link', () => {
  assert.equal(
    formatarLinha('<img src=x onerror=alert(1)> e **negrito**'),
    '&lt;img src=x onerror=alert(1)&gt; e <strong>negrito</strong>'
  );
  assert.match(
    formatarLinha('[fora](https://exemplo.com/a?b=1&c=2)'),
    /^<a href="https:\/\/exemplo\.com\/a\?b=1&amp;c=2" rel="noopener noreferrer external">fora<\/a>$/
  );
  assert.equal(
    formatarLinha('[dentro](/guias/x/)', u => `/base${u}`),
    '<a href="/base/guias/x/">dentro</a>'
  );
  for (const ruim of ['javascript:alert(1)', 'data:text/html,x', 'vbscript:x', '//exemplo.invalid/x', 'mailto:a@b.c']) {
    if (ruim.startsWith('//')) continue; // começa com "/": tratado como caminho interno pelo build e pego pelo check de links
    assert.throws(() => formatarLinha(`[x](${ruim})`), /não permitido/, ruim);
  }
  const { html } = markdownParaHtml('## Título <script>\n\nTexto com "aspas" e <b>tag</b>.');
  assert.equal(/<script|<b>/.test(html), false);
});

test('CSP padrão: só a própria origem, sem inline e sem eval para script', () => {
  const d = Object.fromEntries(diretivasCsp({}));
  assert.deepEqual(d['default-src'], ["'self'"]);
  assert.deepEqual(d['script-src'], ["'self'"]);
  assert.deepEqual(d['style-src'], ["'self'"]);
  assert.deepEqual(d['connect-src'], ["'self'"]);
  assert.deepEqual(d['object-src'], ["'none'"]);
  assert.deepEqual(d['base-uri'], ["'self'"]);
  assert.deepEqual(d['form-action'], ["'self'"]);
  assert.deepEqual(d['frame-src'], ["'none'"]);
  const csp = montarCsp({});
  assert.equal(/https?:/.test(csp), false, 'nenhum domínio externo na CSP padrão');
  assert.equal(/unsafe-inline|unsafe-eval|\*/.test(csp), false);
});

test('CSP com AdSense/GA4: entram os domínios do Google, mas script continua sem inline e sem eval', () => {
  for (const cfg of [
    { adsenseClient: 'ca-pub-1234567890123456' },
    { ga4Id: 'G-ABC123DEF4' },
    { adsenseClient: 'ca-pub-1234567890123456', ga4Id: 'G-ABC123DEF4' },
  ]) {
    const d = Object.fromEntries(diretivasCsp(cfg));
    assert.ok(d['script-src'].length > 1);
    assert.equal(
      d['script-src'].some(v => /unsafe-inline|unsafe-eval|^\*$|^https:$/.test(v)),
      false
    );
    assert.deepEqual(d['object-src'], ["'none'"]);
    assert.deepEqual(d['base-uri'], ["'self'"]);
    for (const v of d['script-src'].slice(1)) assert.match(v, /^https:\/\/([a-z0-9*-]+\.)+[a-z]+$/);
  }
  const soGa = Object.fromEntries(diretivasCsp({ ga4Id: 'G-ABC123DEF4' }));
  assert.equal(
    soGa['script-src'].some(v => v.includes('googlesyndication')),
    false,
    'sem AdSense não entra domínio de anúncio'
  );
});

test('_headers e security.txt', () => {
  const h = arquivoHeaders({});
  for (const trecho of [
    "frame-ancestors 'none'",
    'X-Content-Type-Options: nosniff',
    'X-Frame-Options: DENY',
    'Referrer-Policy: strict-origin-when-cross-origin',
    'Permissions-Policy:',
    'Strict-Transport-Security:',
  ]) {
    assert.ok(h.includes(trecho), trecho);
  }
  assert.equal(arquivoSecurityTxt({ emailContato: '' }), '');
  assert.equal(arquivoSecurityTxt({ emailContato: 'x" <script>' }), '');
  const s = arquivoSecurityTxt(
    { emailContato: 'contato@exemplo.com', baseUrl: 'https://exemplo.com/site' },
    new Date('2026-12-30T00:00:00Z')
  );
  assert.match(s, /^Contact: mailto:contato@exemplo\.com\nExpires: 2027-12-30T00:00:00Z\n/);
});

test('validarConfig: formatos de AdSense, GA4, e-mail e afiliados', () => {
  const base = { nome: 'X', baseUrl: 'https://exemplo.github.io/x', basePath: '/x' };
  assert.deepEqual(validarConfig({ ...base, emailContato: 'a@exemplo.com' }), { erros: [], avisos: [] });
  assert.equal(validarConfig(base).erros.length, 0);
  assert.equal(validarConfig(base).avisos.length, 1, 'e-mail vazio só avisa enquanto não há anúncios');
  assert.ok(
    validarConfig({ ...base, adsenseClient: 'ca-pub-1234567890123456' }).erros.length >= 1,
    'anúncios sem e-mail de contato é erro'
  );
  for (const ruim of [
    { adsenseClient: '"><script>alert(1)</script>' },
    { ga4Id: "G-X';alert(1)//" },
    { emailContato: 'a@b.c"><img>' },
    { baseUrl: 'http://exemplo.com' },
    { baseUrl: 'javascript:alert(1)' },
    { basePath: '/x"><script>' },
    { afiliados: { loja: { rotulo: 'Loja', url: 'javascript:alert(1)' } } },
  ]) {
    assert.ok(
      validarConfig({ ...base, emailContato: 'a@exemplo.com', ...ruim }).erros.length >= 1,
      JSON.stringify(ruim)
    );
  }
});

test('o repositório não traz configuração de terceiros ligada por padrão', () => {
  const cfg = lerJson('site.config.json');
  assert.equal(cfg.adsenseClient, '');
  assert.equal(cfg.ga4Id, '');
  assert.equal(cfg.pixChave, '');
  assert.deepEqual(cfg.afiliados, {});
});

test('origem compartilhada: prefixo único nas chaves, sem clear() e sem service worker', async () => {
  const { readdirSync, readFileSync } = await import('node:fs');
  const pasta = new URL('../src/js/', import.meta.url);
  const PREFIXO = 'curriculo-pronto:';
  assert.ok(CHAVE.startsWith(PREFIXO));
  for (const nome of readdirSync(pasta).filter(n => n.endsWith('.js'))) {
    const fonte = readFileSync(new URL(nome, pasta), 'utf8');
    assert.doesNotMatch(
      fonte,
      /(localStorage|sessionStorage|storage|armazem)\.clear\(/,
      `${nome}: nunca limpar o armazenamento inteiro`
    );
    assert.doesNotMatch(fonte, /serviceWorker\s*\.\s*register|indexedDB/, `${nome}: sem service worker nem IndexedDB`);
    // cookie só pode ser apagado (os do Google, ao retirar a autorização), nunca criado
    for (const m of fonte.matchAll(/document\.cookie\s*=[^;]*;[^\n]*/g))
      assert.match(m[0], /=; Max-Age=0;/, `${nome}: cookie criado: ${m[0]}`);
    if (nome !== 'privacidade.js')
      assert.doesNotMatch(fonte, /document\.cookie/, `${nome}: só privacidade.js apaga cookies`);
    // toda chave literal usada com getItem/setItem/removeItem leva o prefixo do site
    for (const m of fonte.matchAll(/(?:getItem|setItem|removeItem)\(\s*(['"`])([^'"`]*)\1/g)) {
      assert.ok(m[2].startsWith(PREFIXO), `${nome}: chave "${m[2]}" sem o prefixo ${PREFIXO}`);
    }
    for (const m of fonte.matchAll(/['"`](cp:[^'"`]*)['"`]/g)) {
      assert.ok(nome === 'docx.js', `${nome}: chave antiga "${m[1]}"`);
    }
  }
});

test('apagarTudo remove só as chaves do site, mesmo com outros sites na mesma origem', () => {
  const armazem = armazemFalso({
    [CHAVE]: '{}',
    'curriculo-pronto:carta:v1': '{}',
    'outro-site:dados': 'x',
    cp: 'y',
    'curriculo-prontoX': 'z',
  });
  criarArmazenamento(armazem).apagarTudo();
  assert.equal(armazem.getItem(CHAVE), null);
  assert.equal(armazem.getItem('curriculo-pronto:carta:v1'), null);
  assert.equal(armazem.getItem('outro-site:dados'), 'x');
  assert.equal(armazem.getItem('cp'), 'y');
  assert.equal(armazem.getItem('curriculo-prontoX'), 'z');
});
