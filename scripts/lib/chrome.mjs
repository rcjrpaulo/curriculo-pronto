// Finds the Chrome/Chromium already installed (we do not download a browser).
import { existsSync } from 'node:fs';

const CANDIDATES = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
];

export function chromePath() {
  const found = CANDIDATES.find(c => c && existsSync(c));
  if (!found) throw new Error('Chrome not found. Set the CHROME_PATH variable to the path of the executable.');
  return found;
}
