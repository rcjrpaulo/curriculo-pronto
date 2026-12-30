// Localiza o Chrome/Chromium já instalado (não baixamos navegador).
import { existsSync } from 'node:fs';

const CANDIDATOS = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
];

export function caminhoDoChrome() {
  const achado = CANDIDATOS.find((c) => c && existsSync(c));
  if (!achado) throw new Error('Chrome não encontrado. Defina a variável CHROME_PATH com o caminho do executável.');
  return achado;
}
