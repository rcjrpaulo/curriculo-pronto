// Teste de ponta a ponta com o Chrome instalado na máquina (puppeteer-core), uma instância só.
// Sobe o próprio servidor com dist/ sob o basePath, usa o site como uma pessoa usaria e confere:
//   - nenhuma requisição sai da origem do site (LGPD: nada vai para terceiros por padrão);
//   - nenhum erro de console nem violação da Content-Security-Policy;
//   - preencher, trocar de modelo, recarregar (salvou?), PDF com texto de verdade, Word, .json;
//   - arquivo importado malicioso, localStorage adulterado e parâmetros de URL hostis;
//   - apagar dados, janela de preferências e, numa variante com anúncios, o consentimento opt-in.
// Uso: npm run build && npm run e2e      (PORTA=8103 por padrão; CP_TMP muda a pasta temporária)
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { caminhoDoChrome } from './lib/chrome.mjs';
import { lerPdf, contarPaginas } from './lib/pdf.mjs';
import { criarServidor } from './servir.mjs';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(await readFile(path.join(raiz, 'site.config.json'), 'utf8'));
const basePath = String(cfg.basePath || '').replace(/\/$/, '');
const porta = Number(process.env.PORTA || 8103);
const origem = `http://localhost:${porta}`;
const base = origem + basePath;
const tmp = mkdtempSync(path.join(process.env.CP_TMP || os.tmpdir(), 'cp-e2e-'));
const pastaDownloads = path.join(tmp, 'downloads');
const pastaPdf = process.env.CP_SAIDA || path.join(tmp, 'pdf');
for (const p of [pastaDownloads, pastaPdf]) execFileSync('mkdir', ['-p', p]);

const CELULAR = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const DESKTOP = { width: 1280, height: 900, deviceScaleFactor: 1 };
const espera = ms => new Promise(r => setTimeout(r, ms));

// ---------- pequeno executor de passos ----------
let feitos = 0;
const falhas = [];
function ok(condicao, mensagem) {
  if (!condicao) throw new Error(mensagem);
}
async function passo(nome, fn) {
  try {
    await fn();
    feitos++;
    console.log(`  ok  ${nome}`);
  } catch (e) {
    falhas.push(`${nome}: ${e.message}`);
    console.log(`FALHA ${nome}\n      ${e.message}`);
  }
}

// ---------- vigia de rede e de console ----------
const rede = { total: 0, externas: [], esperadas: [] };
const consoleErros = [];
async function vigiar(pagina, { origemPermitida = origem, terceirosEsperados = null } = {}) {
  await pagina.setRequestInterception(true);
  pagina.on('request', req => {
    const url = req.url();
    rede.total++;
    if (/^(data|blob|about):/.test(url) || url.startsWith(origemPermitida + '/')) return req.continue();
    // Tudo o que sairia da origem é barrado aqui e contado como falha, a não ser na variante
    // com anúncios, depois do consentimento, em que a tentativa é o comportamento esperado.
    if (terceirosEsperados && terceirosEsperados.ativo) rede.esperadas.push(url);
    else rede.externas.push(`${url} (pedido por ${pagina.url()})`);
    return req.abort();
  });
  pagina.on('console', m => {
    if (m.type() !== 'error') return;
    if (terceirosEsperados && terceirosEsperados.ativo && /ERR_FAILED|Failed to load resource/.test(m.text())) return;
    consoleErros.push(`${m.text()} (em ${pagina.url()})`);
  });
  pagina.on('pageerror', e => consoleErros.push(`${e.message} (em ${pagina.url()})`));
}

async function abrirEditor(pagina, consulta = '') {
  await pagina.goto(`${base}/criar-curriculo/${consulta}`, { waitUntil: 'networkidle0' });
  await pagina.waitForSelector('html[data-editor-pronto="1"]');
}
async function abrirSecao(pagina, id) {
  const botao = `[data-acao="abrir-secao"][data-secao="${id}"]:not([data-rolar])`;
  await pagina.waitForSelector(botao);
  if ((await pagina.$eval(botao, b => b.getAttribute('aria-expanded'))) !== 'true') {
    await pagina.$eval(botao, b => b.click());
  }
  await pagina.waitForSelector(`${botao}[aria-expanded="true"]`);
}
async function digitar(pagina, caminho, valor) {
  const seletor = `[data-caminho="${caminho}"]`;
  await pagina.waitForSelector(seletor, { visible: true });
  await pagina.$eval(seletor, c => c.scrollIntoView({ block: 'center' }));
  await pagina.type(seletor, valor);
}
const clicar = (pagina, seletor) =>
  pagina.evaluate(s => {
    const alvo = [...document.querySelectorAll(s)].find(e => e.offsetParent !== null) || document.querySelector(s);
    if (!alvo) throw new Error(`não achei ${s}`);
    alvo.click();
  }, seletor);
const guardado = pagina => pagina.evaluate(() => window.localStorage.getItem('curriculo-pronto:curriculos:v1') || '');
const semTransbordo = pagina => pagina.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
async function gerarPdf(pagina, arquivo) {
  // O botão "Baixar PDF" abre a impressão do navegador. Aqui a janela de impressão é trocada por
  // um marcador e o PDF sai pelo mesmo motor de impressão do Chrome (o do --print-to-pdf).
  await pagina.evaluate(() => {
    window.__imprimiu = false;
    window.print = () => {
      window.__imprimiu = true;
    };
  });
  await clicar(pagina, '[data-acao="baixar-pdf"]');
  await pagina.waitForFunction(() => window.__imprimiu === true);
  await pagina.pdf({ path: arquivo, preferCSSPageSize: true, printBackground: true });
  return arquivo;
}
async function esperarArquivo(sufixo, jaVistos) {
  for (let i = 0; i < 100; i++) {
    const novo = readdirSync(pastaDownloads).find(n => n.endsWith(sufixo) && !jaVistos.has(n));
    if (novo) {
      await espera(150);
      return path.join(pastaDownloads, novo);
    }
    await espera(100);
  }
  throw new Error(`o arquivo ${sufixo} não foi baixado`);
}

