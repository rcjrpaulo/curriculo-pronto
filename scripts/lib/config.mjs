// Checks the site.config.json fields that go into HTML, CSP and scripts.

import { isValidEmail } from './security.mjs';

// [isValid(cfg), message]. An empty optional field passes.
const RULES = [
  [cfg => cfg.name && typeof cfg.name === 'string', '"name" is required'],
  [
    cfg => /^https:\/\/[a-z0-9.-]+(\/[A-Za-z0-9._~/-]*)?$/i.test(cfg.baseUrl || ''),
    '"baseUrl" must be an https URL, without a trailing slash',
  ],
  [
    cfg => !cfg.basePath || /^\/[A-Za-z0-9._~/-]*$/.test(cfg.basePath),
    '"basePath" must start with / and have only letters, numbers, periods, hyphens and slashes',
  ],
  [
    cfg => !cfg.adsenseClient || /^ca-pub-\d{10,20}$/.test(cfg.adsenseClient),
    '"adsenseClient" must have the format ca-pub-0000000000000000',
  ],
  [cfg => !cfg.ga4Id || /^G-[A-Z0-9]{4,20}$/.test(cfg.ga4Id), '"ga4Id" must have the format G-XXXXXXXXXX'],
  [cfg => !cfg.contactEmail || isValidEmail(cfg.contactEmail), '"contactEmail" does not look like a valid e-mail'],
];

const isValidAffiliate = a => a && typeof a === 'object' && /^https:\/\//i.test(a.url || '') && a.label;

const NO_EMAIL =
  '"contactEmail" is empty: the privacy policy has no direct channel to the controller (LGPD, the Brazilian data protection law) and security.txt is not generated. Fill it in before turning on ads or analytics.';

// Returns { errors, notices }.
export function validateConfig(cfg) {
  if (!cfg || typeof cfg !== 'object') return { errors: ['invalid site.config.json'], notices: [] };
  const errors = RULES.filter(([isValid]) => !isValid(cfg)).map(([, message]) => message);
  const notices = [];
  for (const [key, a] of Object.entries(cfg.affiliates || {})) {
    if (!isValidAffiliate(a)) errors.push(`affiliates.${key}: give "label" and "url" (https)`);
  }
  // Without an e-mail it is only a notice while nothing from third parties is on: with ads or analytics, it
  // becomes an error.
  if (!cfg.contactEmail) (cfg.adsenseClient || cfg.ga4Id ? errors : notices).push(NO_EMAIL);
  return { errors, notices };
}
