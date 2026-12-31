// Dados estruturados (schema.org) que os buscadores leem.

export function jsonldMigalhas({ abs }, trilha) {
  const itens = [['/', 'Início'], ...trilha];
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: itens.map(([href, rotulo], i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: rotulo,
      item: abs(href),
    })),
  };
}

export function jsonldFaq(perguntas) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: perguntas.map(q => ({
      '@type': 'Question',
      name: q.p,
      acceptedAnswer: { '@type': 'Answer', text: q.r },
    })),
  };
}

export function jsonldArtigo({ abs, nome }, { titulo, descricao, caminho, atualizadoEm }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: titulo,
    description: descricao,
    inLanguage: 'pt-BR',
    mainEntityOfPage: abs(caminho),
    image: abs('/og.png'),
    dateModified: atualizadoEm,
    datePublished: atualizadoEm,
    author: { '@type': 'Organization', name: `Equipe ${nome}`, url: abs('/sobre/') },
    publisher: { '@type': 'Organization', name: nome, url: abs('/') },
  };
}
