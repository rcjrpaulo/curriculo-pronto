// Valida o currículo de exemplo embutido em um arquivo de profissão.

import { IDS_MODELOS, corValida, lerData, normalizarCurriculo } from '../../src/js/modelo.js';
import { verificar } from '../../src/js/verificador.js';
import { PROIBIDO, checarChaves } from './regras.mjs';

// O exemplo é de uma pessoa inventada, e tem de parecer inventado: nada de telefone ou e-mail que possa existir.
function conferirPessoa(erros, onde, p) {
  if (p.nome.trim().split(/\s+/).length < 2) erros.push(`${onde}.pessoal.nome: use nome e sobrenome fictícios`);
  if (!/^\(\d{2}\) 9\d{4}-0000$/.test(p.telefone))
    erros.push(`${onde}.pessoal.telefone: use um número claramente fictício no formato "(DD) 9XXXX-0000"`);
  if (!/^[a-z0-9._-]+@exemplo\.com$/.test(p.email))
    erros.push(`${onde}.pessoal.email: use um e-mail fictício terminado em @exemplo.com`);
  if (!p.cidade.trim()) erros.push(`${onde}.pessoal.cidade: informe cidade e UF`);
  if (p.linkedin && !/^linkedin\.com\/in\/[a-z0-9-]+-exemplo$/.test(p.linkedin))
    erros.push(`${onde}.pessoal.linkedin: deixe vazio ou use "linkedin.com/in/nome-exemplo"`);
  if (p.site && !/exemplo\.com/.test(p.site))
    erros.push(`${onde}.pessoal.site: deixe vazio ou use um endereço em exemplo.com`);
}

function conferirConteudo(erros, onde, c) {
  if (!c.objetivo.trim()) erros.push(`${onde}.objetivo: o exemplo precisa de objetivo`);
  if (c.formacao.length < 1) erros.push(`${onde}.formacao: o exemplo precisa de pelo menos uma formação`);
  if (c.habilidades.length < 6 || c.habilidades.length > 12)
    erros.push(`${onde}.habilidades: use de 6 a 12 habilidades (tem ${c.habilidades.length})`);
  const tudo = JSON.stringify(c);
  for (const re of PROIBIDO) if (re.test(tudo)) erros.push(`${onde}: contém trecho proibido (${re})`);
}

function conferirDatas(erros, onde, experiencias) {
  for (const [i, e] of experiencias.entries()) {
    if (e.inicio && !lerData(e.inicio))
      erros.push(`${onde}.experiencias[${i}].inicio: data inválida "${e.inicio}" (use MM/AAAA ou AAAA)`);
    if (e.fim && !lerData(e.fim)) erros.push(`${onde}.experiencias[${i}].fim: data inválida "${e.fim}"`);
    if (e.atual && e.fim) erros.push(`${onde}.experiencias[${i}]: se "atual" é true, deixe "fim" vazio`);
  }
}

const TOLERADOS = new Set(['intervalo', 'sem-numeros', 'modelo-sem-experiencia', 'habilidades-poucas']);

/** O exemplo tem de passar no nosso próprio verificador sem nada a corrigir. */
function conferirNoVerificador(erros, onde, exemplo) {
  const avisos = verificar(
    { modelo: exemplo.modelo, curriculo: exemplo.curriculo },
    { hoje: new Date('2026-12-30T12:00:00Z') }
  );
  for (const a of avisos.filter(x => x.nivel === 'corrigir')) {
    erros.push(`${onde}: o verificador do site acusa "${a.titulo}" (${a.id})`);
  }
  for (const a of avisos.filter(x => x.nivel === 'melhorar' && !TOLERADOS.has(x.id))) {
    erros.push(`${onde}: o verificador do site sugere "${a.titulo}" (${a.id}). O exemplo deve estar limpo.`);
  }
}

export function validarExemplo(exemplo, caminho = 'exemplo') {
  const erros = [];
  if (!checarChaves(erros, caminho, exemplo, ['modelo', 'cor', 'curriculo'])) return erros;
  if (!IDS_MODELOS.includes(exemplo.modelo))
    erros.push(`${caminho}.modelo: "${exemplo.modelo}" não existe (use ${IDS_MODELOS.join(', ')})`);
  if (!corValida(exemplo.cor)) erros.push(`${caminho}.cor: use uma cor no formato #rrggbb`);

  const c = exemplo.curriculo;
  if (!c || typeof c !== 'object') {
    erros.push(`${caminho}.curriculo: precisa ser um objeto`);
    return erros;
  }
  const normalizado = normalizarCurriculo(c);
  if (JSON.stringify(normalizado) !== JSON.stringify(c)) {
    erros.push(
      `${caminho}.curriculo: não está no formato canônico. Precisa ter exatamente os campos, na ordem e com os tipos de curriculoVazio() em src/js/modelo.js ` +
        '(todos os campos presentes, mesmo vazios; "situacao" e "nivel" com valores permitidos; habilidades sem itens vazios).'
    );
    return erros;
  }
  const onde = `${caminho}.curriculo`;
  conferirPessoa(erros, onde, c.pessoal);
  conferirConteudo(erros, onde, c);
  conferirDatas(erros, onde, c.experiencias);
  conferirNoVerificador(erros, onde, exemplo);
  return erros;
}
