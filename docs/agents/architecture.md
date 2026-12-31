# Arquitetura

Quatro partes, com um sentido só de dependência:

```
conteudo/  ->  scripts/lib (validar, montar)  ->  scripts/build.mjs  ->  dist/
                                                                          |
src/js (navegador)  <-  roda sobre o HTML gerado e lê os exemplos em JSON <+
```

O validador do conteúdo usa os mesmos `modelo.js` e `verificador.js` do navegador: um exemplo que o editor criticaria não
passa no build. As páginas também importam dali o que mostram: `render.js` (exemplos prontos), `modelo.js` (lista de modelos)
e `carta.js` (situações). O sentido é um só: `scripts/` importa de `src/js/`, nunca o contrário.

## Geração (`scripts/`)

| Arquivo | Papel |
| --- | --- |
| `build.mjs` | ordem das etapas e gravação dos arquivos; nenhuma regra de conteúdo |
| `lib/conteudo.mjs` | leitura de `conteudo/` |
| `lib/validacao*.mjs`, `lib/regras.mjs` | profissão, exemplo e artigo; `regras.mjs` tem as checagens básicas |
| `lib/config.mjs`, `lib/seguranca.mjs` | formato do `site.config.json`; CSP, `_headers`, `security.txt` |
| `lib/layout.mjs` | página inteira; `criarSite` junta a configuração com as peças abaixo |
| `lib/moldura.mjs`, `lib/blocos.mjs`, `lib/dados-estruturados.mjs` | cabeçalho e rodapé; perguntas, fontes e monetização; JSON-LD |
| `lib/modulos.mjs` | quais módulos de `src/js/` cada página pré-carrega |
| `lib/paginas.mjs`, `lib/paginas/*.mjs` | reúne as famílias; uma família por arquivo |

Página é função que devolve `{ caminho, html, ... }`; quem escreve em disco é só o build. Por isso os testes montam as
páginas em memória. Página nova: função na família certa e uma linha em `montarPaginas` (`build.mjs`). O build recusa dois
endereços iguais, e o `check` recusa título ou descrição repetidos.

## Navegador (`src/js/`)

| Módulo | Papel |
| --- | --- |
| `modelo.js` | formato do currículo, modelos, cores e normalização. Não importa ninguém |
| `armazenamento.js` | documentos guardados, exportar e importar |
| `render.js`, `render-partes.js` | currículo em HTML, para a prévia, o PDF e as páginas de exemplo |
| `docx.js`, `docx-moldes.js`, `zip.js` | arquivo do Word, carregado só quando a pessoa baixa |
| `verificador.js` e `verificador-*.js` | avisos sobre o texto, uma regra por função |
| `carta.js`, `ferramentas.js` | textos de carta e mensagem; tela das duas páginas |
| `site.js`, `privacidade.js` | scripts clássicos de todas as páginas: menu e copiar; consentimento e apagar dados |
| `inicio.js` | script clássico que só entra com anúncios ligados: reserva o espaço deles |

O editor é um conjunto de arquivos em torno de uma sessão, o objeto `ed` criado por `criarEditor()`:

| Arquivo | Papel |
| --- | --- |
| `editor.js` | abre a sessão e liga as partes |
| `editor-nucleo.js` | sessão, salvar, avisos e confirmação |
| `editor-campos.js`, `editor-html.js`, `editor-formulario.js` | definição dos campos; HTML do formulário; leitura e edição |
| `editor-previa.js`, `editor-aparencia.js` | folha, escala e avisos; modelo, cor e foto |
| `editor-documentos.js`, `editor-exemplos.js`, `editor-baixar.js` | vários currículos e importação; exemplos por profissão; PDF, Word e arquivo |
| `editor-tela.js` | redesenha tudo ao trocar de documento |
| `editor-acoes.js` | tabela `data-acao` do HTML -> função |

Sentido das importações: `editor-acoes` -> partes -> `editor-tela` -> `editor-formulario`/`editor-aparencia` ->
`editor-previa` -> `editor-nucleo`. Botão novo: `data-acao="nome"` no HTML e uma linha na tabela, sem `addEventListener`.
Regra que não precisa de tela vai para `modelo.js`, `verificador-*.js` ou `carta.js`, com teste direto no Node.

## Cuidados do build

- O build acrescenta `?v=<versão>` aos imports com uma expressão regular que só aceita `from './nome.js'`. **Não use
  subpasta em `src/js/` nem `import './x.js'` sem `from`** sem mudar `escreverRecursos` em `build.mjs`. O `import()` do
  Word monta o próprio endereço com `ed.versao`; se um dos dois ficar sem versão, o navegador carrega o módulo duas vezes.
- A versão é o hash dos arquivos-fonte. Ao comparar dois `dist/`, troque a versão por um valor fixo antes.
- Sem empacotador, cada `import` é uma requisição, e o navegador só descobre a próxima ao ler a anterior. A página declara
  todos com `modulepreload`. Mesmo assim, prefira poucos módulos com papel claro a muitos arquivos pequenos.

## Referências

- [Node.js: test runner](https://nodejs.org/docs/latest-v22.x/api/test.html): um processo por arquivo, padrão entre aspas
- [c8](https://github.com/bcoe/c8): `all` conta também arquivo que nenhum teste carregou
- [ESLint: arquivos de configuração](https://eslint.org/docs/latest/use/configure/configuration-files): `defineConfig` e `globalIgnores`
- [GitHub Actions: uso seguro](https://docs.github.com/en/actions/reference/security/secure-use): SHA completo e permissão mínima
- [web.dev: CSP estrita](https://web.dev/articles/strict-csp) e [módulos e pré-carregamento](https://web.dev/articles/modulepreload)
- [web.dev: melhorias de Core Web Vitals](https://web.dev/articles/top-cwv) e [foco e acessibilidade](https://web.dev/learn/accessibility/focus)
