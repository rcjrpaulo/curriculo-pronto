// Gathers the page families of scripts/lib/pages/. Each function returns { path, html }.

import { articleIndex, articlePage } from './pages/articles.mjs';
import { createContext } from './pages/common.mjs';
import { skillsPage, objectivesPage, areaObjectivesPage, summariesPage } from './pages/phrases.mjs';
import { home } from './pages/home.mjs';
import { templateIndex, templatePage } from './pages/templates.mjs';
import { occupationIndex, occupationPage } from './pages/occupations.mjs';

export function createPages(site, content, templateTexts) {
  const ctx = createContext(site, content, templateTexts);
  return {
    home: () => home(ctx),
    templateIndex: () => templateIndex(ctx),
    templatePage: m => templatePage(ctx, m),
    occupationPage: p => occupationPage(ctx, p),
    occupationIndex: () => occupationIndex(ctx),
    articlePage: article => articlePage(ctx, article),
    articleIndex: type => articleIndex(ctx, type),
    objectivesPage: () => objectivesPage(ctx),
    areaObjectivesPage: area => areaObjectivesPage(ctx, area),
    summariesPage: () => summariesPage(ctx),
    skillsPage: () => skillsPage(ctx),
    page: ctx.page,
    md: ctx.md,
    pageText: ctx.pageText,
  };
}
