import test from 'node:test';
import assert from 'node:assert/strict';
import {
  contarPalavras,
  escaparHtml,
  formatarLinha,
  markdownParaHtml,
  separarCabecalho,
  slugificar,
} from '../scripts/lib/markdown.mjs';
import { carregarConteudo, validarTudo } from '../scripts/lib/conteudo.mjs';
import { validarConjuntoDeProfissoes, validarProfissao } from '../scripts/lib/validacao.mjs';
import { validarExemplo } from '../scripts/lib/validacao-exemplo.mjs';
import { verificar } from '../src/js/verificador.js';
import { IDS_MODELOS, novoDocumento } from '../src/js/modelo.js';
import { lerJson, raiz } from './_apoio.mjs';

test('slugificar e escaparHtml', () => {
  assert.equal(slugificar('Técnico de Enfermagem (UTI)'), 'tecnico-de-enfermagem-uti');
  assert.equal(slugificar('  O que NÃO colocar?  '), 'o-que-nao-colocar');
  assert.equal(escaparHtml('<a href="x">&</a>'), '&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;');
});

test('separarCabecalho lê o JSON entre as linhas ---', () => {
  const { meta, corpo } = separarCabecalho('---\n{ "titulo": "X", "ordem": 2 }\n---\n## Um\n\nTexto.');
  assert.deepEqual(meta, { titulo: 'X', ordem: 2 });
  assert.equal(corpo.trim(), '## Um\n\nTexto.');
  assert.throws(() => separarCabecalho('sem cabeçalho'));
  assert.throws(() => separarCabecalho('---\n{ quebrado\n---\ntexto'));
});

test('markdown: títulos com id, parágrafos, listas, negrito, itálico e links', () => {
  const { html, titulos, links } = markdownParaHtml(
    '## Primeiro passo\n\nTexto com **negrito**, *itálico* e [link](/guias/x/).\n\n- um\n- dois\n\n1. a\n2. b\n\n### Detalhe\n\n> Uma nota.',
    {
      resolverLink: u => `/base${u}`,
    }
  );
  assert.deepEqual(titulos, [
    { nivel: 2, texto: 'Primeiro passo', id: 'primeiro-passo' },
    { nivel: 3, texto: 'Detalhe', id: 'detalhe' },
  ]);
  assert.ok(html.includes('<h2 id="primeiro-passo">Primeiro passo</h2>'));
  assert.ok(html.includes('<strong>negrito</strong>'));
  assert.ok(html.includes('<em>itálico</em>'));
  assert.ok(html.includes('<a href="/base/guias/x/">link</a>'));
  assert.ok(/<ul>\s*<li>um<\/li>\s*<li>dois<\/li>\s*<\/ul>/.test(html));
  assert.ok(/<ol>\s*<li>a<\/li>\s*<li>b<\/li>\s*<\/ol>/.test(html));
  assert.ok(html.includes('<aside class="nota"><p>Uma nota.</p></aside>'));
  assert.ok(links.includes('/guias/x/'));
});

test('markdown: tabela e blocos :::exemplo, :::bom, :::ruim, :::nota', () => {
  const { html } = markdownParaHtml(
    '| A | B |\n| --- | --- |\n| 1 | 2 |\n\n:::exemplo Objetivo\nLinha um\nLinha dois\n:::\n\n:::bom\nAssim.\n:::\n\n:::ruim Vago\nAssim não.\n:::\n\n:::nota Atenção\nCuidado.\n:::'
  );
  assert.ok(
    html.includes(
      '<div class="tabela-rolavel"><table><thead><tr><th scope="col">A</th><th scope="col">B</th></tr></thead><tbody><tr><td>1</td><td>2</td></tr></tbody></table></div>'
    )
  );
  assert.ok(html.includes('<figcaption>Objetivo</figcaption>'));
  assert.ok(html.includes('Linha um<br>Linha dois'));
  assert.ok(html.includes('btn-copiar'));
  assert.ok(html.includes('compara--bom') && html.includes('Melhor assim'));
  assert.ok(html.includes('compara--ruim') && html.includes('Vago'));
  assert.ok(html.includes('<strong>Atenção</strong>'));
  assert.throws(() => markdownParaHtml(':::exemplo\nsem fim'), /sem fechamento/);
});

test('ids de títulos repetidos não se repetem', () => {
  const { titulos } = markdownParaHtml('## Igual\n\na\n\n## Igual\n\nb');
  assert.equal(new Set(titulos.map(t => t.id)).size, 2);
});

test('contarPalavras ignora a marcação', () => {
  // conta por alto: o destino do link entra como uma palavra
  assert.equal(contarPalavras('## Título\n\nUm **dois** [três](/x/) quatro.'), 6);
  assert.equal(formatarLinha('a * b * c'), 'a * b * c');
});

