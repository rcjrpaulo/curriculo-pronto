// Security policy of the site, built from site.config.json.
// Without AdSense and without GA4 (the default), the policy only allows resources from its own origin: no
// request to third parties is possible, even if some script tried.

const GOOGLE_ADS = {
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
  connect: [
    'https://*.googlesyndication.com',
    'https://*.doubleclick.net',
    'https://*.google.com',
    'https://*.adtrafficquality.google',
  ],
};

const GOOGLE_ANALYTICS = {
  script: ['https://www.googletagmanager.com'],
  connect: ['https://*.google-analytics.com', 'https://*.analytics.google.com', 'https://*.googletagmanager.com'],
};

// Returns the list of directives [name, values[]]. "forHeader" adds what only works in an HTTP header
// (frame-ancestors is ignored inside <meta>).
export function cspDirectives(cfg = {}, { forHeader = false } = {}) {
  const ads = Boolean(cfg.adsenseClient);
  const analytics = Boolean(cfg.ga4Id);
  const script = ["'self'"];
  const style = ["'self'"];
  const image = ["'self'", 'data:', 'blob:'];
  const connect = ["'self'"];
  const frame = [];

  if (ads) {
    script.push(...GOOGLE_ADS.script);
    connect.push(...GOOGLE_ADS.connect);
    frame.push(...GOOGLE_ADS.frame);
    // Google ads inject inline styles and images from several domains.
    style.push("'unsafe-inline'");
    image.push('https:');
  }
  if (analytics) {
    script.push(...GOOGLE_ANALYTICS.script);
    connect.push(...GOOGLE_ANALYTICS.connect);
    if (!image.includes('https:')) image.push('https://*.google-analytics.com', 'https://*.googletagmanager.com');
  }

  const unique = list => [...new Set(list)];
  const directives = [
    ['default-src', ["'self'"]],
    ['script-src', unique(script)],
    ['style-src', unique(style)],
    ['img-src', unique(image)],
    ['font-src', ["'self'"]],
    ['connect-src', unique(connect)],
    ['manifest-src', ["'self'"]],
    ['frame-src', frame.length ? unique(frame) : ["'none'"]],
    ['worker-src', ["'none'"]],
    ['object-src', ["'none'"]],
    ['base-uri', ["'self'"]],
    ['form-action', ["'self'"]],
  ];
  if (forHeader) directives.push(['frame-ancestors', ["'none'"]]);
  return directives;
}

export function buildCsp(cfg, options) {
  return cspDirectives(cfg, options)
    .map(([name, values]) => `${name} ${values.join(' ')}`)
    .join('; ');
}

// _headers file (Cloudflare Pages / Netlify format). GitHub Pages ignores this file.
export function headersFile(cfg) {
  return [
    '/*',
    `  Content-Security-Policy: ${buildCsp(cfg, { forHeader: true })}`,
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

// /.well-known/security.txt (RFC 9116). Only generated when there is a contact e-mail.
export function securityTxtFile(cfg, now = new Date()) {
  const email = String(cfg.contactEmail || '').trim();
  if (!isValidEmail(email)) return '';
  const expires = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);
  const origin = String(cfg.baseUrl || '').replace(/\/$/, '');
  return [
    `Contact: mailto:${email}`,
    `Expires: ${expires.toISOString().replace(/\.\d{3}Z$/, 'Z')}`,
    'Preferred-Languages: pt-BR, en',
    `Canonical: ${origin}/.well-known/security.txt`,
    `Policy: ${origin}/privacidade/`,
    '',
  ].join('\n');
}

export function isValidEmail(email) {
  return /^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/i.test(String(email || ''));
}
