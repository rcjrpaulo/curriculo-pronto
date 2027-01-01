// Support for the screen tests: runs the real browser scripts on the real pages inside jsdom, with doubles for
// what jsdom does not have (<dialog> windows, printing, canvas, measurements, downloads).
import { JSDOM, VirtualConsole } from 'jsdom';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { loadContent } from '../scripts/lib/content.mjs';
import { createSite } from '../scripts/lib/layout.mjs';
import { editorPage } from '../scripts/lib/pages/editor.mjs';
import { createToolPages } from '../scripts/lib/pages/tools.mjs';
import { createPages } from '../scripts/lib/pages.mjs';
import { root } from './_support.mjs';

export const VERSION = 'abc1234567';
export const defaultConfig = JSON.parse(readFileSync(path.join(root, 'site.config.json'), 'utf8'));
export const fullConfig = {
  ...defaultConfig,
  contactEmail: 'contato@exemplo.com',
  adsenseClient: 'ca-pub-0000000000000000',
  ga4Id: 'G-TESTE12345',
};

const content = await loadContent(root);
content.contentDate = '2026-12-30';
const templateTexts = JSON.parse(readFileSync(path.join(root, 'content/templates.json'), 'utf8'));

/** The site pages with a given configuration: home, editor, letter and e-mail. */
export function pagesFor(cfg = defaultConfig) {
  const site = createSite(cfg, VERSION);
  const base = createPages(site, content, templateTexts);
  const tools = createToolPages(site, base);
  return {
    home: () => base.home(),
    editor: () => ({ html: editorPage(site) }),
    objectives: () => base.objectivesPage(),
    template: m => base.templatePage(m),
    letter: () => tools.letter(),
    email: () => tools.email(),
  };
}

/** Storage that refuses everything, as in some browsers in private mode. */
export function blockedStorage() {
  const deny = () => {
    throw new Error('storage blocked');
  };
  return {
    getItem: deny,
    setItem: deny,
    removeItem: deny,
    key: deny,
    get length() {
      return deny();
    },
  };
}

const define = (name, value) =>
  Object.defineProperty(globalThis, name, { value: value, configurable: true, writable: true });
let run = 0;

/**
 * Opens a page and runs the requested scripts in it.
 * o: { html, scripts, search ('?x=1'), saved (localStorage keys), storage (double), noAccess (the browser
 * denies even the access to window.localStorage), width (px), metrics, noResizeObserver, noDialog, clipboard,
 * confirm, fetch, image, before(document) }
 * Clock: use t.mock.timers before opening, so that nothing from an old page fires in another one.
 */
