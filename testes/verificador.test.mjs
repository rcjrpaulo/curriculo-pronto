import test from 'node:test';
import assert from 'node:assert/strict';
import { resumoDaVerificacao, verificar } from '../src/js/verificador.js';
import { emailPoucoProfissional } from '../src/js/verificador-pessoal.js';
import { novoDocumento } from '../src/js/modelo.js';
import { docVendedor } from './_apoio.mjs';

const ids = (doc, opcoes) => verificar(doc, { hoje: new Date('2026-12-30T12:00:00'), ...opcoes }).map(a => a.id);
const com = mudar => {
  const d = docVendedor();
  mudar(d.curriculo, d);
  return d;
};

test('exemplo completo não tem nada para corrigir', () => {
  const avisos = verificar(docVendedor(), { paginas: 1, hoje: new Date('2026-12-30T12:00:00') });
  assert.deepEqual(
    avisos.filter(a => a.nivel === 'corrigir'),
    []
  );
});

test('todo aviso tem nível, id, seção, título e detalhe', () => {
  const avisos = verificar(
    novoDocumento({
      curriculo: {
        pessoal: { nome: 'ana' },
        experiencias: [{ cargo: '', empresa: '' }],
        formacao: [{}],
        cursos: [{}],
        idiomas: [{}],
      },
    }),
    { paginas: 3 }
  );
  assert.ok(avisos.length > 5);
  for (const a of avisos) {
    assert.ok(['corrigir', 'melhorar'].includes(a.nivel), a.id);
    assert.ok(a.id && a.secao && a.titulo && a.detalhe, a.id);
  }
  const r = resumoDaVerificacao(avisos);
  assert.equal(r.total, avisos.length);
  assert.equal(r.corrigir + r.melhorar, r.total);
});

test('dados de contato', () => {
  assert.ok(ids(com(c => (c.pessoal.telefone = ''))).includes('telefone-faltando'));
  assert.ok(ids(com(c => (c.pessoal.telefone = '9123'))).includes('telefone-invalido'));
  assert.ok(ids(com(c => (c.pessoal.email = ''))).includes('email-faltando'));
  assert.ok(ids(com(c => (c.pessoal.email = 'ana arroba exemplo'))).includes('email-invalido'));
  assert.ok(ids(com(c => (c.pessoal.email = 'gatinha_manhosa@exemplo.com'))).includes('email-informal'));
  assert.ok(ids(com(c => (c.pessoal.nome = ''))).includes('nome-faltando'));
  assert.ok(ids(com(c => (c.pessoal.nome = 'Rafael'))).includes('nome-incompleto'));
  assert.ok(ids(com(c => (c.pessoal.cidade = ''))).includes('cidade-faltando'));
  const ok = ids(docVendedor());
  for (const id of [
    'telefone-faltando',
    'telefone-invalido',
    'email-faltando',
    'email-invalido',
    'email-informal',
    'nome-faltando',
    'nome-incompleto',
  ])
    assert.equal(ok.includes(id), false, id);
});

test('e-mail pouco profissional: acusa apelidos e números longos, sem falso positivo em sobrenomes', () => {
  for (const e of ['gatinha.linda@exemplo.com', 'joao123456@exemplo.com', 'princesa_ana@exemplo.com'])
    assert.equal(emailPoucoProfissional(e), true, e);
  for (const e of [
    'ana.amorim@exemplo.com',
    'carlos.gatto@exemplo.com',
    'rafael.prado@exemplo.com',
    'maria.souza92@exemplo.com',
    '',
  ])
    assert.equal(emailPoucoProfissional(e), false, e);
});

test('documentos e estado civil no currículo', () => {
  assert.ok(ids(com(c => (c.adicionais = 'CPF: 123.456.789-09\nRG 12.345.678-9'))).includes('documentos'));
  assert.ok(ids(com(c => (c.adicionais = 'Estado civil: casado, 2 filhos'))).includes('estado-civil'));
});

test('objetivo e resumo', () => {
  assert.ok(ids(com(c => Object.assign(c, { objetivo: '' }) && (c.pessoal.cargo = ''))).includes('objetivo-faltando'));
  assert.equal(
    ids(com(c => (c.objetivo = ''))).includes('objetivo-faltando'),
    false,
    'o cargo abaixo do nome já diz a vaga'
  );
  assert.ok(
    ids(
      com(c => (c.objetivo = 'Busco uma oportunidade em uma empresa sólida onde eu possa crescer profissionalmente.'))
    ).includes('objetivo-generico')
  );
  assert.ok(ids(com(c => (c.objetivo = 'Vendedor em loja de calçados. '.repeat(20)))).includes('objetivo-longo'));
  assert.ok(
    ids(com(c => (c.resumo = 'Vendedor com experiência em lojas de rua e de shopping. '.repeat(30)))).includes(
      'resumo-longo'
    )
  );
  assert.ok(ids(com(c => (c.resumo = 'Vendedor.'))).includes('resumo-curto'));
});

