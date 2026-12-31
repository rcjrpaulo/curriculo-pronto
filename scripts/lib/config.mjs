// Confere os campos do site.config.json que entram em HTML, CSP e scripts.

import { emailValido } from './seguranca.mjs';

// [vale(cfg), mensagem]. Campo opcional vazio passa.
const REGRAS = [
  [cfg => cfg.nome && typeof cfg.nome === 'string', '"nome" é obrigatório'],
  [
    cfg => /^https:\/\/[a-z0-9.-]+(\/[A-Za-z0-9._~/-]*)?$/i.test(cfg.baseUrl || ''),
    '"baseUrl" precisa ser uma URL https, sem barra no fim',
  ],
  [
    cfg => !cfg.basePath || /^\/[A-Za-z0-9._~/-]*$/.test(cfg.basePath),
    '"basePath" precisa começar com / e ter só letras, números, ponto, traço e barra',
  ],
  [
    cfg => !cfg.adsenseClient || /^ca-pub-\d{10,20}$/.test(cfg.adsenseClient),
    '"adsenseClient" precisa ter o formato ca-pub-0000000000000000',
  ],
  [cfg => !cfg.ga4Id || /^G-[A-Z0-9]{4,20}$/.test(cfg.ga4Id), '"ga4Id" precisa ter o formato G-XXXXXXXXXX'],
  [cfg => !cfg.emailContato || emailValido(cfg.emailContato), '"emailContato" não parece um e-mail válido'],
];

const afiliadoValido = a => a && typeof a === 'object' && /^https:\/\//i.test(a.url || '') && a.rotulo;

const SEM_EMAIL =
  '"emailContato" está vazio: a política de privacidade fica sem canal direto do controlador (LGPD) e o security.txt não é gerado. Preencha antes de ligar anúncios ou estatísticas.';

// Devolve { erros, avisos }.
export function validarConfig(cfg) {
  if (!cfg || typeof cfg !== 'object') return { erros: ['site.config.json inválido'], avisos: [] };
  const erros = REGRAS.filter(([vale]) => !vale(cfg)).map(([, mensagem]) => mensagem);
  const avisos = [];
  for (const [chave, a] of Object.entries(cfg.afiliados || {})) {
    if (!afiliadoValido(a)) erros.push(`afiliados.${chave}: informe "rotulo" e "url" (https)`);
  }
  // Sem e-mail só avisa enquanto nada de terceiros está ligado: com anúncio ou estatística, vira erro.
  if (!cfg.emailContato) (cfg.adsenseClient || cfg.ga4Id ? erros : avisos).push(SEM_EMAIL);
  return { erros, avisos };
}
