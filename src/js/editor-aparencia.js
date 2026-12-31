// Aparência do currículo: modelo, cor e foto.

import { CORES, MODELOS, corValida } from './modelo.js';
import { esc } from './render.js';
import { $, $$, avisar, doc } from './editor-nucleo.js';
import { tocar } from './editor-previa.js';

export function renderAparencia(ed) {
  const d = doc(ed);
  ed.el.modelos.innerHTML = MODELOS.map(
    m =>
      `<button type="button" class="opcao-modelo${m.id === d.modelo ? ' opcao-modelo--ativa' : ''}" data-acao="modelo" data-modelo="${m.id}" aria-pressed="${m.id === d.modelo}" title="${esc(m.resumo)}">` +
      `<span class="mini mini--${m.id}" aria-hidden="true"><i></i><i></i><i></i></span>${esc(m.nome)}</button>`
  ).join('');
  const personalizada = !CORES.some(c => c.hex === d.cor);
  ed.el.cores.innerHTML =
    CORES.map(
      c =>
        `<button type="button" class="opcao-cor${c.hex === d.cor ? ' opcao-cor--ativa' : ''}" data-acao="cor" data-cor="${c.hex}" data-amostra="${c.hex}" aria-label="Cor ${esc(c.nome)}" aria-pressed="${c.hex === d.cor}" title="${esc(c.nome)}"></button>`
    ).join('') +
    `<label class="opcao-cor opcao-cor--livre${personalizada ? ' opcao-cor--ativa' : ''}" data-amostra="${personalizada ? esc(d.cor) : 'transparent'}" title="Escolher outra cor"><span class="so-leitor">Escolher outra cor</span><input type="color" id="cor-livre" value="${esc(d.cor)}"></label>`;
  for (const amostra of $$('[data-amostra]', ed.el.cores)) {
    const cor = amostra.dataset.amostra;
    if (cor === 'transparent' || corValida(cor)) amostra.style.setProperty('--amostra', cor);
  }
  const modelo = MODELOS.find(m => m.id === d.modelo);
  ed.el.foto.innerHTML = d.foto
    ? `<img src="${esc(d.foto)}" alt="" width="36" height="36"><button type="button" class="link" data-acao="foto-escolher">Trocar foto</button><button type="button" class="link link--perigo" data-acao="foto-remover">Remover</button>` +
      (modelo.foto ? '' : '<span class="nota-foto">O modelo ' + esc(modelo.nome) + ' não mostra foto.</span>')
    : `<button type="button" class="link" data-acao="foto-escolher">+ Adicionar foto (opcional)</button>${modelo.foto ? '' : '<span class="nota-foto">O modelo ' + esc(modelo.nome) + ' não mostra foto.</span>'}`;
}

export function escolherModelo(ed, modelo) {
  if (!MODELOS.some(m => m.id === modelo)) return;
  doc(ed).modelo = modelo;
  renderAparencia(ed);
  tocar(ed);
}

export function escolherCor(ed, cor) {
  if (!corValida(cor)) return;
  doc(ed).cor = cor;
  renderAparencia(ed);
  tocar(ed);
}

/** Cor livre: muda só a amostra, porque redesenhar os botões fecharia o seletor de cor aberto. */
export function escolherCorLivre(ed, campo) {
  if (!corValida(campo.value)) return;
  doc(ed).cor = campo.value.toLowerCase();
  const livre = campo.closest('.opcao-cor');
  $$('.opcao-cor', ed.el.cores).forEach(b => b.classList.toggle('opcao-cor--ativa', b === livre));
  livre.style.setProperty('--amostra', doc(ed).cor);
  tocar(ed);
}

export function removerFoto(ed) {
  doc(ed).foto = '';
  renderAparencia(ed);
  tocar(ed);
}

// A foto é reduzida no próprio navegador (quadrada, 400 px) antes de ser guardada.
function lerFoto(arquivo) {
  return new Promise((resolver, rejeitar) => {
    if (!arquivo || !arquivo.type.startsWith('image/')) {
      rejeitar(new Error('Escolha um arquivo de imagem (JPG ou PNG).'));
      return;
    }
    const url = URL.createObjectURL(arquivo);
    const img = new Image();
    img.onload = () => {
      const lado = Math.min(img.naturalWidth, img.naturalHeight);
      const tamanho = Math.min(400, lado);
      const tela = document.createElement('canvas');
      tela.width = tamanho;
      tela.height = tamanho;
      const ctx = tela.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, tamanho, tamanho);
      // corta um quadrado, um pouco acima do centro (onde costuma estar o rosto em fotos em pé)
      const sx = (img.naturalWidth - lado) / 2;
      const sy = Math.max(0, (img.naturalHeight - lado) * 0.3);
      ctx.drawImage(img, sx, sy, lado, lado, 0, 0, tamanho, tamanho);
      URL.revokeObjectURL(url);
      resolver(tela.toDataURL('image/jpeg', 0.86));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      rejeitar(new Error('Não consegui abrir essa imagem. Tente outra foto.'));
    };
    img.src = url;
  });
}

export function ligarFoto(ed) {
  $('#arquivo-foto').addEventListener('change', async ev => {
    const arquivo = ev.target.files[0];
    ev.target.value = '';
    if (!arquivo) return;
    try {
      doc(ed).foto = await lerFoto(arquivo);
      renderAparencia(ed);
      tocar(ed);
      const modelo = MODELOS.find(m => m.id === doc(ed).modelo);
      avisar(
        ed,
        modelo.foto
          ? 'Foto adicionada. Ela fica só neste aparelho.'
          : `Foto guardada, mas o modelo ${modelo.nome} não mostra foto.`
      );
    } catch (e) {
      avisar(ed, e.message);
    }
  });
}
