// Verificador do currículo: regras fixas e explicáveis. Nada de "nota" inventada.
// Cada regra devolve um aviso com o que está errado e como corrigir. As regras moram nos verificador-*.js,
// separadas por parte do currículo; aqui fica só a ordem em que elas rodam.
// Função pura: recebe o documento e, se souber, a quantidade de páginas medida na tela.

import { normalizarCurriculo } from './modelo.js';
import { verificarExperiencias, verificarFormacao } from './verificador-historico.js';
import { LIMITES, criarColetor } from './verificador-limites.js';
import { verificarListas } from './verificador-listas.js';
import { verificarPessoal } from './verificador-pessoal.js';
import { verificarMaiusculas, verificarTextos } from './verificador-textos.js';

function verificarModelo(add, c, modelo) {
  if (c.experiencias.length === 0 && (modelo === 'executivo' || modelo === 'compacto')) {
    add(
      'melhorar',
      'modelo-sem-experiencia',
      'modelo',
      'Este modelo destaca a experiência',
      'Como você ainda não listou experiência, o modelo "Primeiro Emprego" valoriza melhor a formação e os cursos.'
    );
  }
}

function verificarPaginas(add, medidas) {
  const paginas = Number(medidas);
  if (Number.isFinite(paginas) && paginas > 0) {
    if (paginas > LIMITES.paginasMax) {
      add(
        'melhorar',
        'paginas-demais',
        'modelo',
        `O currículo está com ${Math.ceil(paginas)} páginas`,
        'O ideal é uma página, no máximo duas. Corte experiências antigas, cursos sem relação com a vaga e descrições longas, ou use o modelo Compacto.'
      );
    } else if (paginas > 1 && paginas <= 1.15) {
      add(
        'melhorar',
        'pagina-quase',
        'modelo',
        'Falta pouco para caber em uma página',
        'Só algumas linhas passaram para a segunda página. Enxugue um pouco o texto ou troque para o modelo Compacto.'
      );
    }
  }
}

export function verificar(documento, opcoes = {}) {
  const doc = documento || {};
  const c = normalizarCurriculo(doc.curriculo);
  const { avisos, add } = criarColetor();
  verificarPessoal(add, c);
  verificarTextos(add, c);
  verificarExperiencias(add, c, opcoes.hoje instanceof Date ? opcoes.hoje : new Date());
  verificarFormacao(add, c);
  verificarListas(add, c);
  verificarMaiusculas(add, c);
  verificarModelo(add, c, doc.modelo);
  verificarPaginas(add, opcoes.paginas);
  return avisos;
}

export function resumoDaVerificacao(avisos) {
  const corrigir = avisos.filter(a => a.nivel === 'corrigir').length;
  const melhorar = avisos.filter(a => a.nivel === 'melhorar').length;
  return { corrigir, melhorar, total: avisos.length };
}
