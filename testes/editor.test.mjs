// A tela do editor, do jeito que a pessoa usa: preencher, trocar modelo, baixar, guardar e recuperar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CHAVE, exportarArquivo } from '../src/js/armazenamento.js';
import { SECOES } from '../src/js/editor-campos.js';
import { MODELOS, novoDocumento } from '../src/js/modelo.js';
import { TIPO_DOCX } from '../src/js/docx.js';
import { lerZip } from '../src/js/zip.js';
import { PAYLOADS, docVendedor } from './_apoio.mjs';
import { abrirPagina, armazemBloqueado, paginasDe } from './_tela.mjs';

const { html } = paginasDe().editor();
const PROFISSAO = 'curriculo-pronto:profissao';
const PNG = 'data:image/png;base64,iVBORw0KGgo=';

/** Estado guardado com estes documentos; o primeiro fica aberto. */
function guardar(...docs) {
  const prontos = docs.map(d => novoDocumento({ ...d, atualizadoEm: '2026-12-30T12:00:00.000Z' }));
  return {
    [CHAVE]: JSON.stringify({
      versao: 1,
      ativo: prontos[0].id,
      ordem: prontos.map(d => d.id),
      docs: Object.fromEntries(prontos.map(d => [d.id, d])),
    }),
  };
}

async function editor(t, o = {}) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: new Date('2026-12-30T12:00:00Z') });
  const p = await abrirPagina(t, { html, scripts: ['editor'], ...o });
  p.quadro();
  const acao = (nome, resto = '') => p.clicar(`[data-acao="${nome}"]${resto}`);
  return Object.assign(p, {
    acao,
    passar: ms => t.mock.timers.tick(ms),
    abrir: secao => acao('abrir-secao', `[data-secao="${secao}"]`),
    estado: () => p.guardado(CHAVE),
    atual() {
      const e = p.guardado(CHAVE);
      return e.docs[e.ativo];
    },
    aviso: () => p.texto('#aviso'),
    /** Repete a última escolha de "Desfazer" do aviso. */
    desfazer: () => acao('desfazer'),
  });
}

test('primeira visita: formulário em branco, convite para começar e um currículo já guardado', async t => {
  const p = await editor(t);
  assert.equal(p.document.documentElement.dataset.editorPronto, '1');
  assert.ok(p.$('#inicio'));
  assert.deepEqual(
    p.$$('.sec').map(s => s.dataset.secao),
    SECOES.map(s => s.id)
  );
  assert.equal(p.$('.sec--aberta').id, 'sec-pessoal');
  assert.equal(p.texto('#estado-salvo'), 'Salvo neste aparelho');
  assert.equal(p.estado().ordem.length, 1);
  assert.match(p.texto('#resumo-avisos'), /^Preencha o currículo e volte aqui/);
  assert.deepEqual(p.chamadas.buscas, [], 'nada é buscado antes de a pessoa pedir');
});

test('digitar aparece na prévia, conta no resumo da seção e é salvo depois de uma pausa', async t => {
  const p = await editor(t);
  p.digitar('#c-pessoal-nome', 'Maria Souza');
  assert.equal(p.texto('#estado-salvo'), 'Salvando...');
  assert.equal(p.$('#inicio'), null, 'o convite some quando há conteúdo');
  assert.equal(p.texto('[data-situacao="pessoal"]'), '1 de 4');
  p.quadro();
  assert.match(p.texto('#folha'), /Maria Souza/);
  assert.match(p.texto('#impressao'), /Maria Souza/);
  assert.equal(p.atual().curriculo.pessoal.nome, '');
  p.passar(350);
  assert.equal(p.atual().curriculo.pessoal.nome, 'Maria Souza');
  assert.equal(p.texto('#estado-salvo'), 'Salvo neste aparelho');
  p.digitar('#c-pessoal-telefone', '11912345678');
  assert.equal(p.$('#c-pessoal-telefone').value, '(11) 91234-5678');
  p.digitar('#c-pessoal-email', 'maria@exemplo.com');
  p.digitar('#c-pessoal-cidade', 'Recife, PE');
  assert.equal(p.texto('[data-situacao="pessoal"]'), '✓');
});

test('a máscara não atrapalha quem corrige o meio do número', async t => {
  const p = await editor(t);
  const campo = p.$('#c-pessoal-telefone');
  campo.value = '11912345678';
  campo.setSelectionRange(3, 3);
  p.evento(campo, 'input');
  assert.equal(campo.value, '11912345678');
  p.digitar('#c-pessoal-telefone', '+55 11 91234-5678');
  assert.equal(campo.value, '+55 11 91234-5678', 'fora do padrão brasileiro fica como está');
});

test('fechar a página ou trocar de aplicativo no meio da digitação não perde nada', async t => {
  const p = await editor(t);
  p.evento(p.janela, 'pagehide');
  p.digitar('#c-pessoal-nome', 'Ana');
  p.evento(p.janela, 'pagehide');
  assert.equal(p.atual().curriculo.pessoal.nome, 'Ana');
  p.digitar('#c-pessoal-nome', 'Ana Lima');
  p.evento(p.document, 'visibilitychange');
  assert.equal(p.atual().curriculo.pessoal.nome, 'Ana', 'a página continua visível');
  Object.defineProperty(p.document, 'visibilityState', { configurable: true, value: 'hidden' });
  p.evento(p.document, 'visibilitychange');
  assert.equal(p.atual().curriculo.pessoal.nome, 'Ana Lima');
});

