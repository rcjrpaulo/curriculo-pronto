// Apoio dos testes de tela: roda os scripts do navegador de verdade sobre as páginas de verdade dentro
// do jsdom, com dublês do que o jsdom não tem (janelas <dialog>, impressão, canvas, medidas, downloads).
import { JSDOM, VirtualConsole } from 'jsdom';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { carregarConteudo } from '../scripts/lib/conteudo.mjs';
import { criarSite } from '../scripts/lib/layout.mjs';
import { paginaEditor } from '../scripts/lib/paginas/editor.mjs';
import { criarPaginasFerramentas } from '../scripts/lib/paginas/ferramentas.mjs';
import { criarPaginas } from '../scripts/lib/paginas.mjs';
import { raiz } from './_apoio.mjs';

export const VERSAO = 'abc1234567';
export const configPadrao = JSON.parse(readFileSync(path.join(raiz, 'site.config.json'), 'utf8'));
export const configCompleta = {
  ...configPadrao,
  emailContato: 'contato@exemplo.com',
  adsenseClient: 'ca-pub-0000000000000000',
  ga4Id: 'G-TESTE12345',
};

const conteudo = await carregarConteudo(raiz);
conteudo.dataConteudo = '2026-12-30';
const modelosTexto = JSON.parse(readFileSync(path.join(raiz, 'conteudo/modelos.json'), 'utf8'));

/** As páginas do site com uma configuração: home, editor, carta e e-mail. */
export function paginasDe(cfg = configPadrao) {
  const site = criarSite(cfg, VERSAO);
  const base = criarPaginas(site, conteudo, modelosTexto);
  const ferramentas = criarPaginasFerramentas(site, base);
  return {
    home: () => base.home(),
    editor: () => ({ html: paginaEditor(site) }),
    objetivos: () => base.paginaObjetivos(),
    modelo: m => base.paginaModelo(m),
    carta: () => ferramentas.carta(),
    email: () => ferramentas.email(),
  };
}

/** Armazenamento que recusa tudo, como em alguns navegadores no modo privado. */
export function armazemBloqueado() {
  const nega = () => {
    throw new Error('armazenamento bloqueado');
  };
  return {
    getItem: nega,
    setItem: nega,
    removeItem: nega,
    key: nega,
    get length() {
      return nega();
    },
  };
}

const definir = (nome, valor) =>
  Object.defineProperty(globalThis, nome, { value: valor, configurable: true, writable: true });
let vez = 0;

/**
 * Abre uma página e roda os scripts pedidos nela.
 * o: { html, scripts, busca ('?x=1'), salvo (chaves do localStorage), armazem (dublê), semAcesso (o navegador nega
 *      até o acesso a window.localStorage), largura (px), medidas, semResizeObserver, semDialogo, clipboard,
 *      confirma, fetch, imagem, antes(document) }
 * Relógio: use t.mock.timers antes de abrir, para nada de uma página velha disparar em outra.
 */
