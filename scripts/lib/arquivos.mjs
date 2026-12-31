// Leitura de pastas, comum ao build e à conferência do site.
import { readdir } from 'node:fs/promises';
import path from 'node:path';

/** Todos os arquivos de uma pasta, com subpastas, em ordem: a versão do site é um hash e depende dela. */
export async function arquivosDe(dir) {
  const saida = [];
  for (const item of await readdir(dir, { withFileTypes: true })) {
    const caminho = path.join(dir, item.name);
    if (item.isDirectory()) saida.push(...(await arquivosDe(caminho)));
    else saida.push(caminho);
  }
  return saida.sort();
}
