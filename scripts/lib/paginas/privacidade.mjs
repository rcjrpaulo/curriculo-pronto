// Política de Privacidade. O texto muda com o site.config.json, para sempre dizer a verdade sobre o que está ligado.

import { escaparHtml as e } from '../markdown.mjs';
import { simples } from './comum.mjs';

function canalDeContato({ url, cfg }) {
  return cfg.emailContato
    ? `pelo e-mail <a href="mailto:${e(cfg.emailContato)}">${e(cfg.emailContato)}</a>`
    : `pelos canais da <a href="${url('/contato/')}">página de contato</a>`;
}

function linhasDeTerceiros({ site }) {
  const linhas = [];
  if (site.temAnuncio) {
    linhas.push(
      `<tr><td>Anúncios (Google AdSense)</td><td>Cookies e identificadores do navegador, endereço IP, páginas visitadas neste site</td><td>Exibir e medir anúncios <strong>não personalizados</strong></td><td>Consentimento (art. 7º, I)</td><td>Google</td></tr>`
    );
  }
  if (site.temGa) {
    linhas.push(
      `<tr><td>Estatísticas (Google Analytics 4)</td><td>Cookies de medição, endereço IP abreviado, páginas visitadas, tipo de aparelho e cidade aproximada</td><td>Saber quais páginas são úteis e corrigir problemas</td><td>Consentimento (art. 7º, I)</td><td>Google</td></tr>`
    );
  }
  return linhas;
}

function noAparelho(ctx) {
  const { site, nome, dataBr } = ctx;
  const contatoHtml = canalDeContato(ctx);
  return `<p><em>Atualizada em ${dataBr}.</em></p>
<p>Resumo: <strong>o seu currículo nunca é enviado para nós.</strong> Tudo o que você digita no editor, inclusive a foto, fica guardado apenas no navegador do seu aparelho. O site não tem cadastro, não tem banco de dados e não tem servidor que receba currículos.${
    site.temConsentimento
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
<p>Outras formas: no editor, em <strong>Meus currículos</strong>, toque em <strong>Apagar tudo deste aparelho</strong>; ou limpe os dados deste site nas configurações do navegador. Em computador compartilhado (lan house, escola, trabalho), apague os dados ao terminar ou use uma janela anônima.</p>`;
}

function tratamento(ctx) {
  const { site, nome, origemCompartilhada, urlRepo } = ctx;
  return `<h2 id="dados-tratados">Dados que são tratados, para quê e com que base legal</h2>
<div class="tabela-rolavel"><table>
<thead><tr><th>Situação</th><th>Dados</th><th>Para quê</th><th>Base legal (LGPD)</th><th>Com quem é compartilhado</th></tr></thead>
<tbody>
<tr><td>Abrir qualquer página</td><td>Dados técnicos de acesso: endereço IP, data e hora, página pedida, tipo de navegador</td><td>Entregar as páginas e proteger o serviço contra abuso</td><td>Legítimo interesse (art. 7º, IX)</td><td>Provedor de hospedagem${origemCompartilhada ? ' (GitHub Pages, da GitHub, Inc., nos Estados Unidos)' : ''}, que mantém esses registros. Não temos acesso a registros que identifiquem visitantes</td></tr>
<tr><td>Escrever para o contato</td><td>O que você enviar: nome, e-mail ou usuário e o texto da mensagem</td><td>Responder à sua mensagem</td><td>Legítimo interesse e atendimento do seu pedido (art. 7º, IX)</td><td>Serviço de e-mail${urlRepo ? ' ou GitHub, conforme o canal que você usar' : ''}</td></tr>
${linhasDeTerceiros(ctx).join('\n')}
</tbody></table></div>
<p>Não vendemos dados, não montamos perfis de visitantes e não enviamos propaganda por e-mail, porque não coletamos e-mails.</p>

<h2 id="terceiros">Cookies, anúncios e estatísticas</h2>
${
  site.temConsentimento
    ? `<p>Este site pode usar serviços do Google, <strong>somente depois que você autorizar</strong>. Na primeira visita aparece um pedido com as opções de aceitar ou recusar, e você pode escolher cada serviço em separado. Nenhuma opção vem marcada. Se você recusar, nada de terceiros é carregado e o site funciona do mesmo jeito.</p>
<ul>
${site.temAnuncio ? '<li><strong>Anúncios (Google AdSense).</strong> Pedimos ao Google apenas anúncios <strong>não personalizados</strong>, isto é, que não usam o seu histórico de navegação para escolher o que mostrar. Mesmo assim, o Google usa cookies para limitar repetições, medir e evitar fraude. Veja <a href="https://policies.google.com/technologies/partner-sites?hl=pt-BR" rel="noopener noreferrer external">como o Google usa informações de sites parceiros</a>.</li>' : ''}
${site.temGa ? '<li><strong>Estatísticas (Google Analytics 4).</strong> Conta visitas e páginas mais lidas, com o endereço IP abreviado e sem sinais de publicidade. O conteúdo do seu currículo nunca é enviado.</li>' : ''}
</ul>
<p>O Google trata esses dados em servidores fora do Brasil, conforme as políticas dele. Para mudar ou retirar a sua autorização a qualquer momento, use <a href="#seus-dados" data-abrir-preferencias>Preferências de privacidade</a>, que também fica no rodapé de todas as páginas.</p>`
    : `<p>No momento o site <strong>não usa cookies, não exibe anúncios e não usa ferramentas de estatística</strong>. Nenhum recurso é carregado de outros sites: letras, imagens e programas vêm todos do próprio endereço do ${e(nome)}.</p>
<p>Se isso mudar, esta página será atualizada antes, e qualquer serviço de terceiros só será carregado depois de você autorizar, com opções separadas para anúncios e para estatísticas e com a recusa tão fácil quanto o aceite. As <a href="#seus-dados" data-abrir-preferencias>Preferências de privacidade</a> ficam no rodapé de todas as páginas.</p>`
}`;
}

