// Modelo de dados do currículo. Usado no navegador (editor) e no Node (build, validador e testes).
// Tudo aqui é função pura: nada de DOM nem de localStorage.

export const VERSAO_DADOS = 1;

export const MODELOS = [
  {
    id: 'classico',
    nome: 'Clássico',
    resumo: 'Uma coluna, sem enfeite. O mais seguro para sistemas de triagem (ATS).',
    foto: false,
  },
  {
    id: 'moderno',
    nome: 'Moderno',
    resumo: 'Coluna lateral colorida com contato e habilidades.',
    foto: true,
  },
  {
    id: 'compacto',
    nome: 'Compacto',
    resumo: 'Letra menor e espaços justos para caber em uma página.',
    foto: false,
  },
  {
    id: 'primeiro-emprego',
    nome: 'Primeiro Emprego',
    resumo: 'Formação e cursos no topo, para quem ainda não tem experiência.',
    foto: true,
  },
  {
    id: 'executivo',
    nome: 'Executivo',
    resumo: 'Sóbrio, com letra serifada, para cargos de gestão e áreas tradicionais.',
    foto: false,
  },
  {
    id: 'criativo',
    nome: 'Criativo',
    resumo: 'Faixa de cor no topo e coluna de apoio, sem exagero.',
    foto: true,
  },
];

export const IDS_MODELOS = MODELOS.map(m => m.id);

export const CORES = [
  { id: 'grafite', nome: 'Grafite', hex: '#2b3440' },
  { id: 'azul', nome: 'Azul-marinho', hex: '#1f4e79' },
  { id: 'verde', nome: 'Verde', hex: '#1f6f54' },
  { id: 'vinho', nome: 'Vinho', hex: '#7a2e3b' },
  { id: 'roxo', nome: 'Roxo', hex: '#4b3f8f' },
  { id: 'terracota', nome: 'Terracota', hex: '#a4502b' },
  { id: 'petroleo', nome: 'Azul-petróleo', hex: '#17616e' },
];

export const NIVEIS_IDIOMA = ['Básico', 'Intermediário', 'Avançado', 'Fluente', 'Nativo'];

export const SITUACOES_FORMACAO = ['Concluído', 'Cursando', 'Incompleto', 'Trancado'];

// Só aceita texto, corta no limite e tira caracteres de controle (menos quebra de linha e tabulação).
// eslint-disable-next-line no-control-regex -- a regra existe para tirar esses caracteres
const CONTROLE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;
const texto = (v, max = 4000) => (typeof v === 'string' ? v.replace(CONTROLE, '').slice(0, max) : '');

// Limites para o que vem de fora (localStorage, arquivo importado).
export const LIMITE_FOTO = 700_000; // caracteres da data URL (a foto é reduzida para 400 px antes de guardar)
const FOTO_PERMITIDA = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

// A foto só é aceita como data URL de imagem JPEG, PNG ou WebP em base64. Nada de SVG nem de URL externa.
export function fotoValida(valor) {
  return typeof valor === 'string' && valor.length <= LIMITE_FOTO && FOTO_PERMITIDA.test(valor);
}

const ID_PERMITIDO = /^c[a-z0-9]{8,30}$/;
const IDS_PROIBIDOS = new Set(['constructor']);
export function idValido(valor) {
  return typeof valor === 'string' && ID_PERMITIDO.test(valor) && !IDS_PROIBIDOS.has(valor);
}

function dataIso(valor, padrao) {
  if (typeof valor !== 'string' || valor.length > 40) return padrao;
  return Number.isNaN(new Date(valor).getTime()) ? padrao : valor;
}

export function curriculoVazio() {
  return {
    pessoal: {
      nome: '',
      cargo: '',
      telefone: '',
      email: '',
      cidade: '',
      linkedin: '',
      site: '',
      idade: '',
    },
    objetivo: '',
    resumo: '',
    experiencias: [],
    formacao: [],
    cursos: [],
    idiomas: [],
    habilidades: [],
    adicionais: '',
  };
}

export const itemVazio = {
  experiencias: () => ({ cargo: '', empresa: '', local: '', inicio: '', fim: '', atual: false, descricao: '' }),
  formacao: () => ({ curso: '', instituicao: '', inicio: '', fim: '', situacao: 'Concluído', detalhe: '' }),
  cursos: () => ({ nome: '', instituicao: '', ano: '', carga: '' }),
  idiomas: () => ({ idioma: '', nivel: 'Básico' }),
};

function lista(v, max, fn) {
  return Array.isArray(v) ? v.slice(0, max).map(fn) : [];
}