for (const [caso, opcoes] of [
  ['recusa gravar', { armazem: armazemBloqueado() }],
  ['nega até o acesso ao localStorage', { semAcesso: true }],
]) {
  test(`navegador que ${caso}: o editor funciona e avisa que não salvou`, async t => {
    const p = await editor(t, opcoes);
    assert.equal(p.document.documentElement.dataset.editorPronto, '1');
    assert.equal(p.texto('#estado-salvo'), 'Não foi possível salvar');
    assert.match(p.$('#estado-salvo').title, /Exporte o arquivo \.json/);
    p.digitar('#c-pessoal-nome', 'Ana');
    p.quadro();
    assert.match(p.texto('#folha'), /Ana/);
    p.acao('abrir-exemplo-pronto');
    await p.esperar();
    p.digitar('#exemplos-profissao', 'vendedor');
    assert.match(p.texto('#exemplos-lista'), /Vendedor/);
    p.acao('abrir-curriculos');
    p.acao('apagar-tudo');
    p.clicar('#confirma-sim');
    assert.equal(p.$('#c-pessoal-nome').value, '');
  });
}

test('seções: abrir, fechar e seguir para a próxima com o foco no primeiro campo', async t => {
  const p = await editor(t);
  p.abrir('pessoal');
  assert.equal(p.$('.sec--aberta'), null, 'tocar na seção aberta fecha');
  p.abrir('pessoal');
  p.acao('abrir-secao', '[data-secao="objetivo"][data-rolar]');
  assert.equal(p.$('.sec--aberta').id, 'sec-objetivo');
  assert.deepEqual(p.chamadas.rolagens, ['sec-objetivo']);
  assert.equal(p.document.activeElement.id, 'c-objetivo');
  p.abrir('adicionais');
  p.acao('ir-aba', '[data-aba="previa"]');
  assert.equal(p.$('#app-corpo').dataset.aba, 'previa');
});

test('no celular, seguir para a próxima seção não abre o teclado sozinho', async t => {
  const p = await editor(t, { largura: 390 });
  p.acao('abrir-secao', '[data-secao="objetivo"][data-rolar]');
  assert.equal(p.document.activeElement, p.document.body);
});

test('contagem de caracteres avisa quando passa do recomendado', async t => {
  const p = await editor(t);
  p.abrir('objetivo');
  assert.equal(p.texto('[data-contagem="objetivo"]'), '');
  p.digitar('#c-objetivo', 'a'.repeat(300));
  assert.equal(p.texto('[data-contagem="objetivo"]'), '300/300');
  assert.ok(!p.$('[data-contagem="objetivo"]').classList.contains('contagem--passou'));
  p.digitar('#c-objetivo', 'a'.repeat(301));
  assert.ok(p.$('[data-contagem="objetivo"]').classList.contains('contagem--passou'));
  assert.equal(p.texto('[data-situacao="objetivo"]'), '✓');
});

test('experiências: adicionar, título automático, data com barra e "trabalho aqui atualmente"', async t => {
  const p = await editor(t);
  p.abrir('experiencias');
  assert.match(p.texto('[data-acao="adicionar"]'), /Adicionar uma experiência/);
  p.acao('adicionar', '[data-lista="experiencias"]');
  assert.equal(p.document.activeElement.id, 'c-experiencias-0-cargo');
  assert.match(p.texto('[data-acao="adicionar"]'), /Adicionar outra experiência/);
  const titulo = '[data-titulo-item="experiencias.0"]';
  assert.equal(p.texto(titulo), 'Nova experiência');
  p.digitar('#c-experiencias-0-cargo', 'Caixa');
  assert.equal(p.texto(titulo), 'Caixa');
  p.digitar('#c-experiencias-0-cargo', '');
  assert.equal(p.texto(titulo), 'Caixa', 'apagar tudo mantém o último título');
  p.digitar('#c-experiencias-0-fim', '032024');
  assert.equal(p.$('#c-experiencias-0-fim').value, '03/2024');
  p.digitar('#c-experiencias-0-atual', true);
  assert.ok(p.$('#c-experiencias-0-fim').closest('.campo').hidden);
  p.passar(350);
  assert.deepEqual([p.atual().curriculo.experiencias[0].atual, p.atual().curriculo.experiencias[0].fim], [true, '']);
  p.abrir('pessoal');
  p.abrir('experiencias');
  assert.ok(p.$('#c-experiencias-0-atual').checked);
  assert.ok(p.$('#c-experiencias-0-fim').closest('.campo').hidden, 'continua escondido ao reabrir');
  p.digitar('#c-experiencias-0-atual', false);
  assert.ok(!p.$('#c-experiencias-0-fim').closest('.campo').hidden);
  assert.equal(p.texto('[data-situacao="experiencias"]'), '1');
});

test('curso e idioma novos usam o artigo masculino', async t => {
  const p = await editor(t);
  for (const [secao, novo, botao] of [
    ['cursos', 'Novo curso', 'um curso'],
    ['idiomas', 'Novo idioma', 'um idioma'],
    ['formacao', 'Nova formação', 'uma formação'],
  ]) {
    p.abrir(secao);
    assert.ok(p.texto('[data-acao="adicionar"]').endsWith(botao), secao);
    p.acao('adicionar');
    assert.equal(p.texto(`[data-titulo-item="${secao}.0"]`), novo);
  }
  p.abrir('idiomas');
  p.digitar('#c-idiomas-0-idioma', 'Inglês');
  p.digitar('#c-idiomas-0-nivel', 'Avançado');
  assert.equal(p.texto('[data-titulo-item="idiomas.0"]'), 'Inglês · Avançado');
  p.passar(350);
  assert.deepEqual(p.atual().curriculo.idiomas, [{ idioma: 'Inglês', nivel: 'Avançado' }]);
});

