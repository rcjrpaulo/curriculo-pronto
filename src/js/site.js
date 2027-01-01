// Script shared by every page: résumé miniatures, "Copiar" (copy) buttons and the mobile menu.
// Privacy (deleting data, consent) is in privacy.js.
//
// Classic script, ES5 on purpose: the content pages also work in old browsers, without module support. Does not
// use innerHTML: everything on the screen is created with createElement/textContent.
(function () {
  'use strict';

  // ---------- Example résumés on the pages ----------
  // The color of each example comes in data-color (the HTML has no inline styles, because of the CSP).
  var COLOR = /^#[0-9a-fA-F]{6}$/;
  var resumes = document.querySelectorAll('.cv[data-color]');
  for (var c = 0; c < resumes.length; c++) {
    var color = resumes[c].getAttribute('data-color');
    if (COLOR.test(color)) resumes[c].style.setProperty('--color', color);
  }

  // The CSS already scales the sheet to the container width. Here we only cover old browsers and adjust the
  // height when the example must appear in full (data-sheet="full").
  var A4_WIDTH = (210 * 96) / 25.4;
  function fitSheets() {
    var sheets = document.querySelectorAll('.sheet[data-sheet]');
    for (var i = 0; i < sheets.length; i++) {
      var sheet = sheets[i];
      var cv = sheet.querySelector('.cv');
      if (!cv || !sheet.clientWidth) continue;
      var scale = sheet.clientWidth / A4_WIDTH;
      sheet.style.setProperty('--scale', String(scale));
      if (sheet.getAttribute('data-sheet') === 'full') {
        sheet.style.aspectRatio = 'auto';
        sheet.style.height = Math.ceil(cv.scrollHeight * scale) + 'px';
      }
    }
  }
  if (document.querySelector('.sheet[data-sheet]')) {
    fitSheets();
    window.addEventListener('resize', fitSheets);
    window.addEventListener('load', fitSheets);
  }

  // ---------- Copy ----------
  function copy(text, button) {
    function done() {
      var before = button.textContent;
      button.textContent = 'Copiado';
      button.disabled = true;
      setTimeout(function () {
        button.textContent = before;
        button.disabled = false;
      }, 1600);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () {
        legacyCopy(text);
        done();
      });
    } else {
      legacyCopy(text);
      done();
    }
  }
  function legacyCopy(text) {
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.className = 'sr-only';
    document.body.appendChild(area);
    area.select();
    try {
      document.execCommand('copy');
    } catch (e) {
      /* no support: the person selects the text by hand */
    }
    area.remove();
  }
  document.addEventListener('click', function (ev) {
    var button = ev.target.closest && ev.target.closest('.btn-copy');
    if (!button) return;
    var target = null;
    // The selector comes from our own HTML; we only accept "#id" so that it does not become an arbitrary
    // selector.
    var selector = button.getAttribute('data-copy');
    if (selector && /^#[A-Za-z][\w-]*$/.test(selector)) target = document.querySelector(selector);
    else if (button.hasAttribute('data-copy-previous')) target = button.previousElementSibling;
    if (!target) return;
    var text = 'value' in target && target.tagName !== 'LI' ? target.value : target.innerText;
    copy(String(text || '').trim(), button);
  });

  // Closes the mobile menu on a tap outside or on Esc.
  var menu = document.querySelector('.menu');
  if (menu) {
    document.addEventListener('click', function (ev) {
      if (menu.open && !menu.contains(ev.target)) menu.open = false;
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && menu.open) {
        menu.open = false;
        menu.querySelector('summary').focus();
      }
    });
  }
})();
