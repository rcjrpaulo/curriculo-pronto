// Generates the static PNGs (icons and sharing image) from SVG/HTML, using the Chrome installed on the machine
// through puppeteer-core.
// Run it only when the visual identity changes: `npm run images`. The result is versioned in src/static.
import { readFile, mkdir } from 'node:fs/promises';
import { mkdtempSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import os from 'node:os';
import puppeteer from 'puppeteer-core';
import { chromePath } from './lib/chrome.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const destination = path.join(root, 'src', 'static');
const cfg = JSON.parse(await readFile(path.join(root, 'site.config.json'), 'utf8'));
const svg = await readFile(path.join(destination, 'favicon.svg'), 'utf8');
const mark = svg.replace('<svg ', '<svg width="100%" height="100%" ');

const NAMES = { 48: 'favicon-48.png', 180: 'apple-touch-icon.png' };
const icon = (size, padding) => ({
  file: NAMES[size] || `icone-${size}.png`,
  width: size,
  height: size,
  html: `<body style="margin:0;background:#fbf8f2;display:grid;place-items:center;height:100vh">
    <div style="width:${100 - padding * 2}%;height:${100 - padding * 2}%">${mark}</div></body>`,
});

const lines = widths =>
  widths
    .map(w => `<div style="height:9px;width:${w}%;background:#e2dacd;border-radius:3px;margin-top:11px"></div>`)
    .join('');

const og = {
  file: 'og.png',
  width: 1200,
  height: 630,
  html: `<body style="margin:0;height:100vh;overflow:hidden;background:#fbf8f2;font-family:Georgia,serif;color:#1c242e;display:flex;align-items:center">
    <div style="padding:0 0 0 84px;width:640px">
      <div style="display:flex;align-items:center;gap:18px;font:700 34px system-ui,Arial,sans-serif">
        <span style="width:64px;height:64px;display:block">${mark}</span>${cfg.name}
      </div>
      <h1 style="font-size:68px;line-height:1.06;margin:44px 0 26px;letter-spacing:-1px">Seu currículo pronto em minutos</h1>
      <p style="font:500 30px/1.35 system-ui,Arial,sans-serif;color:#55606d;margin:0">Download grátis em PDF, sem cadastro.<br>Seus dados ficam só no seu aparelho.</p>
    </div>
    <div style="margin-left:auto;margin-right:-30px;width:400px;height:566px;background:#fff;border-radius:10px;box-shadow:0 20px 60px rgba(30,25,10,.2);transform:rotate(4deg);padding:44px 40px;box-sizing:border-box">
      <div style="height:22px;width:62%;background:#0d6a55;border-radius:4px"></div>
      <div style="height:10px;width:44%;background:#cfc5b4;border-radius:3px;margin-top:14px"></div>
      <div style="height:3px;background:#0d6a55;margin:26px 0"></div>
      ${lines([90, 96, 72])}
      <div style="height:12px;width:36%;background:#f3b63f;border-radius:3px;margin-top:34px"></div>
      ${lines([94, 88, 97, 60])}
      <div style="height:12px;width:30%;background:#f3b63f;border-radius:3px;margin-top:34px"></div>
      ${lines([92, 80, 86])}
    </div></body>`,
};

const tasks = [icon(48, 0), icon(180, 8), icon(192, 8), icon(512, 10), og];

await mkdir(destination, { recursive: true });
const profile = mkdtempSync(path.join(process.env.CP_TMP || os.tmpdir(), 'cp-images-'));
const browser = await puppeteer.launch({
  executablePath: chromePath(),
  headless: true,
  userDataDir: profile,
  args: ['--disable-gpu'],
});
try {
  const page = await browser.newPage();
  for (const t of tasks) {
    await page.setViewport({ width: t.width, height: t.height, deviceScaleFactor: 1 });
    await page.setContent(`<!doctype html><html lang="pt-BR"><meta charset="utf-8">${t.html}</html>`);
    await page.screenshot({ path: path.join(destination, t.file), type: 'png' });
    console.log('generated', t.file);
  }
} finally {
  await browser.close();
}
