// Takes screenshots (mobile 390x844 and desktop 1280x900) of the main pages, with the Chrome installed on the
// machine. Needs the site running: `npm run build && npm run serve` in another terminal.
//   npm run screenshots                 -> writes to ./screenshots (folder ignored by git)
//   CP_OUTPUT=/other/folder CP_URL=http://localhost:8103/curriculo-pronto npm run screenshots
//   npm run screenshots -- /sobre/ /guias/   -> only these paths
//   CP_LIGHT=1 or CP_DARK=1 forces the theme; CP_FULL=1 captures the full page
import { mkdir, readFile } from 'node:fs/promises';
import { mkdtempSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { chromePath } from './lib/chrome.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(await readFile(path.join(root, 'site.config.json'), 'utf8'));
const base = process.env.CP_URL || `http://localhost:${process.env.PORT || 8103}${cfg.basePath || ''}`;
const output = process.env.CP_OUTPUT || path.join(root, 'screenshots');
const DEFAULT_PATHS = [
  '/',
  '/criar-curriculo/?exemplo=vendedor',
  '/modelos-de-curriculo/',
  '/curriculo-de-vendedor/',
  '/guias/como-fazer-um-curriculo/',
  '/privacidade/',
];
const routes = process.argv.slice(2).length ? process.argv.slice(2) : DEFAULT_PATHS;
const SCREENS = [
  { name: 'mobile', width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  { name: 'desktop', width: 1280, height: 900, deviceScaleFactor: 1 },
];
const full = process.env.CP_FULL === '1';

await mkdir(output, { recursive: true });
const profile = mkdtempSync(path.join(process.env.CP_TMP || os.tmpdir(), 'cp-screenshots-'));
const browser = await puppeteer.launch({
  executablePath: chromePath(),
  headless: true,
  userDataDir: profile,
  args: ['--disable-gpu'],
});
let problems = 0;
try {
  for (const screen of SCREENS) {
    const page = await browser.newPage();
    await page.setViewport(screen);
    // Without CP_DARK/CP_LIGHT, the system theme applies (the site follows the system).
    if (process.env.CP_DARK === '1') await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
    if (process.env.CP_LIGHT === '1')
      await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
    page.on('console', m => {
      if (m.type() === 'error') {
        problems++;
        console.error(`[console ${screen.name}] ${m.text()}`);
      }
    });
    page.on('pageerror', e => {
      problems++;
      console.error(`[error ${screen.name}] ${e.message}`);
    });
    for (const route of routes) {
      await page.goto(base + route, { waitUntil: 'networkidle0' });
      if (route.startsWith('/criar-curriculo/')) await page.waitForSelector('html[data-editor-ready="1"]');
      await new Promise(r => setTimeout(r, 250));
      const name = `${route.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'home'}-${screen.name}${process.env.CP_DARK === '1' ? '-dark' : ''}.png`;
      await page.screenshot({ path: path.join(output, name), fullPage: full });
      console.log('screenshot', name);
    }
    await page.close();
  }
} finally {
  await browser.close();
}
if (problems) {
  console.error(`${problems} console error(s) during the screenshots.`);
  process.exit(1);
}
