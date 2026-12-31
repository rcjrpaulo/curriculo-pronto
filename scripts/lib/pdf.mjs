// Lê o texto e o número de páginas de um PDF, para o e2e conferir que o currículo sai com texto
// de verdade. Usa o pdftotext (poppler) se existir; no macOS, cai para o PDFKit via swift.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = path.dirname(fileURLToPath(import.meta.url));

// Conta as páginas direto nos bytes do arquivo (objetos "/Type /Page").
export function contarPaginas(arquivo) {
  const bruto = readFileSync(arquivo).toString('latin1');
  return (bruto.match(/\/Type\s*\/Page(?![a-zA-Z])/g) || []).length;
}

function tentar(comando, argumentos) {
  try {
    return execFileSync(comando, argumentos, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 120000,
    });
  } catch {
    return null;
  }
}

// Devolve { texto, paginas, ferramenta } ou null se não houver ferramenta para extrair texto.
export function lerPdf(arquivo) {
  const comPoppler = tentar('pdftotext', [arquivo, '-']);
  if (comPoppler !== null) return { texto: comPoppler, paginas: contarPaginas(arquivo), ferramenta: 'pdftotext' };
  if (process.platform === 'darwin') {
    // `arch -arm64` cobre o caso de o Node estar rodando por Rosetta em Mac com Apple Silicon.
    const roteiro = path.join(aqui, 'pdf-texto.swift');
    const saida = tentar('arch', ['-arm64', 'swift', roteiro, arquivo]) ?? tentar('swift', [roteiro, arquivo]);
    if (saida !== null) {
      const m = /^PAGINAS=(\d+)\n/.exec(saida);
      return {
        texto: saida.replace(/^PAGINAS=\d+\n/, ''),
        paginas: m ? Number(m[1]) : contarPaginas(arquivo),
        ferramenta: 'PDFKit',
      };
    }
  }
  return null;
}
