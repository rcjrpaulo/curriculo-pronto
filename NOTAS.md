# Notas do projeto

Decisões tomadas, fontes consultadas e o que ficou pendente ou incerto. Data de referência: 30/12/2026.

## Decisões

- **Sem backend, sem banco, sem login (decisão de segurança).** O site é só arquivo estático. Não há servidor para invadir nem base de currículos para vazar; a superfície de ataque é o navegador de quem usa. Nenhuma porta ou serviço foi aberto em servidor nenhum.
- **PDF pela impressão do navegador**, com CSS de página A4. O texto sai selecionável e na ordem de leitura. Nenhuma biblioteca de PDF; a pasta `vendor/` não foi necessária.
- **Word (.docx) feito à mão**: XML mínimo empacotado por um zip próprio, sem compressão. Layout simples de uma coluna, igual para os 6 modelos (o site avisa isso ao baixar). Abre no Word, no LibreOffice e no Google Docs em teoria; conferido aqui só a estrutura do arquivo (zip íntegro e XML com o texto), não a aparência em cada programa.
- **Nada de terceiros por padrão**: fontes do sistema, nenhum CDN, nenhum script externo. O e2e intercepta as requisições e falha se alguma sair da origem.
- **CSP restritiva por `<meta>`** em todas as páginas, sem script nem estilo embutidos. A configuração do site vai em atributos `data-` do `<html>`; cores do currículo são aplicadas por JavaScript (CSSOM), não por `style=""`.
- **Consentimento opt-in** (só existe com AdSense ou GA4 configurados): Consent Mode v2 com tudo negado, caixas separadas e desmarcadas, recusar com o mesmo destaque de aceitar, link permanente no rodapé. **Anúncios sempre não personalizados**, porque o público inclui adolescentes (jovem aprendiz); isso está dito na política.
- **Dados do navegador com prefixo `curriculo-pronto:`** e tratados como entrada não confiável (ver "GitHub Pages" abaixo).
- **Verificador por regras fixas**, sem nota e sem IA. As regras estão em `src/js/verificador-*.js`, reunidas por `verificador.js`.
- **Carta e mensagem por modelos com campos**, sem IA.
- **Conteúdo de profissões em JSON validado**, para outros agentes ampliarem sem tocar no código (formato no README).
- **O e2e não roda no workflow do GitHub**: depende do Chrome e das fontes da máquina (a medição "cabe em uma página" muda com a fonte). Roda localmente antes do push.
- **Autoria**: "Equipe Currículo Pronto". Sem depoimentos, contadores ou selos.

## O que o GitHub Pages não permite configurar

O GitHub Pages não deixa definir cabeçalhos HTTP. Consequências:

- A CSP vai por `<meta http-equiv>`, que não aceita `frame-ancestors`, `report-uri` nem `sandbox`. Não há como impedir, só com meta, que outra página coloque o site dentro de um `<iframe>` (clickjacking). O risco é baixo aqui (não há login nem ação sensível de um clique), mas existe.
- Não dá para enviar `X-Frame-Options`, `X-Content-Type-Options`, `Permissions-Policy` nem `Strict-Transport-Security` próprios. O GitHub Pages serve em HTTPS e redireciona de HTTP quando "Enforce HTTPS" está ligado nas configurações do repositório: confira essa opção ao publicar.
- O build gera `dist/_headers` com tudo isso (CSP com `frame-ancestors 'none'`, HSTS etc.), pronto para Cloudflare Pages ou Netlify. No GitHub Pages esse arquivo é ignorado.
- **Origem compartilhada**: em `usuario.github.io/<repo>`, todos os sites da mesma conta dividem a mesma origem, e portanto o mesmo localStorage. Outro site da conta conseguiria ler ou alterar os currículos guardados. Mitigações aplicadas: prefixo único nas chaves, "apagar" remove só as chaves do site (nunca `clear()`), todo valor lido é validado, nenhum service worker é registrado. **Só domínio próprio resolve de verdade.** A Política de Privacidade explica isso enquanto o site estiver em `github.io`.
- `ads.txt` só vale na raiz do domínio: em `github.io/<repo>` o AdSense não o encontra.

## Fontes consultadas (30/12/2026)

Conferidas por mim nas páginas de situação e nos guias:

- Lei nº 9.029/1995, práticas discriminatórias no acesso ao emprego: https://www.planalto.gov.br/ccivil_03/leis/l9029.htm
- Lei nº 11.788/2008, estágio (arts. 10 a 13): https://www.planalto.gov.br/ccivil_03/_ato2007-2010/2008/lei/l11788.htm
- CLT, arts. 428, 429, 432 e 442-A: https://www.planalto.gov.br/ccivil_03/decreto-lei/del5452compilado.htm
- PL 6.461/2019 (Estatuto do Aprendiz), tramitação no Senado: https://www25.senado.leg.br/web/atividade/materias/-/materia/174061
- Lei nº 8.213/1991, art. 93 (cotas PCD): https://www.planalto.gov.br/ccivil_03/leis/l8213cons.htm
- Lei nº 13.146/2015, arts. 34 a 37: https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2015/lei/l13146.htm
- Lei nº 10.741/2003, art. 27: https://www.planalto.gov.br/ccivil_03/leis/2003/l10.741.htm
- Lei nº 14.611/2023 (igualdade salarial e relatório de transparência): https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2023/lei/l14611.htm
- Lei nº 13.709/2018 (LGPD), base da Política de Privacidade: https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm

