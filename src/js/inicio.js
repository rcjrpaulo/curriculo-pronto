// Carregado no <head> só quando o site tem anúncios configurados. Se a pessoa já autorizou os
// anúncios em uma visita anterior, reserva o espaço deles antes da primeira pintura, para o
// conteúdo não "pular" depois. Não carrega nada de terceiros: isso fica no privacidade.js.
(function () {
  'use strict';
  try {
    var c = JSON.parse(window.localStorage.getItem('curriculo-pronto:consentimento') || 'null');
    if (c && typeof c === 'object' && c.v === 1 && c.anuncios === true)
      document.documentElement.setAttribute('data-anuncios', '1');
  } catch (e) {
    /* sem armazenamento: segue sem reservar */
  }
})();
