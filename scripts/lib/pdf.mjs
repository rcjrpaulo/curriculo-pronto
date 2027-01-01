// Reads the text and the number of pages of a PDF, so that the e2e can check that the résumé comes out with
// real text. Uses pdftotext (poppler) if it exists; on macOS, falls back to PDFKit through swift.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

// Counts the pages straight from the file bytes ("/Type /Page" objects).
export function countPages(file) {
  const raw = readFileSync(file).toString('latin1');
  return (raw.match(/\/Type\s*\/Page(?![a-zA-Z])/g) || []).length;
}

function tryRun(command, args) {
  try {
    return execFileSync(command, args, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 120000,
    });
  } catch {
    return null;
  }
}

// Returns { text, pages, tool } or null when there is no tool to extract the text.
export function readPdf(file) {
  const popplerText = tryRun('pdftotext', [file, '-']);
  if (popplerText !== null) return { text: popplerText, pages: countPages(file), tool: 'pdftotext' };
  if (process.platform === 'darwin') {
    // `arch -arm64` covers the case of Node running under Rosetta on an Apple Silicon Mac.
    const script = path.join(here, 'pdf-text.swift');
    const output = tryRun('arch', ['-arm64', 'swift', script, file]) ?? tryRun('swift', [script, file]);
    if (output !== null) {
      const m = /^PAGES=(\d+)\n/.exec(output);
      return {
        text: output.replace(/^PAGES=\d+\n/, ''),
        pages: m ? Number(m[1]) : countPages(file),
        tool: 'PDFKit',
      };
    }
  }
  return null;
}