Citadas nas páginas de profissão (pesquisadas pelos redatores; cada arquivo traz a lista em `fontes`, e a página mostra): CTB, Lei nº 9.503/1997 (motorista, entregador); Lei nº 12.009/2009 e MP nº 1.360/2026 (entregador); NR-10, NR-11 e NR-35 do MTE (eletricista, estoquista, auxiliar de logística, pedreiro); Lei nº 7.498/1986 (enfermagem); Leis nº 3.820/1960 e 13.021/2014 (farmacêutico); Lei nº 8.234/1991 (nutricionista); Lei nº 6.316/1975 (fisioterapeuta); Leis nº 5.194/1966 e 6.496/1977 (engenheiro civil); Lei nº 14.967/2024 e Decreto nº 13.012/2026 (vigilante, porteiro); RDC Anvisa nº 216/2004 (auxiliar de cozinha); Decreto-Lei nº 9.295/1946 (contador); Lei nº 8.906/1994 (advogado, estagiário de direito); Lei nº 9.394/1996 (professor); Lei nº 4.119/1962 (analista de RH); Manual da Aprendizagem do MTE (jovem aprendiz); Guia prático do cuidador do Ministério da Saúde e notícia da Agência Senado de 04/11/2026 (cuidador de idosos).

## Pendente ou incerto

- **Estatuto do Aprendiz**: o PL 6.461/2019 foi aprovado pelo Congresso e aguardava sanção em 30/12/2026. As páginas de jovem aprendiz descrevem a regra da CLT em vigor e avisam da mudança a caminho. Atualizar quando for sancionado.
- **Pontos que os redatores marcaram como incertos** e que merecem revisão humana antes de divulgar muito as páginas: regra atual do motofrete depois que a MP nº 1.360/2026 perdeu a validade (entregador); uso do termo "CNV" e exigências do Decreto nº 13.012/2026 (vigilante); vocabulário da NR-10, cujo texto novo entra em vigor em 01/06/2027 (eletricista); itens da NR-10 e da NR-11 citados de memória; redação sobre o CREFITO (fisioterapeuta); jornada de teleatendimento (telemarketing); situação do projeto de lei do cuidador de idosos.
- **As fontes das profissões não foram reabertas uma a uma por mim**; conferi o formato e a presença, não cada artigo de lei citado.
- **Foto no currículo**: não encontramos lei federal que proíba ou obrigue; o guia diz isso e cita a Lei nº 9.029/1995. Há projeto de lei sobre o tema; conferir de tempos em tempos.
- **Currículo em inglês**: o editor não traduz os títulos das seções. A página de currículo em inglês diz isso e sugere ajustar os títulos no arquivo Word.
- **CSP com anúncios**: a lista de domínios do Google que entra na CSP quando `adsenseClient`/`ga4Id` são preenchidos foi montada pela documentação, e o e2e só confere que o script é pedido depois do aceite. Não foi testada com anúncios reais; o AdSense costuma exigir `style-src 'unsafe-inline'` (já previsto) e pode pedir domínios novos. Testar ao ligar.
- **Workflow do GitHub**: escrito e revisado, mas nunca executado (o repositório ainda não existe). As actions estão fixadas por commit das versões checkout v7.0.1, setup-node v7.2.0, configure-pages v6.0.0, upload-pages-artifact v5.0.1 e deploy-pages v5.0.1, lidas dos repositórios oficiais em 30/12/2026.
- **Navegadores**: testado só no Chrome (o da máquina). Em Safari/iOS e Firefox o PDF sai pela impressão do próprio navegador; coluna lateral colorida em currículo de duas páginas depende de `box-decoration-break` e de elemento fixo na impressão, que variam entre navegadores. Vale um teste manual no iPhone.
- **Currículo de duas páginas com coluna lateral**: no Moderno, o PDF de duas páginas foi gerado e olhado no Chrome (a coluna colorida continua e a segunda página tem margem no topo). O Criativo usa a mesma técnica, mas o PDF de duas páginas dele não foi olhado.
- **Imagem de compartilhamento**: uma só para o site todo (`og.png`).
- **Tamanho dos exemplos**: os 40 cabem em uma página no Chrome desta máquina (macOS, Arial). Em sistema sem Arial a fonte substituta pode mudar a quebra de linhas.
- **`emailContato` está vazio**: o build avisa. Preencher com um e-mail do site antes de ligar anúncios (o build barra se faltar) e para a política ter canal direto.