const PESSOA = {
  nome: 'Marina Teste Figueiredo',
  cargo: 'Auxiliar administrativo',
  email: 'marina.figueiredo@exemplo.com.br',
  cidade: 'Campinas, SP',
  objetivo: 'Atuar como auxiliar administrativo, com foco em organização de documentos e atendimento.',
  empresa: 'Papelaria Aurora Fictícia',
  funcao: 'Atendente de loja',
  tarefa: 'Atendi cerca de 60 clientes por dia e organizei o estoque.',
  curso: 'Ensino Médio completo',
  escola: 'Escola Estadual Exemplo',
  habilidade: 'Pacote Office',
};

const servidor = criarServidor();
await new Promise((resolve, reject) => {
  servidor.once('error', e => reject(new Error(`não consegui abrir a porta ${porta}: ${e.message}`)));
  servidor.listen(porta, '127.0.0.1', resolve);
});
let servidorAds = null;
const navegador = await puppeteer.launch({
  executablePath: caminhoDoChrome(),
  headless: true,
  userDataDir: path.join(tmp, 'perfil'),
  // CP_SEM_SANDBOX=1 para ambientes (contêiner, CI) em que o Chrome não consegue criar a própria sandbox.
  args: ['--disable-gpu', ...(process.env.CP_SEM_SANDBOX === '1' ? ['--no-sandbox'] : [])],
});