test('reordenar e remover itens, com Desfazer', async t => {
  const cursos = ['A', 'B', 'C'].map(nome => ({ nome }));
  const p = await editor(t, { salvo: guardar({ curriculo: { cursos } }) });
  const ordem = () =>
    p
      .$$('.item__titulo')
      .map(x => x.textContent)
      .join('');
  p.abrir('cursos');
  p.acao('descer', '[data-i="0"]');
  assert.equal(ordem(), 'BAC');
  assert.equal(p.document.activeElement.dataset.i, '1', 'o foco acompanha o item');
  p.acao('descer', '[data-i="1"]');
  assert.equal(ordem(), 'BCA');
  assert.equal(
    p.document.activeElement.dataset.acao,
    'subir',
    'no fim da lista, o foco vai para o botão que ainda funciona'
  );
  p.acao('subir', '[data-i="2"]');
  assert.equal(ordem(), 'BAC');
  const primeiro = p.$('[data-acao="subir"][data-i="0"]');
  primeiro.disabled = false;
  p.clicar(primeiro);
  assert.equal(ordem(), 'BAC', 'o primeiro não sobe mais');
  p.acao('remover', '[data-i="1"]');
  assert.equal(ordem(), 'BC');
  assert.match(p.aviso(), /Item removido\./);
  p.desfazer();
  p.abrir('pessoal');
  p.abrir('cursos');
  assert.equal(ordem(), 'BAC');
  assert.ok(p.$('#aviso').hidden);
  // depois de 8 segundos o aviso some e a chance de desfazer também
  p.acao('remover', '[data-i="0"]');
  p.passar(8000);
  assert.ok(p.$('#aviso').hidden);
  p.desfazer();
  assert.equal(ordem(), 'AC');
});

test('habilidades: por botão, Enter, vírgula e sugestão, sem repetir e até 40', async t => {
  const p = await editor(t);
  const habs = () => p.$$('.tags li span').map(x => x.textContent);
  p.abrir('habilidades');
  p.$('#nova-habilidade').value = ' Excel ; Word,excel\n ';
  p.acao('hab-adicionar');
  assert.deepEqual(habs(), ['Excel', 'Word']);
  assert.equal(p.document.activeElement.id, 'nova-habilidade');
  assert.ok(!p.$('.chip[data-texto="Excel"]'), 'o que já entrou sai das sugestões');
  p.$('#nova-habilidade').value = 'Caixa';
  assert.ok(p.evento(p.$('#nova-habilidade'), 'keydown', { key: 'Enter' }).defaultPrevented);
  p.$('#nova-habilidade').value = 'Vendas';
  p.evento(p.$('#nova-habilidade'), 'keydown', { key: 'a' });
  assert.deepEqual(habs(), ['Excel', 'Word', 'Caixa']);
  p.evento(p.$('#nova-habilidade'), 'keydown', { key: ',' });
  p.$('#nova-habilidade').value = ' , ';
  p.acao('hab-adicionar');
  p.acao('hab-sugestao', '[data-texto="Digitação"]');
  assert.deepEqual(habs(), ['Excel', 'Word', 'Caixa', 'Vendas', 'Digitação']);
  p.acao('hab-esq', '[data-i="1"]');
  assert.deepEqual(habs().slice(0, 2), ['Word', 'Excel']);
  p.acao('hab-remover', '[data-i="0"]');
  assert.equal(habs()[0], 'Excel');
  assert.match(p.aviso(), /Habilidade removida/);
  p.$('#nova-habilidade').value = Array.from({ length: 60 }, (_, i) => `h${i}`).join(',');
  p.acao('hab-adicionar');
  assert.equal(habs().length, 40);
  p.$('#nova-habilidade').value = 'x'.repeat(200);
  p.acao('hab-remover', '[data-i="0"]');
  p.$('#nova-habilidade').value = 'x'.repeat(200);
  p.acao('hab-adicionar');
  assert.equal(habs().at(-1).length, 80);
});

test('com todas as sugestões usadas, a caixa de sugestões some', async t => {
  const { HABILIDADES_COMUNS } = await import('../src/js/editor-campos.js');
  const p = await editor(t, { salvo: guardar({ curriculo: { habilidades: HABILIDADES_COMUNS } }) });
  p.abrir('habilidades');
  assert.equal(p.$('.rapidos'), null);
});

test('informações adicionais: inserir uma linha pronta mantém o que já estava escrito', async t => {
  const p = await editor(t);
  p.abrir('adicionais');
  p.acao('inserir-linha', '[data-texto="CNH categoria B"]');
  assert.equal(p.$('#c-adicionais').value, 'CNH categoria B');
  p.acao('inserir-linha', '[data-texto="Trabalho voluntário em "]');
  assert.equal(p.$('#c-adicionais').value, 'CNH categoria B\nTrabalho voluntário em ');
  assert.equal(p.document.activeElement.id, 'c-adicionais');
  assert.equal(p.$('#c-adicionais').selectionStart, p.$('#c-adicionais').value.length);
});

test('modelo e cor: a prévia muda, a escolha é salva e valor adulterado é ignorado', async t => {
  const p = await editor(t, { salvo: guardar(docVendedor({ modelo: 'classico', cor: '#123abc' })) });
  assert.ok(p.$('.opcao-cor--livre').classList.contains('opcao-cor--ativa'), 'cor fora da paleta');
  assert.equal(p.$('.opcao-cor--livre').style.getPropertyValue('--amostra'), '#123abc');
  for (const m of MODELOS) {
    p.acao('modelo', `[data-modelo="${m.id}"]`);
    p.quadro();
    assert.ok(p.$(`#folha .cv--${m.id}`), m.id);
  }
  p.$('[data-acao="modelo"]').dataset.modelo = 'inventado';
  p.acao('modelo', '[data-modelo="inventado"]');
  p.$('[data-acao="cor"]').dataset.cor = 'red;background:url(//mau.invalid)';
  p.clicar('[data-acao="cor"]');
  const cor = p.$$('[data-acao="cor"]')[2].dataset.cor;
  p.acao('cor', `[data-cor="${cor}"]`);
  p.passar(350);
  assert.deepEqual([p.atual().modelo, p.atual().cor], [MODELOS.at(-1).id, cor]);
  p.digitar('#cor-livre', '#00ff00');
  assert.ok(p.$('.opcao-cor--livre').classList.contains('opcao-cor--ativa'));
  assert.equal(p.$$('.opcao-cor--ativa').length, 1);
  p.passar(350);
  assert.equal(p.atual().cor, '#00ff00');
});

