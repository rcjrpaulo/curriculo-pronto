// Confere o site gerado em dist/:
//   - todo link, script, folha de estilo e imagem interna aponta para um arquivo que existe;
//   - toda âncora (#id) interna existe na página de destino;
//   - todos os endereços internos respeitam o basePath;
//   - cada página tem título, descrição, canonical, <html lang>, CSP e nenhum script ou estilo em linha;
//   - títulos e descrições não se repetem; o sitemap lista páginas que existem.
//   npm run check
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { arquivosDe } from './lib/arquivos.mjs';

const raiz = process.env.CP_RAIZ
  ? path.resolve(process.env.CP_RAIZ)
  : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); // CP_RAIZ: só para os testes
const dist = path.join(raiz, 'dist');
const cfg = JSON.parse(await readFile(path.join(raiz, 'site.config.json'), 'utf8'));
const base = String(cfg.basePath || '').replace(/\/$/, '');
const origem = String(cfg.baseUrl || '').replace(/\/$/, '');

const existe = async p => Boolean(await stat(p).catch(() => null));
const erros = [];
const paginas = (await arquivosDe(dist)).filter(f => f.endsWith('.html'));
const idsPorArquivo = new Map();
const titulos = new Map();
const descricoes = new Map();
let totalLinks = 0;
let totalExternos = 0;

const textoDe = new Map();
for (const arquivo of paginas) {
  const html = await readFile(arquivo, 'utf8');
  textoDe.set(arquivo, html);
  idsPorArquivo.set(arquivo, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1])));
}

async function resolver(urlInterna) {
  // "/curriculo-pronto/guias/x/" -> dist/guias/x/index.html
  let caminho = decodeURIComponent(urlInterna.split('#')[0].split('?')[0]);
  if (base) {
    if (caminho !== base && !caminho.startsWith(`${base}/`)) return null;
    caminho = caminho.slice(base.length) || '/';
  }
  let alvo = path.join(dist, caminho);
  if (caminho.endsWith('/')) alvo = path.join(alvo, 'index.html');
  else if ((await stat(alvo).catch(() => null))?.isDirectory()) return 'sem-barra';
  return (await existe(alvo)) ? alvo : null;
}

function conferirRequisitos({ html, rel, titulo, descricao }) {
  if (!/<html lang="pt-BR"/.test(html)) erros.push(`${rel}: falta <html lang="pt-BR">`);
  if (!titulo) erros.push(`${rel}: sem <title>`);
  if (!descricao) erros.push(`${rel}: sem meta description`);
  for (const marca of [
    'property="og:title"',
    'property="og:image"',
    'name="twitter:card"',
    'rel="manifest"',
    'rel="icon"',
  ]) {
    if (!html.includes(marca)) erros.push(`${rel}: falta ${marca}`);
  }
  if (!/<h1[\s>]/.test(html)) erros.push(`${rel}: sem <h1>`);
  if ((html.match(/<h1[\s>]/g) || []).length > 1) erros.push(`${rel}: mais de um <h1>`);
}

/** O que precisa ser único no site, ou bater com o endereço da página (a 404 fica de fora). */
function conferirBuscadores({ html, rel, titulo, descricao }) {
  if (titulos.has(titulo)) erros.push(`${rel}: título repetido (igual a ${titulos.get(titulo)})`);
  titulos.set(titulo, rel);
  if (descricoes.has(descricao)) erros.push(`${rel}: descrição repetida (igual a ${descricoes.get(descricao)})`);
  descricoes.set(descricao, rel);
  const canonica = /<link rel="canonical" href="([^"]*)"/.exec(html)?.[1] || '';
  const esperada = `${origem}${rel.replace(/index\.html$/, '')}`;
  if (canonica !== esperada) erros.push(`${rel}: canonical "${canonica}" diferente de "${esperada}"`);
  if (titulo.length > 90) erros.push(`${rel}: título com ${titulo.length} caracteres (máx. 90)`);
  if (descricao.length < 70 || descricao.length > 170)
    erros.push(`${rel}: descrição com ${descricao.length} caracteres (70 a 170)`);
}

