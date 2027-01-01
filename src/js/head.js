// Loaded in the <head> only when the site has ads configured. If the person already allowed the ads in a
// previous visit, reserves their space before the first paint, so that the content does not "jump" later. Loads
// nothing from third parties: that is done in privacy.js.
(function () {
  'use strict';
  try {
    // The second key and "anuncios" are from the first version of the site; privacy.js converts them.
    var c = JSON.parse(
      window.localStorage.getItem('curriculo-pronto:consent') ||
        window.localStorage.getItem('curriculo-pronto:consentimento') ||
        'null'
    );
    if (c && typeof c === 'object' && c.v === 1 && (c.ads === true || c.anuncios === true))
      document.documentElement.setAttribute('data-ad-space', '1');
  } catch (e) {
    /* no storage: carries on without reserving */
  }
})();
