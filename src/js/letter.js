// Generator of cover letters and of messages to send the résumé (e-mail and WhatsApp).
// They are templates with fields: the text is built by fixed rules, without artificial intelligence.
// Pure functions, tested in tests/letter-fields.test.mjs.

const MONTHS = [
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

export const LETTER_SITUATIONS = [
  { id: 'experienced', name: 'Já tenho experiência na função' },
  { id: 'first-job', name: 'Primeiro emprego ou jovem aprendiz' },
  { id: 'internship', name: 'Estágio' },
  { id: 'career-change', name: 'Estou mudando de área' },
  { id: 'returning', name: 'Estou voltando ao mercado' },
];

export const MESSAGE_TYPES = [
  { id: 'reply', name: 'Resposta a uma vaga anunciada' },
  { id: 'unsolicited', name: 'Candidatura espontânea (sem vaga aberta)' },
  { id: 'referral', name: 'Fui indicado por alguém' },
  { id: 'follow-up', name: 'Pedir retorno depois de enviar o currículo' },
];

function clean(v) {
  return String(v ?? '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Makes sure a sentence typed by the person ends with a period and starts with a capital letter.
export function sentence(v) {
  let t = clean(v);
  if (!t) return '';
  t = t.charAt(0).toUpperCase() + t.slice(1);
  if (!/[.!?…]$/.test(t)) t += '.';
  return t;
}

// To fit a fragment into the middle of a sentence: lowercase at the start and no period at the end.
export function fragment(v) {
  let t = clean(v).replace(/[.;,]+$/, '');
  if (!t) return '';
  // leaves acronyms and proper names alone ("RH", "SENAI", "Maria")
  if (/^[A-ZÀ-Þ][a-zà-ÿ]/.test(t) && !/^[A-ZÀ-Þ][a-zà-ÿ]+\s+[A-ZÀ-Þ]/.test(t))
    t = t.charAt(0).toLowerCase() + t.slice(1);
  return t;
}

export function longDate(date) {
  return `${date.getDate()} de ${MONTHS[date.getMonth()]} de ${date.getFullYear()}`;
}

function greeting(recipient, company, tone) {
  const d = clean(recipient);
  if (d) return tone === 'direct' ? `Olá, ${d}.` : `Prezado(a) ${d},`;
  if (tone === 'direct') return company ? `Olá, equipe da empresa ${company}.` : 'Olá.';
  return 'Prezada equipe de seleção,';
}

const OPENINGS = {
  experienced: '',
  'first-job':
    'Estou em busca do meu primeiro emprego e quero começar em um lugar onde eu possa aprender a rotina e mostrar serviço.',
  internship:
    'Sou estudante e procuro um estágio para aprender a rotina da área na prática, com responsabilidade desde o primeiro dia.',
  'career-change':
    'Venho de outra área e estou em transição de carreira. O que aprendi até aqui tem ligação direta com o que a vaga pede.',
  returning:
    'Estou voltando ao mercado de trabalho depois de um período afastado e tenho disponibilidade para começar de imediato.',
};

function opening(c) {
  const position = clean(c.position);
  const company = clean(c.company);
  let text = position ? `Tenho interesse na vaga de ${position}` : 'Tenho interesse em trabalhar';
  if (company) text += ` na empresa ${company}`;
  const where = fragment(c.foundAt);
  if (where && position)
    text += `, que encontrei ${/^(n[oa]s?|em|pel[oa]s?|por|através|via)\b/i.test(where) ? where : `em ${where}`}`;
  text += '.';
  const situation = Object.hasOwn(OPENINGS, c.situation) ? c.situation : 'experienced';
  return OPENINGS[situation] ? `${text} ${OPENINGS[situation]}` : text;
}

function closingParagraph(c) {
  const phone = clean(c.phone);
  const email = clean(c.email);
  const contacts = [phone && `pelo telefone ${phone}`, email && `pelo e-mail ${email}`].filter(Boolean);
  return [
    'Meu currículo segue em anexo.',
    sentence(c.availability),
    `Fico à disposição para uma conversa${contacts.length ? ` ${contacts.join(' ou ')}` : ''}.`,
  ]
    .filter(Boolean)
    .join(' ');
}

/*
 * fields: { name, phone, email, city, position, company, recipient, foundAt, situation, introduction,
 * strength1, strength2, reason, availability, tone }
 * Returns the letter text (paragraphs separated by a blank line).
 */
export function buildLetter(fields, today = new Date()) {
  const c = fields || {};
  const name = clean(c.name);
  const company = clean(c.company);
  const tone = c.tone === 'direct' ? 'direct' : 'formal';
  const blocks = [];

  const city = clean(c.city);
  blocks.push(`${city ? `${city}, ` : ''}${longDate(today)}`);
  blocks.push(greeting(c.recipient, company, tone));

  // 1. Why they are writing
  blocks.push(opening(c));

  // 2. Who they are and what they have done
  const middle = [sentence(c.introduction), sentence(c.strength1), sentence(c.strength2)].filter(Boolean);
  if (middle.length) blocks.push(middle.join(' '));

  // 3. Why this company
  const reason = fragment(c.reason);
  if (reason) blocks.push(`Quero fazer parte da equipe porque ${reason.replace(/^porque\s+/i, '')}.`);

  // 4. Closing
  blocks.push(closingParagraph(c));

  blocks.push(tone === 'direct' ? 'Agradeço a atenção.' : 'Atenciosamente,');
  if (name) blocks.push(name);
  return blocks.join('\n\n');
}

const joinSubject = parts => parts.filter(Boolean).join(' - ');
const ATTACHMENT = 'O currículo está em anexo, em PDF.';
const ASK_TO_SEND = 'Posso enviar o currículo em PDF por aqui?';

/*
 * One template per message type. Takes the fields already cleaned (see readFields) and returns the subject, the
 * sentence that says why they are writing and the one about the attachment (or, in a follow-up, the question
 * about the progress).
 */
const MESSAGES = {
  reply: ({ name, position, code, myNameIs, forThePosition, atCompany, whatsapp }) => ({
    subject: joinSubject(['Currículo', position, name]) + (code ? ` (vaga ${code})` : ''),
    reason: `${myNameIs ? `${myNameIs} e estou` : 'Estou'} enviando meu currículo para ${forThePosition}${atCompany}${code ? ` (código ${code})` : ''}.`,
    sending: whatsapp ? ASK_TO_SEND : ATTACHMENT,
  }),
  unsolicited: ({ name, position, me, atCompany, whatsapp }) => ({
    subject: joinSubject(['Currículo', position ? `interesse em ${position}` : 'candidatura espontânea', name]),
    reason: `${me}Sei que talvez não haja vaga aberta agora, mas gostaria de deixar meu currículo${atCompany ? ` com vocês${atCompany}` : ''}${position ? ` para oportunidades de ${position}` : ''}.`,
    sending: whatsapp
      ? 'Posso enviar o currículo em PDF por aqui ou vocês preferem por e-mail?'
      : `${ATTACHMENT} Se houver um processo seletivo em andamento ou previsto, gostaria de participar.`,
  }),
  referral: ({ name, position, me, who, forThePosition, atCompany, whatsapp }) => ({
    subject: joinSubject(['Currículo', position, name]) + (who ? ` (indicação de ${who})` : ''),
    reason: `${me}${who ? `${who} me indicou para ${forThePosition}${atCompany} e me passou este contato.` : `Recebi uma indicação para ${forThePosition}${atCompany} e este contato.`}`,
    sending: whatsapp ? ASK_TO_SEND : ATTACHMENT,
  }),
  'follow-up': ({ name, position, me, when, forThePosition, atCompany }) => ({
    subject: joinSubject(['Retorno sobre candidatura', position, name]),
    reason: `${me}Enviei meu currículo para ${forThePosition}${atCompany}${when} e continuo com interesse.`,
    sending:
      'Vocês conseguem me dizer se o processo seletivo ainda está em andamento? Se precisarem de mais alguma informação, envio na hora.',
  }),
};

function whenSent(value) {
  const when = clean(value);
  if (!when) return '';
  return ` ${/^(em|no|na|h[áa]|dia)\b/i.test(when) ? when : `em ${when}`}`;
}

function readFields(c) {
  const name = clean(c.name);
  const position = clean(c.position);
  const company = clean(c.company);
  const myNameIs = name ? `Meu nome é ${name}` : '';
  return {
    name,
    position,
    myNameIs,
    me: myNameIs ? `${myNameIs}. ` : '',
    code: clean(c.code),
    who: clean(c.referredBy),
    when: whenSent(c.sentDate),
    atCompany: company ? ` na empresa ${company}` : '',
    forThePosition: position ? `a vaga de ${position}` : 'a vaga',
    whatsapp: c.channel === 'whatsapp',
  };
}

function closing(phone, whatsapp) {
  const base = 'Fico à disposição para uma conversa.';
  return phone && !whatsapp ? `${base} Meu telefone e WhatsApp é ${phone}.` : base;
}

/*
 * fields: { type, channel ('email' | 'whatsapp'), name, position, company, recipient, code, referredBy,
 * introduction, phone, sentDate }
 * Returns { subject, body }. On WhatsApp the subject comes empty.
 */
export function buildMessage(fields) {
  const c = fields || {};
  const type = MESSAGE_TYPES.some(t => t.id === c.type) ? c.type : 'reply';
  const values = readFields(c);
  const { name, whatsapp } = values;
  const phone = clean(c.phone);
  const recipient = clean(c.recipient);
  const { subject, reason, sending } = MESSAGES[type](values);
  const paragraphs = [
    recipient ? `Olá, ${recipient}.` : 'Olá.',
    reason,
    type !== 'follow-up' && sentence(c.introduction),
    sending,
    type !== 'follow-up' && closing(phone, whatsapp),
    'Agradeço a atenção.',
    name && (whatsapp ? name : [name, phone].filter(Boolean).join('\n')),
  ];
  return { subject: whatsapp ? '' : subject, body: paragraphs.filter(Boolean).join('\n\n') };
}

export function linkMailto(destination, subject, body) {
  const to = clean(destination);
  return `mailto:${encodeURIComponent(to).replace(/%40/g, '@')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

// Opens WhatsApp with the text ready. If there is a number (with area code), opens the chat with it.
export function linkWhatsApp(text, number = '') {
  let n = String(number || '').replace(/\D/g, '');
  if (n && n.length <= 11) n = `55${n}`;
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`;
}
