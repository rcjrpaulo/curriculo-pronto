// Structured data (schema.org) read by the search engines.

export function breadcrumbJsonld({ abs }, trail) {
  const items = [['/', 'Início'], ...trail];
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map(([href, label], i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: label,
      item: abs(href),
    })),
  };
}

export function faqJsonld(questions) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: questions.map(q => ({
      '@type': 'Question',
      name: q.question,
      acceptedAnswer: { '@type': 'Answer', text: q.answer },
    })),
  };
}

export function articleJsonld({ abs, name }, { title, description, path, updatedAt }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: title,
    description: description,
    inLanguage: 'pt-BR',
    mainEntityOfPage: abs(path),
    image: abs('/og.png'),
    dateModified: updatedAt,
    datePublished: updatedAt,
    author: { '@type': 'Organization', name: `Equipe ${name}`, url: abs('/sobre/') },
    publisher: { '@type': 'Organization', name: name, url: abs('/') },
  };
}