const conteudo = await carregarConteudo(raiz);

test('todo o conteúdo do repositório passa no validador', () => {
  assert.deepEqual(conteudo.errosDeLeitura, []);
  assert.deepEqual(validarTudo(conteudo), []);
});

test('quantidades mínimas pedidas: 40 profissões, 10 situações, 10 guias, 6 modelos descritos', () => {
  assert.ok(conteudo.profissoes.length >= 40);
  assert.ok(conteudo.situacoes.length >= 10);
  assert.ok(conteudo.guias.length >= 10);
  const modelos = lerJson('conteudo/modelos.json');
  assert.deepEqual(Object.keys(modelos).sort(), [...IDS_MODELOS].sort());
  for (const slug of [
    'como-fazer-um-curriculo',
    'como-passar-na-triagem-automatica-ats',
    'como-enviar-curriculo-por-email-e-whatsapp',
  ]) {
    assert.ok(
      conteudo.guias.some(g => g.slug === slug),
      `guia ${slug} é citado pelas páginas`
    );
  }
});

test('exemplos das profissões: dados claramente fictícios e sem nada para corrigir', () => {
  const nomes = new Set();
  for (const p of conteudo.profissoes) {
    const c = p.exemplo.curriculo;
    assert.match(c.pessoal.email, /@exemplo\.com$/, p.slug);
    assert.match(c.pessoal.telefone, /^\(\d{2}\) 9\d{4}-0000$/, p.slug);
    assert.equal(nomes.has(c.pessoal.nome), false, `nome repetido: ${c.pessoal.nome}`);
    nomes.add(c.pessoal.nome);
    assert.ok(IDS_MODELOS.includes(p.exemplo.modelo), p.slug);
    const corrigir = verificar(novoDocumento(p.exemplo), { paginas: 1, hoje: new Date('2026-12-30T12:00:00') }).filter(
      a => a.nivel === 'corrigir'
    );
    assert.deepEqual(
      corrigir.map(a => a.id),
      [],
      p.slug
    );
    for (const rel of p.relacionadas)
      assert.ok(
        conteudo.profissoes.some(x => x.slug === rel),
        `${p.slug} -> ${rel}`
      );
    assert.ok(
      conteudo.areas.some(a => a.slug === p.area),
      `${p.slug}: área ${p.area}`
    );
  }
});

test('validarProfissao aponta o que falta em um arquivo incompleto', () => {
  const boa = lerJson('conteudo/profissoes/vendedor.json');
  const ctx = { slugArquivo: 'vendedor', areas: new Set(conteudo.areas.map(a => a.slug)) };
  assert.deepEqual(validarProfissao(boa, ctx), []);
  const semObjetivos = { ...boa, objetivos: ['curto'] };
  assert.ok(validarProfissao(semObjetivos, ctx).length >= 1);
  const slugErrado = { ...boa, slug: 'outro' };
  assert.ok(validarProfissao(slugErrado, ctx).length >= 1);
  const emailReal = structuredClone(boa);
  emailReal.exemplo.curriculo.pessoal.email = 'rafael@provedor-qualquer.com.br';
  assert.ok(validarExemplo(emailReal.exemplo).length >= 1, 'e-mail de exemplo precisa ser @exemplo.com');
  assert.ok(validarProfissao(null, ctx).length >= 1);
});

test('validador acusa texto repetido entre profissões e relacionada inexistente', () => {
  const boa = lerJson('conteudo/profissoes/vendedor.json');
  assert.ok(validarConjuntoDeProfissoes([boa, structuredClone(boa)]).length >= 1);
  const ctx = { slugArquivo: 'vendedor', slugsExistentes: new Set(['vendedor', 'atendente']) };
  assert.ok(
    validarProfissao({ ...boa, relacionadas: ['nao-existe', 'atendente'] }, ctx).some(e => e.includes('nao-existe'))
  );
});

test('fontes citadas no conteúdo são https e têm data de consulta', () => {
  let total = 0;
  for (const a of [...conteudo.situacoes, ...conteudo.guias, ...conteudo.paginas]) {
    for (const f of a.meta.fontes || []) {
      total++;
      assert.match(f.url, /^https:\/\//, a.slug);
      assert.match(f.consultadoEm || '', /^\d{4}-\d{2}-\d{2}$/, `${a.slug}: ${f.titulo}`);
    }
  }
  for (const p of conteudo.profissoes) for (const f of p.fontes || []) assert.match(f.url, /^https:\/\//, p.slug);
  assert.ok(total >= 10, `só ${total} fontes em situações e guias`);
});
