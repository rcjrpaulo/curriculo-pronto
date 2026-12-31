// Privacidade em todas as páginas: apagar os dados deste aparelho, janela de preferências e, só quando o
// site.config.json tiver AdSense ou GA4 configurado, o pedido de consentimento e o carregamento desses serviços.
//
// Segurança: este arquivo não usa innerHTML. Tudo o que aparece na tela é criado com createElement/textContent.
// A configuração vem de atributos data-* do <html>, escritos pelo build. Script clássico, em ES5 de propósito:
// a escolha de privacidade precisa funcionar também em navegador antigo, sem suporte a módulos.
(function () {
  'use strict';

  var raiz = document.documentElement;
  var BASE = /^(\/[A-Za-z0-9._~-]+)*$/.test(raiz.getAttribute('data-base') || '')
    ? raiz.getAttribute('data-base') || ''
    : '';
  var ADS = /^ca-pub-\d{10,20}$/.test(raiz.getAttribute('data-ads') || '') ? raiz.getAttribute('data-ads') : '';
  var GA = /^G-[A-Z0-9]{4,20}$/.test(raiz.getAttribute('data-ga') || '') ? raiz.getAttribute('data-ga') : '';
  var PREFIXO = 'curriculo-pronto:';
  var CHAVE_CONSENTIMENTO = 'curriculo-pronto:consentimento';

  // ---------- Pequeno construtor de elementos (sem innerHTML) ----------
  function criar(tag, atributos, filhos) {
    var no = document.createElement(tag);
    for (var k in atributos || {}) {
      if (!Object.prototype.hasOwnProperty.call(atributos, k)) continue;
      if (k === 'texto') no.textContent = atributos[k];
      else if (k === 'classe') no.className = atributos[k];
      else no.setAttribute(k, atributos[k]);
    }
    (filhos || []).forEach(function (f) {
      if (f) no.appendChild(typeof f === 'string' ? document.createTextNode(f) : f);
    });
    return no;
  }

  // ---------- Dados guardados neste aparelho ----------
  // Apaga tudo o que o site guardou no navegador. Só mexe nas chaves do próprio site ("curriculo-pronto:").
  function apagarDadosLocais() {
    var apagadas = 0;
    ['localStorage', 'sessionStorage'].forEach(function (nome) {
      try {
        var armazem = window[nome]; // com os cookies bloqueados, só este acesso já pode lançar erro
        var chaves = [];
        for (var i = 0; i < armazem.length; i++) {
          var k = armazem.key(i);
          if (k && k.indexOf(PREFIXO) === 0) chaves.push(k);
        }
        chaves.forEach(function (k) {
          armazem.removeItem(k);
          apagadas++;
        });
      } catch (e) {
        /* armazenamento bloqueado: não há o que apagar */
      }
    });
    return apagadas;
  }

  function pedirParaApagar(saida) {
    var ok = window.confirm(
      'Apagar todos os dados que este site guardou neste aparelho? Isso inclui currículos, fotos, rascunhos de carta e de mensagem e as preferências de privacidade. Não dá para desfazer.'
    );
    if (!ok) return;
    apagarDadosLocais();
    apagarCookiesDeTerceiros();
    if (saida) saida.textContent = 'Dados apagados deste aparelho.';
    // Páginas com editor ou gerador aberto guardam o estado na memória: recarrega para começar limpo.
    if (document.querySelector('#form, [data-ferramenta]')) window.location.reload();
  }

  // ---------- Consentimento (opt-in) ----------
  var temTerceiros = Boolean(ADS || GA);

  function lerConsentimento() {
    try {
      var bruto = JSON.parse(window.localStorage.getItem(CHAVE_CONSENTIMENTO) || 'null');
      if (!bruto || typeof bruto !== 'object' || bruto.v !== 1) return null;
      return { anuncios: bruto.anuncios === true, estatisticas: bruto.estatisticas === true };
    } catch (e) {
      return null;
    }
  }
  function gravarConsentimento(escolha) {
    try {
      window.localStorage.setItem(
        CHAVE_CONSENTIMENTO,
        JSON.stringify({
          v: 1,
          anuncios: escolha.anuncios === true,
          estatisticas: escolha.estatisticas === true,
          em: new Date().toISOString(),
        })
      );
    } catch (e) {
      /* sem armazenamento: a escolha vale só para esta página */
    }
  }

  function gtag() {
    window.dataLayer.push(arguments);
  }
  if (temTerceiros) {
    // Consent Mode v2 do Google: tudo negado até a pessoa escolher.
    window.dataLayer = window.dataLayer || [];
    gtag('consent', 'default', {
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
      analytics_storage: 'denied',
    });
  }

  function carregarScript(src, atributos) {
    var s = document.createElement('script');
    s.async = true;
    s.src = src;
    for (var k in atributos || {})
      if (Object.prototype.hasOwnProperty.call(atributos, k)) s.setAttribute(k, atributos[k]);
    document.head.appendChild(s);
  }

  var ligado = { anuncios: false, estatisticas: false };
  function ligarEstatisticas() {
    ligado.estatisticas = true;
    gtag('js', new Date());
    gtag('config', GA, { anonymize_ip: true, allow_google_signals: false, allow_ad_personalization_signals: false });
    carregarScript('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA));
  }

  function ligarAnuncios() {
    ligado.anuncios = true;
    raiz.setAttribute('data-anuncios', '1');
    window.adsbygoogle = window.adsbygoogle || [];
    window.adsbygoogle.requestNonPersonalizedAds = 1;
    carregarScript('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(ADS), {
      crossorigin: 'anonymous',
    });
    var espacos = document.querySelectorAll('.ad-slot');
    for (var i = 0; i < espacos.length; i++) {
      var ins = criar('ins', {
        classe: 'adsbygoogle',
        'data-ad-client': ADS,
        'data-ad-format': 'auto',
        'data-full-width-responsive': 'true',
      });
      espacos[i].appendChild(ins);
      window.adsbygoogle.push({});
    }
  }

  function aplicarConsentimento(escolha) {
    if (!temTerceiros || !escolha) return;
    var anuncios = Boolean(ADS) && escolha.anuncios;
    var estatisticas = Boolean(GA) && escolha.estatisticas;
    gtag('consent', 'update', {
      ad_storage: anuncios ? 'granted' : 'denied',
      ad_user_data: anuncios ? 'granted' : 'denied',
      // O site é usado por adolescentes (jovem aprendiz): os anúncios nunca são personalizados.
      ad_personalization: 'denied',
      analytics_storage: estatisticas ? 'granted' : 'denied',
    });
    if (estatisticas && !ligado.estatisticas) ligarEstatisticas();
    if (anuncios && !ligado.anuncios) ligarAnuncios();
  }

  // Apaga os cookies que os serviços do Google possam ter criado neste endereço.
  function apagarCookiesDeTerceiros() {
    document.cookie.split(';').forEach(function (par) {
      var nome = par.split('=')[0].trim();
      if (!/^(_ga|_gid|_gat|_gcl|__gads|__gpi|__eoi|FCNEC)/.test(nome)) return;
      document.cookie = nome + '=; Max-Age=0; path=/';
      document.cookie = nome + '=; Max-Age=0; path=/; domain=' + window.location.hostname;
    });
  }

  // Guarda a escolha. Se algo que estava ligado foi desligado, recarrega a página para que os
  // scripts de terceiros já carregados deixem de rodar.
  function decidir(escolha) {
    var antes = lerConsentimento() || { anuncios: false, estatisticas: false };
    gravarConsentimento(escolha);
    var faixa = document.querySelector('.consentimento');
    if (faixa) faixa.remove();
    var revogou = (antes.anuncios && !escolha.anuncios) || (antes.estatisticas && !escolha.estatisticas);
    if (revogou || (ligado.anuncios && !escolha.anuncios) || (ligado.estatisticas && !escolha.estatisticas)) {
      apagarCookiesDeTerceiros();
      window.location.reload();
      return;
    }
    if (!escolha.anuncios) raiz.removeAttribute('data-anuncios');
    aplicarConsentimento(escolha);
  }

  function recusarTudo() {
    return { anuncios: false, estatisticas: false };
  }
  function aceitarTudo() {
    return { anuncios: Boolean(ADS), estatisticas: Boolean(GA) };
  }

  // ---------- Janela "Preferências de privacidade" ----------
  var janela = null;
  var SEM_NADA = { anuncios: false, estatisticas: false };

  function botao(texto, classe, aoClicar) {
    var no = criar('button', { type: 'button', classe: 'btn btn--p' + classe, texto: texto });
    no.addEventListener('click', aoClicar);
    return no;
  }

  function opcao(marcar, atual, nome, titulo, descricao) {
    var caixa = criar('input', { type: 'checkbox', id: 'pref-' + nome });
    caixa.checked = atual[nome] === true; // nunca vem marcada por conta própria
    marcar[nome] = caixa;
    return criar('div', { classe: 'pref__opcao' }, [
      caixa,
      criar('label', { for: 'pref-' + nome }, [
        criar('strong', { texto: titulo }),
        criar('span', { texto: descricao }),
      ]),
    ]);
  }

  function partesDosServicos() {
    if (!temTerceiros) {
      return [
        criar('p', {
          texto:
            'No momento este site não usa cookies, anúncios nem estatísticas de acesso. Não há nada para autorizar.',
        }),
      ];
    }
    var atual = lerConsentimento() || SEM_NADA;
    var marcar = {};
    var aoEscolher = function (escolher) {
      return function () {
        var escolha = escolher();
        janela.close();
        decidir(escolha);
      };
    };
    var grupo = criar('fieldset', { classe: 'pref__grupo' }, [
      criar('legend', { texto: 'Serviços de terceiros (opcionais)' }),
      ADS &&
        opcao(
          marcar,
          atual,
          'anuncios',
          'Anúncios (Google AdSense)',
          'Permite carregar anúncios do Google, que usam cookies para exibir e medir a publicidade. Os anúncios não são personalizados.'
        ),
      GA &&
        opcao(
          marcar,
          atual,
          'estatisticas',
          'Estatísticas de acesso (Google Analytics)',
          'Permite contar visitas e páginas mais lidas, de forma agregada. O conteúdo do seu currículo nunca é incluído.'
        ),
    ]);
    var acoes = criar('div', { classe: 'pref__acoes' }, [
      botao('Recusar tudo', ' btn--claro', aoEscolher(recusarTudo)),
      botao(
        'Salvar escolha',
        ' btn--claro',
        aoEscolher(function () {
          return {
            anuncios: Boolean(marcar.anuncios && marcar.anuncios.checked),
            estatisticas: Boolean(marcar.estatisticas && marcar.estatisticas.checked),
          };
        })
      ),
      botao('Aceitar tudo', ' btn--claro', aoEscolher(aceitarTudo)),
    ]);
    var nota = criar('p', {
      classe: 'pref__nota',
      texto:
        'Sem a sua autorização, nenhum serviço de terceiros é carregado. Você pode mudar ou retirar a escolha aqui, quando quiser.',
    });
    return [grupo, acoes, nota];
  }

  function partesDosDados() {
    var saida = criar('p', { classe: 'pref__saida', role: 'status', 'aria-live': 'polite' });
    return [
      criar('h3', { texto: 'Dados guardados neste aparelho' }),
      criar('p', {
        texto: 'Apaga currículos, fotos, rascunhos de carta e de mensagem e as preferências guardados neste navegador.',
      }),
      botao('Apagar meus dados deste aparelho', ' btn--claro btn--perigo', function () {
        pedirParaApagar(saida);
      }),
      saida,
    ];
  }

  function abrirPreferencias() {
    if (janela) janela.remove();
    var filhos = [
      criar('h2', { id: 'pref-titulo', texto: 'Preferências de privacidade' }),
      criar('p', {
        texto:
          'O seu currículo, a foto e tudo o que você digita ficam guardados só neste aparelho. O site não envia esses dados para lugar nenhum.',
      }),
    ]
      .concat(partesDosServicos(), partesDosDados())
      .concat(
        criar('div', { classe: 'pref__fim' }, [
          criar('a', { href: BASE + '/privacidade/', texto: 'Ler a política de privacidade' }),
          botao('Fechar', '', function () {
            janela.close();
          }),
        ])
      );

    janela = criar('dialog', { classe: 'pref', 'aria-labelledby': 'pref-titulo' }, filhos);
    document.body.appendChild(janela);
    if (typeof janela.showModal === 'function') janela.showModal();
    else janela.setAttribute('open', '');
  }

  document.addEventListener('click', function (ev) {
    var alvo = ev.target.closest && ev.target.closest('[data-abrir-preferencias], [data-apagar-dados]');
    if (!alvo) return;
    ev.preventDefault();
    if (alvo.hasAttribute('data-apagar-dados')) {
      var seletor = alvo.getAttribute('aria-controls');
      pedirParaApagar(seletor ? document.getElementById(seletor) : null);
    } else {
      abrirPreferencias();
    }
  });

  if (!temTerceiros) return;

  // ---------- Faixa de consentimento (só na primeira visita e só se houver o que autorizar) ----------
  function mostrarFaixa() {
    if (document.querySelector('.consentimento')) return;
    var oque = ADS && GA ? 'anúncios e estatísticas de acesso' : ADS ? 'anúncios' : 'estatísticas de acesso';
    var faixa = criar('div', { classe: 'consentimento', role: 'region', 'aria-label': 'Privacidade' }, [
      criar('p', {}, [
        'Você autoriza o uso de serviços do Google para ' +
          oque +
          '? Eles usam cookies. O seu currículo nunca é enviado: fica só neste aparelho. ',
        criar('a', { href: BASE + '/privacidade/', texto: 'Política de privacidade' }),
      ]),
      criar('div', { classe: 'consentimento__acoes' }, [
        botao('Recusar', ' btn--claro', function () {
          decidir(recusarTudo());
        }),
        botao('Aceitar', ' btn--claro', function () {
          decidir(aceitarTudo());
        }),
        botao('Escolher', ' btn--claro', abrirPreferencias),
      ]),
    ]);
    document.body.appendChild(faixa);
  }

  var escolha = lerConsentimento();
  if (escolha) aplicarConsentimento(escolha);
  else mostrarFaixa();
})();
