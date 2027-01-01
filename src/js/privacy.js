// Privacy on every page: deleting the data on this device, the preferences dialog and, only when
// site.config.json has AdSense or GA4 configured, the consent request and the loading of those services.
//
// Security: this file does not use innerHTML. Everything on the screen is created with
// createElement/textContent.
// The configuration comes from data-* attributes on <html>, written by the build. Classic script, ES5 on
// purpose: the privacy choice must also work in old browsers, without module support.
(function () {
  'use strict';

  var root = document.documentElement;
  var BASE = /^(\/[A-Za-z0-9._~-]+)*$/.test(root.getAttribute('data-base') || '')
    ? root.getAttribute('data-base') || ''
    : '';
  var ADS = /^ca-pub-\d{10,20}$/.test(root.getAttribute('data-ads') || '') ? root.getAttribute('data-ads') : '';
  var GA = /^G-[A-Z0-9]{4,20}$/.test(root.getAttribute('data-ga') || '') ? root.getAttribute('data-ga') : '';
  var PREFIX = 'curriculo-pronto:';
  var CONSENT_KEY = 'curriculo-pronto:consent';
  var LEGACY_CONSENT_KEY = 'curriculo-pronto:consentimento'; // first version: { v, anuncios, estatisticas, em }

  // ---------- Small element builder (no innerHTML) ----------
  function create(tag, attributes, children) {
    var node = document.createElement(tag);
    for (var k in attributes || {}) {
      if (!Object.prototype.hasOwnProperty.call(attributes, k)) continue;
      if (k === 'text') node.textContent = attributes[k];
      else if (k === 'className') node.className = attributes[k];
      else node.setAttribute(k, attributes[k]);
    }
    (children || []).forEach(function (f) {
      if (f) node.appendChild(typeof f === 'string' ? document.createTextNode(f) : f);
    });
    return node;
  }

  // ---------- Data stored on this device ----------
  // Deletes everything the site stored in the browser. Only touches the site's own keys ("curriculo-pronto:").
  function deleteLocalData() {
    var removed = 0;
    ['localStorage', 'sessionStorage'].forEach(function (name) {
      try {
        var storage = window[name]; // with cookies blocked, this access alone may throw
        var keys = [];
        for (var i = 0; i < storage.length; i++) {
          var k = storage.key(i);
          if (k && k.indexOf(PREFIX) === 0) keys.push(k);
        }
        keys.forEach(function (k) {
          storage.removeItem(k);
          removed++;
        });
      } catch (e) {
        /* storage blocked: there is nothing to delete */
      }
    });
    return removed;
  }

  function askToDelete(output) {
    var ok = window.confirm(
      'Apagar todos os dados que este site guardou neste aparelho? Isso inclui currículos, fotos, rascunhos de carta e de mensagem e as preferências de privacidade. Não dá para desfazer.'
    );
    if (!ok) return;
    deleteLocalData();
    deleteThirdPartyCookies();
    if (output) output.textContent = 'Dados apagados deste aparelho.';
    // Pages with the editor or a generator open keep the state in memory: reloads to start clean.
    if (document.querySelector('#form, [data-tool]')) window.location.reload();
  }

  // ---------- Consent (opt-in) ----------
  var hasThirdParties = Boolean(ADS || GA);

  /** Choice stored by the first version, in the current format. It is moved to the current key. */
  function readLegacyConsent() {
    var old = JSON.parse(window.localStorage.getItem(LEGACY_CONSENT_KEY) || 'null');
    if (!old || typeof old !== 'object' || old.v !== 1) return null;
    var choice = { v: 1, ads: old.anuncios === true, analytics: old.estatisticas === true, at: old.em };
    try {
      window.localStorage.setItem(CONSENT_KEY, JSON.stringify(choice));
      window.localStorage.removeItem(LEGACY_CONSENT_KEY);
    } catch (e) {
      /* no space: the old key stays, and the next page tries again */
    }
    return choice;
  }

  function readConsent() {
    try {
      var raw = JSON.parse(window.localStorage.getItem(CONSENT_KEY) || 'null') || readLegacyConsent();
      if (!raw || typeof raw !== 'object' || raw.v !== 1) return null;
      return { ads: raw.ads === true, analytics: raw.analytics === true };
    } catch (e) {
      return null;
    }
  }
  function writeConsent(choice) {
    try {
      // First the old one: if there is no space for the new choice, a withdrawn consent must not stay valid.
      window.localStorage.removeItem(LEGACY_CONSENT_KEY);
      window.localStorage.setItem(
        CONSENT_KEY,
        JSON.stringify({
          v: 1,
          ads: choice.ads === true,
          analytics: choice.analytics === true,
          at: new Date().toISOString(),
        })
      );
    } catch (e) {
      /* no storage: the choice is valid only for this page */
    }
  }

  function gtag() {
    window.dataLayer.push(arguments);
  }
  if (hasThirdParties) {
    // Google Consent Mode v2: everything denied until the person chooses.
    window.dataLayer = window.dataLayer || [];
    gtag('consent', 'default', {
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
      analytics_storage: 'denied',
    });
  }

  function loadScript(src, attributes) {
    var s = document.createElement('script');
    s.async = true;
    s.src = src;
    for (var k in attributes || {})
      if (Object.prototype.hasOwnProperty.call(attributes, k)) s.setAttribute(k, attributes[k]);
    document.head.appendChild(s);
  }

  var loaded = { ads: false, analytics: false };
  function enableAnalytics() {
    loaded.analytics = true;
    gtag('js', new Date());
    gtag('config', GA, { anonymize_ip: true, allow_google_signals: false, allow_ad_personalization_signals: false });
    loadScript('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA));
  }

  function enableAds() {
    loaded.ads = true;
    root.setAttribute('data-ad-space', '1');
    window.adsbygoogle = window.adsbygoogle || [];
    window.adsbygoogle.requestNonPersonalizedAds = 1;
    loadScript('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(ADS), {
      crossorigin: 'anonymous',
    });
    var slots = document.querySelectorAll('.ad-slot');
    for (var i = 0; i < slots.length; i++) {
      var ins = create('ins', {
        className: 'adsbygoogle',
        'data-ad-client': ADS,
        'data-ad-format': 'auto',
        'data-full-width-responsive': 'true',
      });
      slots[i].appendChild(ins);
      window.adsbygoogle.push({});
    }
  }

  function applyConsent(choice) {
    if (!hasThirdParties || !choice) return;
    var ads = Boolean(ADS) && choice.ads;
    var analytics = Boolean(GA) && choice.analytics;
    gtag('consent', 'update', {
      ad_storage: ads ? 'granted' : 'denied',
      ad_user_data: ads ? 'granted' : 'denied',
      // The site is used by teenagers (young apprentices): the ads are never personalized.
      ad_personalization: 'denied',
      analytics_storage: analytics ? 'granted' : 'denied',
    });
    if (analytics && !loaded.analytics) enableAnalytics();
    if (ads && !loaded.ads) enableAds();
  }

  // Deletes the cookies that the Google services may have created at this address.
  function deleteThirdPartyCookies() {
    document.cookie.split(';').forEach(function (pair) {
      var name = pair.split('=')[0].trim();
      if (!/^(_ga|_gid|_gat|_gcl|__gads|__gpi|__eoi|FCNEC)/.test(name)) return;
      document.cookie = name + '=; Max-Age=0; path=/';
      document.cookie = name + '=; Max-Age=0; path=/; domain=' + window.location.hostname;
    });
  }

  // Stores the choice. If something that was on has been turned off, reloads the page so that the third-party
  // scripts already loaded stop running.
  function decide(choice) {
    var before = readConsent() || { ads: false, analytics: false };
    writeConsent(choice);
    var banner = document.querySelector('.consent');
    if (banner) banner.remove();
    var revoked = (before.ads && !choice.ads) || (before.analytics && !choice.analytics);
    if (revoked || (loaded.ads && !choice.ads) || (loaded.analytics && !choice.analytics)) {
      deleteThirdPartyCookies();
      window.location.reload();
      return;
    }
    if (!choice.ads) root.removeAttribute('data-ad-space');
    applyConsent(choice);
  }

  function refuseAll() {
    return { ads: false, analytics: false };
  }
  function acceptAll() {
    return { ads: Boolean(ADS), analytics: Boolean(GA) };
  }

  // ---------- "Preferências de privacidade" (privacy preferences) dialog ----------
  var dialog = null;
  var NOTHING = { ads: false, analytics: false };

  function button(text, className, onClick) {
    var node = create('button', { type: 'button', className: 'btn btn--sm' + className, text: text });
    node.addEventListener('click', onClick);
    return node;
  }

  function option(checkboxes, current, name, title, description) {
    var box = create('input', { type: 'checkbox', id: 'pref-' + name });
    box.checked = current[name] === true; // never comes checked on its own
    checkboxes[name] = box;
    return create('div', { className: 'pref__option' }, [
      box,
      create('label', { for: 'pref-' + name }, [
        create('strong', { text: title }),
        create('span', { text: description }),
      ]),
    ]);
  }

  function serviceParts() {
    if (!hasThirdParties) {
      return [
        create('p', {
          text: 'No momento este site não usa cookies, anúncios nem estatísticas de acesso. Não há nada para autorizar.',
        }),
      ];
    }
    var current = readConsent() || NOTHING;
    var checkboxes = {};
    var onChoose = function (choose) {
      return function () {
        var choice = choose();
        dialog.close();
        decide(choice);
      };
    };
    var group = create('fieldset', { className: 'pref__group' }, [
      create('legend', { text: 'Serviços de terceiros (opcionais)' }),
      ADS &&
        option(
          checkboxes,
          current,
          'ads',
          'Anúncios (Google AdSense)',
          'Permite carregar anúncios do Google, que usam cookies para exibir e medir a publicidade. Os anúncios não são personalizados.'
        ),
      GA &&
        option(
          checkboxes,
          current,
          'analytics',
          'Estatísticas de acesso (Google Analytics)',
          'Permite contar visitas e páginas mais lidas, de forma agregada. O conteúdo do seu currículo nunca é incluído.'
        ),
    ]);
    var actions = create('div', { className: 'pref__actions' }, [
      button('Recusar tudo', ' btn--light', onChoose(refuseAll)),
      button(
        'Salvar escolha',
        ' btn--light',
        onChoose(function () {
          return {
            ads: Boolean(checkboxes.ads && checkboxes.ads.checked),
            analytics: Boolean(checkboxes.analytics && checkboxes.analytics.checked),
          };
        })
      ),
      button('Aceitar tudo', ' btn--light', onChoose(acceptAll)),
    ]);
    var note = create('p', {
      className: 'pref__note',
      text: 'Sem a sua autorização, nenhum serviço de terceiros é carregado. Você pode mudar ou retirar a escolha aqui, quando quiser.',
    });
    return [group, actions, note];
  }

  function dataParts() {
    var output = create('p', { className: 'pref__output', role: 'status', 'aria-live': 'polite' });
    return [
      create('h3', { text: 'Dados guardados neste aparelho' }),
      create('p', {
        text: 'Apaga currículos, fotos, rascunhos de carta e de mensagem e as preferências guardados neste navegador.',
      }),
      button('Apagar meus dados deste aparelho', ' btn--light btn--danger', function () {
        askToDelete(output);
      }),
      output,
    ];
  }

  function openPreferences() {
    if (dialog) dialog.remove();
    var children = [
      create('h2', { id: 'pref-title', text: 'Preferências de privacidade' }),
      create('p', {
        text: 'O seu currículo, a foto e tudo o que você digita ficam guardados só neste aparelho. O site não envia esses dados para lugar nenhum.',
      }),
    ]
      .concat(serviceParts(), dataParts())
      .concat(
        create('div', { className: 'pref__end' }, [
          create('a', { href: BASE + '/privacidade/', text: 'Ler a política de privacidade' }),
          button('Fechar', '', function () {
            dialog.close();
          }),
        ])
      );

    dialog = create('dialog', { className: 'pref', 'aria-labelledby': 'pref-title' }, children);
    document.body.appendChild(dialog);
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }

  document.addEventListener('click', function (ev) {
    var target = ev.target.closest && ev.target.closest('[data-open-preferences], [data-delete-data]');
    if (!target) return;
    ev.preventDefault();
    if (target.hasAttribute('data-delete-data')) {
      var selector = target.getAttribute('aria-controls');
      askToDelete(selector ? document.getElementById(selector) : null);
    } else {
      openPreferences();
    }
  });

  if (!hasThirdParties) return;

  // ---------- Consent banner (only on the first visit and only if there is something to allow) ----------
  function showBanner() {
    if (document.querySelector('.consent')) return;
    var what = ADS && GA ? 'anúncios e estatísticas de acesso' : ADS ? 'anúncios' : 'estatísticas de acesso';
    var banner = create('div', { className: 'consent', role: 'region', 'aria-label': 'Privacidade' }, [
      create('p', {}, [
        'Você autoriza o uso de serviços do Google para ' +
          what +
          '? Eles usam cookies. O seu currículo nunca é enviado: fica só neste aparelho. ',
        create('a', { href: BASE + '/privacidade/', text: 'Política de privacidade' }),
      ]),
      create('div', { className: 'consent__actions' }, [
        button('Recusar', ' btn--light', function () {
          decide(refuseAll());
        }),
        button('Aceitar', ' btn--light', function () {
          decide(acceptAll());
        }),
        button('Escolher', ' btn--light', openPreferences),
      ]),
    ]);
    document.body.appendChild(banner);
  }

  var choice = readConsent();
  if (choice) applyConsent(choice);
  else showBanner();
})();