try {
  const pagina = await navegador.newPage();
  await vigiar(pagina);
  const cdp = await pagina.createCDPSession();
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: pastaDownloads });

  console.log('\nCelular (390x844)');
  await pagina.setViewport(CELULAR);

  await passo('home abre e "Criar meu currículo" leva ao editor em um toque', async () => {
    await pagina.goto(`${base}/`, { waitUntil: 'networkidle0' });
    ok(await semTransbordo(pagina), 'a home tem rolagem horizontal no celular');
    const destino = await pagina.evaluate(() => {
      const a = [...document.querySelectorAll('main a')].find(e => /Criar meu currículo/i.test(e.textContent));
      return a ? a.getAttribute('href') : null;
    });
    ok(destino && destino.includes('/criar-curriculo/'), `botão principal aponta para ${destino}`);
    await Promise.all([
      pagina.waitForNavigation({ waitUntil: 'networkidle0' }),
      pagina.evaluate(h => document.querySelector(`main a[href="${h}"]`).click(), destino),
    ]);
    await pagina.waitForSelector('html[data-editor-pronto="1"]');
    ok(await semTransbordo(pagina), 'o editor tem rolagem horizontal no celular');
  });

  await passo('preenche dados pessoais, objetivo, experiência, formação e habilidade', async () => {
    await abrirSecao(pagina, 'pessoal');
    await digitar(pagina, 'pessoal.nome', PESSOA.nome);
    await digitar(pagina, 'pessoal.cargo', PESSOA.cargo);
    await digitar(pagina, 'pessoal.telefone', '19987654321');
    await digitar(pagina, 'pessoal.email', PESSOA.email);
    await digitar(pagina, 'pessoal.cidade', PESSOA.cidade);
    const telefone = await pagina.$eval('[data-caminho="pessoal.telefone"]', c => c.value);
    ok(telefone === '(19) 98765-4321', `máscara de telefone deu "${telefone}"`);

    await abrirSecao(pagina, 'objetivo');
    await digitar(pagina, 'objetivo', PESSOA.objetivo);

    await abrirSecao(pagina, 'experiencias');
    await clicar(pagina, '[data-acao="adicionar"][data-lista="experiencias"]');
    await digitar(pagina, 'experiencias.0.cargo', PESSOA.funcao);
    await digitar(pagina, 'experiencias.0.empresa', PESSOA.empresa);
    await digitar(pagina, 'experiencias.0.inicio', '032022');
    await digitar(pagina, 'experiencias.0.fim', '082024');
    await digitar(pagina, 'experiencias.0.descricao', PESSOA.tarefa);
    const inicio = await pagina.$eval('[data-caminho="experiencias.0.inicio"]', c => c.value);
    ok(inicio === '03/2022', `máscara de data deu "${inicio}"`);

    await abrirSecao(pagina, 'formacao');
    await clicar(pagina, '[data-acao="adicionar"][data-lista="formacao"]');
    await digitar(pagina, 'formacao.0.curso', PESSOA.curso);
    await digitar(pagina, 'formacao.0.instituicao', PESSOA.escola);
    await digitar(pagina, 'formacao.0.fim', '2021');

    await abrirSecao(pagina, 'habilidades');
    await pagina.waitForSelector('#nova-habilidade', { visible: true });
    await pagina.type('#nova-habilidade', PESSOA.habilidade);
    await clicar(pagina, '[data-acao="hab-adicionar"]');
    await pagina.waitForFunction(
      h => (window.localStorage.getItem('curriculo-pronto:curriculos:v1') || '').includes(h),
      {},
      PESSOA.habilidade
    );
  });

  await passo('aba "Ver currículo" mostra a folha com os dados', async () => {
    await clicar(pagina, '[data-aba-botao="previa"]');
    await pagina.waitForSelector('#folha .cv', { visible: true });
    const texto = await pagina.$eval('#folha .cv', e => e.textContent);
    for (const trecho of [PESSOA.nome, PESSOA.empresa, PESSOA.escola, PESSOA.habilidade])
      ok(texto.includes(trecho), `a prévia não mostra "${trecho}"`);
    const largura = await pagina.$eval('#folha', e => e.getBoundingClientRect().width);
    ok(largura > 250 && largura <= 390, `folha com ${largura}px no celular`);
    ok(await semTransbordo(pagina), 'a aba da prévia tem rolagem horizontal');
  });

  await passo('troca de modelo e de cor', async () => {
    await clicar(pagina, '[data-acao="modelo"][data-modelo="moderno"]');
    await pagina.waitForSelector('#folha .cv.cv--moderno');
    const cores = await pagina.$$eval('[data-acao="cor"]', bs => bs.map(b => b.dataset.cor));
    ok(cores.length >= 5, 'menos de 5 cores para escolher');
    await clicar(pagina, `[data-acao="cor"][data-cor="${cores[2]}"]`);
    await pagina.waitForFunction(c => document.querySelector('#folha .cv').dataset.cor === c, {}, cores[2]);
    await pagina.waitForFunction(() =>
      /"modelo":"moderno"/.test(window.localStorage.getItem('curriculo-pronto:curriculos:v1') || '')
    );
  });

  await passo('recarrega a página e está tudo salvo', async () => {
    await pagina.reload({ waitUntil: 'networkidle0' });
    await pagina.waitForSelector('html[data-editor-pronto="1"]');
    const nome = await pagina.$eval('[data-caminho="pessoal.nome"]', c => c.value);
    ok(nome === PESSOA.nome, `depois de recarregar o nome é "${nome}"`);
    ok(await pagina.$('#folha .cv.cv--moderno'), 'o modelo escolhido não foi guardado');
    const texto = await pagina.$eval('#folha .cv', e => e.textContent);
    ok(
      texto.includes(PESSOA.empresa) && texto.includes(PESSOA.tarefa),
      'a experiência não voltou depois de recarregar'
    );
  });

  await passo('verificador lista melhorias objetivas', async () => {
    await clicar(pagina, '[data-aba-botao="verificar"]');
    await pagina.waitForSelector('#lista-avisos', { visible: true });
    const resumo = await pagina.$eval('#resumo-avisos', e => e.textContent.trim());
    ok(resumo.length > 10, 'o verificador não escreveu o resumo');
    ok(!/nota|pontuação|score/i.test(resumo), `o verificador não deve dar nota: "${resumo}"`);
  });

  let pdfDoFluxo = null;
  await passo('PDF pelo botão "Baixar PDF": texto de verdade, na ordem certa, em 1 página A4', async () => {
    pdfDoFluxo = await gerarPdf(pagina, path.join(pastaPdf, 'fluxo-moderno.pdf'));
    const pdf = lerPdf(pdfDoFluxo);
    ok(pdf, 'sem pdftotext nem PDFKit para ler o PDF');
    const t = pdf.texto.replace(/\s+/g, ' ');
    for (const trecho of [
      PESSOA.nome,
      PESSOA.email,
      '(19) 98765-4321',
      PESSOA.empresa,
      PESSOA.tarefa,
      PESSOA.escola,
      PESSOA.habilidade,
    ]) {
      ok(t.includes(trecho), `o PDF não tem o texto "${trecho}" (${pdf.ferramenta})`);
    }
    ok(
      t.indexOf(PESSOA.nome) < t.indexOf(PESSOA.empresa) && t.indexOf(PESSOA.empresa) < t.indexOf(PESSOA.escola),
      'ordem de leitura do PDF: nome, experiência, formação'
    );
    ok(pdf.paginas === 1, `o PDF saiu com ${pdf.paginas} páginas`);
    const caixa = /\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)/.exec(readFileSync(pdfDoFluxo).toString('latin1'));
    ok(
      caixa && Math.abs(Number(caixa[1]) - 595) < 2 && Math.abs(Number(caixa[2]) - 842) < 2,
      `página fora do A4: ${caixa && caixa.slice(1).join('x')}`
    );
  });

  await passo('baixa o Word (.docx) com o texto dentro', async () => {
    const antes = new Set(readdirSync(pastaDownloads));
    await clicar(pagina, '[data-aba-botao="previa"]');
    await clicar(pagina, '[data-acao="baixar-docx"]');
    const arquivo = await esperarArquivo('.docx', antes);
    const bytes = readFileSync(arquivo);
    ok(bytes.subarray(0, 2).toString('latin1') === 'PK', 'o .docx não é um zip');
    ok(
      bytes.includes(Buffer.from(PESSOA.nome, 'utf8')) && bytes.includes(Buffer.from('word/document.xml')),
      'o .docx não tem o nome ou o document.xml'
    );
    execFileSync('unzip', ['-tq', arquivo], { stdio: 'ignore' });
  });

  let exportado = null;
  await passo('exporta o currículo em .json', async () => {
    const antes = new Set(readdirSync(pastaDownloads));
    await clicar(pagina, '[data-acao="abrir-curriculos"]');
    await pagina.waitForSelector('#dlg-curriculos[open]');
    await clicar(pagina, '[data-acao="doc-exportar"]');
    exportado = JSON.parse(readFileSync(await esperarArquivo('.json', antes), 'utf8'));
    ok(
      exportado.curriculos.length === 1 && exportado.curriculos[0].curriculo.pessoal.nome === PESSOA.nome,
      'o .json exportado não tem o currículo'
    );
  });

  await passo('importa arquivo malicioso sem executar nada (XSS, javascript:, __proto__, foto falsa)', async () => {
    const ataque = '<img src=x onerror="window.__xss=1">';
    const doc = structuredClone(exportado.curriculos[0]);
    doc.titulo = `${ataque}"><script>window.__xss=2</script>`;
    doc.modelo = '"><svg onload=window.__xss=3>';
    doc.cor = 'red;background:url(https://exemplo.invalid/x)';
    doc.foto = 'data:text/html;base64,PHNjcmlwdD53aW5kb3cuX194c3M9NDwvc2NyaXB0Pg==';
    doc.id = '__proto__';
    doc.curriculo.pessoal.nome = ataque;
    doc.curriculo.pessoal.linkedin = 'javascript:window.__xss=5';
    doc.curriculo.pessoal.site = 'data:text/html,<script>window.__xss=6</script>';
    doc.curriculo.objetivo = '</textarea><script>window.__xss=7</script>';
    doc.curriculo.habilidades = [ataque, '"><iframe src=https://exemplo.invalid>'];
    doc.curriculo.experiencias[0].descricao = `${ataque}\n- <b onmouseover=window.__xss=8>item</b>`;
    doc.curriculo.campoQueNaoExiste = { x: 1 };
    const arquivo = path.join(tmp, 'malicioso.json');
    const texto = JSON.stringify({ formato: exportado.formato, versao: exportado.versao, curriculos: [doc] }).replace(
      '{"formato"',
      '{"__proto__":{"poluido":1},"constructor":{"prototype":{"poluido":1}},"formato"'
    );
    writeFileSync(arquivo, texto);
    const campo = await pagina.$('#arquivo-importar');
    await campo.uploadFile(arquivo);
    await pagina.waitForFunction(() => /importado/.test(document.querySelector('#aviso').textContent));
    await espera(400);
    const r = await pagina.evaluate(() => ({
      xss: window.__xss,
      poluido: {}.poluido,
      imagens: document.querySelectorAll('img[src="x"], iframe, svg[onload]').length,
      scripts: [...document.scripts].filter(s => !s.src && s.type !== 'application/ld+json').length,
      linksRuins: [...document.querySelectorAll('a[href]')].filter(a =>
        /^(javascript|data|vbscript):/i.test(a.getAttribute('href'))
      ).length,
      comEventos: [...document.querySelectorAll('*')].filter(e => [...e.attributes].some(a => a.name.startsWith('on')))
        .length,
      nomeNaFolha: document.querySelector('#folha .cv').textContent.includes('<img src=x onerror="window.__xss=1">'),
      modelo: document.querySelector('#folha .cv').className,
      cor: document.querySelector('#folha .cv').dataset.cor,
      foto: document.querySelectorAll('#folha img').length,
      guardado: window.localStorage.getItem('curriculo-pronto:curriculos:v1'),
    }));
    ok(r.xss === undefined, `código do arquivo importado rodou (__xss=${r.xss})`);
    ok(r.poluido === undefined, 'Object.prototype foi poluído pelo arquivo importado');
    ok(
      r.imagens === 0 && r.scripts === 0 && r.comEventos === 0,
      `HTML do arquivo entrou na página (${JSON.stringify(r)})`
    );
    ok(r.linksRuins === 0, 'um link javascript:/data: do arquivo virou link na página');
    ok(r.nomeNaFolha, 'o texto malicioso deveria aparecer como texto puro na folha');
    ok(
      /cv--(classico|moderno|compacto|primeiro-emprego|executivo|criativo)$/.test(r.modelo.trim().split(/\s+/).pop()),
      `modelo inválido aceito: ${r.modelo}`
    );
    ok(/^#[0-9a-f]{6}$/i.test(r.cor), `cor inválida aceita: ${r.cor}`);
    const docsGuardados = Object.values(JSON.parse(r.guardado).docs);
    ok(r.foto === 0 && docsGuardados.every(d => d.foto === ''), 'foto que não é imagem foi aceita');
    ok(
      docsGuardados.every(d => /^c[a-z0-9]{8,30}$/.test(d.id)),
      'id vindo do arquivo foi aceito'
    );
    ok(
      !r.guardado.includes('campoQueNaoExiste') && !r.guardado.includes('"__proto__"'),
      'campo desconhecido do arquivo foi guardado'
    );
  });

  await passo('recusa arquivo que não é currículo e arquivo grande demais, sem perder o que havia', async () => {
    const antes = await guardado(pagina);
    for (const [nome, conteudo, esperado] of [
      ['nao-e-json.json', '<html><script>window.__xss=9</script>', /não é um \.json válido/],
      ['outro.json', '{"qualquer":"coisa"}', /não foi exportado/],
      ['enorme.json', `{"formato":"x","lixo":"${'a'.repeat(8_100_000)}"}`, /grande demais/],
    ]) {
      const arquivo = path.join(tmp, nome);
      writeFileSync(arquivo, conteudo);
      await pagina.$eval('#aviso', e => (e.textContent = ''));
      await (await pagina.$('#arquivo-importar')).uploadFile(arquivo);
      await pagina.waitForFunction(() => document.querySelector('#aviso').textContent.length > 5);
      const aviso = await pagina.$eval('#aviso', e => e.textContent);
      ok(esperado.test(aviso), `${nome}: aviso inesperado "${aviso}"`);
    }
    ok((await guardado(pagina)) === antes, 'um arquivo recusado mudou os dados guardados');
    ok((await pagina.evaluate(() => window.__xss)) === undefined, 'arquivo recusado executou código');
  });

  await passo('localStorage adulterado não quebra o editor nem injeta HTML', async () => {
    for (const valor of [
      '{{{ isto não é json',
      '"<img src=x onerror=window.__xss=10>"',
      JSON.stringify({
        versao: 1,
        ativo: '__proto__',
        ordem: ['constructor', 'cabc12345', 'naoexiste'],
        docs: {
          constructor: { id: 'constructor', curriculo: {} },
          cabc12345: {
            id: 'cabc12345',
            titulo: '<img src=x onerror=window.__xss=11>',
            modelo: 'x" onload="window.__xss=12',
            cor: 'javascript:1',
            foto: 'javascript:window.__xss=13',
            curriculo: {
              pessoal: { nome: { toString: 1 }, site: 'javascript:window.__xss=14' },
              experiencias: 'não é lista',
              habilidades: [1, null, { a: 1 }, '<script>window.__xss=15</script>'],
            },
          },
        },
      }),
      JSON.stringify({ versao: 1, ordem: 'x'.repeat(50000), docs: 'x'.repeat(50000) }),
    ]) {
      await pagina.evaluate(v => window.localStorage.setItem('curriculo-pronto:curriculos:v1', v), valor);
      await pagina.reload({ waitUntil: 'networkidle0' });
      await pagina.waitForSelector('html[data-editor-pronto="1"]');
      const r = await pagina.evaluate(() => ({
        xss: window.__xss,
        ruins:
          document.querySelectorAll('img[src="x"], [onload], [onerror]').length +
          [...document.querySelectorAll('a[href]')].filter(a => /^javascript:/i.test(a.getAttribute('href'))).length,
        folha: Boolean(document.querySelector('#folha .cv')),
      }));
      ok(r.xss === undefined && r.ruins === 0, `dado adulterado virou código ou HTML (${JSON.stringify(r)})`);
      ok(r.folha, 'o editor não abriu com o localStorage adulterado');
    }
  });

  await passo(
    'parâmetros de URL hostis são ignorados (sem erro, sem redirecionamento, sem requisição externa)',
    async () => {
      for (const consulta of [
        '?modelo=%3Cscript%3Ewindow.__xss%3D20%3C%2Fscript%3E&exemplo=..%2F..%2F..%2Fetc%2Fpasswd',
        '?exemplo=https%3A%2F%2Fexemplo.invalid%2Fx.json&modelo=__proto__',
        '?exemplo=%2F%2Fexemplo.invalid%2Fx&next=https%3A%2F%2Fexemplo.invalid&url=javascript%3Aalert(1)',
        `?exemplo=${'a'.repeat(500)}`,
      ]) {
        await abrirEditor(pagina, consulta);
        ok(new URL(pagina.url()).origin === origem, `saiu da origem: ${pagina.url()}`);
        ok((await pagina.evaluate(() => window.__xss)) === undefined, 'parâmetro de URL executou código');
        ok(await pagina.$('#folha .cv'), 'o editor não abriu');
      }
      await abrirEditor(pagina, '?modelo=executivo');
      ok(await pagina.$('#folha .cv.cv--executivo'), '?modelo=executivo não escolheu o modelo');
    }
  );

  await passo('"Apagar tudo" no editor limpa currículos e foto do aparelho', async () => {
    await clicar(pagina, '[data-acao="abrir-curriculos"]');
    await pagina.waitForSelector('#dlg-curriculos[open]');
    await clicar(pagina, '[data-acao="apagar-tudo"]');
    await pagina.waitForSelector('#dlg-confirma[open]');
    await clicar(pagina, '#confirma-sim');
    await pagina.waitForFunction(
      n => !(window.localStorage.getItem('curriculo-pronto:curriculos:v1') || '').includes(n),
      {},
      PESSOA.nome
    );
    const g = await guardado(pagina);
    ok(!g.includes('onerror') && !g.includes('Marina'), 'sobrou dado depois de apagar tudo');
  });

  await passo('gerador de carta e de mensagem funcionam e guardam só no aparelho', async () => {
    await pagina.goto(`${base}/gerador-de-carta-de-apresentacao/`, { waitUntil: 'networkidle0' });
    ok(await semTransbordo(pagina), 'gerador de carta com rolagem horizontal no celular');
    const campos = await pagina.$$eval('[data-campo]', cs =>
      cs.filter(c => c.tagName === 'INPUT' && c.type === 'text').map(c => c.dataset.campo)
    );
    ok(campos.length >= 3, `poucos campos na carta: ${campos}`);
    await pagina.type(`[data-campo="${campos[0]}"]`, '<b>Marina</b> Teste');
    await espera(300);
    const saida = await pagina.$eval('#saida-corpo', e => ('value' in e ? e.value : e.textContent));
    ok(saida.includes('<b>Marina</b> Teste'), 'a carta não usou o nome digitado como texto');
    ok((await pagina.$$('#saida-corpo b')).length === 0, 'o texto digitado virou HTML na carta');
    await pagina.goto(`${base}/gerador-de-email-para-enviar-curriculo/`, { waitUntil: 'networkidle0' });
    ok(
      (await pagina.$eval('#saida-corpo', e => ('value' in e ? e.value : e.textContent))).length > 40,
      'o gerador de mensagem não escreveu nada'
    );
  });

  await passo('página de profissão: "Usar este exemplo" abre o editor preenchido', async () => {
    await pagina.goto(`${base}/curriculo-de-vendedor/`, { waitUntil: 'networkidle0' });
    ok(await semTransbordo(pagina), 'página de profissão com rolagem horizontal no celular');
    const href = await pagina.evaluate(() => {
      const a = [...document.querySelectorAll('a')].find(e => /Usar este exemplo/i.test(e.textContent));
      return a ? a.href : null;
    });
    ok(href && href.includes('/criar-curriculo/?exemplo=vendedor'), `link do exemplo: ${href}`);
    await pagina.goto(href, { waitUntil: 'networkidle0' });
    await pagina.waitForSelector('html[data-editor-pronto="1"]');
    await pagina.waitForFunction(() => document.querySelector('[data-caminho="pessoal.nome"]')?.value.length > 3);
    ok((await pagina.$eval('#folha .cv', e => e.textContent.length)) > 400, 'o exemplo não preencheu a folha');
  });

  await passo('privacidade: "Apagar meus dados deste aparelho" limpa o armazenamento do site', async () => {
    await pagina.goto(`${base}/privacidade/`, { waitUntil: 'networkidle0' });
    await pagina.evaluate(() => {
      window.localStorage.setItem('curriculo-pronto:carta:v1', '{"nome":"x"}');
      window.localStorage.setItem('outro-site:chave', 'não é nosso');
    });
    ok(
      (await pagina.evaluate(
        () => Object.keys(window.localStorage).filter(k => k.startsWith('curriculo-pronto:')).length
      )) >= 2,
      'não havia dados para apagar'
    );
    pagina.once('dialog', d => d.accept());
    await clicar(pagina, '[data-apagar-dados]');
    await pagina.waitForFunction(
      () => Object.keys(window.localStorage).filter(k => k.startsWith('curriculo-pronto:')).length === 0
    );
    ok(
      (await pagina.evaluate(() => window.localStorage.getItem('outro-site:chave'))) === 'não é nosso',
      'apagou chave que não é do site'
    );
    await pagina.evaluate(() => window.localStorage.removeItem('outro-site:chave'));
    const registros = await pagina.evaluate(async () =>
      'serviceWorker' in navigator ? (await navigator.serviceWorker.getRegistrations()).length : 0
    );
    ok(registros === 0, 'o site registrou um service worker');
    ok(
      /Endereço compartilhado com outros sites/.test(await pagina.$eval('main', m => m.textContent)) ===
        /\.github\.io$/.test(new URL(cfg.baseUrl).host),
      'aviso de endereço compartilhado fora do esperado na política'
    );
  });

  await passo('rodapé: "Preferências de privacidade" abre a janela, sem nada para autorizar por padrão', async () => {
    await pagina.goto(`${base}/`, { waitUntil: 'networkidle0' });
    ok(!(await pagina.$('.consentimento')), 'a faixa de consentimento apareceu sem anúncios configurados');
    await clicar(pagina, 'footer [data-abrir-preferencias]');
    await pagina.waitForSelector('dialog.pref[open]');
    const texto = await pagina.$eval('dialog.pref', e => e.textContent);
    ok(
      /Apagar meus dados deste aparelho/.test(texto) && /não usa cookies/.test(texto),
      'janela de preferências incompleta'
    );
    ok(
      (await pagina.$$('dialog.pref input[type="checkbox"]')).length === 0,
      'há caixas de consentimento sem terceiros configurados'
    );
  });

  await passo('largura de 320 px sem rolagem horizontal (home, editor, profissão, guia)', async () => {
    await pagina.setViewport({ ...CELULAR, width: 320, height: 640 });
    for (const caminho of [
      '/',
      '/criar-curriculo/',
      '/curriculo-de-vendedor/',
      '/guias/como-fazer-um-curriculo/',
      '/privacidade/',
    ]) {
      await pagina.goto(base + caminho, { waitUntil: 'networkidle0' });
      ok(
        await semTransbordo(pagina),
        `${caminho} transborda em 320 px (${await pagina.evaluate(() => document.documentElement.scrollWidth)} px)`
      );
    }
  });

  console.log('\nDesktop (1280x900)');
  await pagina.setViewport(DESKTOP);

  await passo('editor no desktop mostra formulário e folha lado a lado', async () => {
    await abrirEditor(pagina, '?exemplo=vendedor');
    await pagina.waitForFunction(() => document.querySelector('[data-caminho="pessoal.nome"]')?.value.length > 3);
    const r = await pagina.evaluate(() => {
      const f = document.querySelector('#painel-form').getBoundingClientRect();
      const p = document.querySelector('#folha').getBoundingClientRect();
      return { form: f.width, folha: p.width, lado: p.left >= f.right - 1 };
    });
    ok(r.form > 300 && r.folha > 300 && r.lado, `disposição do desktop: ${JSON.stringify(r)}`);
  });

  const modelos = await pagina.$$eval('[data-acao="modelo"]', bs => bs.map(b => b.dataset.modelo));
  await passo(`os ${modelos.length} modelos geram PDF A4 com texto de verdade e na ordem de leitura`, async () => {
    ok(modelos.length === 6, `esperava 6 modelos, achei ${modelos.length}`);
    const { nome, empresa } = await pagina.evaluate(() => {
      const estado = JSON.parse(window.localStorage.getItem('curriculo-pronto:curriculos:v1'));
      const c = estado.docs[estado.ativo].curriculo;
      return { nome: c.pessoal.nome, empresa: c.experiencias[0].empresa };
    });
    const resumo = [];
    for (const m of modelos) {
      await clicar(pagina, `[data-acao="modelo"][data-modelo="${m}"]`);
      await pagina.waitForSelector(`#folha .cv.cv--${m}`);
      const arquivo = await gerarPdf(pagina, path.join(pastaPdf, `vendedor-${m}.pdf`));
      const pdf = lerPdf(arquivo) || { texto: null, paginas: contarPaginas(arquivo) };
      if (pdf.texto !== null) {
        // sem diferenciar maiúsculas: alguns modelos mostram o nome e os títulos em caixa alta
        const t = pdf.texto.replace(/\s+/g, ' ').toLowerCase();
        ok(
          t.includes(nome.toLowerCase()) && t.includes(empresa.toLowerCase()),
          `modelo ${m}: o PDF não tem o nome ou a empresa`
        );
        ok(
          t.indexOf(nome.toLowerCase()) < t.indexOf(empresa.toLowerCase()),
          `modelo ${m}: ordem de leitura trocada no PDF`
        );
        ok(
          /experiência/.test(t) && /formação/.test(t) && /objetivo/.test(t),
          `modelo ${m}: títulos de seção ilegíveis no PDF (letras separadas?)`
        );
      }
      // No próprio modelo o exemplo tem de caber em 1 página (passo seguinte); nos outros, até 2.
      ok(pdf.paginas >= 1 && pdf.paginas <= 2, `modelo ${m}: o exemplo saiu com ${pdf.paginas} páginas`);
      resumo.push(`${m}=${pdf.paginas}p`);
    }
    console.log(`      ${resumo.join('  ')}`);
  });

  await passo('os exemplos de profissão cabem em 1 página A4 no modelo em que aparecem', async () => {
    const slugs = readdirSync(path.join(raiz, 'conteudo/profissoes'))
      .filter(n => n.endsWith('.json'))
      .map(n => n.replace(/\.json$/, ''));
    ok(slugs.length >= 40, `só ${slugs.length} profissões`);
    const estouros = [];
    for (const slug of slugs) {
      const resposta = await pagina.goto(`${base}/curriculo-de-${slug}/`, { waitUntil: 'domcontentloaded' });
      ok(resposta.status() === 200, `/curriculo-de-${slug}/ respondeu ${resposta.status()}`);
      await pagina.waitForSelector('.cv');
      // Proporção altura/largura da folha: 297/210 quando cabe em uma página (independe da escala).
      const folhas = await pagina.$eval('.cv', cv => cv.scrollHeight / cv.offsetWidth / (297 / 210));
      if (folhas > 1.003) estouros.push(`${slug} (${folhas.toFixed(2)} página)`);
    }
    ok(estouros.length === 0, `exemplos que passam de uma página: ${estouros.join(', ')}`);
  });

  await passo('páginas de conteúdo abrem sem erro e sem pedir nada fora da origem', async () => {
    for (const caminho of [
      '/',
      '/modelos-de-curriculo/',
      '/curriculo-de-jovem-aprendiz/',
      '/curriculo-para-primeiro-emprego/',
      '/objetivo-para-curriculo/',
      '/guias/',
      '/guias/foto-no-curriculo/',
      '/sobre/',
      '/contato/',
      '/termos/',
      '/privacidade/',
      '/pagina-que-nao-existe/',
    ]) {
      const resposta = await pagina.goto(base + caminho, { waitUntil: 'networkidle0' });
      const esperado = caminho === '/pagina-que-nao-existe/' ? 404 : 200;
      ok(resposta.status() === esperado, `${caminho} respondeu ${resposta.status()}`);
      ok((await pagina.$$('h1')).length === 1, `${caminho} sem um h1 único`);
      const csp = await pagina.$eval('meta[http-equiv="Content-Security-Policy"]', m => m.content).catch(() => '');
      ok(
        /default-src 'self'/.test(csp) && /script-src 'self'(;|$)/.test(csp) && /object-src 'none'/.test(csp),
        `${caminho} sem CSP restritiva`
      );
    }
  });
  // 404 de propósito no passo acima: o Chrome registra "Failed to load resource" para ele.
  for (let i = consoleErros.length - 1; i >= 0; i--)
    if (/404/.test(consoleErros[i]) && /pagina-que-nao-existe/.test(consoleErros[i])) consoleErros.splice(i, 1);

  await passo('a CSP barra de verdade script e estilo embutidos', async () => {
    await pagina.goto(`${base}/sobre/`, { waitUntil: 'networkidle0' });
    const antes = consoleErros.length;
    const r = await pagina.evaluate(async () => {
      const violacoes = [];
      document.addEventListener('securitypolicyviolation', e => violacoes.push(e.violatedDirective));
      const s = document.createElement('script');
      s.textContent = 'window.__inline = 1';
      document.head.appendChild(s);
      const d = document.createElement('div');
      d.setAttribute('onclick', 'window.__inline = 2');
      document.body.appendChild(d);
      d.click();
      // Texto passado ao setTimeout é avaliado como código: sem 'unsafe-eval', a CSP barra.
      try {
        // eslint-disable-next-line no-implied-eval -- é justamente o que a CSP precisa barrar neste teste
        setTimeout('window.__avaliou = 1', 0);
      } catch {
        /* esperado */
      }
      await new Promise(ok2 => setTimeout(ok2, 150));
      return { inline: window.__inline, avaliou: window.__avaliou === 1, violacoes };
    });
    consoleErros.splice(antes); // as violações provocadas aqui são o resultado esperado
    ok(r.inline === undefined, 'script embutido rodou apesar da CSP');
    ok(r.avaliou === false, 'código em texto (eval) rodou apesar da CSP');
    ok(r.violacoes.length >= 2, `esperava violações de CSP registradas, vieram ${r.violacoes.length}`);
  });
  await pagina.close();

  // ---------- Variante com anúncios e estatísticas ligados: consentimento opt-in ----------
  console.log('\nVariante com AdSense e GA4 configurados (consentimento)');
  const distAds = path.join(tmp, 'dist-ads');
  const cfgAds = path.join(tmp, 'site.config.ads.json');
  writeFileSync(
    cfgAds,
    JSON.stringify({
      ...cfg,
      emailContato: 'contato@exemplo.com.br',
      adsenseClient: 'ca-pub-1234567890123456',
      ga4Id: 'G-TESTE12345',
    })
  );
  execFileSync(process.execPath, [path.join(raiz, 'scripts/build.mjs')], {
    env: { ...process.env, CP_DIST: distAds, CP_CONFIG: cfgAds },
    stdio: 'ignore',
  });
  servidorAds = criarServidor({ dist: distAds });
  await new Promise(resolve => servidorAds.listen(0, '127.0.0.1', resolve));
  const origemAds = `http://localhost:${servidorAds.address().port}`;
  const terceiros = { ativo: false };
  const contexto = await navegador.createBrowserContext();
  const pAds = await contexto.newPage();
  await pAds.setViewport(CELULAR);
  await vigiar(pAds, { origemPermitida: origemAds, terceirosEsperados: terceiros });
  const botaoPorTexto = (seletor, texto) =>
    pAds.evaluate(
      (s, t) => {
        const b = [...document.querySelectorAll(`${s} button`)].find(e => e.textContent.trim() === t);
        if (!b) throw new Error(`sem botão "${t}" em ${s}`);
        b.click();
      },
      seletor,
      texto
    );

  await passo('antes de escolher: faixa com recusar/aceitar iguais e nenhuma requisição ao Google', async () => {
    await pAds.goto(`${origemAds}${basePath}/`, { waitUntil: 'networkidle0' });
    await pAds.waitForSelector('.consentimento');
    const botoes = await pAds.$$eval('.consentimento button', bs =>
      bs.map(b => ({ t: b.textContent.trim(), c: b.className, w: Math.round(b.getBoundingClientRect().height) }))
    );
    const recusar = botoes.find(b => /^Recusar/.test(b.t));
    const aceitar = botoes.find(b => /^Aceitar/.test(b.t));
    ok(recusar && aceitar, `botões da faixa: ${botoes.map(b => b.t)}`);
    ok(recusar.c === aceitar.c && recusar.w === aceitar.w, 'recusar e aceitar têm aparência diferente');
    ok(rede.externas.length === 0, `houve requisição externa antes do consentimento: ${rede.externas}`);
    ok(
      (await pAds.$$('script[src*="google"], iframe, ins.adsbygoogle')).length === 0,
      'há script do Google na página antes do consentimento'
    );
    const modo = await pAds.evaluate(() => JSON.stringify(Array.from(window.dataLayer || [], a => Array.from(a))));
    ok(
      /"consent","default",\{"ad_storage":"denied","ad_user_data":"denied","ad_personalization":"denied","analytics_storage":"denied"\}/.test(
        modo
      ),
      `Consent Mode v2 padrão não está todo negado: ${modo}`
    );
    const csp = await pAds.$eval('meta[http-equiv="Content-Security-Policy"]', m => m.content);
    ok(
      /googlesyndication/.test(csp) && !/script-src[^;]*'unsafe-inline'/.test(csp) && !/unsafe-eval/.test(csp),
      'CSP da variante com anúncios fora do esperado'
    );
  });

  await passo('recusar: nada de terceiros carrega, e a escolha fica só no navegador', async () => {
    await botaoPorTexto(
      '.consentimento',
      (await pAds.$$eval('.consentimento button', bs => bs.map(b => b.textContent.trim()))).find(t =>
        /^Recusar/.test(t)
      )
    );
    await espera(300);
    await pAds.goto(`${origemAds}${basePath}/curriculo-de-vendedor/`, { waitUntil: 'networkidle0' });
    ok(!(await pAds.$('.consentimento')), 'a faixa voltou depois de recusar');
    ok(rede.externas.length === 0, `requisição externa depois de recusar: ${rede.externas}`);
    const escolha = JSON.parse(
      await pAds.evaluate(() => window.localStorage.getItem('curriculo-pronto:consentimento'))
    );
    ok(escolha.anuncios === false && escolha.estatisticas === false, 'a recusa não foi guardada');
    ok((await pAds.cookies()).length === 0, 'o site gravou cookie');
  });

  await passo(
    'preferências: caixas separadas e desmarcadas; aceitar só anúncios carrega só o AdSense, sem personalização',
    async () => {
      await pAds.evaluate(() => document.querySelector('footer [data-abrir-preferencias]').click());
      await pAds.waitForSelector('dialog.pref[open]');
      const caixas = await pAds.$$eval('dialog.pref input[type="checkbox"]', cs =>
        cs.map(c => ({ id: c.id, marcada: c.checked }))
      );
      ok(caixas.length === 2 && caixas.every(c => !c.marcada), `caixas de consentimento: ${JSON.stringify(caixas)}`);
      terceiros.ativo = true;
      await pAds.evaluate(() => document.querySelector('#pref-anuncios').click());
      await botaoPorTexto('dialog.pref', 'Salvar escolha');
      await espera(800);
      ok(
        rede.esperadas.some(u => u.startsWith('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js')),
        'o AdSense não foi pedido depois do aceite'
      );
      ok(
        !rede.esperadas.some(u => /googletagmanager|google-analytics/.test(u)),
        'o Analytics foi pedido sem aceite de estatísticas'
      );
      const r = await pAds.evaluate(() => ({
        npa: window.adsbygoogle && window.adsbygoogle.requestNonPersonalizedAds,
        modo: JSON.stringify(Array.from(window.dataLayer, a => Array.from(a)).pop()),
      }));
      ok(r.npa === 1, 'anúncios não personalizados não foram pedidos');
      ok(
        /"ad_storage":"granted"/.test(r.modo) &&
          /"ad_personalization":"denied"/.test(r.modo) &&
          /"analytics_storage":"denied"/.test(r.modo),
        `Consent Mode depois do aceite: ${r.modo}`
      );
    }
  );

  await passo('revogar pelo rodapé recarrega a página e volta a não carregar nada', async () => {
    terceiros.ativo = false;
    const antes = rede.externas.length;
    await pAds.evaluate(() => document.querySelector('footer [data-abrir-preferencias]').click());
    await pAds.waitForSelector('dialog.pref[open]');
    await Promise.all([
      pAds.waitForNavigation({ waitUntil: 'networkidle0' }),
      botaoPorTexto('dialog.pref', 'Recusar tudo'),
    ]);
    await espera(300);
    ok(rede.externas.length === antes, `requisição externa depois de revogar: ${rede.externas.slice(antes)}`);
    ok((await pAds.$$('script[src*="google"]')).length === 0, 'script do Google continua na página depois de revogar');
  });
  await contexto.close();

  console.log('');
  await passo('nenhuma requisição saiu da origem do site com a configuração padrão', async () => {
    ok(rede.total > 100, `poucas requisições observadas (${rede.total}); o vigia não está ligado?`);
    ok(
      rede.externas.length === 0,
      `${rede.externas.length} requisição(ões) externa(s):\n      ${rede.externas.join('\n      ')}`
    );
  });
  await passo('nenhum erro de console nem violação de CSP durante o uso', async () => {
    ok(
      consoleErros.length === 0,
      `${consoleErros.length} erro(s):\n      ${consoleErros.slice(0, 10).join('\n      ')}`
    );
  });
} finally {
  await navegador.close();
  await new Promise(r => servidor.close(r));
  if (servidorAds) await new Promise(r => servidorAds.close(r));
}

console.log(
  `\ne2e: ${feitos} passo(s) ok, ${falhas.length} falha(s). ${rede.total} requisições observadas, ${rede.externas.length} para fora da origem. PDFs em ${pastaPdf}`
);
if (!existsSync(pastaPdf)) process.exit(1);
if (falhas.length) {
  for (const f of falhas) console.error(` - ${f}`);
  process.exit(1);
}
