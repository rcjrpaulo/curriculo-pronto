// Definição do formulário do editor: seções, campos, dicas e máscaras.
// Fica separado do editor.js para poder ser testado no Node (as máscaras são funções puras).

import { NIVEIS_IDIOMA, SITUACOES_FORMACAO } from './modelo.js';

export const SECOES = [
  {
    id: 'pessoal',
    titulo: 'Dados pessoais',
    tipo: 'campos',
    ajuda: 'Só o necessário para a empresa falar com você. CPF, RG, estado civil e endereço completo ficam de fora.',
    campos: [
      {
        id: 'nome',
        rotulo: 'Nome completo',
        auto: 'name',
        exemplo: 'Maria Aparecida de Souza',
        dica: 'Como está nos documentos, sem apelido.',
      },
      {
        id: 'cargo',
        rotulo: 'Cargo ou área que você procura',
        exemplo: 'Auxiliar administrativo',
        dica: 'Aparece logo abaixo do nome. Use o mesmo nome do anúncio da vaga.',
      },
      {
        id: 'telefone',
        rotulo: 'Telefone ou WhatsApp',
        tipo: 'tel',
        auto: 'tel-national',
        modo: 'tel',
        mascara: 'telefone',
        exemplo: '(11) 91234-5678',
        dica: 'Com DDD. Um número que você atende.',
      },
      {
        id: 'email',
        rotulo: 'E-mail',
        tipo: 'email',
        auto: 'email',
        modo: 'email',
        exemplo: 'maria.souza@email.com',
        dica: 'Prefira nome e sobrenome, sem apelido.',
      },
      {
        id: 'cidade',
        rotulo: 'Cidade e estado',
        auto: 'address-level2',
        exemplo: 'Recife, PE (Boa Viagem)',
        dica: 'Não precisa de rua nem número. O bairro é opcional.',
      },
      {
        id: 'linkedin',
        rotulo: 'LinkedIn',
        opcional: true,
        modo: 'url',
        exemplo: 'linkedin.com/in/maria-souza',
        dica: 'Só se o perfil estiver atualizado.',
      },
      {
        id: 'site',
        rotulo: 'Portfólio ou outro link',
        opcional: true,
        modo: 'url',
        exemplo: 'behance.net/mariasouza',
        dica: 'Para quem tem trabalhos para mostrar.',
      },
      {
        id: 'idade',
        rotulo: 'Idade',
        opcional: true,
        exemplo: '17 anos',
        dica: 'Só informe se a vaga pedir, como em jovem aprendiz.',
      },
    ],
  },
  {
    id: 'objetivo',
    titulo: 'Objetivo',
    tipo: 'texto',
    linhas: 3,
    rotulo: 'Qual vaga você quer?',
    exemplo: 'Atuar como auxiliar administrativo na área financeira, com disponibilidade para início imediato.',
    dica: 'Uma ou duas linhas: o cargo ou a área e, no máximo, um diferencial. Troque a cada vaga.',
    exemplos: 'objetivos',
    max: 300,
  },
  {
    id: 'resumo',
    titulo: 'Resumo profissional',
    tipo: 'texto',
    linhas: 5,
    rotulo: 'Quem é você profissionalmente?',
    exemplo: 'Auxiliar administrativo com 3 anos de experiência em contas a pagar e atendimento a fornecedores...',
    dica: 'De 3 a 5 linhas: o que você faz, há quanto tempo e um resultado. Sem experiência? Fale da formação e do que você já sabe fazer.',
    exemplos: 'resumos',
    max: 700,
  },
  {
    id: 'experiencias',
    titulo: 'Experiência profissional',
    tipo: 'lista',
    ajuda: 'Da mais recente para a mais antiga. Vale estágio, trabalho temporário, informal e voluntário.',
    nomeItem: 'experiência',
    tituloItem: it => [it.cargo, it.empresa].filter(v => v.trim()).join(' · '),
    campos: [
      { id: 'cargo', rotulo: 'Cargo ou função', exemplo: 'Atendente de loja' },
      {
        id: 'empresa',
        rotulo: 'Empresa',
        exemplo: 'Mercado Bom Dia',
        dica: 'Trabalho por conta própria? Escreva "Autônomo".',
      },
      { id: 'local', rotulo: 'Cidade', opcional: true, exemplo: 'Campinas, SP' },
      {
        id: 'inicio',
        rotulo: 'Início',
        mascara: 'data',
        modo: 'numeric',
        exemplo: '03/2021',
        curto: true,
        dica: 'Mês/ano.',
      },
      {
        id: 'fim',
        rotulo: 'Saída',
        mascara: 'data',
        modo: 'numeric',
        exemplo: '08/2023',
        curto: true,
        dica: 'Mês/ano.',
        ocultoSe: 'atual',
      },
      { id: 'atual', rotulo: 'Trabalho aqui atualmente', tipo: 'checkbox' },
      {
        id: 'descricao',
        rotulo: 'O que você fazia e que resultados teve',
        tipo: 'textarea',
        linhas: 4,
        exemplo:
          'Atendimento de cerca de 40 clientes por dia\nOperação de caixa e fechamento\nReposição e organização das prateleiras',
        dica: 'Uma atividade por linha (cada linha vira um marcador). Comece pelo verbo e use números quando tiver.',
        exemplos: 'realizacoes',
      },
    ],
  },
  {
    id: 'formacao',
    titulo: 'Formação',
    tipo: 'lista',
    ajuda: 'Comece pela mais alta. Se tem faculdade ou técnico, o ensino médio pode sair.',
    nomeItem: 'formação',
    tituloItem: it => [it.curso, it.instituicao].filter(v => v.trim()).join(' · '),
    campos: [
      { id: 'curso', rotulo: 'Curso ou escolaridade', exemplo: 'Ensino Médio completo' },
      { id: 'instituicao', rotulo: 'Escola ou faculdade', exemplo: 'Escola Estadual João da Silva' },
      { id: 'situacao', rotulo: 'Situação', tipo: 'select', opcoes: SITUACOES_FORMACAO, curto: true },
      {
        id: 'inicio',
        rotulo: 'Início',
        opcional: true,
        mascara: 'data',
        modo: 'numeric',
        exemplo: '2019',
        curto: true,
      },
      { id: 'fim', rotulo: 'Conclusão ou previsão', mascara: 'data', modo: 'numeric', exemplo: '2022', curto: true },
      {
        id: 'detalhe',
        rotulo: 'Detalhe',
        opcional: true,
        exemplo: 'Período noturno. Trabalho de conclusão sobre controle de estoque.',
        dica: 'Turno, semestre atual, bolsa ou projeto que valha citar.',
      },
    ],
  },
  {
    id: 'cursos',
    titulo: 'Cursos e certificados',
    tipo: 'lista',
    ajuda: 'Só os que têm ligação com a vaga. Cursos gratuitos e on-line contam.',
    nomeItem: 'curso',
    tituloItem: it => it.nome,
    campos: [
      { id: 'nome', rotulo: 'Nome do curso', exemplo: 'Excel intermediário' },
      { id: 'instituicao', rotulo: 'Onde fez', opcional: true, exemplo: 'Escola técnica, plataforma on-line...' },
      { id: 'ano', rotulo: 'Ano', opcional: true, modo: 'numeric', exemplo: '2025', curto: true },
      { id: 'carga', rotulo: 'Carga horária', opcional: true, exemplo: '40h', curto: true },
    ],
  },
  {
    id: 'idiomas',
    titulo: 'Idiomas',
    tipo: 'lista',
    ajuda: 'Seja honesto no nível: a entrevista pode começar no idioma que você informou.',
    nomeItem: 'idioma',
    tituloItem: it => (it.idioma.trim() ? `${it.idioma} · ${it.nivel}` : ''),
    campos: [
      { id: 'idioma', rotulo: 'Idioma', exemplo: 'Inglês' },
      { id: 'nivel', rotulo: 'Nível', tipo: 'select', opcoes: NIVEIS_IDIOMA, curto: true },
    ],
  },
  {
    id: 'habilidades',
    titulo: 'Habilidades',
    tipo: 'tags',
    ajuda: 'De 5 a 10 itens curtos: sistemas, ferramentas e conhecimentos que a vaga pede e que você realmente tem.',
    exemplo: 'Pacote Office',
    exemplos: 'habilidades',
  },
  {
    id: 'adicionais',
    titulo: 'Informações adicionais',
    tipo: 'texto',
    linhas: 3,
    rotulo: 'Algo mais que ajuda na vaga',
    exemplo: 'CNH categoria B\nDisponibilidade para trabalhar aos fins de semana',
    dica: 'Uma informação por linha: CNH, disponibilidade de horário, trabalho voluntário, registro profissional.',
    rapidos: [
      'Disponibilidade para início imediato',
      'Disponibilidade para trabalhar aos fins de semana',
      'Disponibilidade para turnos e escalas',
      'Disponibilidade para viagens',
      'CNH categoria B',
      'Trabalho voluntário em ',
    ],
    max: 500,
  },
];