// Aceita qualquer coisa (arquivo importado, dado antigo do localStorage) e devolve um currículo
// no formato atual, sem campos estranhos. Nunca lança erro.
export function normalizarCurriculo(bruto) {
  const b = bruto && typeof bruto === 'object' ? bruto : {};
  const p = b.pessoal && typeof b.pessoal === 'object' ? b.pessoal : {};
  return {
    pessoal: {
      nome: texto(p.nome, 120),
      cargo: texto(p.cargo, 120),
      telefone: texto(p.telefone, 40),
      email: texto(p.email, 120),
      cidade: texto(p.cidade, 120),
      linkedin: texto(p.linkedin, 200),
      site: texto(p.site, 200),
      idade: texto(p.idade, 30),
    },
    objetivo: texto(b.objetivo, 1000),
    resumo: texto(b.resumo, 3000),
    experiencias: lista(b.experiencias, 30, e => {
      const x = e && typeof e === 'object' ? e : {};
      return {
        cargo: texto(x.cargo, 120),
        empresa: texto(x.empresa, 120),
        local: texto(x.local, 120),
        inicio: texto(x.inicio, 10),
        fim: texto(x.fim, 10),
        atual: x.atual === true,
        descricao: texto(x.descricao, 3000),
      };
    }),
    formacao: lista(b.formacao, 20, e => {
      const x = e && typeof e === 'object' ? e : {};
      return {
        curso: texto(x.curso, 160),
        instituicao: texto(x.instituicao, 160),
        inicio: texto(x.inicio, 10),
        fim: texto(x.fim, 10),
        situacao: SITUACOES_FORMACAO.includes(x.situacao) ? x.situacao : 'Concluído',
        detalhe: texto(x.detalhe, 600),
      };
    }),
    cursos: lista(b.cursos, 40, e => {
      const x = e && typeof e === 'object' ? e : {};
      return {
        nome: texto(x.nome, 160),
        instituicao: texto(x.instituicao, 160),
        ano: texto(x.ano, 10),
        carga: texto(x.carga, 20),
      };
    }),
    idiomas: lista(b.idiomas, 12, e => {
      const x = e && typeof e === 'object' ? e : {};
      return {
        idioma: texto(x.idioma, 60),
        nivel: NIVEIS_IDIOMA.includes(x.nivel) ? x.nivel : 'Básico',
      };
    }),
    habilidades: lista(b.habilidades, 40, h => texto(h, 80).trim()).filter(Boolean),
    adicionais: texto(b.adicionais, 2000),
  };
}

export function corValida(cor) {
  return typeof cor === 'string' && /^#[0-9a-fA-F]{6}$/.test(cor);
}

// Um "documento" é o currículo mais as escolhas de aparência. É isso que vai para o localStorage
// e para o arquivo .json exportado.
export function novoDocumento(entrada = {}) {
  const parcial = entrada && typeof entrada === 'object' ? entrada : {};
  const agora = new Date().toISOString();
  return {
    id: idValido(parcial.id) ? parcial.id : gerarId(),
    titulo: texto(parcial.titulo, 80) || 'Meu currículo',
    modelo: IDS_MODELOS.includes(parcial.modelo) ? parcial.modelo : 'classico',
    cor: corValida(parcial.cor) ? parcial.cor.toLowerCase() : CORES[1].hex,
    foto: fotoValida(parcial.foto) ? parcial.foto : '',
    criadoEm: dataIso(parcial.criadoEm, agora),
    atualizadoEm: dataIso(parcial.atualizadoEm, agora),
    curriculo: normalizarCurriculo(parcial.curriculo),
  };
}

export function gerarId() {
  const aleatorio = Math.random().toString(36).slice(2, 8);
  return `c${Date.now().toString(36)}${aleatorio}`;
}

// Divide um texto de várias linhas em itens (um por linha), tirando marcadores que a pessoa
// tenha digitado ("- ", "• ", "* ").
export function linhas(textoLivre) {
  return String(textoLivre || '')
    .split(/\r?\n/)
    .map(l => l.replace(/^\s*[-•*·–]\s+/, '').trim())
    .filter(Boolean);
}

export function curriculoEstaVazio(c) {
  const n = normalizarCurriculo(c);
  const p = n.pessoal;
  return (
    !Object.values(p).some(v => v.trim()) &&
    !n.objetivo.trim() &&
    !n.resumo.trim() &&
    !n.adicionais.trim() &&
    n.experiencias.length === 0 &&
    n.formacao.length === 0 &&
    n.cursos.length === 0 &&
    n.idiomas.length === 0 &&
    n.habilidades.length === 0
  );
}

// "03/2021" -> { mes: 3, ano: 2021 }; "2021" -> { mes: null, ano: 2021 }; inválido -> null
export function lerData(valor) {
  const v = String(valor || '').trim();
  let m = /^(\d{1,2})\/(\d{4})$/.exec(v);
  if (m) {
    const mes = Number(m[1]);
    const ano = Number(m[2]);
    if (mes < 1 || mes > 12 || ano < 1940 || ano > 2100) return null;
    return { mes, ano };
  }
  m = /^(\d{4})$/.exec(v);
  if (m) {
    const ano = Number(m[1]);
    if (ano < 1940 || ano > 2100) return null;
    return { mes: null, ano };
  }
  return null;
}

// Texto do período de uma experiência ou formação: "03/2021 – atual", "2019 – 2022", "2020".
export function periodo(item) {
  const ini = String(item.inicio || '').trim();
  const fim = item.atual ? 'atual' : String(item.fim || '').trim();
  if (ini && fim) return `${ini} – ${fim}`;
  return ini || fim || '';
}
