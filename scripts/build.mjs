// Gera o site estático em dist/.
//   npm run build
// Lê site.config.json e conteudo/, valida o conteúdo e escreve todas as páginas, os dados usados
// pelo editor, o sitemap, o robots.txt e o manifest. Sem dependências além do Node.

import { createHash } from 'node:crypto';
import { existsSync, readdirSync } from 'node:fs';
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MODELOS } from '../src/js/modelo.js';
import { arquivosDe } from './lib/arquivos.mjs';
import { carregarConteudo, validarTudo } from './lib/conteudo.mjs';
import { criarSite } from './lib/layout.mjs';
import { paginaEditor } from './lib/paginas/editor.mjs';
import { criarPaginasFerramentas } from './lib/paginas/ferramentas.mjs';
import { criarPaginasInstitucionais } from './lib/paginas/institucionais.mjs';
import { criarPaginas } from './lib/paginas.mjs';
import { arquivoHeaders, arquivoSecurityTxt } from './lib/seguranca.mjs';
import { validarConfig } from './lib/config.mjs';

// CP_RAIZ existe para os testes rodarem o build sobre uma cópia do projeto com conteúdo quebrado.
const raiz = process.env.CP_RAIZ
  ? path.resolve(process.env.CP_RAIZ)
  : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// CP_CONFIG e CP_DIST existem para os testes gerarem uma variante do site (por exemplo, com anúncios
// ligados) em outra pasta, sem tocar no site.config.json nem em dist/.
const dist = process.env.CP_DIST ? path.resolve(process.env.CP_DIST) : path.join(raiz, 'dist');
const arquivoConfig = process.env.CP_CONFIG ? path.resolve(process.env.CP_CONFIG) : path.join(raiz, 'site.config.json');
const inicio = Date.now();

async function escrever(relativo, conteudo) {
  const destino = path.join(dist, relativo);
  await mkdir(path.dirname(destino), { recursive: true });
  await writeFile(destino, conteudo);
}

// ---------- Leitura e conferência ----------

async function lerConfig() {
  const cfg = JSON.parse(await readFile(arquivoConfig, 'utf8'));
  if (cfg.basePath && /\/$/.test(cfg.basePath))
    throw new Error('site.config.json: "basePath" não deve terminar com / (ou fique vazio)');
  const conferencia = validarConfig(cfg);
  if (conferencia.erros.length) throw new Error(`site.config.json:\n  - ${conferencia.erros.join('\n  - ')}`);
  return { cfg, avisos: conferencia.avisos };
}

/** Data do texto mais recente: é a "última atualização" das páginas montadas a partir de vários arquivos. */
function dataDoConteudo({ situacoes, guias, paginas }) {
  const datas = [...situacoes, ...guias, ...paginas].map(a => a.meta.atualizadoEm).filter(Boolean);
  return datas.sort().at(-1) || new Date().toISOString().slice(0, 10);
}

async function lerConteudo() {
  const conteudo = await carregarConteudo(raiz);
  const erros = validarTudo(conteudo);
  if (erros.length) {
    for (const erro of erros) console.error(`✗ ${erro}`);
    throw new Error(`Conteúdo inválido (${erros.length} problema(s)). Rode "npm run validar".`);
  }
  const modelosTexto = JSON.parse(await readFile(path.join(raiz, 'conteudo/modelos.json'), 'utf8'));
  for (const m of MODELOS) if (!modelosTexto[m.id]) throw new Error(`conteudo/modelos.json: falta o modelo "${m.id}"`);
  conteudo.dataConteudo = dataDoConteudo(conteudo);
  return { conteudo, modelosTexto };
}

/** Versão dos arquivos de CSS e JS, para o navegador não usar cópia antiga depois de uma publicação. */
async function calcularVersao(cfg) {
  const fontes = [...(await arquivosDe(path.join(raiz, 'src/css'))), ...(await arquivosDe(path.join(raiz, 'src/js')))];
  const hash = createHash('sha256');
  for (const f of fontes) hash.update(await readFile(f));
  hash.update(JSON.stringify(cfg));
  return hash.digest('hex').slice(0, 10);
}

