// Sobre, Contato, Política de Privacidade, Termos de Uso e 404.
// Os textos mudam conforme o site.config.json (anúncios, métricas, e-mail), para sempre dizerem a verdade.

import { escaparHtml as e } from './markdown.mjs';

export function criarPaginasInstitucionais(site, paginasBase, dataAtualizacao) {
  const { url, cfg, nome } = site;
  const { pagina } = paginasBase;
  const dataBr = dataAtualizacao.split('-').reverse().join('/');
  const repo = /^https:\/\/([a-z0-9-]+)\.github\.io\/([A-Za-z0-9._-]+)\/?$/.exec(cfg.baseUrl || '');
  // Em usuario.github.io/<repo>, todos os sites do mesmo usuário dividem a origem (e o localStorage).
  const origemCompartilhada = Boolean(repo);
  const urlRepo = repo ? `https://github.com/${repo[1]}/${repo[2]}` : '';

  const simples = ({ caminho, titulo, descricao, rotulo, corpo }) =>
    pagina({
      caminho,
      titulo,
      descricao,
      trilha: [[caminho, rotulo]],
      conteudo: `<div class="contem"><header class="cab-pagina"><h1>${e(titulo)}</h1></header><div class="texto">${corpo}</div></div>`,
    });

  function sobre() {
    return simples({
      caminho: '/sobre/',
      titulo: `Sobre o ${nome}`,
      rotulo: 'Sobre',
      descricao: `O que é o ${nome}, por que o download é gratuito de verdade, como o site funciona sem guardar seus dados e como ele se mantém.`,
      corpo: `
<p>O ${e(nome)} é um gerador de currículo que roda inteiro no navegador. Ele nasceu de uma irritação comum: preencher um currículo inteiro em um site e descobrir, só na hora de baixar, que é preciso pagar ou criar uma conta.</p>
<h2>O que prometemos</h2>
<ul>
  <li><strong>Baixar é gratuito.</strong> PDF e Word, quantas vezes você quiser, sem marca d'água. Não existe versão paga.</li>
  <li><strong>Não há cadastro.</strong> O editor abre direto. Não pedimos e-mail, telefone nem senha.</li>
  <li><strong>Seus dados não saem do aparelho.</strong> O currículo é montado e guardado no próprio navegador. O site não tem banco de dados nem servidor que receba currículos, então não há o que vazar, vender ou usar para enviar propaganda.</li>
</ul>
<h2>Como funciona por dentro</h2>
<p>O site é um conjunto de páginas estáticas. O editor é um programa em JavaScript que roda no seu aparelho: ele guarda o que você digita no armazenamento local do navegador e monta o PDF usando a função de imprimir do próprio navegador. Por isso o texto do PDF é texto de verdade, que pode ser selecionado e lido pelos sistemas de triagem das empresas.</p>
<p>O verificador do currículo aplica regras fixas e explicadas na tela. Os geradores de carta e de e-mail são modelos com campos. Nenhuma dessas ferramentas usa inteligência artificial nem envia o seu texto para análise.</p>
<h2>Quem escreve o conteúdo</h2>
<p>Os guias, os exemplos por profissão e as frases prontas são escritos pela Equipe ${e(nome)}. Os currículos de exemplo são fictícios: pessoas, empresas e números foram inventados para servir de referência. Onde citamos leis e regras oficiais, indicamos a fonte e a data da consulta.</p>
<p>Nossas orientações são gerais. Elas ajudam a montar um currículo claro e honesto, mas nenhum site pode garantir entrevista ou contratação.</p>
<h2>Como o site se mantém</h2>
<p>É um projeto independente. ${
        site.temAnuncio
          ? 'As páginas de conteúdo exibem anúncios, sempre identificados como publicidade. O editor não tem anúncio no meio do preenchimento.'
          : 'No momento o site não exibe anúncios. No futuro, as páginas de conteúdo podem exibir publicidade, sempre identificada como tal.'
      } Links de afiliado, quando houver, vêm com o aviso "link de afiliado". Nada disso muda a promessa central: criar e baixar o currículo continua gratuito.</p>
${site.apoio()}
<p><a href="${url('/contato/')}">Fale com a gente</a> se encontrar um erro ou tiver uma sugestão.</p>`,
    });
  }

  function contato() {
    const canais = [];
    if (cfg.emailContato)
      canais.push(`<li>E-mail: <a href="mailto:${e(cfg.emailContato)}">${e(cfg.emailContato)}</a></li>`);
    if (urlRepo)
      canais.push(
        `<li>Página do projeto no GitHub, na aba de <a href="${e(urlRepo)}/issues" rel="noopener noreferrer external">problemas e sugestões</a> (é preciso ter conta no GitHub).</li>`
      );
    return simples({
      caminho: '/contato/',
      titulo: 'Contato',
      rotulo: 'Contato',
      descricao: `Como falar com a Equipe ${nome} para avisar de um erro, sugerir uma profissão ou tirar uma dúvida sobre o site.`,
      corpo: `
<p>Encontrou um erro, tem uma sugestão de profissão ou de guia, ou alguma coisa no editor não funcionou no seu aparelho? Queremos saber.</p>
${canais.length ? `<ul>${canais.join('')}</ul>` : '<p>O canal de contato está sendo configurado. Volte em breve.</p>'}
<h2>Antes de escrever</h2>
<ul>
  <li><strong>Não envie o seu currículo nem documentos.</strong> O site não recebe currículos e não faz intermediação de vagas.</li>
  <li><strong>Não conseguimos recuperar currículos.</strong> Eles ficam guardados só no seu navegador. Se você limpou os dados do navegador ou trocou de aparelho sem exportar o arquivo, não temos cópia.</li>
  <li>Se for um problema no editor, conte qual aparelho e navegador você usa e o que aconteceu.</li>
</ul>
<p>Veja também a <a href="${url('/privacidade/')}">política de privacidade</a> e os <a href="${url('/termos/')}">termos de uso</a>.</p>`,
    });
  }

  function privacidade() {
    const temTerceiros = site.temConsentimento;
    const contatoHtml = cfg.emailContato
      ? `pelo e-mail <a href="mailto:${e(cfg.emailContato)}">${e(cfg.emailContato)}</a>`
      : `pelos canais da <a href="${url('/contato/')}">página de contato</a>`;
    const linhasTerceiros = [];
    if (site.temAnuncio) {
      linhasTerceiros.push(
        `<tr><td>Anúncios (Google AdSense)</td><td>Cookies e identificadores do navegador, endereço IP, páginas visitadas neste site</td><td>Exibir e medir anúncios <strong>não personalizados</strong></td><td>Consentimento (art. 7º, I)</td><td>Google</td></tr>`
      );
    }
    if (site.temGa) {
      linhasTerceiros.push(
        `<tr><td>Estatísticas (Google Analytics 4)</td><td>Cookies de medição, endereço IP abreviado, páginas visitadas, tipo de aparelho e cidade aproximada</td><td>Saber quais páginas são úteis e corrigir problemas</td><td>Consentimento (art. 7º, I)</td><td>Google</td></tr>`
      );
    }
    return simples({
      caminho: '/privacidade/',
      titulo: 'Política de privacidade',
      rotulo: 'Privacidade',
      descricao: `O ${nome} não recebe nem armazena o seu currículo: os dados ficam só no seu navegador. Veja o que é tratado, por quê, seus direitos e como apagar.`,
      corpo: `
<p><em>Atualizada em ${dataBr}.</em></p>
<p>Resumo: <strong>o seu currículo nunca é enviado para nós.</strong> Tudo o que você digita no editor, inclusive a foto, fica guardado apenas no navegador do seu aparelho. O site não tem cadastro, não tem banco de dados e não tem servidor que receba currículos.${
        temTerceiros
          ? ' Serviços de terceiros só são carregados se você autorizar.'
          : ' Com a configuração atual, o site não faz nenhuma conexão com terceiros.'
      }</p>

<h2 id="quem-somos">Quem é o responsável (controlador)</h2>
<p>O responsável pelo tratamento de dados descrito aqui é o mantenedor do site ${e(nome)}, um projeto independente. Para qualquer assunto de privacidade e proteção de dados, fale com o responsável ${contatoHtml}.</p>

<h2 id="o-que-fica-no-aparelho">O que fica só no seu aparelho</h2>
<p>O editor e os geradores de carta e de mensagem usam o armazenamento local do navegador (<em>localStorage</em>) para você não perder o trabalho ao fechar a página. Ficam guardados ali, no seu aparelho:</p>
<ul>
  <li>os currículos que você criou, com todos os campos preenchidos, o modelo e a cor escolhidos;</li>
  <li>a foto, se você adicionar uma (ela é reduzida no próprio navegador e <strong>nunca sai do aparelho</strong>);</li>
  <li>os campos dos geradores de carta de apresentação e de mensagem;</li>
  <li>a última profissão escolhida nas listas de exemplos;</li>
  <li>a sua escolha nas preferências de privacidade, quando houver o que escolher.</li>
</ul>
<p>Esses dados <strong>não são transmitidos pela internet</strong>. Nós não temos acesso a eles, não fazemos nenhum tratamento sobre eles e não conseguimos recuperá-los se forem apagados. Eles ficam no navegador até você apagar.</p>
<p>O site não pede CPF, RG, dados de saúde nem outros dados sensíveis, e recomenda que você não os coloque no currículo. O texto dos campos é livre: o que você escrever continua só com você.</p>

<h2 id="seus-dados">Como apagar os dados deste aparelho</h2>
<p>O botão abaixo apaga tudo o que o site guardou neste navegador: currículos, fotos, rascunhos de carta e de mensagem e preferências. Não dá para desfazer.</p>
<p><button type="button" class="btn btn--claro btn--perigo" data-apagar-dados aria-controls="saida-apagar">Apagar meus dados deste aparelho</button></p>
<p id="saida-apagar" role="status" aria-live="polite"></p>
<p>Outras formas: no editor, em <strong>Meus currículos</strong>, toque em <strong>Apagar tudo deste aparelho</strong>; ou limpe os dados deste site nas configurações do navegador. Em computador compartilhado (lan house, escola, trabalho), apague os dados ao terminar ou use uma janela anônima.</p>

<h2 id="dados-tratados">Dados que são tratados, para quê e com que base legal</h2>
<div class="tabela-rolavel"><table>
<thead><tr><th>Situação</th><th>Dados</th><th>Para quê</th><th>Base legal (LGPD)</th><th>Com quem é compartilhado</th></tr></thead>
<tbody>
<tr><td>Abrir qualquer página</td><td>Dados técnicos de acesso: endereço IP, data e hora, página pedida, tipo de navegador</td><td>Entregar as páginas e proteger o serviço contra abuso</td><td>Legítimo interesse (art. 7º, IX)</td><td>Provedor de hospedagem${repo ? ' (GitHub Pages, da GitHub, Inc., nos Estados Unidos)' : ''}, que mantém esses registros. Não temos acesso a registros que identifiquem visitantes</td></tr>
<tr><td>Escrever para o contato</td><td>O que você enviar: nome, e-mail ou usuário e o texto da mensagem</td><td>Responder à sua mensagem</td><td>Legítimo interesse e atendimento do seu pedido (art. 7º, IX)</td><td>Serviço de e-mail${urlRepo ? ' ou GitHub, conforme o canal que você usar' : ''}</td></tr>
${linhasTerceiros.join('\n')}
</tbody></table></div>
<p>Não vendemos dados, não montamos perfis de visitantes e não enviamos propaganda por e-mail, porque não coletamos e-mails.</p>

<h2 id="terceiros">Cookies, anúncios e estatísticas</h2>
${
  temTerceiros
    ? `<p>Este site pode usar serviços do Google, <strong>somente depois que você autorizar</strong>. Na primeira visita aparece um pedido com as opções de aceitar ou recusar, e você pode escolher cada serviço em separado. Nenhuma opção vem marcada. Se você recusar, nada de terceiros é carregado e o site funciona do mesmo jeito.</p>
<ul>
${site.temAnuncio ? '<li><strong>Anúncios (Google AdSense).</strong> Pedimos ao Google apenas anúncios <strong>não personalizados</strong>, isto é, que não usam o seu histórico de navegação para escolher o que mostrar. Mesmo assim, o Google usa cookies para limitar repetições, medir e evitar fraude. Veja <a href="https://policies.google.com/technologies/partner-sites?hl=pt-BR" rel="noopener noreferrer external">como o Google usa informações de sites parceiros</a>.</li>' : ''}
${site.temGa ? '<li><strong>Estatísticas (Google Analytics 4).</strong> Conta visitas e páginas mais lidas, com o endereço IP abreviado e sem sinais de publicidade. O conteúdo do seu currículo nunca é enviado.</li>' : ''}
</ul>
<p>O Google trata esses dados em servidores fora do Brasil, conforme as políticas dele. Para mudar ou retirar a sua autorização a qualquer momento, use <a href="#seus-dados" data-abrir-preferencias>Preferências de privacidade</a>, que também fica no rodapé de todas as páginas.</p>`
    : `<p>No momento o site <strong>não usa cookies, não exibe anúncios e não usa ferramentas de estatística</strong>. Nenhum recurso é carregado de outros sites: letras, imagens e programas vêm todos do próprio endereço do ${e(nome)}.</p>
<p>Se isso mudar, esta página será atualizada antes, e qualquer serviço de terceiros só será carregado depois de você autorizar, com opções separadas para anúncios e para estatísticas e com a recusa tão fácil quanto o aceite. As <a href="#seus-dados" data-abrir-preferencias>Preferências de privacidade</a> ficam no rodapé de todas as páginas.</p>`
}

<h2 id="prazo">Por quanto tempo</h2>
<ul>
  <li><strong>Dados no seu aparelho:</strong> até você apagar. Não temos cópia.</li>
  <li><strong>Mensagens de contato:</strong> pelo tempo necessário para responder e por até 12 meses depois, para o caso de você voltar ao assunto.</li>
  <li><strong>Registros técnicos da hospedagem:</strong> pelo prazo definido pelo provedor.</li>
  ${temTerceiros ? '<li><strong>Cookies do Google:</strong> pelos prazos definidos pelo Google, ou até você retirar a autorização e limpar os cookies do navegador.</li>' : ''}
</ul>

<h2 id="arquivos">Arquivos que você baixa e botões que abrem outros aplicativos</h2>
<p>O PDF, o arquivo Word e o arquivo .json de cópia de segurança são gerados no seu aparelho e salvos onde você escolher. O arquivo .json contém os dados do currículo em texto simples: guarde-o como guardaria o próprio currículo.</p>
<p>No gerador de mensagens, os botões "Abrir no meu e-mail" e "Abrir no WhatsApp" passam o texto que você escreveu para o aplicativo de e-mail do seu aparelho ou para o WhatsApp. Isso só acontece quando você toca no botão, e a partir daí valem as políticas desses serviços.</p>

<h2 id="direitos">Seus direitos (art. 18 da LGPD)</h2>
<p>A Lei Geral de Proteção de Dados (Lei nº 13.709/2018) garante a você, em relação aos dados pessoais tratados por um controlador:</p>
<ul>
  <li>confirmar se há tratamento e ter acesso aos dados;</li>
  <li>corrigir dados incompletos, inexatos ou desatualizados;</li>
  <li>pedir a anonimização, o bloqueio ou a eliminação de dados desnecessários ou tratados em desacordo com a lei;</li>
  <li>pedir a portabilidade;</li>
  <li>pedir a eliminação dos dados tratados com o seu consentimento;</li>
  <li>saber com quem os dados foram compartilhados;</li>
  <li>ser informado sobre a possibilidade de não consentir e sobre as consequências disso;</li>
  <li>retirar o consentimento a qualquer momento.</li>
</ul>
<p><strong>Como exercer.</strong> Sobre os dados do currículo, o controle já é todo seu: você vê, corrige, exporta (arquivo .json) e apaga direto no navegador, sem depender de nós. Para os demais casos, escreva ${contatoHtml}. Respondemos sem custo.${temTerceiros ? ' O consentimento para anúncios e estatísticas é retirado nas Preferências de privacidade.' : ''}</p>
<p>Se entender que os seus direitos não foram atendidos, você pode apresentar reclamação à <a href="https://www.gov.br/anpd/pt-br" rel="noopener noreferrer external">Autoridade Nacional de Proteção de Dados (ANPD)</a>.</p>

<h2 id="adolescentes">Crianças e adolescentes</h2>
<p>O site pode ser usado por adolescentes que estão montando o primeiro currículo, por exemplo para vagas de jovem aprendiz. Não pedimos nem recebemos dados de crianças ou adolescentes: o que eles digitam fica só no aparelho.${
        site.temAnuncio ? ' Por esse motivo, os anúncios deste site são sempre não personalizados.' : ''
      } Recomendamos que um responsável acompanhe a criação e o envio do currículo para empresas.</p>

<h2 id="seguranca">Segurança</h2>
<p>O site não tem login, banco de dados nem servidor próprio, o que reduz muito o que pode ser atacado. As páginas usam uma política de segurança de conteúdo (CSP) que impede o carregamento de programas de outros sites, e os arquivos que você importa são conferidos antes de serem abertos. Nenhum sistema é infalível: mantenha o navegador atualizado e não instale extensões desconhecidas, porque extensões podem ler o que está na tela.</p>
${
  origemCompartilhada
    ? `<h3 id="endereco-compartilhado">Endereço compartilhado com outros sites</h3>
<p>Este site está publicado em um endereço do GitHub Pages (<code>${e(new URL(cfg.baseUrl).host)}</code>) que também hospeda outros sites do mesmo responsável. Para o navegador, sites nesse mesmo endereço dividem a mesma área de armazenamento. Na prática: os dados do seu currículo continuam só no seu aparelho, mas uma página de outro site publicado nesse mesmo endereço conseguiria, tecnicamente, ler ou alterar o que está guardado aqui. Por isso guardamos tudo com um identificador próprio (<code>curriculo-pronto:</code>), o botão de apagar remove só os dados deste site, e tudo o que é lido do navegador é conferido antes de ser usado. Essa limitação deixa de existir quando o site passar a ter domínio próprio. Se preferir não deixar nada guardado, baixe o PDF e use <a href="#seus-dados">Apagar meus dados deste aparelho</a> ao terminar.</p>`
    : ''
}

<h2 id="mudancas">Mudanças nesta política</h2>
<p>Se o funcionamento do site mudar, atualizaremos esta página e a data no topo antes de a mudança entrar em vigor. Dúvidas: <a href="${url('/contato/')}">contato</a>.</p>

<section class="fontes"><h2 id="fontes">Fonte</h2><ul><li><a href="https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm" rel="noopener noreferrer external nofollow">Lei nº 13.709, de 14 de agosto de 2018 (Lei Geral de Proteção de Dados Pessoais)</a> (consulta em ${dataBr})</li></ul></section>`,
    });
  }

  function termos() {
    return simples({
      caminho: '/termos/',
      titulo: 'Termos de uso',
      rotulo: 'Termos de uso',
      descricao: `Regras de uso do ${nome}: o que o site oferece de graça, o que é responsabilidade de quem usa e os limites das orientações publicadas.`,
      corpo: `
<p><em>Atualizados em ${dataBr}.</em></p>
<p>Ao usar o ${e(nome)}, você concorda com as regras abaixo. Elas são curtas de propósito.</p>

<h2>O que o site oferece</h2>
<p>Um editor de currículo, modelos, geradores de carta e de mensagem e conteúdo de orientação. Tudo é gratuito. Não há cadastro, assinatura nem cobrança para baixar arquivos.</p>

<h2>O conteúdo do currículo é seu</h2>
<p>Você é responsável pelas informações que coloca no seu currículo e pela veracidade delas. Informar dados falsos a um empregador pode ter consequências sérias, inclusive demissão. As frases prontas e os exemplos servem de ponto de partida: adapte para o que é verdade no seu caso.</p>

<h2>Seus dados ficam com você</h2>
<p>Os currículos são guardados apenas no navegador do seu aparelho. Não temos cópia e não conseguimos recuperar dados perdidos por limpeza do navegador, troca de aparelho ou defeito. Para ter uma cópia de segurança, exporte o arquivo .json ou guarde o PDF. Detalhes na <a href="${url('/privacidade/')}">política de privacidade</a>.</p>

<h2>Exemplos fictícios</h2>
<p>Os currículos de exemplo usam pessoas, empresas, instituições e números inventados. Qualquer semelhança com pessoas ou empresas reais é coincidência.</p>

<h2>Orientações gerais, sem garantia de resultado</h2>
<p>Os guias e dicas refletem boas práticas de recrutamento, mas cada empresa tem seus critérios. Não garantimos entrevista, aprovação em triagem automática nem contratação. Textos que mencionam leis têm caráter informativo e não substituem a consulta à legislação, a um advogado, ao sindicato ou aos órgãos oficiais.</p>

<h2>Uso permitido</h2>
<p>Você pode usar os modelos e as frases prontas livremente nos seus currículos, cartas e mensagens. Não é permitido copiar o conteúdo do site em massa para republicar em outro site ou produto.</p>

<h2>Disponibilidade</h2>
<p>O site é oferecido como está. Fazemos o possível para mantê-lo no ar e funcionando nos navegadores atuais, mas ele pode ficar indisponível ou mudar sem aviso. Não nos responsabilizamos por perdas decorrentes de indisponibilidade ou de incompatibilidade com um aparelho específico.</p>

<h2>Publicidade e links</h2>
<p>O site pode exibir publicidade e links de afiliado, sempre identificados. Links para sites de terceiros são oferecidos por conveniência: não controlamos o conteúdo nem as práticas desses sites.</p>

<h2>Contato</h2>
<p>Dúvidas sobre estes termos: <a href="${url('/contato/')}">contato</a>.</p>`,
    });
  }

  function erro404() {
    const p = pagina({
      caminho: '/404.html',
      titulo: 'Página não encontrada',
      descricao: 'Esta página não existe ou mudou de endereço.',
      noindex: true,
      conteudo: `<div class="contem erro404">
<h1>Esta página não existe</h1>
<p>O endereço pode ter mudado ou ter sido digitado errado.</p>
<p><a class="btn" href="${url('/criar-curriculo/')}">Criar meu currículo</a> <a class="btn btn--claro" href="${url('/')}">Ir para o início</a></p>
<p><a href="${url('/exemplos-de-curriculo/')}">Exemplos por profissão</a> · <a href="${url('/modelos-de-curriculo/')}">Modelos</a> · <a href="${url('/guias/')}">Guias</a></p>
</div>`,
    });
    return p;
  }

  return { sobre, contato, privacidade, termos, erro404 };
}
