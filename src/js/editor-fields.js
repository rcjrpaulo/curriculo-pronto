// Definition of the editor form: sections, fields, hints and masks.
// Kept apart from editor.js so it can be tested in Node (the masks are pure functions).

import { LANGUAGE_LEVELS, EDUCATION_STATUSES } from './model.js';

export const SECTIONS = [
  {
    id: 'personal',
    title: 'Dados pessoais',
    type: 'fields',
    help: 'Só o necessário para a empresa falar com você. CPF, RG, estado civil e endereço completo ficam de fora.',
    fields: [
      {
        id: 'name',
        label: 'Nome completo',
        auto: 'name',
        example: 'Maria Aparecida de Souza',
        hint: 'Como está nos documentos, sem apelido.',
      },
      {
        id: 'jobTitle',
        label: 'Cargo ou área que você procura',
        example: 'Auxiliar administrativo',
        hint: 'Aparece logo abaixo do nome. Use o mesmo nome do anúncio da vaga.',
      },
      {
        id: 'phone',
        label: 'Telefone ou WhatsApp',
        type: 'tel',
        auto: 'tel-national',
        mode: 'tel',
        mask: 'phone',
        example: '(11) 91234-5678',
        hint: 'Com DDD. Um número que você atende.',
      },
      {
        id: 'email',
        label: 'E-mail',
        type: 'email',
        auto: 'email',
        mode: 'email',
        example: 'maria.souza@email.com',
        hint: 'Prefira nome e sobrenome, sem apelido.',
      },
      {
        id: 'city',
        label: 'Cidade e estado',
        auto: 'address-level2',
        example: 'Recife, PE (Boa Viagem)',
        hint: 'Não precisa de rua nem número. O bairro é opcional.',
      },
      {
        id: 'linkedin',
        label: 'LinkedIn',
        optional: true,
        mode: 'url',
        example: 'linkedin.com/in/maria-souza',
        hint: 'Só se o perfil estiver atualizado.',
      },
      {
        id: 'site',
        label: 'Portfólio ou outro link',
        optional: true,
        mode: 'url',
        example: 'behance.net/mariasouza',
        hint: 'Para quem tem trabalhos para mostrar.',
      },
      {
        id: 'age',
        label: 'Idade',
        optional: true,
        example: '17 anos',
        hint: 'Só informe se a vaga pedir, como em jovem aprendiz.',
      },
    ],
  },
  {
    id: 'objective',
    title: 'Objetivo',
    type: 'text',
    lines: 3,
    label: 'Qual vaga você quer?',
    example: 'Atuar como auxiliar administrativo na área financeira, com disponibilidade para início imediato.',
    hint: 'Uma ou duas linhas: o cargo ou a área e, no máximo, um diferencial. Troque a cada vaga.',
    examples: 'objectives',
    max: 300,
  },
  {
    id: 'summary',
    title: 'Resumo profissional',
    type: 'text',
    lines: 5,
    label: 'Quem é você profissionalmente?',
    example: 'Auxiliar administrativo com 3 anos de experiência em contas a pagar e atendimento a fornecedores...',
    hint: 'De 3 a 5 linhas: o que você faz, há quanto tempo e um resultado. Sem experiência? Fale da formação e do que você já sabe fazer.',
    examples: 'summaries',
    max: 700,
  },
  {
    id: 'experiences',
    title: 'Experiência profissional',
    type: 'list',
    help: 'Da mais recente para a mais antiga. Vale estágio, trabalho temporário, informal e voluntário.',
    itemName: 'experiência',
    itemTitle: it => [it.jobTitle, it.company].filter(v => v.trim()).join(' · '),
    fields: [
      { id: 'jobTitle', label: 'Cargo ou função', example: 'Atendente de loja' },
      {
        id: 'company',
        label: 'Empresa',
        example: 'Mercado Bom Dia',
        hint: 'Trabalho por conta própria? Escreva "Autônomo".',
      },
      { id: 'location', label: 'Cidade', optional: true, example: 'Campinas, SP' },
      {
        id: 'start',
        label: 'Início',
        mask: 'date',
        mode: 'numeric',
        example: '03/2021',
        short: true,
        hint: 'Mês/ano.',
      },
      {
        id: 'end',
        label: 'Saída',
        mask: 'date',
        mode: 'numeric',
        example: '08/2023',
        short: true,
        hint: 'Mês/ano.',
        hiddenWhen: 'current',
      },
      { id: 'current', label: 'Trabalho aqui atualmente', type: 'checkbox' },
      {
        id: 'description',
        label: 'O que você fazia e que resultados teve',
        type: 'textarea',
        lines: 4,
        example:
          'Atendimento de cerca de 40 clientes por dia\nOperação de caixa e fechamento\nReposição e organização das prateleiras',
        hint: 'Uma atividade por linha (cada linha vira um marcador). Comece pelo verbo e use números quando tiver.',
        examples: 'achievements',
      },
    ],
  },
  {
    id: 'education',
    title: 'Formação',
    type: 'list',
    help: 'Comece pela mais alta. Se tem faculdade ou técnico, o ensino médio pode sair.',
    itemName: 'formação',
    itemTitle: it => [it.course, it.institution].filter(v => v.trim()).join(' · '),
    fields: [
      { id: 'course', label: 'Curso ou escolaridade', example: 'Ensino Médio completo' },
      { id: 'institution', label: 'Escola ou faculdade', example: 'Escola Estadual João da Silva' },
      { id: 'status', label: 'Situação', type: 'select', options: EDUCATION_STATUSES, short: true },
      {
        id: 'start',
        label: 'Início',
        optional: true,
        mask: 'date',
        mode: 'numeric',
        example: '2019',
        short: true,
      },
      { id: 'end', label: 'Conclusão ou previsão', mask: 'date', mode: 'numeric', example: '2022', short: true },
      {
        id: 'detail',
        label: 'Detalhe',
        optional: true,
        example: 'Período noturno. Trabalho de conclusão sobre controle de estoque.',
        hint: 'Turno, semestre atual, bolsa ou projeto que valha citar.',
      },
    ],
  },
  {
    id: 'courses',
    title: 'Cursos e certificados',
    type: 'list',
    help: 'Só os que têm ligação com a vaga. Cursos gratuitos e on-line contam.',
    itemName: 'curso',
    itemTitle: it => it.name,
    fields: [
      { id: 'name', label: 'Nome do curso', example: 'Excel intermediário' },
      { id: 'institution', label: 'Onde fez', optional: true, example: 'Escola técnica, plataforma on-line...' },
      { id: 'year', label: 'Ano', optional: true, mode: 'numeric', example: '2025', short: true },
      { id: 'hours', label: 'Carga horária', optional: true, example: '40h', short: true },
    ],
  },
  {
    id: 'languages',
    title: 'Idiomas',
    type: 'list',
    help: 'Seja honesto no nível: a entrevista pode começar no idioma que você informou.',
    itemName: 'idioma',
    itemTitle: it => (it.language.trim() ? `${it.language} · ${it.level}` : ''),
    fields: [
      { id: 'language', label: 'Idioma', example: 'Inglês' },
      { id: 'level', label: 'Nível', type: 'select', options: LANGUAGE_LEVELS, short: true },
    ],
  },
  {
    id: 'skills',
    title: 'Habilidades',
    type: 'tags',
    help: 'De 5 a 10 itens curtos: sistemas, ferramentas e conhecimentos que a vaga pede e que você realmente tem.',
    example: 'Pacote Office',
    examples: 'skills',
  },
  {
    id: 'additional',
    title: 'Informações adicionais',
    type: 'text',
    lines: 3,
    label: 'Algo mais que ajuda na vaga',
    example: 'CNH categoria B\nDisponibilidade para trabalhar aos fins de semana',
    hint: 'Uma informação por linha: CNH, disponibilidade de horário, trabalho voluntário, registro profissional.',
    quickLines: [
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

export const COMMON_SKILLS = [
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

// "0320" -> "03/20"; "032021" -> "03/2021"; "2021" -> "2021" (the year alone is fine too)
export function maskDate(value) {
  const d = String(value || '').replace(/\D/g, '');
  if (d.length < 2) return d;
  const month = Number(d.slice(0, 2));
  const startsWithMonth = month >= 1 && month <= 12;
  if (!startsWithMonth) return d.slice(0, 4);
  if (d.length === 2) return /\/$/.test(String(value).trim()) ? `${d}/` : d;
  return `${d.slice(0, 2)}/${d.slice(2, 6)}`;
}

// "11912345678" -> "(11) 91234-5678"; "1132345678" -> "(11) 3234-5678".
// When the person typed something unusual (extension, +55, two numbers), it is left alone.
export function maskPhone(value) {
  const v = String(value || '');
  if (/[^\d\s()\-.]/.test(v)) return v;
  const d = v.replace(/\D/g, '');
  if (d.length > 11) return v;
  if (d.length <= 2) return d.length && v.trim().startsWith('(') ? `(${d}` : d;
  const areaCode = d.slice(0, 2);
  const rest = d.slice(2);
  if (rest.length <= 4) return `(${areaCode}) ${rest}`;
  const cut = rest.length === 9 ? 5 : 4;
  return `(${areaCode}) ${rest.slice(0, cut)}-${rest.slice(cut)}`;
}

// Estimates how many A4 pages the résumé takes, from the height measured on the screen (unscaled).
// pageHeight and margins in px. Returns a fractional number (1.1 = slightly over one page).
export function estimatePages(totalHeight, pageHeight, verticalMargin) {
  const usable = pageHeight - verticalMargin;
  if (!(totalHeight > 0) || !(usable > 0)) return 1;
  const content = totalHeight - verticalMargin;
  if (content <= usable + 1) return 1;
  return Math.round((content / usable) * 100) / 100;
}
