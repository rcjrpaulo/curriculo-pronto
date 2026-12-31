import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHAVE,
  adicionarDocumento,
  ativarDocumento,
  criarArmazenamento,
  duplicarDocumento,
  exportarArquivo,
  importarArquivo,
  removerDocumento,
} from '../src/js/armazenamento.js';
import { armazemFalso, docVendedor } from './_apoio.mjs';

test('primeira visita: um currículo em branco; salvar e carregar devolve o mesmo estado', () => {
  const armazem = armazemFalso();
  const a = criarArmazenamento(armazem);
  const { estado, novo } = a.carregar();
  assert.equal(novo, true);
  assert.equal(estado.ordem.length, 1);
  estado.docs[estado.ativo].curriculo.pessoal.nome = 'Ana Lima';
  assert.equal(a.salvar(estado), true);
  const depois = a.carregar();
  assert.equal(depois.novo, false);
  assert.equal(depois.estado.docs[depois.estado.ativo].curriculo.pessoal.nome, 'Ana Lima');
  assert.deepEqual(depois.estado.ordem, estado.ordem);
  assert.ok(armazem.getItem(CHAVE).includes('Ana Lima'));
});

test('salvar devolve false quando o navegador bloqueia o armazenamento', () => {
  const a = criarArmazenamento({
    getItem: () => null,
    setItem: () => {
      throw new Error('QuotaExceededError');
    },
  });
  assert.equal(a.salvar(a.carregar().estado), false);
});

test('adicionar, duplicar, ativar e remover', () => {
  let { estado } = criarArmazenamento(armazemFalso()).carregar();
  const primeiro = estado.ativo;
  estado = adicionarDocumento(estado, docVendedor());
  assert.equal(estado.ordem.length, 2);
  assert.notEqual(estado.ativo, primeiro);
  const segundo = estado.ativo;
  estado = duplicarDocumento(estado, segundo);
  assert.equal(estado.ordem.length, 3);
  assert.match(estado.docs[estado.ativo].titulo, /\(cópia\)$/);
  assert.deepEqual(estado.docs[estado.ativo].curriculo, estado.docs[segundo].curriculo);
  assert.notEqual(estado.docs[estado.ativo].curriculo, estado.docs[segundo].curriculo, 'a cópia é independente');
  estado = ativarDocumento(estado, primeiro);
  assert.equal(estado.ativo, primeiro);
  assert.equal(ativarDocumento(estado, 'naoexiste').ativo, primeiro);
  estado = removerDocumento(estado, primeiro);
  assert.equal(estado.ordem.includes(primeiro), false);
  assert.ok(estado.docs[estado.ativo]);
  estado = removerDocumento(removerDocumento(estado, estado.ordem[0]), estado.ordem[1]);
  assert.equal(estado.ordem.length, 1, 'ao apagar o último, nasce um currículo em branco');
});

test('limite de 30 currículos: com a lista cheia, nenhum guardado é apagado', () => {
  let { estado } = criarArmazenamento(armazemFalso()).carregar();
  const primeiro = estado.ativo;
  for (let i = 0; i < 40; i++) estado = adicionarDocumento(estado, {});
  assert.equal(estado.ordem.length, 30);
  assert.equal(Object.keys(estado.docs).length, 30);
  assert.ok(estado.docs[primeiro], 'o mais antigo continua lá');
  assert.equal(duplicarDocumento(estado, primeiro), estado);
});

test('exportar vários currículos e importar de volta', () => {
  const a = docVendedor({ titulo: 'Um' });
  const b = docVendedor({ titulo: 'Dois', modelo: 'executivo' });
  const arquivo = exportarArquivo([a, b]);
  const dados = JSON.parse(arquivo);
  assert.equal(dados.formato, 'curriculo-pronto');
  assert.equal(dados.versao, 1);
  const docs = importarArquivo(arquivo);
  assert.deepEqual(
    docs.map(d => d.titulo),
    ['Um', 'Dois']
  );
  assert.equal(docs[1].modelo, 'executivo');
});

test('importa também um arquivo de exemplo do site ({ modelo, cor, curriculo })', () => {
  const [d] = importarArquivo(
    JSON.stringify({ modelo: 'moderno', cor: '#1f6f54', curriculo: { pessoal: { nome: 'Ana' } } })
  );
  assert.equal(d.modelo, 'moderno');
  assert.equal(d.curriculo.pessoal.nome, 'Ana');
});

test('currículo guardado por uma visita antiga abre inteiro, na mesma chave e no mesmo formato', () => {
  // Escrito à mão de propósito: se a chave ou um campo mudar no código, quem já usa o site perde o currículo.
  const guardado = {
    versao: 1,
    ativo: 'cantigo001',
    ordem: ['cantigo001'],
    docs: {
      cantigo001: {
        id: 'cantigo001',
        titulo: 'Vaga de caixa',
        modelo: 'moderno',
        cor: '#1f6f54',
        foto: 'data:image/png;base64,AAAA',
        criadoEm: '2026-01-02T10:00:00.000Z',
        atualizadoEm: '2026-01-03T10:00:00.000Z',
        curriculo: {
          pessoal: {
            nome: 'Ana Lima',
            cargo: 'Caixa',
            telefone: '(11) 90000-0000',
            email: 'ana@exemplo.com',
            cidade: 'Santos/SP',
            linkedin: 'linkedin.com/in/ana-exemplo',
            site: 'exemplo.com',
            idade: '30 anos',
          },
          objetivo: 'Caixa',
          resumo: 'Resumo',
          experiencias: [
            {
              cargo: 'Caixa',
              empresa: 'Mercado',
              local: 'Santos',
              inicio: '01/2020',
              fim: '',
              atual: true,
              descricao: 'Atendi',
            },
          ],
          formacao: [
            {
              curso: 'Médio',
              instituicao: 'Escola',
              inicio: '2010',
              fim: '2012',
              situacao: 'Trancado',
              detalhe: 'Noite',
            },
          ],
          cursos: [{ nome: 'Excel', instituicao: 'Curso', ano: '2022', carga: '20h' }],
          idiomas: [{ idioma: 'Inglês', nivel: 'Fluente' }],
          habilidades: ['Caixa'],
          adicionais: 'CNH B',
        },
      },
    },
  };
  const armazem = armazemFalso({ 'curriculo-pronto:curriculos:v1': JSON.stringify(guardado) });
  const a = criarArmazenamento(armazem);
  const { estado, novo } = a.carregar();
  assert.equal(novo, false);
  assert.equal(a.salvar(estado), true);
  assert.deepEqual([...armazem._dados.keys()], ['curriculo-pronto:curriculos:v1']);
  assert.deepEqual(JSON.parse(armazem.getItem('curriculo-pronto:curriculos:v1')), guardado);
});
