// Tela dos geradores de carta de apresentação e de mensagem para enviar o currículo.
// Os campos ficam guardados só no navegador (localStorage), para a pessoa não perder o que digitou.

import { gerarCarta, gerarMensagem, linkMailto, linkWhatsApp } from './carta.js';
import { CHAVE } from './armazenamento.js';

const raiz = document.querySelector('[data-ferramenta]');

if (raiz) {
  const tipo = raiz.dataset.ferramenta; // 'carta' | 'mensagem'
  const chave = `curriculo-pronto:${tipo}:v1`;
  const campos = Array.from(raiz.querySelectorAll('[data-campo]'));
  const saida = document.querySelector('#saida-corpo');
  const assunto = document.querySelector('#saida-assunto');
  const NAO_GUARDAR = new Set(['paraQuem']);

  // O formulário nunca é enviado: o texto é montado aqui mesmo, no navegador.
  for (const f of raiz.querySelectorAll('form')) f.addEventListener('submit', ev => ev.preventDefault());
  if (raiz.tagName === 'FORM') raiz.addEventListener('submit', ev => ev.preventDefault());

  const ler = () => Object.fromEntries(campos.map(c => [c.dataset.campo, c.value]));

  function guardar() {
    try {
      const dados = ler();
      for (const k of NAO_GUARDAR) delete dados[k];
      localStorage.setItem(chave, JSON.stringify(dados));
    } catch {
      /* sem armazenamento: funciona igual, só não lembra */
    }
  }

  /** Só um objeto simples serve: o que vem do localStorage é entrada não confiável. */
  function lerRascunho() {
    try {
      const dados = JSON.parse(localStorage.getItem(chave) || '{}');
      return dados && typeof dados === 'object' && !Array.isArray(dados) ? dados : {};
    } catch {
      return {};
    }
  }

  /** Se a pessoa já fez um currículo neste navegador, aproveita nome e contato. */
  function completarComCurriculo(dados) {
    try {
      const estado = JSON.parse(localStorage.getItem(CHAVE) || 'null');
      const p = estado?.docs?.[estado.ativo]?.curriculo?.pessoal;
      if (!p) return;
      for (const k of ['nome', 'telefone', 'email']) if (!dados[k] && p[k]) dados[k] = p[k];
      if (!dados.cidade && p.cidade) dados.cidade = String(p.cidade).split(/[,(-]/)[0].trim();
      if (!dados.vaga && p.cargo) dados.vaga = p.cargo;
    } catch {
      /* ignora */
    }
  }

  function restaurar() {
    const dados = lerRascunho();
    completarComCurriculo(dados);
    // Só texto, com limite de tamanho. Os valores vão para .value dos campos (nunca para HTML).
    for (const c of campos) {
      const nome = c.dataset.campo;
      const v = Object.hasOwn(dados, nome) ? dados[nome] : '';
      if (typeof v !== 'string' || !v) continue;
      if (c.tagName === 'SELECT') {
        if (Array.from(c.options).some(o => o.value === v)) c.value = v;
      } else {
        c.value = v.slice(0, 2000);
      }
    }
  }

  function mostrar(grupo, visivel) {
    const alvo = raiz.querySelector(`[data-grupo="${grupo}"]`);
    if (alvo) alvo.hidden = !visivel;
  }

  function montar() {
    const dados = ler();
    if (tipo === 'carta') {
      saida.value = gerarCarta(dados, new Date());
    } else {
      mostrar('indicadoPor', dados.tipo === 'indicacao');
      mostrar('dataEnvio', dados.tipo === 'retorno');
      mostrar('apresentacao', dados.tipo !== 'retorno');
      mostrar('codigo', dados.tipo === 'resposta');
      const whatsapp = dados.canal === 'whatsapp';
      const m = gerarMensagem(dados);
      saida.value = m.corpo;
      if (assunto) assunto.value = m.assunto;
      const blocoAssunto = document.querySelector('[data-bloco-assunto]');
      if (blocoAssunto) blocoAssunto.hidden = whatsapp;
      const botaoEmail = document.querySelector('[data-abrir-email]');
      const botaoZap = document.querySelector('[data-abrir-whatsapp]');
      if (botaoEmail) botaoEmail.hidden = whatsapp;
      if (botaoZap) botaoZap.hidden = !whatsapp;
    }
    atualizarLinks();
  }

  function atualizarLinks() {
    if (tipo !== 'mensagem') return;
    const dados = ler();
    const botaoEmail = document.querySelector('[data-abrir-email]');
    const botaoZap = document.querySelector('[data-abrir-whatsapp]');
    const destino = String(dados.paraQuem || '').trim();
    if (botaoEmail)
      botaoEmail.href = linkMailto(destino.includes('@') ? destino : '', assunto ? assunto.value : '', saida.value);
    if (botaoZap) botaoZap.href = linkWhatsApp(saida.value, destino.includes('@') ? '' : destino);
  }

  raiz.addEventListener('input', ev => {
    if (ev.target.matches('[data-campo]')) {
      guardar();
      montar();
    } else if (ev.target === saida || ev.target === assunto) {
      atualizarLinks();
    }
  });
  raiz.addEventListener('change', ev => {
    if (ev.target.matches('select[data-campo]')) {
      guardar();
      montar();
    }
  });

  function feito(botao, texto) {
    const antes = botao.textContent;
    botao.textContent = texto;
    setTimeout(() => {
      botao.textContent = antes;
    }, 1600);
  }

  document.addEventListener('click', async ev => {
    const copiar = ev.target.closest('[data-copiar-saida]');
    if (copiar) {
      const alvo = document.querySelector(copiar.dataset.copiarSaida);
      try {
        await navigator.clipboard.writeText(alvo.value);
      } catch {
        alvo.select();
        document.execCommand('copy');
      }
      feito(copiar, 'Copiado');
      return;
    }
    const baixar = ev.target.closest('[data-baixar-txt]');
    if (baixar) {
      const blob = new Blob([saida.value], { type: 'text/plain;charset=utf-8' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = baixar.dataset.baixarTxt;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 2000);
      return;
    }
    if (ev.target.closest('[data-imprimir]')) {
      const folha =
        document.querySelector('#carta-impressao') ||
        document.body.appendChild(Object.assign(document.createElement('div'), { id: 'carta-impressao' }));
      folha.textContent = saida.value;
      window.print();
      return;
    }
    if (ev.target.closest('[data-limpar]')) {
      for (const c of campos) {
        if (c.tagName === 'SELECT') c.selectedIndex = 0;
        else c.value = '';
      }
      try {
        localStorage.removeItem(chave);
      } catch {
        /* ignora */
      }
      montar();
    }
  });

  restaurar();
  montar();
  document.documentElement.dataset.ferramentaPronta = '1';
}
