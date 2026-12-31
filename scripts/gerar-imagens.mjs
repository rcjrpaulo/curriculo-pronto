// Gera os PNG estáticos (ícones e imagem de compartilhamento) a partir de SVG/HTML,
// usando o Chrome instalado na máquina via puppeteer-core.
// Rode só quando mudar a identidade visual: `npm run imagens`. O resultado fica versionado em src/estatico.
import { readFile, mkdir } from 'node:fs/promises';
import { mkdtempSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import os from 'node:os';
import puppeteer from 'puppeteer-core';
import { caminhoDoChrome } from './lib/chrome.mjs';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const destino = path.join(raiz, 'src', 'estatico');
const cfg = JSON.parse(await readFile(path.join(raiz, 'site.config.json'), 'utf8'));
const svg = await readFile(path.join(destino, 'favicon.svg'), 'utf8');
const marca = svg.replace('<svg ', '<svg width="100%" height="100%" ');

const NOMES = { 48: 'favicon-48.png', 180: 'apple-touch-icon.png' };
const icone = (tamanho, folga) => ({
  arquivo: NOMES[tamanho] || `icone-${tamanho}.png`,
  largura: tamanho,
  altura: tamanho,
  html: `<body style="margin:0;background:#fbf8f2;display:grid;place-items:center;height:100vh">
    <div style="width:${100 - folga * 2}%;height:${100 - folga * 2}%">${marca}</div></body>`,
});

const linhas = larguras =>
  larguras
    .map(w => `<div style="height:9px;width:${w}%;background:#e2dacd;border-radius:3px;margin-top:11px"></div>`)
    .join('');

const og = {
  arquivo: 'og.png',
  largura: 1200,
  altura: 630,
  html: `<body style="margin:0;height:100vh;overflow:hidden;background:#fbf8f2;font-family:Georgia,serif;color:#1c242e;display:flex;align-items:center">
    <div style="padding:0 0 0 84px;width:640px">
      <div style="display:flex;align-items:center;gap:18px;font:700 34px system-ui,Arial,sans-serif">
        <span style="width:64px;height:64px;display:block">${marca}</span>${cfg.nome}
      </div>
      <h1 style="font-size:68px;line-height:1.06;margin:44px 0 26px;letter-spacing:-1px">Seu currículo pronto em minutos</h1>
      <p style="font:500 30px/1.35 system-ui,Arial,sans-serif;color:#55606d;margin:0">Download grátis em PDF, sem cadastro.<br>Seus dados ficam só no seu aparelho.</p>
    </div>
    <div style="margin-left:auto;margin-right:-30px;width:400px;height:566px;background:#fff;border-radius:10px;box-shadow:0 20px 60px rgba(30,25,10,.2);transform:rotate(4deg);padding:44px 40px;box-sizing:border-box">
      <div style="height:22px;width:62%;background:#0d6a55;border-radius:4px"></div>
      <div style="height:10px;width:44%;background:#cfc5b4;border-radius:3px;margin-top:14px"></div>
      <div style="height:3px;background:#0d6a55;margin:26px 0"></div>
      ${linhas([90, 96, 72])}
      <div style="height:12px;width:36%;background:#f3b63f;border-radius:3px;margin-top:34px"></div>
      ${linhas([94, 88, 97, 60])}
      <div style="height:12px;width:30%;background:#f3b63f;border-radius:3px;margin-top:34px"></div>
      ${linhas([92, 80, 86])}
    </div></body>`,
};

const tarefas = [icone(48, 0), icone(180, 8), icone(192, 8), icone(512, 10), og];

await mkdir(destino, { recursive: true });
const perfil = mkdtempSync(path.join(process.env.CP_TMP || os.tmpdir(), 'cp-imagens-'));
const navegador = await puppeteer.launch({
  executablePath: caminhoDoChrome(),
  headless: true,
  userDataDir: perfil,
  args: ['--disable-gpu'],
});
try {
  const pagina = await navegador.newPage();
  for (const t of tarefas) {
    await pagina.setViewport({ width: t.largura, height: t.altura, deviceScaleFactor: 1 });
    await pagina.setContent(`<!doctype html><html lang="pt-BR"><meta charset="utf-8">${t.html}</html>`);
    await pagina.screenshot({ path: path.join(destino, t.arquivo), type: 'png' });
    console.log('gerado', t.arquivo);
  }
} finally {
  await navegador.close();
}
