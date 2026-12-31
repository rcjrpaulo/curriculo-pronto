// Política de segurança do site, montada a partir do site.config.json.
// Sem AdSense e sem GA4 (o padrão), a política só permite recursos da própria origem:
// nenhuma requisição a terceiros é possível, mesmo que algum script tentasse.

const GOOGLE_ANUNCIOS = {
  script: [
    'https://pagead2.googlesyndication.com',
    'https://*.googlesyndication.com',
    'https://*.googletagservices.com',
    'https://*.doubleclick.net',
    'https://*.google.com',
    'https://*.gstatic.com',
    'https://*.adtrafficquality.google',
  ],
  frame: [
    'https://*.googlesyndication.com',
    'https://*.doubleclick.net',
    'https://*.google.com',
    'https://*.adtrafficquality.google',
  ],
  conexao: [
    'https://*.googlesyndication.com',
    'https://*.doubleclick.net',
    'https://*.google.com',
    'https://*.adtrafficquality.google',
  ],
};

const GOOGLE_ESTATISTICAS = {
  script: ['https://www.googletagmanager.com'],
  conexao: ['https://*.google-analytics.com', 'https://*.analytics.google.com', 'https://*.googletagmanager.com'],
};

// Devolve a lista de diretivas [nome, valores[]]. "paraCabecalho" acrescenta o que só vale
// em cabeçalho HTTP (frame-ancestors é ignorado dentro de <meta>).
export function diretivasCsp(cfg = {}, { paraCabecalho = false } = {}) {
  const anuncios = Boolean(cfg.adsenseClient);
  const estatisticas = Boolean(cfg.ga4Id);
  const script = ["'self'"];
  const estilo = ["'self'"];
  const imagem = ["'self'", 'data:', 'blob:'];
  const conexao = ["'self'"];
  const quadro = [];

  if (anuncios) {
    script.push(...GOOGLE_ANUNCIOS.script);
    conexao.push(...GOOGLE_ANUNCIOS.conexao);
    quadro.push(...GOOGLE_ANUNCIOS.frame);
    // Os anúncios do Google injetam estilos em linha e imagens de vários domínios.
    estilo.push("'unsafe-inline'");
    imagem.push('https:');
  }
  if (estatisticas) {
    script.push(...GOOGLE_ESTATISTICAS.script);
    conexao.push(...GOOGLE_ESTATISTICAS.conexao);
    if (!imagem.includes('https:')) imagem.push('https://*.google-analytics.com', 'https://*.googletagmanager.com');
  }

  const unicos = lista => [...new Set(lista)];
  const diretivas = [
    ['default-src', ["'self'"]],
    ['script-src', unicos(script)],
    ['style-src', unicos(estilo)],
    ['img-src', unicos(imagem)],
    ['font-src', ["'self'"]],
    ['connect-src', unicos(conexao)],
    ['manifest-src', ["'self'"]],
    ['frame-src', quadro.length ? unicos(quadro) : ["'none'"]],
    ['worker-src', ["'none'"]],
    ['object-src', ["'none'"]],
    ['base-uri', ["'self'"]],
    ['form-action', ["'self'"]],
  ];
  if (paraCabecalho) diretivas.push(['frame-ancestors', ["'none'"]]);
  return diretivas;
}

export function montarCsp(cfg, opcoes) {
  return diretivasCsp(cfg, opcoes)
    .map(([nome, valores]) => `${nome} ${valores.join(' ')}`)
    .join('; ');
}

// Arquivo _headers (formato Cloudflare Pages / Netlify). O GitHub Pages ignora este arquivo.
export function arquivoHeaders(cfg) {
  return [
    '/*',
    `  Content-Security-Policy: ${montarCsp(cfg, { paraCabecalho: true })}`,
    '  X-Content-Type-Options: nosniff',
    '  X-Frame-Options: DENY',
    '  Referrer-Policy: strict-origin-when-cross-origin',
    '  Permissions-Policy: accelerometer=(), autoplay=(), camera=(), display-capture=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), midi=(), payment=(), usb=(), browsing-topics=()',
    '  Strict-Transport-Security: max-age=31536000; includeSubDomains',
    '  Cross-Origin-Opener-Policy: same-origin',
    '',
    '/assets/*',
    '  Cache-Control: public, max-age=31536000, immutable',
    '',
  ].join('\n');
}

// /.well-known/security.txt (RFC 9116). Só é gerado quando há e-mail de contato.
export function arquivoSecurityTxt(cfg, agora = new Date()) {
  const email = String(cfg.emailContato || '').trim();
  if (!emailValido(email)) return '';
  const expira = new Date(agora.getTime() + 365 * 24 * 60 * 60 * 1000);
  const origem = String(cfg.baseUrl || '').replace(/\/$/, '');
  return [
    `Contact: mailto:${email}`,
    `Expires: ${expira.toISOString().replace(/\.\d{3}Z$/, 'Z')}`,
    'Preferred-Languages: pt-BR, en',
    `Canonical: ${origem}/.well-known/security.txt`,
    `Policy: ${origem}/privacidade/`,
    '',
  ].join('\n');
}

export function emailValido(email) {
  return /^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/i.test(String(email || ''));
}

// Confere os campos do site.config.json que entram em HTML, CSP e scripts.
// Devolve { erros, avisos }.
export function validarConfig(cfg) {
  const erros = [];
  const avisos = [];
  if (!cfg || typeof cfg !== 'object') return { erros: ['site.config.json inválido'], avisos };
  if (!cfg.nome || typeof cfg.nome !== 'string') erros.push('"nome" é obrigatório');
  if (!/^https:\/\/[a-z0-9.-]+(\/[A-Za-z0-9._~/-]*)?$/i.test(cfg.baseUrl || ''))
    erros.push('"baseUrl" precisa ser uma URL https, sem barra no fim');
  if (cfg.basePath && !/^\/[A-Za-z0-9._~/-]*$/.test(cfg.basePath))
    erros.push('"basePath" precisa começar com / e ter só letras, números, ponto, traço e barra');
  if (cfg.adsenseClient && !/^ca-pub-\d{10,20}$/.test(cfg.adsenseClient))
    erros.push('"adsenseClient" precisa ter o formato ca-pub-0000000000000000');
  if (cfg.ga4Id && !/^G-[A-Z0-9]{4,20}$/.test(cfg.ga4Id)) erros.push('"ga4Id" precisa ter o formato G-XXXXXXXXXX');
  if (cfg.emailContato && !emailValido(cfg.emailContato)) erros.push('"emailContato" não parece um e-mail válido');
  for (const [chave, a] of Object.entries(cfg.afiliados || {})) {
    if (!a || typeof a !== 'object' || !/^https:\/\//i.test(a.url || '') || !a.rotulo)
      erros.push(`afiliados.${chave}: informe "rotulo" e "url" (https)`);
  }
  if (!cfg.emailContato) {
    const liga = cfg.adsenseClient || cfg.ga4Id;
    const msg =
      '"emailContato" está vazio: a política de privacidade fica sem canal direto do controlador (LGPD) e o security.txt não é gerado.';
    if (liga) erros.push(`${msg} Preencha antes de ligar anúncios ou estatísticas.`);
    else avisos.push(`${msg} Preencha antes de ligar anúncios ou estatísticas.`);
  }
  return { erros, avisos };
}