test('foto: cortada em quadrado no próprio aparelho, trocada e removida', async t => {
  const p = await editor(t, {
    salvo: guardar(docVendedor({ modelo: 'moderno' })),
    imagem: { largura: 800, altura: 1000 },
  });
  let abriu = 0;
  p.$('#arquivo-foto').click = () => abriu++;
  p.acao('foto-escolher');
  assert.equal(abriu, 1);
  await p.escolherArquivo('#arquivo-foto', null);
  assert.equal(p.chamadas.urls.length, 0, 'cancelar não faz nada');
  await p.escolherArquivo('#arquivo-foto', new File(['x'], 'eu.jpg', { type: 'image/jpeg' }));
  // 800x1000: quadrado de 800, começando a 30% da sobra (200 x 0,3 = 60), reduzido para 400
  assert.deepEqual(p.chamadas.cortes, [[0, 60, 800, 800, 0, 0, 400, 400]]);
  assert.deepEqual(p.chamadas.liberadas, [p.chamadas.urls[0].url]);
  assert.match(p.aviso(), /Foto adicionada\. Ela fica só neste aparelho\./);
  p.passar(350);
  assert.match(p.atual().foto, /^data:image\/jpeg;base64,/);
  p.acao('modelo', '[data-modelo="classico"]');
  assert.match(p.texto('#area-foto'), /O modelo .+ não mostra foto\./);
  await p.escolherArquivo('#arquivo-foto', new File(['x'], 'eu.jpg', { type: 'image/jpeg' }));
  assert.match(p.aviso(), /Foto guardada, mas o modelo .+ não mostra foto/);
  p.acao('foto-remover');
  p.passar(350);
  assert.equal(p.atual().foto, '');
  assert.match(p.texto('#area-foto'), /Adicionar foto/);
});

test('foto: arquivo que não é imagem ou está corrompido dá um aviso claro', async t => {
  const p = await editor(t, { imagem: { quebrada: true } });
  await p.escolherArquivo('#arquivo-foto', new File(['x'], 'x.html', { type: 'text/html' }));
  assert.match(p.aviso(), /Escolha um arquivo de imagem/);
  await p.escolherArquivo('#arquivo-foto', new File(['x'], 'x.png', { type: 'image/png' }));
  assert.match(p.aviso(), /Não consegui abrir essa imagem/);
  assert.equal(p.chamadas.liberadas.length, 1);
  assert.equal(p.atual().foto, '');
});

test('prévia: escala pela largura, marca as quebras e avisa quando passa de duas páginas', async t => {
  const px = mm => (mm * 96) / 25.4;
  // margem de 20 px em cima e embaixo; conteúdo de 2,5 páginas úteis
  const altura = 40 + (px(297) - 40) * 2.5;
  const p = await editor(t, {
    salvo: guardar(docVendedor()),
    medidas: { largura: px(210) / 2, altura, margem: { cv: '20px' } },
  });
  assert.equal(p.$('#folha').style.getPropertyValue('--escala'), '0.5');
  assert.equal(p.$('#folha').dataset.paginas, '2.5');
  assert.equal(p.texto('#info-paginas'), 'Cerca de 3 páginas');
  assert.ok(p.$('#info-paginas').classList.contains('alerta'));
  assert.deepEqual(
    p.$$('.quebra').map(q => q.textContent),
    ['página 2', 'página 3']
  );
  p.abrir('objetivo');
  p.digitar('#c-objetivo', 'Vendas');
  p.quadro();
  assert.equal(p.$$('.quebra').length, 2, 'as marcas não se acumulam');
  assert.deepEqual(p.observados(), ['moldura-folha']);
  p.medidas.altura = 500;
  p.redimensionar();
  assert.equal(p.texto('#info-paginas'), '1 página');
  assert.equal(p.$$('.quebra').length, 0);
});

test('prévia: margem no corpo do modelo e navegador sem ResizeObserver', async t => {
  const p = await editor(t, {
    semResizeObserver: true,
    salvo: guardar(docVendedor({ modelo: 'moderno' })),
    medidas: { largura: 400, altura: 3000, margem: { 'cv-corpo': '20px' } },
  });
  // (3000 − 40) ÷ (1122,52 − 40) = 2,73
  assert.equal(p.$('#folha').dataset.paginas, '2.73');
  p.medidas.altura = 100;
  p.redimensionar();
  assert.equal(p.$('#folha').dataset.paginas, '1');
  p.$('#folha').innerHTML = '';
  p.redimensionar();
  assert.equal(p.$('#folha').dataset.paginas, '1', 'sem currículo na folha não há o que medir');
});

test('verificador: aponta, leva até o campo e reconhece um currículo limpo', async t => {
  const p = await editor(t, { salvo: guardar(docVendedor()) });
  assert.match(p.texto('#resumo-avisos'), /^Nenhum problema encontrado/);
  assert.ok(p.$('[data-contador-avisos]').hidden);
  p.digitar('#c-pessoal-email', 'errado');
  p.quadro();
  assert.equal(p.texto('#resumo-avisos').split('.')[0], '1 para corrigir');
  assert.equal(p.texto('[data-contador-avisos]'), '1');
  p.abrir('experiencias');
  p.digitar('#c-experiencias-0-inicio', '');
  p.digitar('#c-experiencias-0-descricao', '');
  p.quadro();
  const niveis = p.$$('.aviso-item__nivel').map(x => x.textContent);
  assert.deepEqual(niveis, [...niveis].sort(), 'o que é para corrigir vem primeiro');
  assert.ok(niveis.includes('Corrigir') && niveis.includes('Pode melhorar'), niveis.join());
  assert.match(p.texto('#resumo-avisos'), /para corrigir e \d+ que pode/);
  p.acao('ir-campo', '[data-secao="pessoal"]');
  assert.equal(p.$('.sec--aberta').id, 'sec-pessoal');
  assert.equal(p.document.activeElement.id, 'c-pessoal-nome');
  p.acao('ir-campo', '[data-secao="experiencias"][data-indice="0"]');
  assert.equal(p.document.activeElement.id, 'c-experiencias-0-cargo');
  assert.equal(p.$('#app-corpo').dataset.aba, 'form');
});

