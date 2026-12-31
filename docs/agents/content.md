# Conteúdo

O formato de cada arquivo está no `README.md`, seção "Conteúdo: como ampliar". Aqui, o que costuma dar errado.

- **Profissão** (`conteudo/profissoes/<slug>.json`): copie uma parecida. Todos os campos do currículo de exemplo aparecem,
  mesmo vazios. Objetivos, resumos, realizações e `intro` não podem repetir os de outra profissão.
- **Exemplo:** pessoa e empresa inventadas, telefone `(DD) 9XXXX-0000`, e-mail `@exemplo.com`, empresa com "(empresa
  fictícia)". Precisa passar limpo no verificador do site e caber em uma página A4, o que só o `npm run e2e` mede.
- **Lei, norma ou conselho profissional:** cite em `fontes`, com a data da consulta, e confira o texto no site oficial. O que
  já foi conferido e o que ficou em dúvida está em `NOTAS.md`.
- **Guias e situações** (Markdown): pelo menos 450 palavras e 3 subtítulos `##`. HTML é recusado. Link interno parte da raiz,
  sem o basePath: `/guias/foto-no-curriculo/`.
- **Modelo de currículo:** lista em `src/js/modelo.js`, montagem em `src/js/render.js`, visual em `src/css/curriculo.css` e
  texto em `conteudo/modelos.json`. Confira também o PDF.
- **Data:** ao rever um texto, atualize `atualizadoEm`. Ela aparece na página; o sitemap usa a data do build.
- **Promessa:** o site não garante emprego nem inventa número. Sem depoimentos ou selos.

Depois de editar: `npm run validar && npm test && npm run build && npm run check`.