/** Com CP_DIST, só limpa a pasta se ela estiver vazia ou for mesmo uma saída deste build. */
async function limparSaida() {
  const usada = existsSync(dist) && readdirSync(dist).length > 0;
  if (process.env.CP_DIST && usada && !existsSync(path.join(dist, '.nojekyll'))) {
    throw new Error(`CP_DIST aponta para uma pasta que não é uma saída deste build: ${dist}`);
  }
  await rm(dist, { recursive: true, force: true });
  await mkdir(dist, { recursive: true });
}

// ---------- Escrita ----------

async function escreverRecursos(versao) {
  for (const f of await arquivosDe(path.join(raiz, 'src/css'))) {
    await escrever(`assets/css/${path.basename(f)}`, await readFile(f));
  }
  for (const f of await arquivosDe(path.join(raiz, 'src/js'))) {
    let js = await readFile(f, 'utf8');
    // Os módulos importam uns aos outros por caminho relativo: acrescenta a versão em cada import.
    js = js.replace(/(from\s+['"])(\.\/[\w.-]+\.js)(['"])/g, `$1$2?v=${versao}$3`);
    await escrever(`assets/js/${path.basename(f)}`, js);
  }
  await cp(path.join(raiz, 'src/estatico'), dist, { recursive: true });
  try {
    const vendor = (await readdir(path.join(raiz, 'vendor'))).filter(f => !f.startsWith('.'));
    if (vendor.length) await cp(path.join(raiz, 'vendor'), path.join(dist, 'vendor'), { recursive: true });
  } catch {
    /* sem vendor/: nada a copiar */
  }
}

/** Dados que o editor busca quando a pessoa abre os exemplos prontos. */
async function escreverDados({ profissoes }) {
  const sugestoes = {
    profissoes: profissoes.map(p => ({
      slug: p.slug,
      nome: p.profissao,
      objetivos: p.objetivos,
      resumos: p.resumos,
      habilidades: [...p.habilidadesTecnicas, ...p.habilidadesComportamentais],
      realizacoes: p.realizacoes,
    })),
  };
  await escrever('dados/sugestoes.json', JSON.stringify(sugestoes));
  for (const p of profissoes) {
    await escrever(`dados/exemplos/${p.slug}.json`, JSON.stringify({ profissao: p.profissao, ...p.exemplo }));
  }
}

function montarPaginas(site, conteudo, modelosTexto) {
  const base = criarPaginas(site, conteudo, modelosTexto);
  const ferramentas = criarPaginasFerramentas(site, base);
  const institucionais = criarPaginasInstitucionais(site, base, conteudo.dataConteudo);

  const paginas = [
    base.home(),
    { caminho: '/criar-curriculo/', html: paginaEditor(site) },
    base.indiceModelos(),
    ...MODELOS.map(m => base.paginaModelo(m)),
    base.indiceProfissoes(),
    ...conteudo.profissoes.map(p => base.paginaProfissao(p)),
    base.indiceArtigos('situacao'),
    ...conteudo.situacoes.map(a => base.paginaArtigo(a)),
    base.indiceArtigos('guia'),
    ...conteudo.guias.map(a => base.paginaArtigo(a)),
    base.paginaObjetivos(),
    ...conteudo.areas
      .filter(a => conteudo.profissoes.some(p => p.area === a.slug))
      .map(a => base.paginaObjetivosArea(a)),
    base.paginaResumos(),
    base.paginaHabilidades(),
    ferramentas.carta(),
    ferramentas.email(),
    institucionais.sobre(),
    institucionais.contato(),
    institucionais.privacidade(),
    institucionais.termos(),
  ];
  return { paginas, erro404: institucionais.erro404() };
}

async function escreverPaginas({ paginas, erro404 }) {
  const vistos = new Set();
  for (const p of paginas) {
    if (vistos.has(p.caminho)) throw new Error(`duas páginas com o mesmo endereço: ${p.caminho}`);
    vistos.add(p.caminho);
    await escrever(path.join(p.caminho.replace(/^\//, ''), 'index.html'), p.html);
  }
  await escrever('404.html', erro404.html);
}

const prioridade = c =>
  c === '/' ? '1.0' : c === '/criar-curriculo/' ? '0.9' : c.split('/').length <= 3 ? '0.7' : '0.6';

async function escreverSitemap(site, paginas) {
  const hoje = new Date().toISOString().slice(0, 10);
  const sitemap =
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    paginas
      .map(
        p =>
          `  <url><loc>${site.abs(p.caminho)}</loc><lastmod>${hoje}</lastmod><priority>${prioridade(p.caminho)}</priority></url>`
      )
      .join('\n') +
    '\n</urlset>\n';
  await escrever('sitemap.xml', sitemap);
  await escrever('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${site.abs('/sitemap.xml')}\n`);
}

async function escreverManifesto({ nome, url }) {
  await escrever(
    'manifest.webmanifest',
    JSON.stringify(
      {
        name: nome,
        short_name: nome,
        description: 'Gerador de currículo gratuito que roda todo no navegador.',
        lang: 'pt-BR',
        start_url: url('/criar-curriculo/'),
        scope: url('/'),
        display: 'standalone',
        background_color: '#fbf8f2',
        theme_color: '#0d6a55',
        icons: [
          { src: url('/icone-192.png'), sizes: '192x192', type: 'image/png' },
          { src: url('/icone-512.png'), sizes: '512x512', type: 'image/png' },
          { src: url('/icone-512.png'), sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      null,
      2
    )
  );
}

async function escreverArquivosDeServidor(cfg) {
  if (cfg.adsenseClient) {
    const pub = String(cfg.adsenseClient).replace(/^ca-/, '');
    await escrever('ads.txt', `google.com, ${pub}, DIRECT, f08c47fec0942fa0\n`);
  }
  await escrever('.nojekyll', '');

  // _headers vale em Cloudflare Pages e Netlify (o GitHub Pages ignora): ver NOTAS.md.
  await escrever('_headers', arquivoHeaders(cfg));
  const securityTxt = arquivoSecurityTxt(cfg);
  if (securityTxt) await escrever('.well-known/security.txt', securityTxt);
}

async function principal() {
  const { cfg, avisos } = await lerConfig();
  const { conteudo, modelosTexto } = await lerConteudo();
  const versao = await calcularVersao(cfg);
  await limparSaida();

  const site = criarSite(cfg, versao);
  const { paginas, erro404 } = montarPaginas(site, conteudo, modelosTexto);
  await escreverRecursos(versao);
  await escreverDados(conteudo);
  await escreverPaginas({ paginas, erro404 });
  await escreverSitemap(site, paginas);
  await escreverManifesto(site);
  await escreverArquivosDeServidor(cfg);

  const segundos = ((Date.now() - inicio) / 1000).toFixed(1);
  console.log(
    `Site gerado em ${path.relative(raiz, dist) || '.'}/: ${paginas.length} páginas + 404 (${conteudo.profissoes.length} profissões, ${conteudo.situacoes.length} situações, ${conteudo.guias.length} guias). ` +
      `basePath "${cfg.basePath || '/'}", versão ${versao}, ${segundos}s.`
  );
  if (avisos.length) {
    const barra = '='.repeat(100);
    console.warn(`\n${barra}\nATENÇÃO (LGPD)\n${avisos.map(a => `  - ${a}`).join('\n')}\n${barra}\n`);
  }
}

principal().catch(erro => {
  console.error(`\nFalha no build: ${erro.message}`);
  process.exit(1);
});
