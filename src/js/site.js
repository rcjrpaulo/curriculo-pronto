// Script comum a todas as páginas: miniaturas de currículo, botões "Copiar" e menu do celular.
// A privacidade (apagar dados, consentimento) fica em privacidade.js.
//
// Script clássico, em ES5 de propósito: as páginas de conteúdo funcionam também em navegador antigo, sem
// suporte a módulos. Não usa innerHTML: tudo o que aparece na tela é criado com createElement/textContent.
(function () {
  'use strict';

  // ---------- Currículos de exemplo nas páginas ----------
  // A cor de cada exemplo vem em data-cor (o HTML não tem estilo em linha, por causa da CSP).
  var COR = /^#[0-9a-fA-F]{6}$/;
  var curriculos = document.querySelectorAll('.cv[data-cor]');
  for (var c = 0; c < curriculos.length; c++) {
    var cor = curriculos[c].getAttribute('data-cor');
    if (COR.test(cor)) curriculos[c].style.setProperty('--cor', cor);
  }

  // O CSS já escala a folha pela largura do contêiner. Aqui só garantimos navegadores antigos e
  // ajustamos a altura quando o exemplo deve aparecer inteiro (data-folha="inteira").
  var LARGURA_A4 = (210 * 96) / 25.4;
  function ajustarFolhas() {
    var folhas = document.querySelectorAll('.folha[data-folha]');
    for (var i = 0; i < folhas.length; i++) {
      var folha = folhas[i];
      var cv = folha.querySelector('.cv');
      if (!cv || !folha.clientWidth) continue;
      var escala = folha.clientWidth / LARGURA_A4;
      folha.style.setProperty('--escala', String(escala));
      if (folha.getAttribute('data-folha') === 'inteira') {
        folha.style.aspectRatio = 'auto';
        folha.style.height = Math.ceil(cv.scrollHeight * escala) + 'px';
      }
    }
  }
  if (document.querySelector('.folha[data-folha]')) {
    ajustarFolhas();
    window.addEventListener('resize', ajustarFolhas);
    window.addEventListener('load', ajustarFolhas);
  }

  // ---------- Copiar ----------
  function copiar(texto, botao) {
    function feito() {
      var antes = botao.textContent;
      botao.textContent = 'Copiado';
      botao.disabled = true;
      setTimeout(function () {
        botao.textContent = antes;
        botao.disabled = false;
      }, 1600);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(texto).then(feito, function () {
        copiarAntigo(texto);
        feito();
      });
    } else {
      copiarAntigo(texto);
      feito();
    }
  }
  function copiarAntigo(texto) {
    var area = document.createElement('textarea');
    area.value = texto;
    area.setAttribute('readonly', '');
    area.className = 'so-leitor';
    document.body.appendChild(area);
    area.select();
    try {
      document.execCommand('copy');
    } catch (e) {
      /* sem suporte: a pessoa seleciona o texto à mão */
    }
    area.remove();
  }
  document.addEventListener('click', function (ev) {
    var botao = ev.target.closest && ev.target.closest('.btn-copiar');
    if (!botao) return;
    var alvo = null;
    // O seletor vem do nosso próprio HTML; aceitamos só "#id" para não virar um seletor arbitrário.
    var seletor = botao.getAttribute('data-copiar');
    if (seletor && /^#[A-Za-z][\w-]*$/.test(seletor)) alvo = document.querySelector(seletor);
    else if (botao.hasAttribute('data-copiar-anterior')) alvo = botao.previousElementSibling;
    if (!alvo) return;
    var texto = 'value' in alvo && alvo.tagName !== 'LI' ? alvo.value : alvo.innerText;
    copiar(String(texto || '').trim(), botao);
  });

  // Fecha o menu do celular ao tocar fora ou apertar Esc.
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
