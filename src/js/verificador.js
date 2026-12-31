// Verificador do currículo: regras fixas e explicáveis. Nada de "nota" inventada.
// Cada regra devolve um aviso com o que está errado e como corrigir.
// Função pura: recebe o documento e, se souber, a quantidade de páginas medida na tela.

import { lerData, linhas, normalizarCurriculo } from './modelo.js';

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

const OBJETIVOS_GENERICOS = [
  /crescer (junto )?com a empresa/i,
  /qualquer (vaga|área|area|cargo|função|funcao)/i,
  /dispon[ií]vel para qualquer/i,
  /em busca de (uma )?(nova )?oportunidade\.?$/i,
  /busco (uma )?(nova )?oportunidade\.?$/i,
  /oportunidade de (trabalho|emprego)\.?$/i,
  /colocar em pr[aá]tica (os )?meus conhecimentos/i,
  /crescimento pessoal e profissional/i,
  /empresa s[oó]lida/i,
  /onde (eu )?possa (crescer|me desenvolver)/i,
  /contribuir para o crescimento da empresa/i,
  /^(a|à) disposi[cç][aã]o da empresa\.?$/i,
];

const DOMINIOS_ERRADOS = {
  'gmial.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gmal.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gmail.com.br': 'gmail.com',
  'gemail.com': 'gmail.com',
  'hotmial.com': 'hotmail.com',
  'hotmal.com': 'hotmail.com',
  'hotmil.com': 'hotmail.com',
  'hotmail.con': 'hotmail.com',
  'hormail.com': 'hotmail.com',
  'outlok.com': 'outlook.com',
  'outloook.com': 'outlook.com',
  'outlook.con': 'outlook.com',
  'yaho.com': 'yahoo.com',
  'yahooo.com': 'yahoo.com',
  'yahoo.con': 'yahoo.com',
  'yahoo.com.b': 'yahoo.com.br',
  'iclod.com': 'icloud.com',
  'icloud.con': 'icloud.com',
};

const APELIDOS_EMAIL = [
  'gatinh',
  'gatao',
  'gato',
  'gata',
  'linda',
  'lindo',
  'lindinh',
  'princes',
  'bebe',
  'bb',
  'amor',
  'love',
  'sexy',
  'delicia',
  'safad',
  'loko',
  'loka',
  'louco',
  'louca',
  'doido',
  'doida',
  'zika',
  'brabo',
  'braba',
  'mlk',
  'moleque',
  'novinh',
  'pegador',
  'top',
  'gamer',
  'killer',
  'xx',
  'fofa',
  'fofo',
  'fofinh',
  'nenem',
  'mozao',
  'crush',
  'gostos',
  'playboy',
  'patricinh',
  'maloka',
  'maloqueir',
];

const RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const RE_CPF = /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/;

function soDigitos(v) {
  return String(v || '').replace(/\D/g, '');
}

function mesesDesdeZero(d) {
  return d.ano * 12 + (d.mes ? d.mes - 1 : 0);
}

function muitoMaiusculo(v) {
  const letras = String(v || '').replace(/[^A-Za-zÀ-ÿ]/g, '');
  if (letras.length < 30) return false;
  const maiusculas = letras.replace(/[^A-ZÀ-Þ]/g, '').length;
  return maiusculas / letras.length > 0.7;
}

export function emailPoucoProfissional(email) {
  const usuario = String(email || '')
    .split('@')[0]
    .toLowerCase();
  if (!usuario) return false;
  if (/\d{5,}/.test(usuario)) return true;
  // Tira os separadores antes de procurar o apelido, mas só acusa se o trecho aparecer como palavra
  // inteira entre separadores ou colado no começo ou no fim (evita acusar "amorim" ou "gatto").
  const partes = usuario.split(/[._\-0-9]+/).filter(Boolean);
  return partes.some(parte => APELIDOS_EMAIL.some(a => parte === a || (a.length >= 5 && parte.includes(a))));
}

