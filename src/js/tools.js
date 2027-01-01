// Screen of the generators of cover letters and of messages to send the résumé.
// The fields are stored only in the browser (localStorage), so that the person does not lose what they typed.

import { buildLetter, buildMessage, linkMailto, linkWhatsApp } from './letter.js';
import { LEGACY_KEYS, convertDraft, readLegacyResumes, readMigrated } from './legacy-data.js';
import { RESUMES_KEY } from './storage.js';

const root = document.querySelector('[data-tool]');

if (root) {
  const type = root.dataset.tool; // 'letter' | 'message'
  const key = `curriculo-pronto:${type}:v2`;
  const fields = Array.from(root.querySelectorAll('[data-field]'));
  const output = document.querySelector('#output-body');
  const subject = document.querySelector('#output-subject');
  const NOT_SAVED = new Set(['recipientContact']);

  // The form is never submitted: the text is built right here, in the browser.
  for (const f of root.querySelectorAll('form')) f.addEventListener('submit', ev => ev.preventDefault());
  if (root.tagName === 'FORM') root.addEventListener('submit', ev => ev.preventDefault());

  const read = () => Object.fromEntries(fields.map(c => [c.dataset.field, c.value]));

  function saveDraft() {
    try {
      const data = read();
      for (const k of NOT_SAVED) delete data[k];
      localStorage.setItem(key, JSON.stringify(data));
    } catch {
      /* no storage: works the same, it just does not remember */
    }
  }

  /** Only a plain object will do: what comes from localStorage is untrusted input. */
  function readDraft() {
    try {
      const data = JSON.parse(readMigrated(localStorage, key, LEGACY_KEYS[type], convertDraft) || '{}');
      return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
    } catch {
      return {};
    }
  }

  /** Personal data of the open résumé, or undefined. */
  function readPersonal() {
    const text = localStorage.getItem(RESUMES_KEY);
    const state = text ? JSON.parse(text) : readLegacyResumes(localStorage)?.state;
    return state?.docs?.[state.active]?.resume?.personal;
  }

  /** If the person already made a résumé in this browser, reuses the name and contact. */
  function fillFromResume(data) {
    try {
      const p = readPersonal();
      if (!p) return;
      for (const k of ['name', 'phone', 'email']) if (!data[k] && p[k]) data[k] = p[k];
      if (!data.city && p.city) data.city = String(p.city).split(/[,(-]/)[0].trim();
      if (!data.position && p.jobTitle) data.position = p.jobTitle;
    } catch {
      /* ignore */
    }
  }

  function restore() {
    const data = readDraft();
    fillFromResume(data);
    // Text only, with a size limit. The values go to the .value of the fields (never to HTML).
    for (const c of fields) {
      const name = c.dataset.field;
      const v = Object.hasOwn(data, name) ? data[name] : '';
      if (typeof v !== 'string' || !v) continue;
      if (c.tagName === 'SELECT') {
        if (Array.from(c.options).some(o => o.value === v)) c.value = v;
      } else {
        c.value = v.slice(0, 2000);
      }
    }
  }

  function toggleGroup(group, visible) {
    const target = root.querySelector(`[data-group="${group}"]`);
    if (target) target.hidden = !visible;
  }

  function build() {
    const data = read();
    if (type === 'letter') {
      output.value = buildLetter(data, new Date());
    } else {
      toggleGroup('referredBy', data.type === 'referral');
      toggleGroup('sentDate', data.type === 'follow-up');
      toggleGroup('introduction', data.type !== 'follow-up');
      toggleGroup('code', data.type === 'reply');
      const whatsapp = data.channel === 'whatsapp';
      const m = buildMessage(data);
      output.value = m.body;
      if (subject) subject.value = m.subject;
      const subjectBlock = document.querySelector('[data-subject-block]');
      if (subjectBlock) subjectBlock.hidden = whatsapp;
      const emailButton = document.querySelector('[data-open-email]');
      const whatsappButton = document.querySelector('[data-open-whatsapp]');
      if (emailButton) emailButton.hidden = whatsapp;
      if (whatsappButton) whatsappButton.hidden = !whatsapp;
    }
    updateLinks();
  }

  function updateLinks() {
    if (type !== 'message') return;
    const data = read();
    const emailButton = document.querySelector('[data-open-email]');
    const whatsappButton = document.querySelector('[data-open-whatsapp]');
    const destination = String(data.recipientContact || '').trim();
    if (emailButton)
      emailButton.href = linkMailto(
        destination.includes('@') ? destination : '',
        subject ? subject.value : '',
        output.value
      );
    if (whatsappButton) whatsappButton.href = linkWhatsApp(output.value, destination.includes('@') ? '' : destination);
  }

  root.addEventListener('input', ev => {
    if (ev.target.matches('[data-field]')) {
      saveDraft();
      build();
    } else if (ev.target === output || ev.target === subject) {
      updateLinks();
    }
  });
  root.addEventListener('change', ev => {
    if (ev.target.matches('select[data-field]')) {
      saveDraft();
      build();
    }
  });

  function done(button, text) {
    const before = button.textContent;
    button.textContent = text;
    setTimeout(() => {
      button.textContent = before;
    }, 1600);
  }

  document.addEventListener('click', async ev => {
    const copy = ev.target.closest('[data-copy-output]');
    if (copy) {
      const target = document.querySelector(copy.dataset.copyOutput);
      try {
        await navigator.clipboard.writeText(target.value);
      } catch {
        target.select();
        document.execCommand('copy');
      }
      done(copy, 'Copiado');
      return;
    }
    const download = ev.target.closest('[data-download-txt]');
    if (download) {
      const blob = new Blob([output.value], { type: 'text/plain;charset=utf-8' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = download.dataset.downloadTxt;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 2000);
      return;
    }
    if (ev.target.closest('[data-print]')) {
      const sheet =
        document.querySelector('#letter-print') ||
        document.body.appendChild(Object.assign(document.createElement('div'), { id: 'letter-print' }));
      sheet.textContent = output.value;
      window.print();
      return;
    }
    if (ev.target.closest('[data-clear]')) {
      for (const c of fields) {
        if (c.tagName === 'SELECT') c.selectedIndex = 0;
        else c.value = '';
      }
      try {
        localStorage.removeItem(key);
        localStorage.removeItem(LEGACY_KEYS[type]);
      } catch {
        /* ignore */
      }
      build();
    }
  });

  restore();
  build();
  document.documentElement.dataset.toolReady = '1';
}