test('experiências: campos e datas', () => {
  assert.ok(ids(com(c => (c.experiencias[0].cargo = ''))).includes('exp-sem-cargo'));
  assert.ok(ids(com(c => (c.experiencias[0].empresa = ''))).includes('exp-sem-empresa'));
  assert.ok(ids(com(c => (c.experiencias[0].inicio = ''))).includes('exp-sem-inicio'));
  assert.ok(ids(com(c => (c.experiencias[0].inicio = '13/2023'))).includes('exp-data-invalida'));
  assert.ok(ids(com(c => Object.assign(c.experiencias[0], { atual: false, fim: '' }))).includes('exp-sem-fim'));
  assert.ok(
    ids(com(c => Object.assign(c.experiencias[1], { inicio: '02/2023', fim: '02/2021' }))).includes('exp-fim-antes')
  );
  assert.ok(ids(com(c => (c.experiencias[0].descricao = ''))).includes('exp-sem-descricao'));
  assert.ok(
    ids(
      com(
        c =>
          (c.experiencias[0].descricao = Array.from(
            { length: 12 },
            (_, i) => `Linha ${i} da descrição da experiência`
          ).join('\n'))
      )
    ).includes('exp-descricao-longa')
  );
  const aviso = verificar(com(c => (c.experiencias[1].cargo = ''))).find(a => a.id === 'exp-sem-cargo');
  assert.equal(aviso.indice, 1);
  assert.equal(aviso.secao, 'experiencias');
});

test('intervalo entre empregos maior que um ano gera aviso de melhoria, não de erro', () => {
  const avisos = verificar(
    com(c => Object.assign(c.experiencias[1], { inicio: '01/2015', fim: '01/2017' })),
    { hoje: new Date('2026-12-30T12:00:00') }
  );
  const intervalo = avisos.find(a => a.id === 'intervalo');
  assert.ok(intervalo);
  assert.equal(intervalo.nivel, 'melhorar');
});

test('formação, cursos, idiomas e habilidades', () => {
  assert.ok(ids(com(c => (c.formacao = []))).includes('formacao-faltando'));
  assert.ok(ids(com(c => (c.formacao[0].curso = ''))).includes('form-sem-curso'));
  assert.ok(ids(com(c => (c.formacao[0].instituicao = ''))).includes('form-sem-instituicao'));
  assert.ok(ids(com(c => (c.habilidades = []))).includes('habilidades-faltando'));
  assert.ok(ids(com(c => (c.habilidades = ['Excel', 'Vendas']))).includes('habilidades-poucas'));
  assert.ok(
    ids(com(c => (c.habilidades = Array.from({ length: 20 }, (_, i) => `Habilidade ${i}`)))).includes(
      'habilidades-demais'
    )
  );
  assert.ok(
    ids(
      com(
        c =>
          (c.habilidades = [
            ...c.habilidades.slice(0, 5),
            'Tenho muita facilidade para aprender coisas novas e trabalhar em equipe com todos',
          ])
      )
    ).includes('habilidade-longa')
  );
  assert.ok(
    ids(com(c => c.cursos.push({ nome: '', instituicao: 'X', ano: '2024', carga: '' }))).includes('curso-sem-nome')
  );
  assert.ok(ids(com(c => c.idiomas.push({ idioma: '', nivel: 'Básico' }))).includes('idioma-sem-nome'));
});

test('texto todo em maiúsculas', () => {
  assert.ok(
    ids(
      com(
        c =>
          (c.resumo =
            'VENDEDOR COM QUATRO ANOS DE EXPERIÊNCIA EM LOJAS DE CALÇADOS E MODA, ACOSTUMADO A ATENDER MUITOS CLIENTES POR DIA.')
      )
    ).includes('caixa-alta')
  );
});

test('páginas: mais de duas é para corrigir; pouco mais de uma é sugestão', () => {
  assert.ok(ids(docVendedor(), { paginas: 2.4 }).includes('paginas-demais'));
  assert.ok(ids(docVendedor(), { paginas: 1.08 }).includes('pagina-quase'));
  const uma = ids(docVendedor(), { paginas: 1 });
  assert.equal(uma.includes('paginas-demais') || uma.includes('pagina-quase'), false);
});

test('modelo para quem tem experiência usado sem experiência', () => {
  const d = com(c => (c.experiencias = []));
  d.modelo = 'executivo';
  assert.ok(ids(d).includes('modelo-sem-experiencia'));
  d.modelo = 'primeiro-emprego';
  assert.equal(ids(d).includes('modelo-sem-experiencia'), false);
});

test('currículo vazio aponta o essencial e não quebra', () => {
  const lista = ids(novoDocumento());
  for (const id of ['nome-faltando', 'telefone-faltando', 'email-faltando']) assert.ok(lista.includes(id), id);
});

test('limites do verificador: o último valor aceito não avisa, o seguinte avisa', () => {
  const experiencia = (inicio, fim) => ({ cargo: 'Caixa', empresa: 'Mercado', inicio, fim, descricao: 'Atendi 30' });
  const nomes = n => Array.from({ length: n }, (_, i) => `Item ${i + 1}`);
  const casos = [
    ['resumo-curto', c => (c.resumo = 'a'.repeat(80)), c => (c.resumo = 'a'.repeat(79))],
    ['resumo-longo', c => (c.resumo = 'a'.repeat(700)), c => (c.resumo = 'a'.repeat(701))],
    ['habilidades-demais', c => (c.habilidades = nomes(14)), c => (c.habilidades = nomes(15))],
    [
      'cursos-demais',
      c => (c.cursos = nomes(8).map(nome => ({ nome, instituicao: '', ano: '2020', carga: '' }))),
      c => (c.cursos = nomes(9).map(nome => ({ nome, instituicao: '', ano: '2020', carga: '' }))),
    ],
    [
      'intervalo',
      c => (c.experiencias = [experiencia('12/2021', '06/2022'), experiencia('01/2020', '12/2020')]),
      c => (c.experiencias = [experiencia('01/2022', '06/2022'), experiencia('01/2020', '12/2020')]),
    ],
  ];
  for (const [id, aceito, excedido] of casos) {
    assert.ok(!ids(com(aceito)).includes(id), `${id}: dentro do limite`);
    assert.ok(ids(com(excedido)).includes(id), `${id}: fora do limite`);
  }
});