export async function abrirPagina(t, o) {
  const dom = new JSDOM(o.html, {
    url: `https://exemplo.invalid/curriculo-pronto/${o.busca || ''}`,
    virtualConsole: new VirtualConsole(),
  });
  const real = dom.window;
  const { document } = real;
  for (const [k, v] of Object.entries(o.salvo || {})) real.localStorage.setItem(k, v);
  if (o.antes) o.antes(document);

  const chamadas = {
    recargas: 0,
    impressoes: 0,
    rolagens: [],
    downloads: [],
    copiados: [],
    perguntas: [],
    buscas: [],
    urls: [],
    liberadas: [],
    cortes: [],
    comandos: [],
  };
  const medidas = { largura: 0, altura: 0, margem: {}, ...o.medidas };

  // ----- o que falta no jsdom -----
  const proto = real.HTMLElement.prototype;
  Object.defineProperty(proto, 'innerText', {
    configurable: true,
    get() {
      return this.textContent;
    },
  });
  Object.defineProperty(real.Element.prototype, 'clientWidth', { configurable: true, get: () => medidas.largura });
  Object.defineProperty(real.Element.prototype, 'scrollHeight', { configurable: true, get: () => medidas.altura });
  real.Element.prototype.scrollIntoView = function () {
    chamadas.rolagens.push(this.id || this.dataset.item);
  };
  const dialogo = real.HTMLDialogElement.prototype;
  if (!o.semDialogo)
    dialogo.showModal = function () {
      this.setAttribute('open', '');
    };
  dialogo.close = function () {
    this.removeAttribute('open');
  };
  let selecionado = null;
  real.HTMLTextAreaElement.prototype.select = function () {
    selecionado = this.value;
  };
  document.execCommand = comando => {
    chamadas.comandos.push([comando, selecionado]);
    if (o.semCopiar) throw new Error('sem suporte');
    return true;
  };
  real.HTMLCanvasElement.prototype.getContext = function () {
    return { fillRect() {}, drawImage: (_img, ...medida) => chamadas.cortes.push(medida) };
  };
  real.HTMLCanvasElement.prototype.toDataURL = tipo => `data:${tipo};base64,/9j/4AAQSkZJRg==`;
  document.addEventListener('click', ev => {
    const link = ev.target.closest('a[download]');
    if (!link) return;
    ev.preventDefault();
    chamadas.downloads.push({ nome: link.download, blob: chamadas.urls.find(u => u.url === link.href)?.blob });
  });
  t.mock.method(URL, 'createObjectURL', blob => {
    const url = `blob:https://exemplo.invalid/${chamadas.urls.length}`;
    chamadas.urls.push({ url, blob });
    return url;
  });
  t.mock.method(URL, 'revokeObjectURL', url => chamadas.liberadas.push(url));

  // ----- a janela: a do jsdom, com os dublês por cima -----
  const quadros = [];
  const observadores = [];
  const navigator = {};
  if (o.clipboard) {
    navigator.clipboard = {
      writeText: texto =>
        o.clipboard === 'recusa'
          ? Promise.reject(new Error('negado'))
          : (chamadas.copiados.push(texto), Promise.resolve()),
    };
  }
  const local = o.armazem || real.localStorage;
  const extras = {
    location: {
      href: real.location.href,
      search: real.location.search,
      pathname: real.location.pathname,
      reload: () => chamadas.recargas++,
    },
    matchMedia: consulta => {
      const [, lado, px] = /\((min|max)-width: (\d+)px\)/.exec(consulta);
      const largura = o.largura || 1280;
      return { matches: lado === 'min' ? largura >= Number(px) : largura <= Number(px) };
    },
    scrollTo() {},
    print: () => chamadas.impressoes++,
    confirm: pergunta => (chamadas.perguntas.push(pergunta), o.confirma !== false),
  };
  if (!o.semResizeObserver) {
    extras.ResizeObserver = class {
      constructor(aviso) {
        this.aviso = aviso;
      }
      observe(alvo) {
        observadores.push([alvo, this.aviso]);
      }
    };
  }
  const janela = new Proxy(
    {},
    {
      has: (_a, k) => k in extras || k in real,
      set: (_a, k, v) => ((extras[k] = v), true),
      get(_a, k) {
        if (k === 'localStorage' || k === 'sessionStorage') {
          if (o.semAcesso) throw new Error('SecurityError: acesso negado');
          return k === 'localStorage' ? local : o.armazem || real.sessionStorage;
        }
        if (k in extras) return extras[k];
        const v = real[k];
        return typeof v === 'function' && !v.prototype ? v.bind(real) : v;
      },
    }
  );
  definir('window', janela);
  definir('document', document);
  definir('navigator', navigator);
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: () => janela.localStorage });
  definir('requestAnimationFrame', fn => quadros.push(fn));
  definir('ResizeObserver', extras.ResizeObserver);
  definir('getComputedStyle', el => ({
    paddingTop: medidas.margem[el.classList[0]] ?? '',
    paddingBottom: medidas.margem[el.classList[0]] ?? '',
  }));
  definir('fetch', async url => {
    chamadas.buscas.push(url);
    return o.fetch ? o.fetch(url) : respostaDoSite(url);
  });
  definir(
    'Image',
    class {
      set src(_url) {
        const { largura: naturalWidth, altura: naturalHeight, quebrada } = o.imagem || { largura: 800, altura: 1000 };
        Object.assign(this, { naturalWidth, naturalHeight });
        queueMicrotask(() => (quebrada ? this.onerror() : this.onload()));
      }
    }
  );

  const $ = seletor => document.querySelector(seletor);
  const evento = (alvo, tipo, dados = {}) => {
    const ev = Object.assign(new real.Event(tipo, { bubbles: true, cancelable: true }), dados);
    alvo.dispatchEvent(ev);
    return ev;
  };
  const p = {
    document,
    janela,
    chamadas,
    medidas,
    evento,
    $,
    $$: seletor => [...document.querySelectorAll(seletor)],
    texto: seletor => $(seletor).textContent.replace(/\s+/g, ' ').trim(),
    guardado: chave => JSON.parse(real.localStorage.getItem(chave)),
    clicar(alvo) {
      const el = typeof alvo === 'string' ? $(alvo) : alvo;
      if (!el) throw new Error(`não achei ${alvo}`);
      el.click();
    },
    digitar(seletor, valor, tipo = 'input') {
      const el = $(seletor);
      if (el.type === 'checkbox') el.checked = valor;
      else el.value = valor;
      return evento(el, tipo);
    },
    /** Escolhe um arquivo num <input type="file"> (ou cancela, sem arquivo). */
    async escolherArquivo(seletor, arquivo) {
      Object.defineProperty($(seletor), 'files', { configurable: true, value: arquivo ? [arquivo] : [] });
      evento($(seletor), 'change');
      await p.esperar();
    },
    /** Roda os quadros de animação pedidos. */
    quadro() {
      for (const fn of quadros.splice(0)) fn();
    },
    redimensionar() {
      for (const [, aviso] of observadores) aviso();
      evento(real, 'resize');
    },
    observados: () => observadores.map(([alvo]) => alvo.id),
    /** Deixa as promessas em andamento terminarem. */
    async esperar() {
      for (let i = 0; i < 5; i++) await new Promise(ok => setImmediate(ok));
    },
    terceiros: () =>
      p
        .$$('script[src]')
        .map(s => s.src)
        .filter(u => !u.startsWith('https://exemplo.invalid/')),
  };
  for (const s of o.scripts || []) await import(`../src/js/${s}.js?pagina=${++vez}`);
  await p.esperar();
  return p;
}

/** O que o servidor do site responderia para os dados do editor. */
function respostaDoSite(url) {
  const caminho = url.split('?')[0].replace('/curriculo-pronto/dados/', '');
  if (caminho === 'sugestoes.json') {
    const profissoes = conteudo.profissoes.map(x => ({
      slug: x.slug,
      nome: x.profissao,
      objetivos: x.objetivos,
      resumos: x.resumos,
      habilidades: [...x.habilidadesTecnicas, ...x.habilidadesComportamentais],
      realizacoes: x.realizacoes,
    }));
    return { ok: true, json: async () => ({ profissoes }) };
  }
  const prof = conteudo.profissoes.find(x => caminho === `exemplos/${x.slug}.json`);
  return prof ? { ok: true, json: async () => ({ profissao: prof.profissao, ...prof.exemplo }) } : { ok: false };
}