export function verificar(documento, opcoes = {}) {
  const doc = documento || {};
  const c = normalizarCurriculo(doc.curriculo);
  const p = c.pessoal;
  const avisos = [];
  const add = (nivel, id, secao, titulo, detalhe, extra = {}) =>
    avisos.push({ nivel, id, secao, titulo, detalhe, ...extra });

  // ---------- Dados pessoais ----------
  const nome = p.nome.trim();
  if (!nome) {
    add(
      'corrigir',
      'nome-faltando',
      'pessoal',
      'Falta o seu nome',
      'O nome completo vai no topo do currículo, em destaque.'
    );
  } else if (nome.split(/\s+/).length < 2) {
    add(
      'melhorar',
      'nome-incompleto',
      'pessoal',
      'Coloque nome e sobrenome',
      'Só o primeiro nome dificulta a busca do seu cadastro pelo recrutador.'
    );
  }

  const fone = soDigitos(p.telefone);
  if (!fone) {
    add(
      'corrigir',
      'telefone-faltando',
      'pessoal',
      'Falta o telefone',
      'Sem telefone ou WhatsApp o recrutador não consegue chamar você para a entrevista.'
    );
  } else {
    const semPais = fone.length > 11 && fone.startsWith('55') ? fone.slice(2) : fone;
    if (semPais.length < 10 || semPais.length > 11) {
      add(
        'corrigir',
        'telefone-invalido',
        'pessoal',
        'Confira o telefone',
        'Um telefone brasileiro tem DDD mais 8 ou 9 dígitos, por exemplo (11) 91234-5678.'
      );
    }
  }

  const email = p.email.trim();
  if (!email) {
    add(
      'corrigir',
      'email-faltando',
      'pessoal',
      'Falta o e-mail',
      'Muitas empresas respondem só por e-mail. Crie um gratuito se ainda não tiver.'
    );
  } else if (!RE_EMAIL.test(email)) {
    add(
      'corrigir',
      'email-invalido',
      'pessoal',
      'O e-mail parece incompleto',
      'Confira se tem o @ e o final, como em nome.sobrenome@gmail.com.'
    );
  } else {
    const dominio = email.split('@')[1].toLowerCase();
    if (DOMINIOS_ERRADOS[dominio]) {
      add(
        'corrigir',
        'email-dominio',
        'pessoal',
        'O final do e-mail parece digitado errado',
        `Você escreveu "${dominio}". O certo não seria "${DOMINIOS_ERRADOS[dominio]}"?`
      );
    } else if (emailPoucoProfissional(email)) {
      add(
        'melhorar',
        'email-informal',
        'pessoal',
        'O e-mail parece informal',
        'Prefira um e-mail com nome e sobrenome, sem apelido e sem muitos números. Criar um novo é rápido e gratuito.'
      );
    }
  }

  if (!p.cidade.trim()) {
    add(
      'melhorar',
      'cidade-faltando',
      'pessoal',
      'Informe cidade e estado',
      'Não precisa do endereço completo: cidade, estado e, se quiser, o bairro já bastam.'
    );
  }

  const linkedin = p.linkedin.trim();
  if (linkedin && !/linkedin\.com\/in\/[^\s/]+/i.test(linkedin)) {
    add(
      'melhorar',
      'linkedin-formato',
      'pessoal',
      'Confira o endereço do LinkedIn',
      'O endereço do perfil tem o formato linkedin.com/in/seu-nome.'
    );
  }

  // ---------- Documentos e dados que não devem ir ----------
  const todosOsTextos = [
    p.nome,
    p.cargo,
    p.cidade,
    p.idade,
    c.objetivo,
    c.resumo,
    c.adicionais,
    ...c.experiencias.map(e => e.descricao),
    ...c.formacao.map(f => f.detalhe),
  ].join('\n');
  if (
    RE_CPF.test(todosOsTextos) ||
    /\b(cpf|rg|t[ií]tulo de eleitor|pis)\s*(n[º°o.]*)?\s*[:\-]?\s*\d/i.test(todosOsTextos)
  ) {
    add(
      'corrigir',
      'documentos',
      'adicionais',
      'Tire números de documentos',
      'CPF, RG e outros documentos não vão no currículo. A empresa pede na contratação, e deixar à mostra facilita golpes.'
    );
  }
  if (/\b(solteir[oa]|casad[oa]|divorciad[oa]|vi[uú]v[oa])\b/i.test(`${c.adicionais}\n${p.idade}\n${p.cidade}`)) {
    add(
      'melhorar',
      'estado-civil',
      'adicionais',
      'Estado civil não é necessário',
      'Estado civil, número de filhos e religião não ajudam na seleção e podem ser retirados.'
    );
  }

  // ---------- Objetivo e resumo ----------
  const objetivo = c.objetivo.trim();
  if (!objetivo && !p.cargo.trim()) {
    add(
      'melhorar',
      'objetivo-faltando',
      'objetivo',
      'Diga qual vaga você procura',
      'Uma linha de objetivo (ou o cargo desejado logo abaixo do nome) mostra na hora para qual vaga é o currículo.'
    );
  }
  if (objetivo) {
    if (objetivo.length > LIMITES.objetivoMax) {
      add(
        'melhorar',
        'objetivo-longo',
        'objetivo',
        'O objetivo está longo',
        `Tem ${objetivo.length} caracteres. Uma ou duas linhas (até ${LIMITES.objetivoMax}) funcionam melhor: cargo ou área e, no máximo, um diferencial.`
      );
    }
    if (OBJETIVOS_GENERICOS.some(re => re.test(objetivo))) {
      add(
        'melhorar',
        'objetivo-generico',
        'objetivo',
        'O objetivo está genérico',
        'Frases como "crescer com a empresa" ou "qualquer vaga" não dizem nada. Escreva o cargo ou a área que você quer.'
      );
    }
  }

  const resumo = c.resumo.trim();
  if (resumo) {
    if (resumo.length > LIMITES.resumoMax) {
      add(
        'melhorar',
        'resumo-longo',
        'resumo',
        'O resumo está longo',
        `Tem ${resumo.length} caracteres. Tente ficar em 3 a 5 linhas (até ${LIMITES.resumoMax}).`
      );
    } else if (resumo.length < LIMITES.resumoMin) {
      add(
        'melhorar',
        'resumo-curto',
        'resumo',
        'O resumo está curto demais',
        'Conte em 2 ou 3 frases o que você faz, há quanto tempo e um resultado ou ponto forte.'
      );
    }
  }

  // ---------- Experiência ----------
  if (c.experiencias.length === 0 && c.formacao.length === 0) {
    add(
      'corrigir',
      'sem-conteudo',
      'formacao',
      'Falta formação ou experiência',
      'O currículo precisa de pelo menos a sua escolaridade. Se nunca trabalhou, inclua cursos, trabalhos escolares e atividades voluntárias.'
    );
  }

  const periodos = [];
  let algumaDescricao = false;
  let algumNumero = false;
  c.experiencias.forEach((e, i) => {
    const rotulo = e.cargo.trim() || e.empresa.trim() || `Experiência ${i + 1}`;
    const extra = { indice: i };
    if (!e.cargo.trim())
      add(
        'corrigir',
        'exp-sem-cargo',
        'experiencias',
        `Falta o cargo em "${rotulo}"`,
        'Escreva o nome do cargo ou da função que você exerceu.',
        extra
      );
    if (!e.empresa.trim())
      add(
        'corrigir',
        'exp-sem-empresa',
        'experiencias',
        `Falta a empresa em "${rotulo}"`,
        'Se foi trabalho por conta própria, escreva "Autônomo" ou "Trabalho informal".',
        extra
      );

    const ini = lerData(e.inicio);
    const fim = e.atual ? null : lerData(e.fim);
    if (!e.inicio.trim()) {
      add(
        'corrigir',
        'exp-sem-inicio',
        'experiencias',
        `Falta a data de início em "${rotulo}"`,
        'Use mês e ano, como 03/2021. Se não lembrar o mês, só o ano já ajuda.',
        extra
      );
    } else if (!ini) {
      add(
        'corrigir',
        'exp-data-invalida',
        'experiencias',
        `Data de início estranha em "${rotulo}"`,
        'Use o formato mês/ano (03/2021) ou só o ano (2021).',
        extra
      );
    }
    if (!e.atual) {
      if (!e.fim.trim()) {
        add(
          'corrigir',
          'exp-sem-fim',
          'experiencias',
          `Falta a data de saída em "${rotulo}"`,
          'Preencha a saída ou marque "Trabalho aqui atualmente".',
          extra
        );
      } else if (!fim) {
        add(
          'corrigir',
          'exp-data-invalida',
          'experiencias',
          `Data de saída estranha em "${rotulo}"`,
          'Use o formato mês/ano (08/2023) ou só o ano (2023).',
          extra
        );
      }
    }
    if (ini && fim && mesesDesdeZero(fim) < mesesDesdeZero(ini)) {
      add(
        'corrigir',
        'exp-fim-antes',
        'experiencias',
        `A saída vem antes da entrada em "${rotulo}"`,
        'Confira as duas datas: parecem trocadas.',
        extra
      );
    }
    if (ini) {
      const agora = opcoes.hoje instanceof Date ? opcoes.hoje : new Date();
      const fimMeses =
        e.atual || !fim ? agora.getFullYear() * 12 + agora.getMonth() : mesesDesdeZero(fim) + (fim.mes ? 0 : 11);
      periodos.push({ inicio: mesesDesdeZero(ini), fim: fimMeses, rotulo });
    }

    const itens = linhas(e.descricao);
    if (itens.length === 0) {
      add(
        'melhorar',
        'exp-sem-descricao',
        'experiencias',
        `Conte o que você fazia em "${rotulo}"`,
        'Duas a quatro linhas com as principais atividades e, se tiver, um resultado.',
        extra
      );
    } else {
      algumaDescricao = true;
      if (/\d/.test(e.descricao)) algumNumero = true;
      if (itens.length > LIMITES.descricaoMaxLinhas || e.descricao.length > LIMITES.descricaoMaxCaracteres) {
        add(
          'melhorar',
          'exp-descricao-longa',
          'experiencias',
          `Descrição longa em "${rotulo}"`,
          `Fique em até ${LIMITES.descricaoMaxLinhas} linhas curtas. Deixe o que tem mais a ver com a vaga.`,
          extra
        );
      }
      if (itens.some(l => l.length > LIMITES.linhaMax)) {
        add(
          'melhorar',
          'exp-linha-longa',
          'experiencias',
          `Linha comprida demais em "${rotulo}"`,
          'Quebre em duas linhas. Cada linha deve dizer uma coisa só.',
          extra
        );
      }
    }
  });

  if (algumaDescricao && !algumNumero) {
    add(
      'melhorar',
      'sem-numeros',
      'experiencias',
      'Nenhuma experiência tem números',
      'Quantidades tornam o texto concreto: clientes atendidos por dia, tamanho da equipe, prazo, valor de caixa, redução de erros. Use só números verdadeiros.'
    );
  }

  // Intervalos longos entre experiências (informativo, não é erro)
  const ordenados = periodos.slice().sort((a, b) => a.inicio - b.inicio);
  let fimAnterior = null;
  for (const per of ordenados) {
    if (fimAnterior !== null && per.inicio - fimAnterior > LIMITES.intervaloMeses) {
      add(
        'melhorar',
        'intervalo',
        'experiencias',
        'Há um intervalo de mais de um ano entre experiências',
        'Não é defeito, mas o recrutador vai perguntar. Se fez curso, trabalho informal ou cuidou da família nesse tempo, vale registrar em uma linha.'
      );
      break;
    }
    fimAnterior = fimAnterior === null ? per.fim : Math.max(fimAnterior, per.fim);
  }

  // ---------- Formação ----------
  if (c.formacao.length === 0 && c.experiencias.length > 0) {
    add(
      'corrigir',
      'formacao-faltando',
      'formacao',
      'Falta a formação',
      'Informe pelo menos a escolaridade mais alta (ensino médio, técnico ou superior).'
    );
  }
  c.formacao.forEach((f, i) => {
    const rotulo = f.curso.trim() || f.instituicao.trim() || `Formação ${i + 1}`;
    const extra = { indice: i };
    if (!f.curso.trim())
      add(
        'corrigir',
        'form-sem-curso',
        'formacao',
        `Falta o nome do curso em "${rotulo}"`,
        'Exemplo: Ensino Médio completo, Técnico em Administração, Pedagogia.',
        extra
      );
    if (!f.instituicao.trim())
      add(
        'melhorar',
        'form-sem-instituicao',
        'formacao',
        `Falta a instituição em "${rotulo}"`,
        'Escreva o nome da escola ou faculdade.',
        extra
      );
    if (!f.fim.trim() && !f.inicio.trim()) {
      add(
        'melhorar',
        'form-sem-ano',
        'formacao',
        `Falta o ano em "${rotulo}"`,
        'Informe o ano de conclusão ou a previsão de término.',
        extra
      );
    } else if ((f.inicio.trim() && !lerData(f.inicio)) || (f.fim.trim() && !lerData(f.fim))) {
      add(
        'corrigir',
        'form-data-invalida',
        'formacao',
        `Data estranha em "${rotulo}"`,
        'Use só o ano (2022) ou mês/ano (12/2022).',
        extra
      );
    }
  });

  // ---------- Cursos, idiomas e habilidades ----------
  if (c.cursos.length > LIMITES.cursosMax) {
    add(
      'melhorar',
      'cursos-demais',
      'cursos',
      'Muitos cursos listados',
      `São ${c.cursos.length}. Deixe os mais recentes e os que têm ligação com a vaga.`
    );
  }
  c.cursos.forEach((k, i) => {
    if (!k.nome.trim())
      add(
        'corrigir',
        'curso-sem-nome',
        'cursos',
        `Falta o nome do curso ${i + 1}`,
        'Preencha o nome ou remova o item.',
        { indice: i }
      );
  });
  c.idiomas.forEach((k, i) => {
    if (!k.idioma.trim())
      add(
        'corrigir',
        'idioma-sem-nome',
        'idiomas',
        `Falta o nome do idioma ${i + 1}`,
        'Preencha o idioma ou remova o item.',
        { indice: i }
      );
  });

  if (c.habilidades.length === 0) {
    add(
      'melhorar',
      'habilidades-faltando',
      'habilidades',
      'Nenhuma habilidade listada',
      'Liste de 5 a 10: ferramentas, sistemas e conhecimentos que a vaga pede e que você realmente tem.'
    );
  } else if (c.habilidades.length < LIMITES.habilidadesMin) {
    add(
      'melhorar',
      'habilidades-poucas',
      'habilidades',
      'Poucas habilidades',
      'Tente chegar a pelo menos 5. Releia o anúncio da vaga e veja o que você sabe fazer do que foi pedido.'
    );
  } else if (c.habilidades.length > LIMITES.habilidadesMax) {
    add(
      'melhorar',
      'habilidades-demais',
      'habilidades',
      'Habilidades demais',
      `São ${c.habilidades.length}. Com mais de ${LIMITES.habilidadesMax} a lista perde força: fique com as que a vaga pede.`
    );
  }
  if (c.habilidades.some(h => h.length > LIMITES.habilidadeMaxCaracteres)) {
    add(
      'melhorar',
      'habilidade-longa',
      'habilidades',
      'Há habilidade escrita como frase',
      'Cada habilidade deve ter poucas palavras, como "Pacote Office" ou "Atendimento ao cliente".'
    );
  }

  // ---------- Forma ----------
  if ([c.objetivo, c.resumo, c.adicionais, ...c.experiencias.map(e => e.descricao)].some(muitoMaiusculo)) {
    add(
      'melhorar',
      'caixa-alta',
      'resumo',
      'Texto todo em maiúsculas',
      'Parágrafos em CAIXA ALTA cansam a leitura. Use maiúscula só no começo das frases e em nomes.'
    );
  }

  if (c.experiencias.length === 0 && (doc.modelo === 'executivo' || doc.modelo === 'compacto')) {
    add(
      'melhorar',
      'modelo-sem-experiencia',
      'modelo',
      'Este modelo destaca a experiência',
      'Como você ainda não listou experiência, o modelo "Primeiro Emprego" valoriza melhor a formação e os cursos.'
    );
  }

  const paginas = Number(opcoes.paginas);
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

  return avisos;
}

export function resumoDaVerificacao(avisos) {
  const corrigir = avisos.filter(a => a.nivel === 'corrigir').length;
  const melhorar = avisos.filter(a => a.nivel === 'melhorar').length;
  return { corrigir, melhorar, total: avisos.length };
}