function conferirSeguranca({ html, rel }) {
  if (!/<meta http-equiv="Content-Security-Policy" content="[^"]*default-src &#39;self&#39;/.test(html))
    erros.push(`${rel}: sem Content-Security-Policy`);
  if (!html.includes('<meta name="referrer" content="strict-origin-when-cross-origin">'))
    erros.push(`${rel}: sem meta referrer`);
  for (const m of html.matchAll(/<script\b([^>]*)>/g)) {
    if (!/\ssrc=/.test(m[1]) && !/type="application\/ld\+json"/.test(m[1])) erros.push(`${rel}: script em linha`);
  }
  if (/<style[\s>]/.test(html)) erros.push(`${rel}: <style> em linha`);
  if (/\sstyle="/.test(html)) erros.push(`${rel}: atributo style em linha`);
  if (/\son[a-z]+="/.test(html)) erros.push(`${rel}: manipulador de evento em linha (on...=)`);
  for (const m of html.matchAll(/<a\b[^>]*href="https?:\/\/[^"]*"[^>]*>/g)) {
    totalExternos++;
    if (!/rel="[^"]*noopener[^"]*noreferrer|rel="[^"]*noreferrer[^"]*noopener/.test(m[0]))
      erros.push(`${rel}: link externo sem rel="noopener noreferrer": ${m[0].slice(0, 90)}`);
  }
  for (const m of html.matchAll(/<(?:script|link|img|iframe)\b[^>]*(?:src|href)="(https?:)?\/\/[^"]*"/g)) {
    if (/rel="canonical"/.test(m[0])) continue;
    erros.push(`${rel}: recurso carregado de outro site: ${m[0].slice(0, 100)}`);
  }
}

async function conferirAlvo({ arquivo, rel }, alvo) {
  if (/^(https?:|mailto:|tel:|data:)/.test(alvo)) return;
  totalLinks++;
  if (alvo === '#') return;
  if (alvo.startsWith('#')) {
    if (!idsPorArquivo.get(arquivo).has(alvo.slice(1))) erros.push(`${rel}: âncora ${alvo} não existe na página`);
    return;
  }
  if (!alvo.startsWith('/')) {
    erros.push(`${rel}: endereço relativo "${alvo}" (use caminho com basePath)`);
    return;
  }
  const destino = await resolver(alvo);
  if (destino === 'sem-barra') erros.push(`${rel}: link para pasta sem barra no fim: ${alvo}`);
  else if (!destino) erros.push(`${rel}: link quebrado ou fora do basePath: ${alvo}`);
  else if (alvo.includes('#') && destino.endsWith('.html')) {
    const ancora = alvo.split('#')[1];
    if (ancora && !idsPorArquivo.get(destino)?.has(ancora))
      erros.push(`${rel}: âncora #${ancora} não existe em ${alvo.split('#')[0]}`);
  }
}

async function conferirPagina(arquivo) {
  const html = textoDe.get(arquivo);
  const rel = `/${path.relative(dist, arquivo)}`;
  const pagina = {
    arquivo,
    html,
    rel,
    titulo: /<title>([^<]*)<\/title>/.exec(html)?.[1] || '',
    descricao: /<meta name="description" content="([^"]*)"/.exec(html)?.[1] || '',
  };
  conferirRequisitos(pagina);
  if (rel !== '/404.html') conferirBuscadores(pagina);
  conferirSeguranca(pagina);
  for (const m of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) await conferirAlvo(pagina, m[1].replace(/&amp;/g, '&'));
}

async function conferirSitemap() {
  const sitemap = await readFile(path.join(dist, 'sitemap.xml'), 'utf8');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  for (const loc of locs) {
    if (!loc.startsWith(`${origem}/`)) {
      erros.push(`sitemap: ${loc} fora do baseUrl`);
      continue;
    }
    const destino = path.join(dist, loc.slice(origem.length), 'index.html');
    if (!(await existe(destino))) erros.push(`sitemap: ${loc} não existe em dist/`);
  }
  if (locs.length !== paginas.length - 1)
    erros.push(`sitemap: ${locs.length} endereços para ${paginas.length - 1} páginas (sem contar a 404)`);
  return locs.length;
}

async function conferirArquivosObrigatorios() {
  for (const obrigatorio of [
    'robots.txt',
    'manifest.webmanifest',
    'favicon.svg',
    'og.png',
    '404.html',
    '_headers',
    '.nojekyll',
  ]) {
    if (!(await existe(path.join(dist, obrigatorio)))) erros.push(`falta ${obrigatorio} em dist/`);
  }
}

/** CSS: nada de endereço externo. */
async function conferirCss() {
  for (const arquivo of (await arquivosDe(path.join(dist, 'assets'))).filter(f => /\.css$/.test(f))) {
    const css = await readFile(arquivo, 'utf8');
    if (/url\(\s*["']?(https?:)?\/\//.test(css) || /@import/.test(css))
      erros.push(`/${path.relative(dist, arquivo)}: carrega recurso de outro site`);
  }
}

for (const arquivo of paginas) await conferirPagina(arquivo);
const enderecosNoSitemap = await conferirSitemap();
await conferirArquivosObrigatorios();
await conferirCss();

if (erros.length) {
  for (const erro of erros.slice(0, 80)) console.error(`✗ ${erro}`);
  if (erros.length > 80) console.error(`... e mais ${erros.length - 80}`);
  console.error(`\n${erros.length} problema(s) em ${paginas.length} páginas.`);
  process.exit(1);
}
console.log(
  `OK: ${paginas.length} páginas HTML, ${totalLinks} links e recursos internos conferidos, ${totalExternos} links externos com rel seguro, ${enderecosNoSitemap} endereços no sitemap, 0 problemas.`
);
