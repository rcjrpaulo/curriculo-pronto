// Rules for the personal data: contact, e-mail and what should not appear in a résumé.

const MISTYPED_DOMAINS = {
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

const EMAIL_NICKNAMES = [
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
const RE_ID_DOCUMENT = /\b(cpf|rg|t[ií]tulo de eleitor|pis)\s*(n[º°o.]*)?\s*[:-]?\s*\d/i;
const RE_MARITAL_STATUS = /\b(solteir[oa]|casad[oa]|divorciad[oa]|vi[uú]v[oa])\b/i;

function digitsOnly(v) {
  return String(v || '').replace(/\D/g, '');
}

export function isUnprofessionalEmail(email) {
  const user = String(email || '')
    .split('@')[0]
    .toLowerCase();
  if (!user) return false;
  if (/\d{5,}/.test(user)) return true;
  // Removes the separators before looking for the nickname, but only reports it when the fragment shows up as a
  // whole word between separators or attached to the beginning or the end (avoids reporting "amorim" or
  // "gatto").
  const parts = user.split(/[._\-0-9]+/).filter(Boolean);
  return parts.some(part => EMAIL_NICKNAMES.some(a => part === a || (a.length >= 5 && part.includes(a))));
}

function checkName(add, p) {
  const name = p.name.trim();
  if (!name) {
    add(
      'fix',
      'name-missing',
      'personal',
      'Falta o seu nome',
      'O nome completo vai no topo do currículo, em destaque.'
    );
  } else if (name.split(/\s+/).length < 2) {
    add(
      'improve',
      'name-incomplete',
      'personal',
      'Coloque nome e sobrenome',
      'Só o primeiro nome dificulta a busca do seu cadastro pelo recrutador.'
    );
  }
}

function checkPhone(add, p) {
  const digits = digitsOnly(p.phone);
  if (!digits) {
    add(
      'fix',
      'phone-missing',
      'personal',
      'Falta o telefone',
      'Sem telefone ou WhatsApp o recrutador não consegue chamar você para a entrevista.'
    );
  } else {
    const withoutCountry = digits.length > 11 && digits.startsWith('55') ? digits.slice(2) : digits;
    if (withoutCountry.length < 10 || withoutCountry.length > 11) {
      add(
        'fix',
        'phone-invalid',
        'personal',
        'Confira o telefone',
        'Um telefone brasileiro tem DDD mais 8 ou 9 dígitos, por exemplo (11) 91234-5678.'
      );
    }
  }
}

function checkEmail(add, p) {
  const email = p.email.trim();
  if (!email) {
    add(
      'fix',
      'email-missing',
      'personal',
      'Falta o e-mail',
      'Muitas empresas respondem só por e-mail. Crie um gratuito se ainda não tiver.'
    );
  } else if (!RE_EMAIL.test(email)) {
    add(
      'fix',
      'email-invalid',
      'personal',
      'O e-mail parece incompleto',
      'Confira se tem o @ e o final, como em nome.sobrenome@gmail.com.'
    );
  } else {
    const domain = email.split('@')[1].toLowerCase();
    if (MISTYPED_DOMAINS[domain]) {
      add(
        'fix',
        'email-domain',
        'personal',
        'O final do e-mail parece digitado errado',
        `Você escreveu "${domain}". O certo não seria "${MISTYPED_DOMAINS[domain]}"?`
      );
    } else if (isUnprofessionalEmail(email)) {
      add(
        'improve',
        'email-informal',
        'personal',
        'O e-mail parece informal',
        'Prefira um e-mail com nome e sobrenome, sem apelido e sem muitos números. Criar um novo é rápido e gratuito.'
      );
    }
  }
}

function checkAddress(add, p) {
  if (!p.city.trim()) {
    add(
      'improve',
      'city-missing',
      'personal',
      'Informe cidade e estado',
      'Não precisa do endereço completo: cidade, estado e, se quiser, o bairro já bastam.'
    );
  }

  const linkedin = p.linkedin.trim();
  if (linkedin && !/linkedin\.com\/in\/[^\s/]+/i.test(linkedin)) {
    add(
      'improve',
      'linkedin-format',
      'personal',
      'Confira o endereço do LinkedIn',
      'O endereço do perfil tem o formato linkedin.com/in/seu-nome.'
    );
  }
}

function checkIdDocuments(add, c) {
  const p = c.personal;
  const allTexts = [
    p.name,
    p.jobTitle,
    p.city,
    p.age,
    c.objective,
    c.summary,
    c.additional,
    ...c.experiences.map(e => e.description),
    ...c.education.map(f => f.detail),
  ].join('\n');
  if (RE_CPF.test(allTexts) || RE_ID_DOCUMENT.test(allTexts)) {
    add(
      'fix',
      'id-documents',
      'additional',
      'Tire números de documentos',
      'CPF, RG e outros documentos não vão no currículo. A empresa pede na contratação, e deixar à mostra facilita golpes.'
    );
  }
  if (RE_MARITAL_STATUS.test(`${c.additional}\n${p.age}\n${p.city}`)) {
    add(
      'improve',
      'marital-status',
      'additional',
      'Estado civil não é necessário',
      'Estado civil, número de filhos e religião não ajudam na seleção e podem ser retirados.'
    );
  }
}

export function checkPersonal(add, c) {
  checkName(add, c.personal);
  checkPhone(add, c.personal);
  checkEmail(add, c.personal);
  checkAddress(add, c.personal);
  checkIdDocuments(add, c);
}