function prazoEArquivos(ctx) {
  const { site } = ctx;
  return `<h2 id="prazo">Por quanto tempo</h2>
<ul>
  <li><strong>Dados no seu aparelho:</strong> até você apagar. Não temos cópia.</li>
  <li><strong>Mensagens de contato:</strong> pelo tempo necessário para responder e por até 12 meses depois, para o caso de você voltar ao assunto.</li>
  <li><strong>Registros técnicos da hospedagem:</strong> pelo prazo definido pelo provedor.</li>
  ${site.temConsentimento ? '<li><strong>Cookies do Google:</strong> pelos prazos definidos pelo Google, ou até você retirar a autorização e limpar os cookies do navegador.</li>' : ''}
</ul>

<h2 id="arquivos">Arquivos que você baixa e botões que abrem outros aplicativos</h2>
<p>O PDF, o arquivo Word e o arquivo .json de cópia de segurança são gerados no seu aparelho e salvos onde você escolher. O arquivo .json contém os dados do currículo em texto simples: guarde-o como guardaria o próprio currículo.</p>
<p>No gerador de mensagens, os botões "Abrir no meu e-mail" e "Abrir no WhatsApp" passam o texto que você escreveu para o aplicativo de e-mail do seu aparelho ou para o WhatsApp. Isso só acontece quando você toca no botão, e a partir daí valem as políticas desses serviços.</p>`;
}

function direitos(ctx) {
  const { site } = ctx;
  const contatoHtml = canalDeContato(ctx);
  return `<h2 id="direitos">Seus direitos (art. 18 da LGPD)</h2>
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
<p><strong>Como exercer.</strong> Sobre os dados do currículo, o controle já é todo seu: você vê, corrige, exporta (arquivo .json) e apaga direto no navegador, sem depender de nós. Para os demais casos, escreva ${contatoHtml}. Respondemos sem custo.${site.temConsentimento ? ' O consentimento para anúncios e estatísticas é retirado nas Preferências de privacidade.' : ''}</p>
<p>Se entender que os seus direitos não foram atendidos, você pode apresentar reclamação à <a href="https://www.gov.br/anpd/pt-br" rel="noopener noreferrer external">Autoridade Nacional de Proteção de Dados (ANPD)</a>.</p>`;
}

function segurancaEMudancas(ctx) {
  const { site, url, cfg, dataBr, origemCompartilhada } = ctx;
  return `<h2 id="adolescentes">Crianças e adolescentes</h2>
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

<section class="fontes"><h2 id="fontes">Fonte</h2><ul><li><a href="https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm" rel="noopener noreferrer external nofollow">Lei nº 13.709, de 14 de agosto de 2018 (Lei Geral de Proteção de Dados Pessoais)</a> (consulta em ${dataBr})</li></ul></section>`;
}

export function privacidade(ctx) {
  const { nome } = ctx;
  return simples(ctx, {
    caminho: '/privacidade/',
    titulo: 'Política de privacidade',
    rotulo: 'Privacidade',
    descricao: `O ${nome} não recebe nem armazena o seu currículo: os dados ficam só no seu navegador. Veja o que é tratado, por quê, seus direitos e como apagar.`,
    corpo: `
${[noAparelho, tratamento, prazoEArquivos, direitos, segurancaEMudancas].map(parte => parte(ctx)).join('\n\n')}`,
  });
}