export async function openPage(t, o) {
  const dom = new JSDOM(o.html, {
    url: `https://exemplo.invalid/curriculo-pronto/${o.search || ''}`,
    virtualConsole: new VirtualConsole(),
  });
  const real = dom.window;
  const { document } = real;
  for (const [k, v] of Object.entries(o.saved || {})) real.localStorage.setItem(k, v);
  if (o.before) o.before(document);

  const calls = {
    reloads: 0,
    prints: 0,
    scrolls: [],
    downloads: [],
    copied: [],
    questions: [],
    fetches: [],
    urls: [],
    revoked: [],
    crops: [],
    commands: [],
  };
  const metrics = { width: 0, height: 0, margin: {}, ...o.metrics };

  // ----- what jsdom is missing -----
  const proto = real.HTMLElement.prototype;
  Object.defineProperty(proto, 'innerText', {
    configurable: true,
    get() {
      return this.textContent;
    },
  });
  Object.defineProperty(real.Element.prototype, 'clientWidth', { configurable: true, get: () => metrics.width });
  Object.defineProperty(real.Element.prototype, 'scrollHeight', { configurable: true, get: () => metrics.height });
  real.Element.prototype.scrollIntoView = function () {
    calls.scrolls.push(this.id || this.dataset.item);
  };
  const dialog = real.HTMLDialogElement.prototype;
  if (!o.noDialog)
    dialog.showModal = function () {
      this.setAttribute('open', '');
    };
  dialog.close = function () {
    this.removeAttribute('open');
  };
  let selected = null;
  real.HTMLTextAreaElement.prototype.select = function () {
    selected = this.value;
  };
  document.execCommand = command => {
    calls.commands.push([command, selected]);
    if (o.noCopy) throw new Error('no support');
    return true;
  };
  real.HTMLCanvasElement.prototype.getContext = function () {
    return { fillRect() {}, drawImage: (_img, ...measure) => calls.crops.push(measure) };
  };
  real.HTMLCanvasElement.prototype.toDataURL = type => `data:${type};base64,/9j/4AAQSkZJRg==`;
  document.addEventListener('click', ev => {
    const link = ev.target.closest('a[download]');
    if (!link) return;
    ev.preventDefault();
    calls.downloads.push({ name: link.download, blob: calls.urls.find(u => u.url === link.href)?.blob });
  });
  t.mock.method(URL, 'createObjectURL', blob => {
    const url = `blob:https://exemplo.invalid/${calls.urls.length}`;
    calls.urls.push({ url, blob });
    return url;
  });
  t.mock.method(URL, 'revokeObjectURL', url => calls.revoked.push(url));

  // ----- the window: the jsdom one, with the doubles on top -----
  const frames = [];
  const observers = [];
  const navigator = {};
  if (o.clipboard) {
    navigator.clipboard = {
      writeText: text =>
        o.clipboard === 'deny' ? Promise.reject(new Error('denied')) : (calls.copied.push(text), Promise.resolve()),
    };
  }
  const localStorage = o.storage || real.localStorage;
  const extras = {
    location: {
      href: real.location.href,
      search: real.location.search,
      pathname: real.location.pathname,
      reload: () => calls.reloads++,
    },
    matchMedia: query => {
      const [, side, px] = /\((min|max)-width: (\d+)px\)/.exec(query);
      const width = o.width || 1280;
      return { matches: side === 'min' ? width >= Number(px) : width <= Number(px) };
    },
    scrollTo() {},
    print: () => calls.prints++,
    confirm: question => (calls.questions.push(question), o.confirm !== false),
  };
  if (!o.noResizeObserver) {
    extras.ResizeObserver = class {
      constructor(notify) {
        this.notify = notify;
      }
      observe(target) {
        observers.push([target, this.notify]);
      }
    };
  }
  const win = new Proxy(
    {},
    {
      has: (_a, k) => k in extras || k in real,
      set: (_a, k, v) => ((extras[k] = v), true),
      get(_a, k) {
        if (k === 'localStorage' || k === 'sessionStorage') {
          if (o.noAccess) throw new Error('SecurityError: access denied');
          return k === 'localStorage' ? localStorage : o.storage || real.sessionStorage;
        }
        if (k in extras) return extras[k];
        const v = real[k];
        return typeof v === 'function' && !v.prototype ? v.bind(real) : v;
      },
    }
  );
  define('window', win);
  define('document', document);
  define('navigator', navigator);
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: () => win.localStorage });
  define('requestAnimationFrame', fn => frames.push(fn));
  define('ResizeObserver', extras.ResizeObserver);
  define('getComputedStyle', el => ({
    paddingTop: metrics.margin[el.classList[0]] ?? '',
    paddingBottom: metrics.margin[el.classList[0]] ?? '',
  }));
  define('fetch', async url => {
    calls.fetches.push(url);
    return o.fetch ? o.fetch(url) : siteResponse(url);
  });
  define(
    'Image',
    class {
      set src(_url) {
        const { width: naturalWidth, height: naturalHeight, broken } = o.image || { width: 800, height: 1000 };
        Object.assign(this, { naturalWidth, naturalHeight });
        queueMicrotask(() => (broken ? this.onerror() : this.onload()));
      }
    }
  );

  const $ = selector => document.querySelector(selector);
  const fire = (target, type, data = {}) => {
    const ev = Object.assign(new real.Event(type, { bubbles: true, cancelable: true }), data);
    target.dispatchEvent(ev);
    return ev;
  };
  const p = {
    document,
    win,
    calls,
    metrics,
    fire,
    $,
    $$: selector => [...document.querySelectorAll(selector)],
    text: selector => $(selector).textContent.replace(/\s+/g, ' ').trim(),
    saved: key => JSON.parse(real.localStorage.getItem(key)),
    click(target) {
      const el = typeof target === 'string' ? $(target) : target;
      if (!el) throw new Error(`could not find ${target}`);
      el.click();
    },
    type(selector, value, type = 'input') {
      const el = $(selector);
      if (el.type === 'checkbox') el.checked = value;
      else el.value = value;
      return fire(el, type);
    },
    /** Chooses a file in an <input type="file"> (or cancels, without a file). */
    async chooseFile(selector, file) {
      Object.defineProperty($(selector), 'files', { configurable: true, value: file ? [file] : [] });
      fire($(selector), 'change');
      await p.settle();
    },
    /** Runs the requested animation frames. */
    frame() {
      for (const fn of frames.splice(0)) fn();
    },
    resize() {
      for (const [, notify] of observers) notify();
      fire(real, 'resize');
    },
    observed: () => observers.map(([target]) => target.id),
    /** Lets the pending promises finish. */
    async settle() {
      for (let i = 0; i < 5; i++) await new Promise(ok => setImmediate(ok));
    },
    thirdParties: () =>
      p
        .$$('script[src]')
        .map(s => s.src)
        .filter(u => !u.startsWith('https://exemplo.invalid/')),
  };
  for (const s of o.scripts || []) await import(`../src/js/${s}.js?run=${++run}`);
  await p.settle();
  return p;
}

/** What the site server would answer for the editor data. */
function siteResponse(url) {
  const path = url.split('?')[0].replace('/curriculo-pronto/data/', '');
  if (path === 'suggestions.json') {
    const occupations = content.occupations.map(x => ({
      slug: x.slug,
      name: x.occupation,
      objectives: x.objectives,
      summaries: x.summaries,
      skills: [...x.technicalSkills, ...x.softSkills],
      achievements: x.achievements,
    }));
    return { ok: true, json: async () => ({ occupations }) };
  }
  const occupation = content.occupations.find(x => path === `examples/${x.slug}.json`);
  return occupation
    ? { ok: true, json: async () => ({ occupation: occupation.occupation, ...occupation.example }) }
    : { ok: false };
}