test('verificador: um ou vários pontos a melhorar, e atalho para trocar de modelo', async t => {
  const doc = docVendedor({ modelo: 'executivo' });
  doc.curriculo.experiencias = [];
  const p = await editor(t, { salvo: guardar(doc) });
  assert.match(p.texto('#resumo-avisos'), /^1 que pode melhorar\./);
  p.abrir('resumo');
  p.digitar(
    '#c-resumo',
    'TRABALHEI EM LOJAS E ESCRITÓRIOS DE VÁRIAS CIDADES, SEMPRE COM ATENDIMENTO AO PÚBLICO E VENDAS'
  );
  p.quadro();
  assert.match(p.texto('#resumo-avisos'), /^[2-9] que podem melhorar\./);
  p.clicar('.aviso-item [data-aba="previa"]');
  assert.equal(p.$('#app-corpo').dataset.aba, 'previa');
});

test('abas do celular funcionam com toque e com as setas do teclado', async t => {
  const p = await editor(t, { medidas: { largura: 400, altura: 500 } });
  const aba = () => p.$('[aria-selected="true"]').id;
  p.clicar('#aba-previa');
  p.quadro();
  assert.equal(aba(), 'aba-previa');
  assert.equal(p.$('#aba-form').tabIndex, -1);
  p.evento(p.$('#aba-previa'), 'keydown', { key: 'ArrowRight' });
  assert.equal(aba(), 'aba-verificar');
  assert.equal(p.document.activeElement.id, 'aba-verificar');
  p.evento(p.$('#aba-verificar'), 'keydown', { key: 'ArrowRight' });
  assert.equal(aba(), 'aba-form');
  p.evento(p.$('#aba-form'), 'keydown', { key: 'ArrowLeft' });
  assert.equal(aba(), 'aba-verificar');
  p.evento(p.$('#aba-verificar'), 'keydown', { key: 'Home' });
  assert.equal(aba(), 'aba-verificar');
});

test('baixar PDF: salva antes, usa o nome da pessoa no arquivo e devolve o título da página', async t => {
  const p = await editor(t, { salvo: guardar(docVendedor()) });
  const titulo = p.document.title;
  p.digitar('#c-pessoal-nome', 'Ana Lima');
  p.acao('baixar-pdf');
  assert.equal(p.atual().curriculo.pessoal.nome, 'Ana Lima');
  assert.equal(p.chamadas.impressoes, 0);
  p.passar(60);
  assert.equal(p.chamadas.impressoes, 1);
  assert.match(p.document.title, /Ana.Lima/);
  assert.match(p.texto('#impressao'), /Ana Lima/);
  assert.ok(!p.$('#ajuda-pdf').hidden);
  p.evento(p.janela, 'afterprint');
  assert.equal(p.document.title, titulo);
  p.acao('baixar-pdf');
  p.evento(p.janela, 'afterprint');
  // Ctrl+P também sai certo
  p.$('#impressao').innerHTML = '';
  p.evento(p.janela, 'beforeprint');
  assert.match(p.document.title, /Ana.Lima/);
  assert.match(p.texto('#impressao'), /Ana Lima/);
});

test('baixar Word: o arquivo tem o texto do currículo; se falhar, avisa', async t => {
  const p = await editor(t, { salvo: guardar(docVendedor()) });
  p.acao('baixar-docx');
  await p.esperar();
  const [{ nome, blob }] = p.chamadas.downloads;
  assert.match(nome, /\.docx$/);
  assert.equal(blob.type, TIPO_DOCX);
  const partes = lerZip(new Uint8Array(await blob.arrayBuffer()));
  const xml = new TextDecoder().decode(partes.find(x => x.nome === 'word/document.xml').dados);
  assert.ok(xml.includes(docVendedor().curriculo.pessoal.nome));
  assert.match(p.aviso(), /Arquivo Word baixado/);
  p.passar(2000);
  assert.equal(p.chamadas.liberadas.length, 1, 'o endereço temporário é liberado');
  t.mock.method(URL, 'createObjectURL', () => {
    throw new Error('sem memória');
  });
  p.acao('baixar-docx');
  await p.esperar();
  assert.match(p.aviso(), /Não foi possível gerar o arquivo Word/);
});

