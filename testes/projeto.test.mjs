// O repositório em si: fluxos do GitHub, dependências e o que não pode ir para um repositório público.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { validarConfig } from '../scripts/lib/config.mjs';
import { criarSite } from '../scripts/lib/layout.mjs';
import { dependenciasDe } from '../scripts/lib/modulos.mjs';
import { arquivosDe } from '../scripts/lib/arquivos.mjs';
import { lerJson, raiz } from './_apoio.mjs';
import { VERSAO, configPadrao, paginasDe } from './_tela.mjs';

test('todo fluxo do GitHub Actions: permissão mínima, actions fixadas, tempo limite e sem credencial guardada', () => {
  const pasta = path.join(raiz, '.github/workflows');
  const fluxos = readdirSync(pasta);
  assert.ok(fluxos.includes('ci.yml') && fluxos.includes('deploy.yml'));
  for (const nome of fluxos) {
    const fluxo = readFileSync(path.join(pasta, nome), 'utf8');
    assert.match(fluxo, /^permissions:( \{\}|\n {2}contents: read)\n/m, nome);
    assert.ok(!/^\s+(pull_request_target|workflow_run):/m.test(fluxo), nome);
    for (const [, uso] of fluxo.matchAll(/uses:\s*(\S+)/g))
      assert.match(uso, /^actions\/[a-z-]+@[0-9a-f]{40}$/, `${nome}: ${uso}`);
    const contar = trecho => fluxo.split(trecho).length - 1;
    assert.equal(contar('timeout-minutes:'), contar('runs-on:'), `${nome}: todo job tem tempo limite`);
    assert.equal(contar('persist-credentials: false'), contar('actions/checkout@'), nome);
  }
});

test('o site não tem dependência de execução', () => {
  assert.equal(lerJson('package.json').dependencies, undefined);
});

test('nenhum caminho de máquina nem chave de acesso no código, no conteúdo e nos documentos', async () => {
  const pastas = ['conteudo', 'docs', 'scripts', 'src', 'testes', '.github', '.claude', '.husky'];
  const arquivos = [path.join(raiz, 'README.md'), path.join(raiz, 'NOTAS.md'), path.join(raiz, 'AGENTS.md')];
  for (const pasta of pastas) arquivos.push(...(await arquivosDe(path.join(raiz, pasta))));
  const proibidos = [/\/(Users|home)\/[a-z]+\//, /BEGIN [A-Z ]*PRIVATE KEY/, /\bgh[pousr]_[A-Za-z0-9]{30}/];
  for (const arquivo of arquivos.filter(a => !/\.png$/.test(a))) {
    const texto = readFileSync(arquivo, 'utf8');
    for (const re of proibidos) assert.ok(!re.test(texto), `${path.relative(raiz, arquivo)}: ${re}`);
  }
});

test('o editor pré-carrega cada módulo que importa, no mesmo endereço do import, e deixa o Word para depois', () => {
  const { html } = paginasDe().editor();
  const pre = [...html.matchAll(/<link rel="modulepreload" href="([^"]+)">/g)].map(m => m[1]);
  assert.equal(new Set(pre).size, pre.length);
  const { recurso } = criarSite(configPadrao, VERSAO);
  for (const nome of ['editor-nucleo', 'editor-previa', 'render-partes', 'armazenamento', 'modelo'])
    assert.ok(pre.includes(recurso(`/assets/js/${nome}.js`)), nome);
  assert.ok(
    !pre.some(p => /\/(editor|docx|docx-moldes|zip)\.js/.test(p)),
    'entrada e módulo sob demanda ficam de fora'
  );
  for (const caminho of dependenciasDe(['/assets/js/editor.js']))
    assert.ok(existsSync(path.join(raiz, 'src/js', path.basename(caminho))), caminho);
});

test('página de texto não pré-carrega módulo nenhum', () => {
  assert.ok(!paginasDe().objetivos().html.includes('modulepreload'));
});

test('sem e-mail de contato: só avisa com tudo desligado; ligar anúncios ou estatísticas, cada um sozinho, barra o build', () => {
  const base = { nome: 'Site', baseUrl: 'https://exemplo.com', basePath: '', emailContato: '' };
  const errosDe = extra => validarConfig({ ...base, ...extra }).erros.length;
  assert.equal(errosDe({}), 0);
  assert.equal(validarConfig(base).avisos.length, 1);
  assert.equal(errosDe({ adsenseClient: 'ca-pub-0000000000000000' }), 1);
  assert.equal(errosDe({ ga4Id: 'G-TESTE12345' }), 1);
  assert.equal(errosDe({ ga4Id: 'G-TESTE12345', emailContato: 'contato@exemplo.com' }), 0);
});
