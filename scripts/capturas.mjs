// Tira capturas de tela (celular 390x844 e desktop 1280x900) das páginas principais, com o Chrome
// instalado na máquina. Precisa do site no ar: `npm run build && npm run servir` em outro terminal.
//   npm run capturas                 -> grava em ./capturas (pasta ignorada pelo git)
//   CP_SAIDA=/outra/pasta CP_URL=http://localhost:8103/curriculo-pronto npm run capturas
//   npm run capturas -- /sobre/ /guias/   -> só estes caminhos
//   CP_CLARO=1 ou CP_ESCURO=1 força o tema; CP_INTEIRA=1 captura a página inteira
import { mkdir, readFile } from 'node:fs/promises';
import { mkdtempSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { caminhoDoChrome } from './lib/chrome.mjs';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(await readFile(path.join(raiz, 'site.config.json'), 'utf8'));
const base = process.env.CP_URL || `http://localhost:${process.env.PORTA || 8103}${cfg.basePath || ''}`;
const saida = process.env.CP_SAIDA || path.join(raiz, 'capturas');
const PADRAO = [
  '/',
  '/criar-curriculo/?exemplo=vendedor',
  '/modelos-de-curriculo/',
  '/curriculo-de-vendedor/',
  '/guias/como-fazer-um-curriculo/',
  '/privacidade/',
];
const caminhos = process.argv.slice(2).length ? process.argv.slice(2) : PADRAO;
const TELAS = [
  { nome: 'celular', width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  { nome: 'desktop', width: 1280, height: 900, deviceScaleFactor: 1 },
];
const inteira = process.env.CP_INTEIRA === '1';

await mkdir(saida, { recursive: true });
const perfil = mkdtempSync(path.join(process.env.CP_TMP || os.tmpdir(), 'cp-capturas-'));
const navegador = await puppeteer.launch({
  executablePath: caminhoDoChrome(),
  headless: true,
  userDataDir: perfil,
  args: ['--disable-gpu'],
});
let problemas = 0;
try {
  for (const tela of TELAS) {
    const pagina = await navegador.newPage();
    await pagina.setViewport(tela);
    // Sem CP_ESCURO/CP_CLARO, vale o tema do sistema (o site acompanha o sistema).
    if (process.env.CP_ESCURO === '1')
      await pagina.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
    if (process.env.CP_CLARO === '1')
      await pagina.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
    pagina.on('console', m => {
      if (m.type() === 'error') {
        problemas++;
        console.error(`[console ${tela.nome}] ${m.text()}`);
      }
    });
    pagina.on('pageerror', e => {
      problemas++;
      console.error(`[erro ${tela.nome}] ${e.message}`);
    });
    for (const caminho of caminhos) {
      await pagina.goto(base + caminho, { waitUntil: 'networkidle0' });
      if (caminho.startsWith('/criar-curriculo/')) await pagina.waitForSelector('html[data-editor-pronto="1"]');
      await new Promise(r => setTimeout(r, 250));
      const nome = `${caminho.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'home'}-${tela.nome}${process.env.CP_ESCURO === '1' ? '-escuro' : ''}.png`;
      await pagina.screenshot({ path: path.join(saida, nome), fullPage: inteira });
      console.log('captura', nome);
    }
    await pagina.close();
  }
} finally {
  await navegador.close();
}
if (problemas) {
  console.error(`${problemas} erro(s) de console durante as capturas.`);
  process.exit(1);
}