test('meus currículos: novo, renomear, duplicar, abrir, apagar e desfazer', async t => {
  const p = await editor(t, { salvo: guardar(docVendedor({ titulo: 'Loja' })) });
  const lista = () => p.$$('#lista-curriculos .doc strong').map(x => x.textContent);
  p.acao('abrir-curriculos');
  assert.ok(p.$('#dlg-curriculos').open);
  assert.deepEqual(lista(), ['Loja']);
  assert.match(p.texto('#lista-curriculos .doc span'), /alterado em 30\/12\/2026 · aberto agora/);
  p.acao('doc-novo');
  assert.ok(!p.$('#dlg-curriculos').open);
  assert.equal(p.texto('#doc-titulo'), 'Currículo 2');
  p.acao('abrir-curriculos');
  assert.match(p.texto('#lista-curriculos .doc span'), /^Sem nome ainda/);
  p.digitar('#doc-renomear', 'Banco');
  assert.equal(p.texto('#doc-titulo'), 'Banco');
  p.digitar('#doc-renomear', '');
  assert.equal(p.texto('#doc-titulo'), 'Meu currículo');
  p.digitar('#doc-renomear', 'Banco');
  p.passar(350);
  assert.equal(p.atual().titulo, 'Banco');
  p.acao('doc-duplicar');
  assert.deepEqual(lista(), ['Banco (cópia)', 'Banco', 'Loja']);
  assert.match(p.aviso(), /Você já está editando a cópia/);
  p.clicar(p.$$('[data-acao="doc-abrir"]')[1]);
  assert.equal(p.texto('#doc-titulo'), 'Loja');
  p.acao('abrir-curriculos');
  p.clicar(p.$$('[data-acao="doc-remover"]')[2]);
  assert.match(p.texto('#confirma-texto'), /"Loja" será apagado/);
  p.acao('fechar-dialogo', '.btn--claro');
  assert.equal(lista().length, 3, 'cancelar não apaga');
  p.clicar(p.$$('[data-acao="doc-remover"]')[2]);
  p.clicar('#confirma-sim');
  assert.deepEqual(lista(), ['Banco (cópia)', 'Banco']);
  assert.equal(p.estado().ordem.length, 2);
  p.desfazer();
  assert.equal(p.atual().titulo, 'Loja');
});

test('exportar um ou todos e importar de volta', async t => {
  const p = await editor(t, { salvo: guardar(docVendedor({ titulo: 'Loja' }), { titulo: 'Outro' }) });
  p.acao('doc-exportar');
  p.acao('doc-exportar-todos');
  const [um, todos] = p.chamadas.downloads;
  assert.match(um.nome, /^[a-z0-9-]+\.json$/);
  assert.equal(JSON.parse(await um.blob.text()).curriculos.length, 1);
  assert.equal(todos.nome, 'meus-curriculos.json');
  let abriu = 0;
  p.$('#arquivo-importar').click = () => abriu++;
  p.acao('doc-importar');
  assert.equal(abriu, 1);
  await p.escolherArquivo('#arquivo-importar', null);
  assert.equal(p.estado().ordem.length, 2);
  await p.escolherArquivo('#arquivo-importar', new File([todos.blob], 'x.json'));
  assert.match(p.aviso(), /2 currículos importados/);
  assert.deepEqual(
    p.estado().ordem.map(id => p.estado().docs[id].titulo),
    ['Loja', 'Outro', 'Loja', 'Outro']
  );
  await p.escolherArquivo('#arquivo-importar', new File([um.blob], 'x.json'));
  assert.match(p.aviso(), /Currículo importado\./);
});

test('importar: arquivo hostil vira texto, arquivo grande ou quebrado é recusado', async t => {
  const p = await editor(t);
  const mau = novoDocumento({
    titulo: PAYLOADS[0],
    curriculo: {
      pessoal: { nome: PAYLOADS[1], cargo: PAYLOADS[2] },
      cursos: PAYLOADS.map(nome => ({ nome })),
      habilidades: PAYLOADS,
    },
  });
  await p.escolherArquivo(
    '#arquivo-importar',
    new File([exportarArquivo({ ...mau, foto: 'javascript:alert(1)' })], 'mau.json')
  );
  p.quadro();
  p.acao('abrir-curriculos');
  p.abrir('cursos');
  p.abrir('habilidades');
  p.quadro();
  assert.equal(p.$('img[onerror], svg[onload], iframe, #folha script, #form script, [onmouseover]'), null);
  assert.ok(p.texto('#folha').includes('<script>alert(1)</script>'));
  const antes = p.estado().ordem.length;
  await p.escolherArquivo('#arquivo-importar', { size: 8_000_001, text: async () => assert.fail('nem lê') });
  assert.match(p.aviso(), /grande demais/);
  await p.escolherArquivo('#arquivo-importar', new File(['{'], 'x.json'));
  assert.match(p.aviso(), /não é um \.json válido/);
  assert.equal(p.estado().ordem.length, antes);
});

test('apagar tudo: pede confirmação e remove só o que é deste site', async t => {
  const p = await editor(t, {
    salvo: { ...guardar(docVendedor()), 'curriculo-pronto:carta:v1': '{}', 'outro-site:x': '1' },
  });
  p.acao('abrir-curriculos');
  p.acao('apagar-tudo');
  assert.ok(p.janela.localStorage.getItem('curriculo-pronto:carta:v1'));
  p.clicar('#confirma-sim');
  assert.equal(p.janela.localStorage.getItem('curriculo-pronto:carta:v1'), null);
  assert.equal(p.janela.localStorage.getItem('outro-site:x'), '1');
  assert.equal(p.atual().curriculo.pessoal.nome, '');
  assert.match(p.aviso(), /Tudo apagado/);
});

test('frases prontas: escolhe a profissão, usa o texto e pode desfazer a troca', async t => {
  const p = await editor(t);
  p.abrir('objetivo');
  p.acao('exemplos');
  await p.esperar();
  assert.equal(p.texto('#exemplos-titulo'), 'Objetivos prontos');
  assert.match(p.texto('#exemplos-lista'), /Escolha uma profissão acima/);
  p.digitar('#exemplos-profissao', 'vendedor');
  assert.equal(p.janela.localStorage.getItem(PROFISSAO), 'vendedor');
  const [primeiro, segundo] = p.$$('[data-acao="usar-exemplo"]');
  p.clicar(primeiro);
  assert.equal(p.$('#c-objetivo').value, primeiro.dataset.texto);
  assert.match(p.aviso(), /Texto inserido/);
  assert.equal(p.$('#aviso button'), null);
  p.acao('exemplos');
  await p.esperar();
  assert.equal(p.$('#exemplos-profissao').value, 'vendedor', 'lembra a profissão');
  p.clicar(`[data-acao="usar-exemplo"][data-texto="${segundo.dataset.texto}"]`);
  assert.match(p.aviso(), /Texto substituído/);
  p.desfazer();
  assert.equal(p.atual().curriculo.objetivo, primeiro.dataset.texto);
  assert.equal(p.chamadas.buscas.length, 1, 'os exemplos são baixados uma vez só');
});

