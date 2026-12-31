// Valida os arquivos de conteúdo.
//   npm run validar                          -> valida tudo (é o que o build e o CI usam)
//   node scripts/validar.mjs conteudo/profissoes/vendedor.json [outro.json ...]
//                                             -> valida só os arquivos indicados (útil enquanto se escreve)

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregarConteudo, validarTudo } from './lib/conteudo.mjs';
import { validarProfissao } from './lib/validacao.mjs';

const raiz = process.env.CP_RAIZ ? path.resolve(process.env.CP_RAIZ) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); // CP_RAIZ: só para os testes
const arquivos = process.argv.slice(2).filter((a) => !a.startsWith('--'));

async function principal() {
  if (arquivos.length > 0) {
    const areas = JSON.parse(await readFile(path.join(raiz, 'conteudo/areas.json'), 'utf8'));
    let falhas = 0;
    for (const arq of arquivos) {
      const caminho = path.resolve(arq);
      let obj;
      try {
        obj = JSON.parse(await readFile(caminho, 'utf8'));
      } catch (e) {
        console.error(`✗ ${arq}\n    JSON inválido: ${e.message}`);
        falhas++;
        continue;
      }
      const erros = validarProfissao(obj, {
        slugArquivo: path.basename(caminho, '.json'),
        areas: new Set(areas.map((a) => a.slug)),
        slugsExistentes: null,
      });
      if (erros.length) {
        falhas++;
        console.error(`✗ ${arq}`);
        for (const e of erros) console.error(`    ${e}`);
      } else {
        console.log(`✓ ${arq}`);
      }
    }
    if (falhas) process.exit(1);
    console.log('\nArquivos válidos. Rode "npm run validar" no fim para conferir as referências entre arquivos.');
    return;
  }

  const conteudo = await carregarConteudo(raiz);
  const erros = validarTudo(conteudo);
  if (erros.length) {
    for (const e of erros) console.error(`✗ ${e}`);
    console.error(`\n${erros.length} problema(s) de conteúdo.`);
    process.exit(1);
  }
  console.log(
    `Conteúdo válido: ${conteudo.profissoes.length} profissões, ${conteudo.situacoes.length} situações, ${conteudo.guias.length} guias, ${conteudo.areas.length} áreas.`,
  );
}

principal().catch((e) => {
  console.error(e);
  process.exit(1);
});