export const HABILIDADES_COMUNS = [
  'Atendimento ao cliente',
  'Pacote Office',
  'Excel',
  'Organização',
  'Trabalho em equipe',
  'Comunicação',
  'Pontualidade',
  'Digitação',
  'Operação de caixa',
  'Redes sociais',
];

// "0320" -> "03/20"; "032021" -> "03/2021"; "2021" -> "2021" (só o ano também vale)
export function mascararData(valor) {
  const d = String(valor || '').replace(/\D/g, '');
  if (d.length < 2) return d;
  const mes = Number(d.slice(0, 2));
  const comecaComMes = mes >= 1 && mes <= 12;
  if (!comecaComMes) return d.slice(0, 4);
  if (d.length === 2) return /\/$/.test(String(valor).trim()) ? `${d}/` : d;
  return `${d.slice(0, 2)}/${d.slice(2, 6)}`;
}

// "11912345678" -> "(11) 91234-5678"; "1132345678" -> "(11) 3234-5678".
// Se a pessoa digitou algo fora do padrão (ramal, +55, dois números), não mexe.
export function mascararTelefone(valor) {
  const v = String(valor || '');
  if (/[^\d\s()\-.]/.test(v)) return v;
  const d = v.replace(/\D/g, '');
  if (d.length > 11) return v;
  if (d.length <= 2) return d.length && v.trim().startsWith('(') ? `(${d}` : d;
  const ddd = d.slice(0, 2);
  const resto = d.slice(2);
  if (resto.length <= 4) return `(${ddd}) ${resto}`;
  const corte = resto.length === 9 ? 5 : 4;
  return `(${ddd}) ${resto.slice(0, corte)}-${resto.slice(corte)}`;
}

// Estima quantas páginas A4 o currículo ocupa, a partir da altura medida na tela (sem escala).
// alturaPagina e margens em px. Devolve número com fração (1.1 = passou um pouco de uma página).
export function estimarPaginas(alturaTotal, alturaPagina, margemVertical) {
  const util = alturaPagina - margemVertical;
  if (!(alturaTotal > 0) || !(util > 0)) return 1;
  const conteudo = alturaTotal - margemVertical;
  if (conteudo <= util + 1) return 1;
  return Math.round((conteudo / util) * 100) / 100;
}