test('frases prontas em experiências e habilidades', async t => {
  const p = await editor(t, { salvo: { [PROFISSAO]: 'vendedor' } });
  p.abrir('experiencias');
  p.acao('adicionar');
  p.acao('exemplos');
  await p.esperar();
  assert.match(p.texto('#exemplos-lista'), /troque pelos seus, e só use o que for verdade/);
  const [a, b] = p.$$('[data-acao="usar-exemplo"]').map(x => x.dataset.texto);
  p.clicar(p.$$('[data-acao="usar-exemplo"]')[0]);
  p.clicar(p.$$('[data-acao="usar-exemplo"]')[1]);
  assert.equal(p.$('#c-experiencias-0-descricao').value, `${a}\n${b}`);
  p.acao('remover');
  p.clicar(p.$$('[data-acao="usar-exemplo"]')[0]);
  p.passar(350);
  assert.deepEqual(p.atual().curriculo.experiencias, [], 'o item não existe mais: nada é inserido');
  p.abrir('habilidades');
  assert.match(p.texto('.rapidos__rotulo'), /Sugestões para Vendedor/);
  p.acao('exemplos');
  await p.esperar();
  p.acao('usar-exemplo');
  assert.equal(p.$$('.tags li').length, 1);
  assert.match(p.aviso(), /Habilidade adicionada/);
});

test('exemplos: sem conexão avisa, e profissão guardada adulterada é ignorada', async t => {
  const p = await editor(t, { salvo: { [PROFISSAO]: '"><img src=x>' }, fetch: async () => ({ ok: false }) });
  p.acao('abrir-exemplo-pronto');
  await p.esperar();
  assert.match(p.texto('#exemplos-lista'), /Não consegui carregar os exemplos/);
});

test('exemplos: profissão sem frases daquele tipo mostra a lista vazia, sem erro', async t => {
  const p = await editor(t, {
    fetch: async () => ({
      ok: true,
      json: async () => ({ profissoes: [{ slug: 'nova', nome: 'Nova <b>', habilidades: [] }] }),
    }),
  });
  p.abrir('resumo');
  p.acao('exemplos');
  await p.esperar();
  p.digitar('#exemplos-profissao', 'nova');
  assert.equal(p.$$('#exemplos-lista li').length, 0);
  assert.equal(p.$('#exemplos-profissao b'), null);
});

test('exemplo pronto: abre no lugar do currículo em branco e não apaga um já preenchido', async t => {
  const p = await editor(t);
  p.acao('abrir-exemplo-pronto');
  await p.esperar();
  p.digitar('#exemplos-profissao', 'vendedor');
  p.acao('carregar-curriculo-exemplo');
  await p.esperar();
  assert.equal(p.estado().ordem.length, 1, 'o em branco sai da lista');
  assert.equal(p.atual().titulo, 'Exemplo: Vendedor');
  assert.ok(!p.$('#dlg-exemplos').open);
  p.$('#exemplos-lista').innerHTML = '<button data-acao="carregar-curriculo-exemplo" data-slug="contador"></button>';
  p.acao('carregar-curriculo-exemplo');
  await p.esperar();
  assert.equal(p.estado().ordem.length, 2);
  p.$('#exemplos-lista').innerHTML = '<button data-acao="carregar-curriculo-exemplo" data-slug="../../x"></button>';
  p.acao('carregar-curriculo-exemplo');
  await p.esperar();
  assert.match(p.aviso(), /Não consegui abrir esse exemplo/);
  assert.equal(p.chamadas.buscas.length, 3, 'endereço inválido nem é buscado');
});

test('exemplo sem nome de profissão usa o endereço como título', async t => {
  const p = await editor(t, {
    busca: '?exemplo=vendedor',
    fetch: async () => ({ ok: true, json: async () => ({ profissao: { x: 1 }, curriculo: {} }) }),
  });
  assert.equal(p.atual().titulo, 'Exemplo: vendedor');
});

test('endereço com ?modelo e ?exemplo: abre pronto e limpa o endereço', async t => {
  const p = await editor(t, { busca: '?modelo=executivo&exemplo=vendedor', largura: 390 });
  assert.equal(p.$('#app-corpo').dataset.aba, 'previa', 'no celular já mostra o resultado');
  p.passar(350);
  assert.deepEqual([p.atual().modelo, p.atual().titulo], ['executivo', 'Exemplo: Vendedor']);
  assert.equal(p.document.location.search, '');
});

test('endereço com ?modelo sozinho e no computador', async t => {
  const p = await editor(t, { busca: '?modelo=criativo' });
  assert.equal(p.atual().modelo, 'criativo');
  assert.equal(p.$('#app-corpo').dataset.aba, 'form');
});

test('endereço hostil ou exemplo que não existe: segue com o currículo da pessoa', async t => {
  for (const busca of ['?modelo=<script>&exemplo=../../x', `?exemplo=${'a'.repeat(81)}`]) {
    const p = await editor(t, { busca });
    assert.deepEqual(p.chamadas.buscas, []);
    assert.equal(p.atual().modelo, 'classico');
    t.mock.timers.reset();
  }
  const p = await editor(t, { busca: '?exemplo=nao-existe&modelo=criativo', largura: 390 });
  assert.match(p.aviso(), /Não consegui abrir esse exemplo/);
  assert.equal(p.$('#app-corpo').dataset.aba, 'form');
});

