// Regras dos dados pessoais: contato, e-mail e o que não deve aparecer no currículo.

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
const RE_DOCUMENTO = /\b(cpf|rg|t[ií]tulo de eleitor|pis)\s*(n[º°o.]*)?\s*[:-]?\s*\d/i;
const RE_ESTADO_CIVIL = /\b(solteir[oa]|casad[oa]|divorciad[oa]|vi[uú]v[oa])\b/i;

function soDigitos(v) {
  return String(v || '').replace(/\D/g, '');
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

function verificarNome(add, p) {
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
}

function verificarTelefone(add, p) {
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
}

function verificarEmail(add, p) {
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
}

function verificarEndereco(add, p) {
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
}

function verificarDocumentos(add, c) {
  const p = c.pessoal;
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
  if (RE_CPF.test(todosOsTextos) || RE_DOCUMENTO.test(todosOsTextos)) {
    add(
      'corrigir',
      'documentos',
      'adicionais',
      'Tire números de documentos',
      'CPF, RG e outros documentos não vão no currículo. A empresa pede na contratação, e deixar à mostra facilita golpes.'
    );
  }
  if (RE_ESTADO_CIVIL.test(`${c.adicionais}\n${p.idade}\n${p.cidade}`)) {
    add(
      'melhorar',
      'estado-civil',
      'adicionais',
      'Estado civil não é necessário',
      'Estado civil, número de filhos e religião não ajudam na seleção e podem ser retirados.'
    );
  }
}

export function verificarPessoal(add, c) {
  verificarNome(add, c.pessoal);
  verificarTelefone(add, c.pessoal);
  verificarEmail(add, c.pessoal);
  verificarEndereco(add, c.pessoal);
  verificarDocumentos(add, c);
}
