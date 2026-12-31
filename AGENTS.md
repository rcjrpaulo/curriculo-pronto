# AGENTS.md: Currículo Pronto

Guia para agentes de código e para quem vai mexer no projeto. `CLAUDE.md` é um link para este arquivo.

## Contexto do projeto

Gerador de currículo gratuito que roda todo no navegador, com páginas de apoio por profissão. Site estático em JavaScript
puro: um script em Node lê `conteudo/`, valida e escreve o HTML em `dist/`, que o GitHub Pages publica. Não há servidor,
banco nem cadastro.

O currículo de quem usa existe só no `localStorage` daquele aparelho. Não há cópia: um erro ao ler ou gravar apaga o
trabalho da pessoa.

## Onde está cada coisa

| Arquivo | Quando ler |
| --- | --- |
| `docs/agents/architecture.md` | antes de criar arquivo, mover código ou mudar quem importa quem |
| `docs/agents/testing.md` | antes de escrever ou rodar testes |
| `docs/agents/content.md` | antes de mexer em profissões, guias, situações ou modelos |
| `NOTAS.md` | decisões, fontes legais e pendências |
| `README.md` | configuração, publicação e formato completo do conteúdo |
| `docs/agents/skills/*.md` | guias de planejar, implementar, testar, revisar e simplificar (`/plan`, `/implement`, `/test`, `/review`, `/simplify`) |

## Restrições absolutas

1. **Não mude as chaves `curriculo-pronto:` nem o formato do que é gravado** (`curriculos:v1`, `profissao`, `carta:v1`,
   `mensagem:v1`, `consentimento`). O formato está em `normalizarEstado` e `normalizarCurriculo`. O `.json` exportado segue o mesmo.
2. **Todo dado de fora é validado antes de usar** (`localStorage`, arquivo importado, URL) e todo texto passa por `esc()`
   antes de virar HTML.
3. **"Apagar" só remove chaves do site.** Nunca `localStorage.clear()`: a origem é dividida com outros sites da conta.
4. **PDF e Word não mudam por acidente.** Texto na ordem de leitura, sem `position`, `transform` ou texto em imagem.
5. **Nada de script, estilo ou evento embutido no HTML.** A CSP bloqueia e o `npm run check` reprova.
6. **Nenhuma requisição a terceiros sem consentimento.** Script do Google só é carregado em `src/js/privacidade.js`.
7. **Nenhuma dependência em `dependencies`.** Há teste.
8. **Pessoas e empresas dos exemplos são fictícias e marcadas como tal.** E-mail só `@exemplo.com`.
9. **URLs publicadas não mudam** (`/curriculo-de-<slug>/`, `/guias/<slug>/`): estão no Google e no sitemap.
10. **Nada de segredo, e-mail pessoal ou caminho da sua máquina** em arquivo versionado.

## Stack

Node 22 (`.nvmrc`), módulos ES nativos no Node e no navegador, sem empacotador. Testes com `node:test`, `jsdom` e `c8`;
ponta a ponta com `puppeteer-core` no Chrome instalado. ESLint, Prettier, Husky e lint-staged.

## Estrutura de pastas

```
conteudo/              profissões, áreas, situações, guias, textos das páginas e dos modelos
src/js/                código do navegador (uma pasta só, sem subpastas: ver architecture.md)
src/css/               site, editor, ferramentas e currículo (tela e impressão)
src/estatico/          ícones e imagem de compartilhamento
scripts/build.mjs      gera dist/; os outros scripts são os comandos do package.json
scripts/lib/           leitura do conteúdo, validação, moldura, Markdown, segurança
scripts/lib/paginas/   um arquivo por família de páginas
testes/                node --test; _tela.mjs é o navegador de mentira
```

## Comandos

```
npm ci --ignore-scripts   # instala; depois "npm run prepare" liga os hooks
npm run lint              # ESLint (lint:fix corrige)
npm run format:check      # Prettier (format corrige)
npm run validar           # conteúdo
npm test                  # testes
npm run coverage          # testes com mínimo de 99% em linhas, funções e ramos
npm run build             # gera dist/
npm run check             # links, SEO básico e segurança do que foi gerado
npm run e2e               # navegador de verdade; precisa do build e da porta 8103 livre
```

## Lint, formatação e hooks

- Limites: 400 linhas por arquivo, 80 por função, complexidade 15. Testes e e2e ficam fora do limite de tamanho.
- `eslint-disable` só na linha e com o motivo depois de `--`.
- `src/js/` só aceita sintaxe até ES2021: o arquivo chega ao celular como foi escrito. `inicio.js`, `site.js` e
  `privacidade.js` são scripts clássicos em ES5, porque rodam em todas as páginas.
- O Prettier não toca em `conteudo/`, `docs/`, `src/estatico/`, Markdown nem HTML.
- `commit-msg` exige Conventional Commits; `pre-commit` passa ESLint e Prettier no que mudou; `pre-push` roda lint e cobertura.

## Git e publicação

- Push na `main` publica o site (`.github/workflows/deploy.yml`). Trabalhe em branch; `ci.yml` confere o pull request.
- Mensagens em português: `fix(editor): mantém o foco ao mover uma experiência`.
- `dist/`, `coverage/` e `capturas/` nunca são versionados.
- A formatação automática fica em commit próprio, listado em `.git-blame-ignore-revs`.

## Segurança

- Toda página leva CSP com `default-src 'self'`. Domínio do Google só entra quando o serviço está ligado (`diretivasCsp`).
- `emailContato` vazio impede ligar anúncios ou estatísticas: a política de privacidade precisa de um canal.
- A Política de Privacidade é montada pela configuração. Mudou o que o site guarda ou envia: mude o texto junto.
- Actions são oficiais e fixadas pelo SHA; cada job declara só a permissão que usa.

## Definition of Done

- [ ] `lint`, `format:check`, `validar`, `coverage`, `build` e `check` passam
- [ ] Mudou tela, CSS ou código do navegador: `npm run e2e` passa e a página foi aberta
- [ ] Mudou `scripts/lib/`: o `dist/` de antes e o de depois foram comparados, e cada diferença tem explicação
- [ ] Comportamento novo tem teste que falha sem ele
- [ ] `README.md` e `docs/agents/` acompanham a mudança