test('configuração do <html> adulterada não muda para onde o editor busca dados', async t => {
  const p = await editor(t, {
    antes: d => Object.assign(d.documentElement.dataset, { base: '//mau.invalid', v: '<x>' }),
    fetch: async () => ({ ok: false }),
  });
  p.acao('abrir-exemplo-pronto');
  await p.esperar();
  assert.deepEqual(p.chamadas.buscas, ['/dados/sugestoes.json?v=']);
});

test('site publicado na raiz do domínio, sem base nem versão', async t => {
  const p = await editor(t, {
    antes: d => ['data-base', 'data-v'].forEach(a => d.documentElement.removeAttribute(a)),
    fetch: async () => ({ ok: false }),
  });
  p.acao('abrir-exemplo-pronto');
  await p.esperar();
  assert.deepEqual(p.chamadas.buscas, ['/dados/sugestoes.json?v=']);
});

test('outra aba mudou os dados: a tela acompanha, sem atropelar o que está sendo digitado', async t => {
  const p = await editor(t);
  const deFora = nome => p.janela.localStorage.setItem(CHAVE, guardar({ curriculo: { pessoal: { nome } } })[CHAVE]);
  deFora('Veio da outra aba');
  for (const key of [null, 'outro-site:x']) p.evento(p.janela, 'storage', { key });
  assert.equal(p.$('#c-pessoal-nome').value, '');
  p.evento(p.janela, 'storage', { key: CHAVE });
  assert.equal(p.$('#c-pessoal-nome').value, 'Veio da outra aba');
  p.digitar('#c-pessoal-nome', 'Digitando');
  deFora('Outra vez');
  p.evento(p.janela, 'storage', { key: CHAVE });
  assert.equal(p.$('#c-pessoal-nome').value, 'Digitando');
});

test('campo com caminho adulterado não altera nada nem polui protótipos', async t => {
  const p = await editor(t);
  const antes = JSON.stringify(p.atual().curriculo);
  for (const caminho of [
    '__proto__.poluido',
    'constructor.prototype.poluido',
    'experiencias.9.cargo',
    'pessoal.nome.length.x',
    'pessoal.inventado',
    '',
  ]) {
    p.$('#c-pessoal-cargo').dataset.caminho = caminho;
    p.digitar('#c-pessoal-cargo', 'x');
  }
  p.passar(350);
  assert.equal(JSON.stringify(p.atual().curriculo), antes);
  assert.equal({}.poluido, undefined);
});

test('o formulário não é enviado e clique fora dos botões não faz nada', async t => {
  const p = await editor(t);
  assert.ok(p.evento(p.$('#form'), 'submit').defaultPrevented);
  p.clicar('h1');
  p.$('h1').dataset.acao = 'inventada';
  p.clicar('h1');
  assert.equal(p.estado().ordem.length, 1);
  assert.ok(p.$('#aviso').hidden);
});

test('currículo com foto guardada em PNG continua com ela ao reabrir', async t => {
  const p = await editor(t, { salvo: guardar(docVendedor({ foto: PNG, modelo: 'moderno' })) });
  assert.equal(p.$('#area-foto img').getAttribute('src'), PNG);
  assert.ok(p.$(`#folha img[src="${PNG}"]`));
});

/** N currículos preenchidos, com nomes "Pessoa 1", "Pessoa 2"… */
const cheios = n =>
  Array.from({ length: n }, (_, i) => ({ ...docVendedor(), id: undefined, titulo: `Pessoa ${i + 1}` }));

test('lista cheia: criar, duplicar, importar e abrir exemplo avisam e não apagam nenhum currículo', async t => {
  const p = await editor(t, { salvo: guardar(...cheios(30)) });
  const antes = p.estado().ordem;
  assert.equal(antes.length, 30);
  p.acao('abrir-curriculos');
  p.acao('doc-novo');
  assert.match(p.aviso(), /já tem 30 currículos/);
  p.acao('doc-duplicar', `[data-id="${antes[0]}"]`);
  assert.match(p.aviso(), /Apague um/);
  await p.escolherArquivo('#arquivo-importar', new File([exportarArquivo(novoDocumento(docVendedor()))], 'x.json'));
  assert.match(p.aviso(), /já tem 30 currículos/);
  p.$('#exemplos-lista').innerHTML = '<button data-acao="carregar-curriculo-exemplo" data-slug="vendedor"></button>';
  p.acao('carregar-curriculo-exemplo');
  await p.esperar();
  assert.match(p.aviso(), /já tem 30 currículos/);
  assert.deepEqual(p.estado().ordem, antes);
});

test('lista cheia com o currículo aberto em branco: o exemplo entra no lugar dele', async t => {
  const p = await editor(t, { salvo: guardar({}, ...cheios(29)) });
  const [branco, ...outros] = p.estado().ordem;
  p.$('#exemplos-lista').innerHTML = '<button data-acao="carregar-curriculo-exemplo" data-slug="vendedor"></button>';
  p.acao('carregar-curriculo-exemplo');
  await p.esperar();
  assert.match(p.atual().titulo, /^Exemplo: /);
  assert.ok(!p.estado().ordem.includes(branco));
  assert.deepEqual(p.estado().ordem.slice(1), outros);
});

test('importar mais do que cabe: entra o que cabe e o aviso diz quantos ficaram de fora', async t => {
  const p = await editor(t, { salvo: guardar(...cheios(29)) });
  const antes = p.estado().ordem;
  await p.escolherArquivo(
    '#arquivo-importar',
    new File([exportarArquivo(['A', 'B', 'C'].map(titulo => novoDocumento({ ...docVendedor(), titulo })))], 'x.json')
  );
  assert.match(p.aviso(), /Importei 1 de 3 currículos/);
  assert.equal(p.atual().titulo, 'A');
  assert.deepEqual(p.estado().ordem.slice(1), antes);
});
