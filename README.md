# Currículo Pronto

[![Publicação](https://github.com/rcjrpaulo/curriculo-pronto/actions/workflows/deploy.yml/badge.svg)](https://github.com/rcjrpaulo/curriculo-pronto/actions/workflows/deploy.yml)

**Acesse o site: [rcjrpaulo.github.io/curriculo-pronto](https://rcjrpaulo.github.io/curriculo-pronto/)**

Gerador de currículo brasileiro, gratuito de verdade: a pessoa preenche, escolhe um dos 6 modelos e baixa em PDF ou Word sem cadastro e sem pagar. Tudo roda no navegador. O currículo, a foto e os rascunhos ficam só no aparelho de quem usa (localStorage); o site não tem servidor, banco de dados nem login.

Além do editor, o site traz conteúdo de apoio: 100 páginas "Currículo de <profissão>" com exemplo completo, 10 páginas por situação (primeiro emprego, jovem aprendiz, PCD etc.), 11 guias, páginas de objetivos, resumos e habilidades, um gerador de carta de apresentação e um gerador de mensagem para enviar o currículo por e-mail ou WhatsApp.

É um site 100% estático, gerado por `npm run build` na pasta `dist/`.

## Exemplos

Toque em um print para abrir a página no site.

[![Página inicial](docs/screenshots/home.png)](https://rcjrpaulo.github.io/curriculo-pronto/)

| [Editor com exemplo aberto (dados fictícios)](https://rcjrpaulo.github.io/curriculo-pronto/criar-curriculo/) | [Os 6 modelos](https://rcjrpaulo.github.io/curriculo-pronto/modelos-de-curriculo/) | [Currículo por profissão](https://rcjrpaulo.github.io/curriculo-pronto/curriculo-de-cabeleireiro/) |
| :---: | :---: | :---: |
| <a href="https://rcjrpaulo.github.io/curriculo-pronto/criar-curriculo/"><img src="docs/screenshots/editor.png" alt="Editor com exemplo aberto (dados fictícios)" height="360"></a> | <a href="https://rcjrpaulo.github.io/curriculo-pronto/modelos-de-curriculo/"><img src="docs/screenshots/templates.png" alt="Os 6 modelos" height="360"></a> | <a href="https://rcjrpaulo.github.io/curriculo-pronto/curriculo-de-cabeleireiro/"><img src="docs/screenshots/occupation.png" alt="Currículo por profissão" height="360"></a> |

## Por dentro

JavaScript puro com módulos ES, sem framework e sem dependência de execução. Um script em Node gera todas as páginas.

- **Seus dados ficam com você:** nenhum dado digitado sai do aparelho, e um teste no navegador falha se alguma requisição sair do site.
- **PDF e Word sem biblioteca:** o PDF sai da impressão do navegador, com texto selecionável; o `.docx` é montado e compactado por código próprio.
- **Um só formato:** editor, páginas de exemplo e validador usam o mesmo modelo de currículo e o mesmo verificador. Exemplo que o editor criticaria não é publicado.
- **Entrada não confiável:** o que vem do `localStorage`, de arquivo importado ou da URL é validado e escapado antes de aparecer na tela.
- **Testes em três níveis:** `node:test`, telas em `jsdom` e Chrome de verdade, com cobertura mínima de 99% exigida para publicar.

As decisões e a divisão do código estão em [docs/agents/architecture.md](docs/agents/architecture.md).

## Como rodar

Precisa de Node 22.22.1 ou mais novo. Para as capturas de tela e o teste de ponta a ponta, precisa também do Google Chrome instalado (não baixamos navegador).

```bash
npm ci            # instala as dependências de desenvolvimento e liga os hooks do Git
npm run build     # valida o conteúdo e gera dist/
npm run serve     # serve dist/ em http://localhost:8103/curriculo-pronto/ (PORT=xxxx muda a porta)
```

Outros comandos:

| Comando | O que faz |
| --- | --- |
| `npm test` | Testes de unidade e de segurança (`node --test`). |
| `npm run coverage` | Os mesmos testes, medindo a cobertura: falha abaixo de 99% de linhas, funções e ramos. |
| `npm run validate` | Valida todo o conteúdo de `content/` sem gerar o site. |
| `npm run check` | Confere `dist/`: links internos e âncoras, recursos, basePath, título e descrição únicos, canonical, Open Graph, CSP em todas as páginas, nenhum script/estilo embutido, `rel` dos links externos, sitemap. |
| `npm run e2e` | Sobe o próprio servidor e usa o site no Chrome: preenche um currículo no celular, troca de modelo, recarrega, gera PDF e Word, importa arquivo malicioso, mede se os exemplos cabem em uma página e **falha se alguma requisição sair da origem do site**. Rode depois de `npm run build`. |
| `npm run screenshots` | Capturas de tela (celular 390x844 e desktop 1280x900) em `screenshots/`. Precisa do `npm run serve` em outro terminal. |
| `npm run images` | Gera de novo os ícones e a imagem de compartilhamento em `src/static/`. |

Variáveis úteis: `CHROME_PATH` (caminho do Chrome), `PORT`, `CP_TMP` (pasta temporária dos testes), `CP_NO_SANDBOX=1` (Chrome em contêiner).

## Estrutura

```
site.config.json        configuração do site (ver abaixo)
content/                todo o texto do site (JSON e Markdown)
src/js, src/css         código do navegador, sem framework e sem biblioteca de terceiros
src/static              ícones e imagem de compartilhamento
scripts/build.mjs       gerador do site; scripts/lib/ tem o layout, a validação e a CSP;
                        scripts/lib/pages/ tem uma família de páginas por arquivo
tests/                  testes com node --test
docs/agents/            arquitetura, testes e conteúdo, para quem vai mexer no código
.github/                verificação de pull request, publicação e Dependabot
```

## Desenvolvimento

```bash
npm run lint           # ESLint; "npm run lint:fix" corrige o que der
npm run format         # Prettier; "npm run format:check" só confere
```

As mensagens de commit seguem o Conventional Commits. As regras do projeto, para pessoas e para agentes de código, estão no [AGENTS.md](AGENTS.md). Para o `git blame` pular a formatação automática: `git config blame.ignoreRevsFile .git-blame-ignore-revs`.

## Como publicar (GitHub Pages)

1. Crie o repositório `curriculo-pronto` na conta e envie a branch `main`.
2. No repositório: Settings > Pages > Build and deployment > Source: **GitHub Actions**.
3. A cada push na `main` (ou em "Run workflow"), o workflow `.github/workflows/deploy.yml` instala com `npm ci`, roda `npm audit`, o lint e a conferência de formatação, valida o conteúdo, roda os testes, gera o site, roda o `npm run check` e publica.

O site sai em `https://<usuario>.github.io/curriculo-pronto/`. Se o usuário ou o nome do repositório forem outros, ajuste `baseUrl` e `basePath` em `site.config.json`.

Antes de cada push, rode na sua máquina: `npm test && npm run build && npm run check && npm run e2e`.

## Configuração e monetização (`site.config.json`)

Tudo vem desligado. Cada campo liga uma coisa:

| Campo | Para que serve |
| --- | --- |
| `name` | Nome do site. |
| `baseUrl` | Endereço completo, sem barra no fim. Usado em canonical, sitemap e Open Graph. |
| `basePath` | Caminho em que o site é servido (`/curriculo-pronto`). Com domínio próprio, deixe `""`. |
| `contactEmail` | E-mail de contato e canal do controlador na Política de Privacidade. Com ele preenchido, a página de contato mostra o e-mail e o build gera `/.well-known/security.txt`. **Obrigatório antes de ligar anúncios ou estatísticas** (o build para com erro se faltar). Use um e-mail criado para o site, não o pessoal. |
| `adsenseClient` | Código do AdSense (`ca-pub-...`). Com ele, aparecem os espaços `.ad-slot`, a faixa de consentimento e o `ads.txt`, e os domínios do Google entram na CSP. O script do AdSense só carrega depois que a pessoa aceita anúncios. Os anúncios são sempre não personalizados. |
| `ga4Id` | Código do Google Analytics 4 (`G-...`). Só carrega depois que a pessoa aceita estatísticas. |
| `affiliates` | Objeto com indicações: `{ "chave": { "label": "Curso X", "url": "https://...", "description": "opcional" } }`. Aparecem em uma caixa rotulada "link de afiliado", com `rel="sponsored"`. |
| `pixKey` | Chave Pix. Com ela, aparece a caixa "Apoie o projeto". |

Sem `adsenseClient` e sem `ga4Id`, o site não carrega nada de terceiros e não mostra faixa de consentimento (não há o que consentir).

Avisos sobre o AdSense: o arquivo `ads.txt` só é lido na raiz do domínio, então em `usuario.github.io/curriculo-pronto/` ele não vale; para anúncios, use domínio próprio. Depois de ligar, teste a CSP com anúncios de verdade (veja NOTES.md).

## Domínio próprio

1. Em `site.config.json`: `baseUrl` = `https://seudominio.com.br` e `basePath` = `""`.
2. Crie o arquivo `src/static/CNAME` com o domínio (uma linha) e configure o DNS conforme a documentação do GitHub Pages.
3. Rode `npm run build && npm run check && npm run e2e`.

Com domínio próprio, o armazenamento do navegador deixa de ser dividido com outros sites publicados em `usuario.github.io` (veja "Segurança e privacidade"), e o `ads.txt` passa a valer. Se for hospedar em Cloudflare Pages ou Netlify, o arquivo `dist/_headers` já entrega os cabeçalhos de segurança (CSP, HSTS, X-Frame-Options etc.).

## Conteúdo: como ampliar

Todo conteúdo novo passa pelo validador (`npm run validate`, que também roda no build). Se algo estiver fora do formato, ele diz o arquivo, o campo e o motivo. As chaves são em inglês; o texto é em português, porque é o que o visitante lê.

### Profissões: `content/occupations/<slug>.json`

Um arquivo por profissão. O nome do arquivo é o `slug` e a página sai em `/curriculo-de-<slug>/`. Para criar uma profissão nova, copie `content/occupations/vendedor.json` e troque o conteúdo. Campos (todos obrigatórios, salvo indicação):

| Campo | Tipo e limites |
| --- | --- |
| `slug` | minúsculas, números e hífen, sem acento; igual ao nome do arquivo. |
| `occupation` | nome para o título, 3 a 60 caracteres ("Vendedor"). |
| `area` | um `slug` de `content/areas.json`. |
| `description` | meta description, 110 a 165 caracteres. |
| `intro` | parágrafo de abertura, 250 a 750 caracteres. |
| `recruiter` | o que o recrutador procura: 4 a 7 itens de 40 a 240 caracteres. |
| `objectives` | 3 a 5 objetivos prontos, 50 a 260 caracteres cada. |
| `summaries` | 1 a 3 resumos profissionais, 200 a 650 caracteres. |
| `technicalSkills` | 8 a 14 itens, 3 a 70 caracteres. |
| `softSkills` | 5 a 9 itens, 3 a 60 caracteres. |
| `verbs` | 8 a 14 verbos de ação, 3 a 30 caracteres. |
| `achievements` | 4 a 7 frases de realização, 50 a 240 caracteres. |
| `mistakes` | 4 a 7 erros comuns, 50 a 260 caracteres. |
| `questions` | 2 a 5 objetos `{ "question": "Pergunta?", "answer": "Resposta" }` (question: 15 a 140, termina com "?"; answer: 80 a 650). Viram FAQ e JSON-LD. |
| `related` | 2 a 5 slugs de outras profissões que existem. |
| `example` | `{ "template", "color", "resume" }`, descrito abaixo. |
| `synonyms` (opcional) | 1 a 6 nomes alternativos do cargo. |
| `sources` (opcional) | lista de `{ "title", "url" (https), "accessedOn": "AAAA-MM-DD" }`. Obrigatório na prática sempre que o texto citar lei, norma ou conselho profissional. |

`example.template` é um de `classico`, `moderno`, `compacto`, `primeiro-emprego`, `executivo`, `criativo`; `example.color` é `#rrggbb` (as do editor: `#2b3440 #1f4e79 #1f6f54 #7a2e3b #4b3f8f #a4502b #17616e`).

`example.resume` usa exatamente o formato do editor (`emptyResume()` em `src/js/model.js`), com todos os campos presentes e nesta ordem, mesmo vazios:

```json
{
  "personal": { "name": "", "jobTitle": "", "phone": "", "email": "", "city": "", "linkedin": "", "site": "", "age": "" },
  "objective": "",
  "summary": "",
  "experiences": [{ "jobTitle": "", "company": "", "location": "", "start": "MM/AAAA", "end": "MM/AAAA", "current": false, "description": "uma realização por linha" }],
  "education": [{ "course": "", "institution": "", "start": "", "end": "AAAA", "status": "Concluído", "detail": "" }],
  "courses": [{ "name": "", "institution": "", "year": "", "hours": "" }],
  "languages": [{ "language": "", "level": "Intermediário" }],
  "skills": ["de 6 a 12 itens"],
  "additional": "uma informação por linha"
}
```

Regras do exemplo (o validador confere quase todas; a marca de empresa fictícia depende de quem escreve, e o tamanho na página é medido pelo e2e):

- Pessoa e empresas fictícias e marcadas como tal: telefone no formato `(DD) 9XXXX-0000`, e-mail terminado em `@exemplo.com`, LinkedIn vazio ou `linkedin.com/in/nome-exemplo`, empresas com "(empresa fictícia)" ou equivalente no nome. O nome da pessoa não pode repetir o de outro exemplo.
- `status`: `Concluído`, `Cursando`, `Incompleto` ou `Trancado`. `level`: `Básico`, `Intermediário`, `Avançado`, `Fluente` ou `Nativo`. Se `current` é `true`, `end` fica vazio.
- O exemplo tem de passar limpo no verificador do próprio site (sem itens "corrigir" nem "melhorar", salvo os tolerados).
- Nada de HTML, "lorem ipsum" ou marcações de pendência nos textos. Objetivos, resumos, realizações e `intro` não podem repetir os de outra profissão.
- O exemplo deve caber em **uma página A4** no modelo escolhido. Isso é medido no navegador pelo `npm run e2e` (passo "the occupation examples fit on 1 A4 page"). Referência que cabe: 2 experiências com 3 ou 4 linhas cada, 2 formações, 2 cursos, 8 ou 9 habilidades e 1 ou 2 linhas de informações adicionais.

As páginas de objetivos, resumos e habilidades por área e os exemplos de um toque do editor são montados a partir desses mesmos arquivos; não há mais nada a atualizar.

### Áreas: `content/areas.json`

Lista de `{ "slug", "name", "shortName", "intro" }`. Cada área precisa ter ao menos uma profissão. Geram as páginas `/objetivo-para-curriculo/<area>/`.

### Guias, situações e páginas: Markdown com cabeçalho JSON

`content/guides/<slug>.md` sai em `/guias/<slug>/`; `content/situations/<slug>.md` sai em `/<slug>/`; `content/pages/<slug>.md` são os textos das páginas de apoio (modelos, objetivos, geradores etc.) e têm slugs fixos.

O arquivo começa com um bloco JSON entre duas linhas `---`:

```
---
{
  "title": "de 20 a 90 caracteres",
  "shortTitle": "nome para menus e migalhas",
  "description": "meta description, 110 a 165 caracteres",
  "summary": "frase de abertura da página",
  "updatedAt": "AAAA-MM-DD",
  "order": 1,
  "example": "slug de profissão cujo exemplo aparece na página (opcional)",
  "template": "modelo em que o exemplo aparece (opcional)",
  "questions": [{ "question": "Pergunta?", "answer": "Resposta com pelo menos 60 caracteres." }],
  "sources": [{ "title": "Lei nº ...", "url": "https://...", "accessedOn": "AAAA-MM-DD" }]
}
---
## Primeiro subtítulo
Texto...
```

Guias e situações precisam de pelo menos 450 palavras e 3 subtítulos `##`. O Markdown aceito é pequeno de propósito: `##` e `###`, parágrafos, listas com `-` ou `1.`, citação com `>`, tabelas, `**negrito**`, `*itálico*`, `[texto](destino)` e os blocos `:::exemplo Título`, `:::bom`, `:::ruim` e `:::nota`, fechados por `:::`. Links internos são escritos a partir da raiz (`/guias/foto-no-curriculo/`); o build acrescenta o basePath. Links externos só com `http(s)://`. HTML dentro do Markdown é mostrado como texto.

### Modelos de currículo

Os 6 modelos são definidos em três lugares: a lista `TEMPLATES` em `src/js/model.js`, a montagem em `src/js/render.js` (blocos em `render-parts.js`) e o visual em `src/css/resume.css`. O texto de cada um nas páginas está em `content/templates.json`. Regras que mantêm o PDF legível por sistemas de triagem: o texto fica na ordem de leitura no HTML, sem `position`, `transform` ou texto em imagem, e o espaçamento entre letras dos títulos não passa de 0,08em (acima disso o leitor de PDF separa as letras).

## Segurança e privacidade

- **Sem backend**: nenhum dado digitado sai do aparelho. Com a configuração padrão, o site não faz nenhuma requisição a terceiros (o `npm run e2e` falha se fizer).
- **CSP restritiva** em todas as páginas, por `<meta>`: `default-src 'self'`, sem script nem estilo embutidos, `object-src 'none'`. Os domínios do Google só entram quando `adsenseClient` ou `ga4Id` estão preenchidos. Regra para quem for mexer no código: nada de `<script>` ou `style=""` no HTML, nada de `onclick=""`; JavaScript só em arquivo.
- **Dados não confiáveis**: o que vem do localStorage, de arquivo `.json` importado ou de parâmetro de URL é validado (tipo, tamanho, lista de valores permitidos) antes de usar, e todo texto passa pelo escapador único `esc()` de `src/js/render-parts.js` antes de virar HTML.
- **Origem compartilhada no GitHub Pages**: em `usuario.github.io/<repo>`, todos os sites da mesma conta dividem o mesmo localStorage. Por isso todas as chaves usam o prefixo `curriculo-pronto:`, o "apagar" remove só essas chaves e o site não registra service worker. Domínio próprio elimina essa limitação.
- **Dados da primeira versão**: até o código passar para o inglês, as chaves e os campos guardados eram em português. `src/js/legacy-data.js` converte tudo na primeira visita, e os arquivos exportados antes continuam podendo ser importados.
- **Consentimento**: com anúncios ou estatísticas ligados, nada do Google carrega antes do aceite (Consent Mode v2, tudo negado por padrão); a escolha pode ser mudada no link "Preferências de privacidade" do rodapé.
- **Para relatar um problema de segurança**: use o e-mail de contato do site (com `contactEmail` preenchido, ele também aparece em `/.well-known/security.txt`).

## Manutenção

- **Leis e regras citadas**: as páginas com base legal trazem a lista de fontes e a data da consulta (30/12/2026). Revise ao menos uma vez por ano e sempre que houver mudança. Pendência conhecida: o Estatuto do Aprendiz (PL 6.461/2019) aguardava sanção nessa data; quando virar lei, atualize `content/situations/curriculo-para-jovem-aprendiz.md` e `content/occupations/jovem-aprendiz.json`. Detalhes em NOTES.md.
- **Datas**: ao revisar um texto, atualize `updatedAt`, que aparece na página. O sitemap usa a data do build.
- **Dependências**: o Dependabot abre atualizações semanais das dependências de testes e das actions. `npm audit` roda no workflow e barra vulnerabilidade alta ou crítica.
- **Antes de publicar qualquer mudança**: `npm test && npm run build && npm run check && npm run e2e`.
- **Novas profissões**: siga "Conteúdo: como ampliar". O site aguenta centenas de arquivos sem mudança no código.

## Licença e autoria

Conteúdo e código próprios do projeto. Os textos são assinados por "Equipe Currículo Pronto". Pessoas e empresas dos exemplos são fictícias.
