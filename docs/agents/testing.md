# Testes

| Nível | Onde | O que prova |
| --- | --- | --- |
| Regra pura | `modelo`, `armazenamento`, `verificador`, `carta-campos`, `render-arquivos`, `regras` | formato, avisos, textos, HTML do currículo, `.docx` e validadores |
| Conteúdo e geração | `conteudo.test.mjs`, `geracao.test.mjs` | todos os exemplos passam no verificador; build e conferência em pasta temporária |
| Segurança e projeto | `seguranca.test.mjs`, `projeto.test.mjs` | entradas maliciosas, CSP, fluxos do GitHub, dependências |
| Telas | `editor.test.mjs`, `ferramentas.test.mjs`, `site.test.mjs` | scripts de `src/js/` rodando em jsdom sobre a página real |
| Ponta a ponta | `scripts/e2e.mjs` | Chrome de verdade: PDF, Word, celular; falha se alguma requisição sair do site |

`npm test` roda tudo menos o ponta a ponta. Um arquivo só: `node --test testes/modelo.test.mjs`.

As telas são abertas com `abrirPagina` (`testes/_tela.mjs`), que monta a página com o mesmo código do build e troca por
dublês o que o jsdom não tem: `<dialog>`, impressão, canvas e downloads. `configCompleta` liga anúncios e estatísticas de
teste; `armazemBloqueado` imita o navegador que recusa o `localStorage`.

## Convenções

- Nome do teste em português, dizendo o comportamento.
- Compare com valor escrito à mão, nunca com a mesma conta feita pelo código.
- Regra com limite testa os dois lados.
- Mudou o que é gravado: teste abrindo um estado antigo, escrito à mão.
- O e2e mede se cada exemplo cabe em uma página A4. O resultado depende das fontes da máquina, e por isso ele não roda no GitHub.

## Cobertura

Mínimo de 99% em linhas, funções, ramos e instruções (`.c8rc.json`). Ficam de fora só os scripts que dependem do Chrome
ou são rodados à mão. Cobertura não prova teste: estrague a regra e veja falhar.
