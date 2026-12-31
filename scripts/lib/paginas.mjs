// Reúne as famílias de páginas de scripts/lib/paginas/. Cada função devolve { caminho, html }.

import { indiceArtigos, paginaArtigo } from './paginas/artigos.mjs';
import { criarContexto } from './paginas/comum.mjs';
import { paginaHabilidades, paginaObjetivos, paginaObjetivosArea, paginaResumos } from './paginas/frases.mjs';
import { home } from './paginas/inicio.mjs';
import { indiceModelos, paginaModelo } from './paginas/modelos.mjs';
import { indiceProfissoes, paginaProfissao } from './paginas/profissoes.mjs';

export function criarPaginas(site, conteudo, modelosTexto) {
  const ctx = criarContexto(site, conteudo, modelosTexto);
  return {
    home: () => home(ctx),
    indiceModelos: () => indiceModelos(ctx),
    paginaModelo: m => paginaModelo(ctx, m),
    paginaProfissao: p => paginaProfissao(ctx, p),
    indiceProfissoes: () => indiceProfissoes(ctx),
    paginaArtigo: artigo => paginaArtigo(ctx, artigo),
    indiceArtigos: tipo => indiceArtigos(ctx, tipo),
    paginaObjetivos: () => paginaObjetivos(ctx),
    paginaObjetivosArea: area => paginaObjetivosArea(ctx, area),
    paginaResumos: () => paginaResumos(ctx),
    paginaHabilidades: () => paginaHabilidades(ctx),
    pagina: ctx.pagina,
    md: ctx.md,
    textoDaPagina: ctx.textoDaPagina,
  };
}
