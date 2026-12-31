// Gerador de carta de apresentação e de mensagem para enviar o currículo (e-mail e WhatsApp).
// São modelos com campos: o texto é montado por regras fixas, sem inteligência artificial.
// Funções puras, testadas em testes/carta.test.mjs.

const MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

export const SITUACOES_CARTA = [
  { id: 'experiente', nome: 'Já tenho experiência na função' },
  { id: 'primeiro-emprego', nome: 'Primeiro emprego ou jovem aprendiz' },
  { id: 'estagio', nome: 'Estágio' },
  { id: 'mudanca-de-area', nome: 'Estou mudando de área' },
  { id: 'retorno', nome: 'Estou voltando ao mercado' },
];

export const TIPOS_MENSAGEM = [
  { id: 'resposta', nome: 'Resposta a uma vaga anunciada' },
  { id: 'espontanea', nome: 'Candidatura espontânea (sem vaga aberta)' },
  { id: 'indicacao', nome: 'Fui indicado por alguém' },
  { id: 'retorno', nome: 'Pedir retorno depois de enviar o currículo' },
];

function limpo(v) {
  return String(v ?? '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Garante ponto final e maiúscula no começo de uma frase digitada pela pessoa.
export function frase(v) {
  let t = limpo(v);
  if (!t) return '';
  t = t.charAt(0).toUpperCase() + t.slice(1);
  if (!/[.!?…]$/.test(t)) t += '.';
  return t;
}

// Para encaixar um trecho no meio de uma frase: minúscula no começo e sem ponto no fim.
export function trecho(v) {
  let t = limpo(v).replace(/[.;,]+$/, '');
  if (!t) return '';
  // não mexe em siglas e nomes próprios ("RH", "SENAI", "Maria")
  if (/^[A-ZÀ-Þ][a-zà-ÿ]/.test(t) && !/^[A-ZÀ-Þ][a-zà-ÿ]+\s+[A-ZÀ-Þ]/.test(t))
    t = t.charAt(0).toLowerCase() + t.slice(1);
  return t;
}

export function dataPorExtenso(data) {
  return `${data.getDate()} de ${MESES[data.getMonth()]} de ${data.getFullYear()}`;
}

function saudacao(destinatario, empresa, tom) {
  const d = limpo(destinatario);
  if (d) return tom === 'direto' ? `Olá, ${d}.` : `Prezado(a) ${d},`;
  if (tom === 'direto') return empresa ? `Olá, equipe da empresa ${empresa}.` : 'Olá.';
  return 'Prezada equipe de seleção,';
}

const ABERTURAS = {
  experiente: '',
  'primeiro-emprego':
    'Estou em busca do meu primeiro emprego e quero começar em um lugar onde eu possa aprender a rotina e mostrar serviço.',
  estagio:
    'Sou estudante e procuro um estágio para aprender a rotina da área na prática, com responsabilidade desde o primeiro dia.',
  'mudanca-de-area':
    'Venho de outra área e estou em transição de carreira. O que aprendi até aqui tem ligação direta com o que a vaga pede.',
  retorno:
    'Estou voltando ao mercado de trabalho depois de um período afastado e tenho disponibilidade para começar de imediato.',
};

function abertura(c) {
  const vaga = limpo(c.vaga);
  const empresa = limpo(c.empresa);
  let texto = vaga ? `Tenho interesse na vaga de ${vaga}` : 'Tenho interesse em trabalhar';
  if (empresa) texto += ` na empresa ${empresa}`;
  const onde = trecho(c.ondeViu);
  if (onde && vaga)
    texto += `, que encontrei ${/^(n[oa]s?|em|pel[oa]s?|por|através|via)\b/i.test(onde) ? onde : `em ${onde}`}`;
  texto += '.';
  const situacao = Object.hasOwn(ABERTURAS, c.situacao) ? c.situacao : 'experiente';
  return ABERTURAS[situacao] ? `${texto} ${ABERTURAS[situacao]}` : texto;
}

function fecho(c) {
  const telefone = limpo(c.telefone);
  const email = limpo(c.email);
  const contatos = [telefone && `pelo telefone ${telefone}`, email && `pelo e-mail ${email}`].filter(Boolean);
  return [
    'Meu currículo segue em anexo.',
    frase(c.disponibilidade),
    `Fico à disposição para uma conversa${contatos.length ? ` ${contatos.join(' ou ')}` : ''}.`,
  ]
    .filter(Boolean)
    .join(' ');
}

/*
 * campos: { nome, telefone, email, cidade, vaga, empresa, destinatario, ondeViu, situacao, apresentacao,
 *           ponto1, ponto2, motivo, disponibilidade, tom }
 * Devolve o texto da carta (parágrafos separados por linha em branco).
 */
export function gerarCarta(campos, hoje = new Date()) {
  const c = campos || {};
  const nome = limpo(c.nome);
  const empresa = limpo(c.empresa);
  const tom = c.tom === 'direto' ? 'direto' : 'formal';
  const blocos = [];

  const cidade = limpo(c.cidade);
  blocos.push(`${cidade ? `${cidade}, ` : ''}${dataPorExtenso(hoje)}`);
  blocos.push(saudacao(c.destinatario, empresa, tom));

  // 1. A que veio
  blocos.push(abertura(c));

  // 2. Quem é e o que já fez
  const meio = [frase(c.apresentacao), frase(c.ponto1), frase(c.ponto2)].filter(Boolean);
  if (meio.length) blocos.push(meio.join(' '));

  // 3. Por que essa empresa
  const motivo = trecho(c.motivo);
  if (motivo) blocos.push(`Quero fazer parte da equipe porque ${motivo.replace(/^porque\s+/i, '')}.`);

  // 4. Fecho
  blocos.push(fecho(c));

  blocos.push(tom === 'direto' ? 'Agradeço a atenção.' : 'Atenciosamente,');
  if (nome) blocos.push(nome);
  return blocos.join('\n\n');
}

const juntarAssunto = partes => partes.filter(Boolean).join(' - ');
const ANEXO = 'O currículo está em anexo, em PDF.';
const PEDIR_ENVIO = 'Posso enviar o currículo em PDF por aqui?';

/*
 * Um modelo por tipo de mensagem. Recebe os campos já limpos (ver lerCampos) e devolve o assunto, a frase
 * que diz a que veio e a que fala do anexo (ou, no pedido de retorno, a pergunta sobre o andamento).
 */
const MENSAGENS = {
  resposta: ({ nome, vaga, codigo, souEu, daVaga, naEmpresa, whatsapp }) => ({
    assunto: juntarAssunto(['Currículo', vaga, nome]) + (codigo ? ` (vaga ${codigo})` : ''),
    motivo: `${souEu ? `${souEu} e estou` : 'Estou'} enviando meu currículo para ${daVaga}${naEmpresa}${codigo ? ` (código ${codigo})` : ''}.`,
    envio: whatsapp ? PEDIR_ENVIO : ANEXO,
  }),
  espontanea: ({ nome, vaga, eu, naEmpresa, whatsapp }) => ({
    assunto: juntarAssunto(['Currículo', vaga ? `interesse em ${vaga}` : 'candidatura espontânea', nome]),
    motivo: `${eu}Sei que talvez não haja vaga aberta agora, mas gostaria de deixar meu currículo${naEmpresa ? ` com vocês${naEmpresa}` : ''}${vaga ? ` para oportunidades de ${vaga}` : ''}.`,
    envio: whatsapp
      ? 'Posso enviar o currículo em PDF por aqui ou vocês preferem por e-mail?'
      : `${ANEXO} Se houver um processo seletivo em andamento ou previsto, gostaria de participar.`,
  }),
  indicacao: ({ nome, vaga, eu, quem, daVaga, naEmpresa, whatsapp }) => ({
    assunto: juntarAssunto(['Currículo', vaga, nome]) + (quem ? ` (indicação de ${quem})` : ''),
    motivo: `${eu}${quem ? `${quem} me indicou para ${daVaga}${naEmpresa} e me passou este contato.` : `Recebi uma indicação para ${daVaga}${naEmpresa} e este contato.`}`,
    envio: whatsapp ? PEDIR_ENVIO : ANEXO,
  }),
  retorno: ({ nome, vaga, eu, quando, daVaga, naEmpresa }) => ({
    assunto: juntarAssunto(['Retorno sobre candidatura', vaga, nome]),
    motivo: `${eu}Enviei meu currículo para ${daVaga}${naEmpresa}${quando} e continuo com interesse.`,
    envio:
      'Vocês conseguem me dizer se o processo seletivo ainda está em andamento? Se precisarem de mais alguma informação, envio na hora.',
  }),
};

function quandoEnviou(valor) {
  const quando = limpo(valor);
  if (!quando) return '';
  return ` ${/^(em|no|na|h[áa]|dia)\b/i.test(quando) ? quando : `em ${quando}`}`;
}

function lerCampos(c) {
  const nome = limpo(c.nome);
  const vaga = limpo(c.vaga);
  const empresa = limpo(c.empresa);
  const souEu = nome ? `Meu nome é ${nome}` : '';
  return {
    nome,
    vaga,
    souEu,
    eu: souEu ? `${souEu}. ` : '',
    codigo: limpo(c.codigo),
    quem: limpo(c.indicadoPor),
    quando: quandoEnviou(c.dataEnvio),
    naEmpresa: empresa ? ` na empresa ${empresa}` : '',
    daVaga: vaga ? `a vaga de ${vaga}` : 'a vaga',
    whatsapp: c.canal === 'whatsapp',
  };
}

function disposicao(telefone, whatsapp) {
  const base = 'Fico à disposição para uma conversa.';
  return telefone && !whatsapp ? `${base} Meu telefone e WhatsApp é ${telefone}.` : base;
}

/*
 * campos: { tipo, canal ('email' | 'whatsapp'), nome, vaga, empresa, destinatario, codigo, indicadoPor,
 *           apresentacao, telefone, dataEnvio }
 * Devolve { assunto, corpo }. No WhatsApp o assunto vem vazio.
 */
export function gerarMensagem(campos) {
  const c = campos || {};
  const tipo = TIPOS_MENSAGEM.some(t => t.id === c.tipo) ? c.tipo : 'resposta';
  const lidos = lerCampos(c);
  const { nome, whatsapp } = lidos;
  const telefone = limpo(c.telefone);
  const destinatario = limpo(c.destinatario);
  const { assunto, motivo, envio } = MENSAGENS[tipo](lidos);
  const paragrafos = [
    destinatario ? `Olá, ${destinatario}.` : 'Olá.',
    motivo,
    tipo !== 'retorno' && frase(c.apresentacao),
    envio,
    tipo !== 'retorno' && disposicao(telefone, whatsapp),
    'Agradeço a atenção.',
    nome && (whatsapp ? nome : [nome, telefone].filter(Boolean).join('\n')),
  ];
  return { assunto: whatsapp ? '' : assunto, corpo: paragrafos.filter(Boolean).join('\n\n') };
}

export function linkMailto(destino, assunto, corpo) {
  const para = limpo(destino);
  return `mailto:${encodeURIComponent(para).replace(/%40/g, '@')}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}`;
}

// Abre o WhatsApp com o texto pronto. Se houver número (com DDD), abre a conversa com ele.
export function linkWhatsApp(texto, numero = '') {
  let n = String(numero || '').replace(/\D/g, '');
  if (n && n.length <= 11) n = `55${n}`;
  return `https://wa.me/${n}?text=${encodeURIComponent(texto)}`;
}
