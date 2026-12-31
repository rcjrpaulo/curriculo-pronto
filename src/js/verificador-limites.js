// Limites do verificador, num lugar só, e o jeito de registrar um aviso.

export const LIMITES = {
  objetivoMax: 300,
  resumoMin: 80,
  resumoMax: 700,
  descricaoMaxLinhas: 6,
  descricaoMaxCaracteres: 750,
  linhaMax: 230,
  habilidadesMin: 4,
  habilidadesMax: 14,
  habilidadeMaxCaracteres: 45,
  cursosMax: 8,
  paginasMax: 2,
  intervaloMeses: 12,
};

/** Junta os avisos na ordem em que as regras rodam, que é a ordem em que aparecem na tela. */
export function criarColetor() {
  const avisos = [];
  const add = (nivel, id, secao, titulo, detalhe, extra = {}) =>
    avisos.push({ nivel, id, secao, titulo, detalhe, ...extra });
  return { avisos, add };
}
